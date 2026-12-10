import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import Trip from '../models/Trip.js';
import TransportPerson from '../models/TransportPerson.js';
import Advance from '../models/Advance.js';
import AdvanceAllocation from '../models/AdvanceAllocation.js';
import Payment from '../models/Payment.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { computeTripSettlementMap } from '../services/dashboardService.js';
import { assertCanAccessTrip } from '../services/tripAccessService.js';
import { diffPaise, sumPaise, toMoneyNumber } from '../utils/money.js';

dayjs.extend(utc);
dayjs.extend(timezone);

const IST = 'Asia/Kolkata';

export const listSettlements = asyncHandler(async (req, res) => {
  const {
    search = '',
    transportPerson = '',
    settlementStatus = '',
    startDate = '',
    endDate = '',
  } = req.query;

  const tripFilter = {};
  if (transportPerson) tripFilter.transportPerson = transportPerson;
  if (startDate || endDate) {
    tripFilter.tripDate = {};
    if (startDate) tripFilter.tripDate.$gte = dayjs.tz(startDate, IST).startOf('day').toDate();
    if (endDate) tripFilter.tripDate.$lte = dayjs.tz(endDate, IST).endOf('day').toDate();
  }

  const [tripRows, generalAdvances] = await Promise.all([
    computeTripSettlementMap(tripFilter, req.user),
    Advance.find({
      advanceType: 'General',
      status: 'Active',
      ...(transportPerson ? { transportPerson } : {}),
    })
      .populate('transportPerson', 'personId personName companyName mobile')
      .lean(),
  ]);

  const unallocByPerson = new Map();
  for (const adv of generalAdvances) {
    const k = String(adv.transportPerson?._id || adv.transportPerson);
    unallocByPerson.set(k, sumPaise(unallocByPerson.get(k) || 0, adv.unallocatedBalance));
  }

  const searchLower = search.trim().toLowerCase();
  const filteredTrips = tripRows.filter((t) => {
    if (settlementStatus && t.settlementStatus !== settlementStatus) return false;
    if (searchLower) {
      const hay = `${t.tripId} ${t.transportPerson?.personName || ''} ${t.transportPerson?.personId || ''} ${t.vehicle?.vehicleNumber || ''} ${t.loadingLocation} ${t.unloadingLocation}`.toLowerCase();
      if (!hay.includes(searchLower)) return false;
    }
    return true;
  });

  // Person-wise aggregation (unallocated general advances strictly tracked separately!)
  const personMap = new Map();
  for (const t of filteredTrips) {
    const pId = String(t.transportPerson?._id || t.transportPerson);
    if (!personMap.has(pId)) {
      personMap.set(pId, {
        transportPerson: t.transportPerson,
        tripCount: 0,
        totalApprovedFare: 0,
        totalAllocatedAdvances: 0,
        totalFinalPayments: 0,
        totalTripOutstanding: 0,
        unallocatedGeneralAdvances: unallocByPerson.get(pId) || 0,
      });
    }
    const entry = personMap.get(pId);
    entry.tripCount += 1;
    entry.totalApprovedFare = sumPaise(entry.totalApprovedFare, t.approvedFare);
    entry.totalAllocatedAdvances = sumPaise(entry.totalAllocatedAdvances, t.allocatedAdvances);
    entry.totalFinalPayments = sumPaise(entry.totalFinalPayments, t.finalPayments);
    if (t.outstanding > 0) {
      entry.totalTripOutstanding = sumPaise(entry.totalTripOutstanding, t.outstanding);
    }
  }

  let totalApprovedFare = 0;
  let totalAllocatedAdvances = 0;
  let totalFinalPayments = 0;
  let totalPendingOutstanding = 0;

  for (const t of filteredTrips) {
    totalApprovedFare = sumPaise(totalApprovedFare, t.approvedFare);
    totalAllocatedAdvances = sumPaise(totalAllocatedAdvances, t.allocatedAdvances);
    totalFinalPayments = sumPaise(totalFinalPayments, t.finalPayments);
    if (t.outstanding > 0) {
      totalPendingOutstanding = sumPaise(totalPendingOutstanding, t.outstanding);
    }
  }

  const totalUnallocatedGeneralAdvances = Array.from(unallocByPerson.values()).reduce(
    (acc, v) => sumPaise(acc, v),
    0
  );

  return sendSuccess(res, {
    message: 'Settlements fetched',
    data: {
      trips: filteredTrips.map((t) => ({
        _id: t._id,
        tripId: t.tripId,
        tripDate: t.tripDate,
        transportPerson: t.transportPerson,
        vehicle: t.vehicle,
        loadingLocation: t.loadingLocation,
        unloadingLocation: t.unloadingLocation,
        status: t.status,
        fareApprovalStatus: t.fareApproval?.status || 'Pending',
        approvedFare: t.approvedFare,
        allocatedAdvances: t.allocatedAdvances,
        finalPayments: t.finalPayments,
        outstanding: t.outstanding,
        settlementStatus: t.settlementStatus,
        isDemo: t.isDemo,
      })),
      personWise: Array.from(personMap.values()).sort(
        (a, b) => b.totalTripOutstanding - a.totalTripOutstanding
      ),
      summary: {
        totalApprovedFare,
        totalAllocatedAdvances,
        totalFinalPayments,
        totalPendingOutstanding,
        totalUnallocatedGeneralAdvances,
      },
    },
  });
});

