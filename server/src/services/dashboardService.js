import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import TransportPerson from '../models/TransportPerson.js';
import Vehicle from '../models/Vehicle.js';
import Trip from '../models/Trip.js';
import TripInvoice from '../models/TripInvoice.js';
import Advance from '../models/Advance.js';
import AdvanceAllocation from '../models/AdvanceAllocation.js';
import Payment from '../models/Payment.js';
import { buildTripScopeFilter, getVisibleTripIds } from './tripAccessService.js';
import { diffPaise, sumPaise, toMoneyNumber } from '../utils/money.js';

dayjs.extend(utc);
dayjs.extend(timezone);

const IST = 'Asia/Kolkata';

const buildDateMatch = (field, startDate, endDate) => {
  if (!startDate && !endDate) return {};
  const range = {};
  if (startDate) {
    range.$gte = dayjs.tz(startDate, IST).startOf('day').toDate();
  }
  if (endDate) {
    range.$lte = dayjs.tz(endDate, IST).endOf('day').toDate();
  }
  return { [field]: range };
};

/**
 * Computes per-trip settlement figures from real MongoDB collections
 * without ever mixing unallocated general advances into trip outstanding.
 */
export const computeTripSettlementMap = async (tripFilter = {}, user = null) => {
  const scopeFilter = user ? buildTripScopeFilter(user) : {};
  const [trips, allocations, payments] = await Promise.all([
    Trip.find({ status: { $ne: 'Cancelled' }, ...scopeFilter, ...tripFilter })
      .populate('transportPerson', 'personId personName companyName mobile')
      .populate('vehicle', 'vehicleId vehicleNumber vehicleType')
      .populate('createdBy', 'userId name role')
      .populate('assignedAccountsUser', 'userId name role')
      .lean(),
    AdvanceAllocation.find({ isReversed: false }).lean(),
    Payment.find({ status: 'Completed' }).lean(),
  ]);

  const allocByTrip = new Map();
  for (const a of allocations) {
    const key = String(a.trip);
    allocByTrip.set(key, sumPaise(allocByTrip.get(key) || 0, a.allocatedAmount));
  }

  const paidByTrip = new Map();
  for (const p of payments) {
    const key = String(p.trip);
    paidByTrip.set(key, sumPaise(paidByTrip.get(key) || 0, p.amount));
  }

  return trips.map((t) => {
    const key = String(t._id);
    const approvedFare = toMoneyNumber(t.finalApprovedFare);
    const allocatedAdvances = allocByTrip.get(key) || 0;
    const finalPayments = paidByTrip.get(key) || 0;
    const settledTotal = sumPaise(allocatedAdvances, finalPayments);
    const outstanding = diffPaise(approvedFare, settledTotal);

    let settlementStatus = 'Pending';
    if (outstanding < 0) {
      settlementStatus = 'Overpaid';
    } else if (approvedFare > 0 && outstanding === 0) {
      settlementStatus = 'Fully Paid';
    } else if (settledTotal > 0 && outstanding > 0) {
      settlementStatus = 'Partially Paid';
    }

    return {
      ...t,
      approvedFare,
      allocatedAdvances,
      finalPayments,
      outstanding,
      settlementStatus,
    };
  });
};

