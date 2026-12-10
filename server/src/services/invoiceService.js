import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import Trip from '../models/Trip.js';
import TripInvoice from '../models/TripInvoice.js';
import AdvanceAllocation from '../models/AdvanceAllocation.js';
import Payment from '../models/Payment.js';
import CompanySetting from '../models/CompanySetting.js';
import { generateNextCode } from '../utils/idGenerator.js';
import { diffPaise, sumPaise, toMoneyNumber } from '../utils/money.js';

dayjs.extend(utc);
dayjs.extend(timezone);

const IST = 'Asia/Kolkata';

export const computeInvoicePaymentStatus = ({ tripStatus, approvedFare, allocatedAdvances, finalPayments }) => {
  if (tripStatus === 'Cancelled') {
    return {
      settledTotal: 0,
      outstandingBalance: 0,
      paymentStatus: 'Cancelled',
    };
  }
  const settledTotal = sumPaise(allocatedAdvances, finalPayments);
  const outstandingBalance = diffPaise(approvedFare, settledTotal);

  let paymentStatus = 'Unpaid';
  if (outstandingBalance < 0) {
    paymentStatus = 'Overpaid';
  } else if (approvedFare > 0 && outstandingBalance === 0) {
    paymentStatus = 'Paid';
  } else if (settledTotal > 0 && outstandingBalance > 0) {
    paymentStatus = 'Partially Paid';
  }

  return { settledTotal, outstandingBalance, paymentStatus };
};

/**
 * Create a TripInvoice if one does not exist for the given trip, or sync its paymentStatus & assignee.
 */
export const ensureAndSyncTripInvoice = async (tripOrId, session = null) => {
  const trip =
    typeof tripOrId === 'object' && tripOrId?._id
      ? tripOrId
      : await Trip.findById(tripOrId).session(session);

  if (!trip) return null;

  const [allocs, pays, existingInvoice] = await Promise.all([
    AdvanceAllocation.find({ trip: trip._id, isReversed: false })
      .session(session)
      .select('allocatedAmount')
      .lean(),
    Payment.find({ trip: trip._id, status: 'Completed' })
      .session(session)
      .select('amount')
      .lean(),
    TripInvoice.findOne({ trip: trip._id }).session(session),
  ]);

  const approvedFare = toMoneyNumber(trip.finalApprovedFare);
  const allocatedAdvances = allocs.reduce((acc, a) => sumPaise(acc, a.allocatedAmount), 0);
  const finalPayments = pays.reduce((acc, p) => sumPaise(acc, p.amount), 0);

  const { paymentStatus } = computeInvoicePaymentStatus({
    tripStatus: trip.status,
    approvedFare,
    allocatedAdvances,
    finalPayments,
  });

  if (existingInvoice) {
    existingInvoice.paymentStatus = paymentStatus;
    existingInvoice.transportPerson = trip.transportPerson;
    existingInvoice.vehicle = trip.vehicle;
    existingInvoice.assignedAccountsUser = trip.assignedAccountsUser || null;
    existingInvoice.createdBy = trip.createdBy || existingInvoice.createdBy;
    existingInvoice.lastSyncedAt = new Date();
    await existingInvoice.save({ session });
    return existingInvoice;
  }

  const year = dayjs(trip.tripDate || new Date()).tz(IST).format('YYYY');
  const invoiceNumber = await generateNextCode(TripInvoice, 'invoiceNumber', `INV-${year}-`, 4);

  const [created] = await TripInvoice.create(
    [
      {
        invoiceNumber,
        invoiceDate: trip.tripDate || new Date(),
        trip: trip._id,
        transportPerson: trip.transportPerson,
        vehicle: trip.vehicle,
        createdBy: trip.createdBy,
        assignedAccountsUser: trip.assignedAccountsUser || null,
        paymentStatus,
        lastSyncedAt: new Date(),
        isDemo: Boolean(trip.isDemo),
      },
    ],
    { session }
  );

  return created;
};

/**
 * Assemble complete, live-synced invoice payload for preview & PDF export.
 */