export const getTripSettlement = asyncHandler(async (req, res) => {
  const { tripId } = req.params;
  const trip = await Trip.findById(tripId)
    .populate('transportPerson', 'personId personName companyName mobile')
    .populate('vehicle', 'vehicleId vehicleNumber vehicleType')
    .populate('createdBy', 'userId name role')
    .populate('assignedAccountsUser', 'userId name role')
    .lean();

  assertCanAccessTrip(trip, req.user);

  const [allocations, payments] = await Promise.all([
    AdvanceAllocation.find({ trip: tripId, isReversed: false })
      .populate('advance', 'advanceId advanceType date paymentMode transactionReference')
      .sort({ allocationDate: -1 })
      .lean(),
    Payment.find({ trip: tripId })
      .populate('createdBy', 'userId name')
      .sort({ paymentDate: -1 })
      .lean(),
  ]);

  const approvedFare = toMoneyNumber(trip.finalApprovedFare);
  const allocatedAdvances = allocations.reduce((acc, a) => sumPaise(acc, a.allocatedAmount), 0);
  const finalPayments = payments
    .filter((p) => p.status === 'Completed')
    .reduce((acc, p) => sumPaise(acc, p.amount), 0);
  const settledTotal = sumPaise(allocatedAdvances, finalPayments);
  const outstanding = trip.status === 'Cancelled' ? 0 : diffPaise(approvedFare, settledTotal);

  return sendSuccess(res, {
    message: 'Trip settlement breakdown fetched',
    data: {
      trip: {
        ...trip,
        negotiatedFare: toMoneyNumber(trip.negotiatedFare),
        additionalCharges: toMoneyNumber(trip.additionalCharges),
        deductions: toMoneyNumber(trip.deductions),
        finalApprovedFare: approvedFare,
      },
      allocatedAdvances,
      finalPayments,
      outstanding,
      allocations: allocations.map((a) => ({
        ...a,
        allocatedAmount: toMoneyNumber(a.allocatedAmount),
      })),
      payments: payments.map((p) => ({
        ...p,
        amount: toMoneyNumber(p.amount),
      })),
    },
  });
});

export const getPersonSettlement = asyncHandler(async (req, res) => {
  const { personId } = req.params;
  const person = await TransportPerson.findById(personId).lean();
  if (!person) throw new AppError('Transport person not found', 404);

  const [trips, generalAdvances] = await Promise.all([
    computeTripSettlementMap({ transportPerson: personId }, req.user),
    Advance.find({
      transportPerson: personId,
      advanceType: 'General',
      status: 'Active',
    })
      .sort({ date: -1 })
      .lean(),
  ]);

  const unallocatedAdvances = generalAdvances
    .map((a) => ({
      ...a,
      amount: toMoneyNumber(a.amount),
      allocatedAmount: toMoneyNumber(a.allocatedAmount),
      unallocatedBalance: toMoneyNumber(a.unallocatedBalance),
    }))
    .filter((a) => a.unallocatedBalance > 0);

  return sendSuccess(res, {
    message: 'Person settlement view fetched',
    data: {
      person,
      trips,
      unallocatedAdvances,
    },
  });
});