export const getDashboardSummary = async ({ startDate, endDate, user } = {}) => {
  const tripDateMatch = buildDateMatch('tripDate', startDate, endDate);
  const advanceDateMatch = buildDateMatch('date', startDate, endDate);
  const paymentDateMatch = buildDateMatch('paymentDate', startDate, endDate);

  const scopeFilter = user ? buildTripScopeFilter(user) : {};
  const visibleTripIds = user ? await getVisibleTripIds(user) : null;

  const advanceScope =
    visibleTripIds === null
      ? {}
      : { $or: [{ advanceType: 'General' }, { trip: { $in: visibleTripIds } }] };
  const paymentScope = visibleTripIds === null ? {} : { trip: { $in: visibleTripIds } };
  const invoiceScope = visibleTripIds === null ? {} : { trip: { $in: visibleTripIds } };

  const monthStart = dayjs().tz(IST).startOf('month').toDate();
  const monthEnd = dayjs().tz(IST).endOf('month').toDate();

  const [
    totalPersons,
    activePersons,
    totalVehicles,
    activeVehicles,
    tripSettlements,
    allTripsCount,
    cancelledTripsCount,
    advances,
    payments,
    monthlyTrips,
    pendingApprovalCount,
    inTransitCount,
    draftCount,
    invoices,
  ] = await Promise.all([
    TransportPerson.countDocuments(),
    TransportPerson.countDocuments({ status: 'Active' }),
    Vehicle.countDocuments(),
    Vehicle.countDocuments({ status: 'Active' }),
    computeTripSettlementMap(tripDateMatch, user),
    Trip.countDocuments({ ...scopeFilter, ...tripDateMatch }),
    Trip.countDocuments({ ...scopeFilter, ...tripDateMatch, status: 'Cancelled' }),
    Advance.find({ status: 'Active', ...advanceScope, ...advanceDateMatch }).lean(),
    Payment.find({ status: 'Completed', ...paymentScope, ...paymentDateMatch }).lean(),
    Trip.find({
      ...scopeFilter,
      status: { $ne: 'Cancelled' },
      tripDate: { $gte: monthStart, $lte: monthEnd },
    })
      .select('finalApprovedFare')
      .lean(),
    Trip.countDocuments({
      ...scopeFilter,
      status: { $ne: 'Cancelled' },
      'fareApproval.status': 'Pending',
    }),
    Trip.countDocuments({ ...scopeFilter, status: 'In Transit' }),
    Trip.countDocuments({ ...scopeFilter, status: 'Draft' }),
    TripInvoice.find(invoiceScope).select('paymentStatus').lean(),
  ]);

  let activeTrips = 0;
  let completedTrips = 0;
  let totalAgreedFare = 0;
  let pendingOutstanding = 0;
  let pendingSettlementTrips = 0;

  for (const trip of tripSettlements) {
    if (['Draft', 'Assigned', 'In Transit', 'Delivered'].includes(trip.status)) {
      activeTrips += 1;
    }
    if (trip.status === 'Completed') {
      completedTrips += 1;
    }
    totalAgreedFare = sumPaise(totalAgreedFare, trip.approvedFare);
    if (trip.outstanding > 0) {
      pendingOutstanding = sumPaise(pendingOutstanding, trip.outstanding);
      pendingSettlementTrips += 1;
    }
  }

  let totalAdvances = 0;
  let unallocatedGeneralAdvances = 0;
  for (const adv of advances) {
    totalAdvances = sumPaise(totalAdvances, adv.amount);
    if (adv.advanceType === 'General') {
      unallocatedGeneralAdvances = sumPaise(unallocatedGeneralAdvances, adv.unallocatedBalance);
    }
  }

  let totalFinalPayments = 0;
  for (const pay of payments) {
    totalFinalPayments = sumPaise(totalFinalPayments, pay.amount);
  }

  const monthlyTransportationExpenses = monthlyTrips.reduce(
    (acc, t) => sumPaise(acc, t.finalApprovedFare),
    0
  );

  const invoiceCounts = {
    total: invoices.length,
    unpaid: invoices.filter((i) => i.paymentStatus === 'Unpaid').length,
    partiallyPaid: invoices.filter((i) => i.paymentStatus === 'Partially Paid').length,
    paid: invoices.filter((i) => i.paymentStatus === 'Paid').length,
  };

  return {
    role: user?.role || 'Admin',
    totalTransportPersons: totalPersons,
    activeTransportPersons: activePersons,
    totalVehicles,
    activeVehicles,
    totalTrips: allTripsCount,
    cancelledTrips: cancelledTripsCount,
    activeTrips,
    completedTrips,
    inTransitTrips: inTransitCount,
    draftTrips: draftCount,
    pendingFareApprovals: pendingApprovalCount,
    totalAgreedFare,
    totalAdvances,
    unallocatedGeneralAdvances,
    totalFinalPayments,
    pendingOutstanding,
    pendingSettlementTrips,
    monthlyTransportationExpenses,
    currentMonthLabel: dayjs().tz(IST).format('MMM YYYY'),
    invoiceCounts,
  };
};