export const buildInvoiceDetail = async (invoiceDoc) => {
  const [trip, allocs, pays, company] = await Promise.all([
    Trip.findById(invoiceDoc.trip?._id || invoiceDoc.trip)
      .populate('transportPerson', 'personId personName companyName mobile address city state pinCode panNumber gstNumber bankDetails')
      .populate('vehicle', 'vehicleId vehicleNumber vehicleType vehicleCapacity capacityUnit makeModel')
      .populate('createdBy', 'userId name email role')
      .populate('assignedAccountsUser', 'userId name email role')
      .populate('fareApproval.approvedBy', 'userId name role')
      .lean(),
    AdvanceAllocation.find({ trip: invoiceDoc.trip?._id || invoiceDoc.trip, isReversed: false })
      .populate('advance', 'advanceId advanceType date paymentMode transactionReference')
      .sort({ allocationDate: 1 })
      .lean(),
    Payment.find({ trip: invoiceDoc.trip?._id || invoiceDoc.trip, status: 'Completed' })
      .sort({ paymentDate: 1 })
      .lean(),
    CompanySetting.findOne().lean(),
  ]);

  if (!trip) return null;

  const negotiatedFare = toMoneyNumber(trip.negotiatedFare);
  const additionalCharges = toMoneyNumber(trip.additionalCharges);
  const deductions = toMoneyNumber(trip.deductions);
  const approvedFare = toMoneyNumber(trip.finalApprovedFare);
  const allocatedAdvances = allocs.reduce((acc, a) => sumPaise(acc, a.allocatedAmount), 0);
  const finalPayments = pays.reduce((acc, p) => sumPaise(acc, p.amount), 0);

  const { settledTotal, outstandingBalance, paymentStatus } = computeInvoicePaymentStatus({
    tripStatus: trip.status,
    approvedFare,
    allocatedAdvances,
    finalPayments,
  });

  if (invoiceDoc.paymentStatus !== paymentStatus) {
    await TripInvoice.findByIdAndUpdate(invoiceDoc._id, {
      paymentStatus,
      lastSyncedAt: new Date(),
    });
  }

  return {
    _id: invoiceDoc._id,
    invoiceNumber: invoiceDoc.invoiceNumber,
    invoiceDate: invoiceDoc.invoiceDate,
    paymentStatus,
    lastSyncedAt: invoiceDoc.lastSyncedAt,
    isDemo: invoiceDoc.isDemo,
    company: company || {
      companyName: 'TransVance Logistics Pvt. Ltd.',
      tagline: 'Transport Smarter. Settle Faster.',
      gstNumber: '29AABCT1234K1Z5',
      panNumber: 'AABCT1234K',
      address: 'Peenya Industrial Area Phase 2, Bengaluru, Karnataka 560058',
    },
    trip: {
      _id: trip._id,
      tripId: trip.tripId,
      tripDate: trip.tripDate,
      status: trip.status,
      goodsDescription: trip.goodsDescription,
      referenceNumber: trip.referenceNumber,
      pickupLocation: trip.loadingLocation,
      deliveryLocation: trip.unloadingLocation,
      dropPoints: trip.dropPoints || [],
      loadingDate: trip.loadingDate,
      expectedDeliveryDate: trip.expectedDeliveryDate,
      actualDeliveryDate: trip.actualDeliveryDate,
      estimatedDistanceKm: trip.routeInfo?.estimatedDistanceKm ?? null,
      estimatedDurationText: trip.routeInfo?.estimatedDurationText || '',
      actualTravelledDistanceKm: trip.actualTravelledDistanceKm ?? null,
      fareApprovalStatus: trip.fareApproval?.status || 'Pending',
      fareApprovedBy: trip.fareApproval?.approvedBy || null,
      fareApprovedAt: trip.fareApproval?.approvedAt || null,
    },
    transportPerson: trip.transportPerson,
    vehicle: trip.vehicle,
    createdBy: trip.createdBy,
    assignedAccountsUser: trip.assignedAccountsUser,
    financials: {
      negotiatedFare,
      additionalCharges,
      deductions,
      approvedNegotiatedFare: approvedFare,
      allocatedAdvances,
      finalPayments,
      totalPaid: settledTotal,
      outstandingBalance,
    },
    advances: allocs.map((a) => ({
      allocationId: a.allocationId,
      advanceId: a.advance?.advanceId || '—',
      advanceType: a.advance?.advanceType || 'Trip',
      date: a.allocationDate || a.advance?.date,
      paymentMode: a.advance?.paymentMode || '—',
      reference: a.advance?.transactionReference || '—',
      amount: toMoneyNumber(a.allocatedAmount),
    })),
    payments: pays.map((p) => ({
      paymentId: p.paymentId,
      date: p.paymentDate,
      paymentMode: p.paymentMode,
      reference: p.transactionReference || '—',
      amount: toMoneyNumber(p.amount),
    })),
  };
};