export const getDashboardCharts = async ({ startDate, endDate, user } = {}) => {
  const tripDateMatch = buildDateMatch('tripDate', startDate, endDate);
  const advanceDateMatch = buildDateMatch('date', startDate, endDate);
  const paymentDateMatch = buildDateMatch('paymentDate', startDate, endDate);

  const visibleTripIds = user ? await getVisibleTripIds(user) : null;
  const advanceScope =
    visibleTripIds === null
      ? {}
      : { $or: [{ advanceType: 'General' }, { trip: { $in: visibleTripIds } }] };
  const paymentScope = visibleTripIds === null ? {} : { trip: { $in: visibleTripIds } };

  const [tripSettlements, advances, payments] = await Promise.all([
    computeTripSettlementMap(tripDateMatch, user),
    Advance.find({ status: 'Active', ...advanceScope, ...advanceDateMatch }).lean(),
    Payment.find({ status: 'Completed', ...paymentScope, ...paymentDateMatch }).lean(),
  ]);

  // Build ordered month buckets (up to last 6 months or across filtered range)
  const monthBuckets = new Map();
  const baseEnd = endDate ? dayjs.tz(endDate, IST) : dayjs().tz(IST);
  const baseStart = startDate ? dayjs.tz(startDate, IST) : baseEnd.subtract(5, 'month');

  let cursor = baseStart.startOf('month');
  const limitMonth = baseEnd.startOf('month');
  let safety = 0;
  while ((cursor.isBefore(limitMonth) || cursor.isSame(limitMonth, 'month')) && safety < 24) {
    const key = cursor.format('YYYY-MM');
    monthBuckets.set(key, {
      monthKey: key,
      month: cursor.format('MMM YY'),
      expenses: 0,
      tripCount: 0,
      completedCount: 0,
      activeCount: 0,
      advances: 0,
      finalPayments: 0,
    });
    cursor = cursor.add(1, 'month');
    safety += 1;
  }

  const personMap = new Map();
  const settlementBreakdown = {
    Pending: { name: 'Pending', count: 0, amount: 0 },
    'Partially Paid': { name: 'Partially Paid', count: 0, amount: 0 },
    'Fully Paid': { name: 'Fully Paid', count: 0, amount: 0 },
    Overpaid: { name: 'Overpaid', count: 0, amount: 0 },
  };

  for (const t of tripSettlements) {
    const mKey = dayjs(t.tripDate).tz(IST).format('YYYY-MM');
    if (monthBuckets.has(mKey)) {
      const b = monthBuckets.get(mKey);
      b.expenses = sumPaise(b.expenses, t.approvedFare);
      b.tripCount += 1;
      if (t.status === 'Completed') b.completedCount += 1;
      else b.activeCount += 1;
    }

    const pId = String(t.transportPerson?._id || t.transportPerson);
    const pName = t.transportPerson?.personName || 'Unknown';
    if (!personMap.has(pId)) {
      personMap.set(pId, {
        personId: t.transportPerson?.personId || '',
        name: pName,
        totalFare: 0,
        outstanding: 0,
        tripCount: 0,
      });
    }
    const pEntry = personMap.get(pId);
    pEntry.totalFare = sumPaise(pEntry.totalFare, t.approvedFare);
    if (t.outstanding > 0) {
      pEntry.outstanding = sumPaise(pEntry.outstanding, t.outstanding);
    }
    pEntry.tripCount += 1;

    const sb = settlementBreakdown[t.settlementStatus];
    if (sb) {
      sb.count += 1;
      sb.amount = sumPaise(sb.amount, Math.max(0, t.outstanding));
    }
  }

  for (const adv of advances) {
    const mKey = dayjs(adv.date).tz(IST).format('YYYY-MM');
    if (monthBuckets.has(mKey)) {
      const b = monthBuckets.get(mKey);
      b.advances = sumPaise(b.advances, adv.amount);
    }
  }

  for (const pay of payments) {
    const mKey = dayjs(pay.paymentDate).tz(IST).format('YYYY-MM');
    if (monthBuckets.has(mKey)) {
      const b = monthBuckets.get(mKey);
      b.finalPayments = sumPaise(b.finalPayments, pay.amount);
    }
  }

  const monthlySeries = Array.from(monthBuckets.values());
  const personWiseExpenses = Array.from(personMap.values())
    .sort((a, b) => b.totalFare - a.totalFare)
    .slice(0, 7);

  const outstandingByPerson = Array.from(personMap.values())
    .filter((p) => p.outstanding > 0)
    .sort((a, b) => b.outstanding - a.outstanding)
    .slice(0, 6);

  return {
    monthlyExpenses: monthlySeries.map((m) => ({
      month: m.month,
      expenses: m.expenses,
    })),
    monthlyTripCount: monthlySeries.map((m) => ({
      month: m.month,
      total: m.tripCount,
      completed: m.completedCount,
      active: m.activeCount,
    })),
    advancesVsPayments: monthlySeries.map((m) => ({
      month: m.month,
      advances: m.advances,
      finalPayments: m.finalPayments,
    })),
    personWiseExpenses,
    outstandingAnalysis: {
      byStatus: Object.values(settlementBreakdown),
      topPendingPersons: outstandingByPerson,
    },
  };
};

export const getRecentActivity = async ({ startDate, endDate, user } = {}) => {
  const tripDateMatch = buildDateMatch('tripDate', startDate, endDate);
  const advanceDateMatch = buildDateMatch('date', startDate, endDate);
  const paymentDateMatch = buildDateMatch('paymentDate', startDate, endDate);

  const scopeFilter = user ? buildTripScopeFilter(user) : {};
  const visibleTripIds = user ? await getVisibleTripIds(user) : null;
  const advanceScope =
    visibleTripIds === null
      ? {}
      : { $or: [{ advanceType: 'General' }, { trip: { $in: visibleTripIds } }] };
  const paymentScope = visibleTripIds === null ? {} : { trip: { $in: visibleTripIds } };

  const [recentTripsRaw, recentPaymentsRaw, latestAdvancesRaw, recentPersons, settlementTrips] =
    await Promise.all([
      Trip.find({ ...scopeFilter, ...tripDateMatch })
        .populate('transportPerson', 'personId personName companyName')
        .populate('vehicle', 'vehicleNumber vehicleType')
        .populate('createdBy', 'userId name role')
        .populate('assignedAccountsUser', 'userId name role')
        .sort({ tripDate: -1, createdAt: -1 })
        .limit(6)
        .lean(),
      Payment.find({ status: 'Completed', ...paymentScope, ...paymentDateMatch })
        .populate('transportPerson', 'personId personName')
        .populate('trip', 'tripId loadingLocation unloadingLocation')
        .sort({ paymentDate: -1, createdAt: -1 })
        .limit(6)
        .lean(),
      Advance.find({ status: 'Active', ...advanceScope, ...advanceDateMatch })
        .populate('transportPerson', 'personId personName')
        .populate('trip', 'tripId')
        .sort({ date: -1, createdAt: -1 })
        .limit(6)
        .lean(),
      TransportPerson.find()
        .sort({ createdAt: -1 })
        .limit(6)
        .select('personId personName companyName mobile city state status createdAt isDemo')
        .lean(),
      computeTripSettlementMap(tripDateMatch, user),
    ]);

  const recentTrips = recentTripsRaw.map((t) => ({
    _id: t._id,
    tripId: t.tripId,
    tripDate: t.tripDate,
    transportPerson: t.transportPerson,
    vehicle: t.vehicle,
    loadingLocation: t.loadingLocation,
    unloadingLocation: t.unloadingLocation,
    finalApprovedFare: toMoneyNumber(t.finalApprovedFare),
    fareApprovalStatus: t.fareApproval?.status || 'Pending',
    status: t.status,
    isDemo: t.isDemo,
  }));

  const recentPayments = recentPaymentsRaw.map((p) => ({
    _id: p._id,
    paymentId: p.paymentId,
    paymentDate: p.paymentDate,
    transportPerson: p.transportPerson,
    trip: p.trip,
    amount: toMoneyNumber(p.amount),
    paymentMode: p.paymentMode,
    transactionReference: p.transactionReference,
    isDemo: p.isDemo,
  }));

  const latestAdvances = latestAdvancesRaw.map((a) => ({
    _id: a._id,
    advanceId: a.advanceId,
    date: a.date,
    transportPerson: a.transportPerson,
    trip: a.trip,
    advanceType: a.advanceType,
    amount: toMoneyNumber(a.amount),
    unallocatedBalance: toMoneyNumber(a.unallocatedBalance),
    paymentMode: a.paymentMode,
    isDemo: a.isDemo,
  }));

  const pendingSettlements = settlementTrips
    .filter((t) => t.outstanding > 0)
    .sort((a, b) => b.outstanding - a.outstanding)
    .slice(0, 6)
    .map((t) => ({
      _id: t._id,
      tripId: t.tripId,
      tripDate: t.tripDate,
      transportPerson: t.transportPerson,
      vehicle: t.vehicle,
      approvedFare: t.approvedFare,
      allocatedAdvances: t.allocatedAdvances,
      finalPayments: t.finalPayments,
      outstanding: t.outstanding,
      settlementStatus: t.settlementStatus,
      isDemo: t.isDemo,
    }));

  return {
    recentTrips,
    recentPayments,
    pendingSettlements,
    latestAdvances,
    recentPersons,
  };
};

export const globalSearch = async (queryText, user = null) => {
  const q = (queryText || '').trim();
  if (!q) return { persons: [], vehicles: [], trips: [], advances: [], payments: [] };

  const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const scopeFilter = user ? buildTripScopeFilter(user) : {};
  const visibleTripIds = user ? await getVisibleTripIds(user) : null;
  const advanceScope =
    visibleTripIds === null
      ? {}
      : { $or: [{ advanceType: 'General' }, { trip: { $in: visibleTripIds } }] };
  const paymentScope = visibleTripIds === null ? {} : { trip: { $in: visibleTripIds } };

  const [persons, vehicles, trips, advances, payments] = await Promise.all([
    TransportPerson.find({
      $or: [{ personId: regex }, { personName: regex }, { companyName: regex }, { mobile: regex }],
    })
      .limit(5)
      .select('personId personName companyName mobile status')
      .lean(),
    Vehicle.find({
      $or: [{ vehicleId: regex }, { vehicleNumber: regex }, { vehicleType: regex }],
    })
      .limit(5)
      .select('vehicleId vehicleNumber vehicleType status')
      .lean(),
    Trip.find({
      ...scopeFilter,
      $or: [
        { tripId: regex },
        { loadingLocation: regex },
        { unloadingLocation: regex },
        { goodsDescription: regex },
        { referenceNumber: regex },
      ],
    })
      .limit(5)
      .select('tripId loadingLocation unloadingLocation status tripDate')
      .lean(),
    Advance.find({
      ...advanceScope,
      $or: [{ advanceId: regex }, { transactionReference: regex }],
    })
      .limit(5)
      .select('advanceId advanceType date amount')
      .lean(),
    Payment.find({
      ...paymentScope,
      $or: [{ paymentId: regex }, { transactionReference: regex }],
    })
      .limit(5)
      .select('paymentId paymentDate amount paymentMode')
      .lean(),
  ]);

  return {
    persons,
    vehicles,
    trips,
    advances: advances.map((a) => ({ ...a, amount: toMoneyNumber(a.amount) })),
    payments: payments.map((p) => ({ ...p, amount: toMoneyNumber(p.amount) })),
  };
};
