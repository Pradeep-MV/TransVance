import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import TransportPerson from '../models/TransportPerson.js';
import Trip from '../models/Trip.js';
import Advance from '../models/Advance.js';
import AdvanceAllocation from '../models/AdvanceAllocation.js';
import Payment from '../models/Payment.js';
import { AppError } from '../utils/apiResponse.js';
import { buildTripScopeFilter, getVisibleTripIds } from './tripAccessService.js';
import { diffPaise, sumPaise, toMoneyNumber } from '../utils/money.js';

dayjs.extend(utc);
dayjs.extend(timezone);

const IST = 'Asia/Kolkata';

/**
 * Build complete chronological financial ledger for a transport person.
 * Credit = Earned transportation fare (and reversals of advances/payments if any).
 * Debit = Money paid out (Trip advances, General advances, Final payments).
 * Unallocated general advance balance is clearly computed separately from trip-wise outstanding.
 */
export const buildPersonLedger = async (personId, { startDate, endDate, user = null } = {}) => {
  const person = await TransportPerson.findById(personId).lean();
  if (!person) {
    throw new AppError('Transport person not found', 404);
  }

  const tripScope = user ? buildTripScopeFilter(user) : {};
  const visibleTripIds = user ? await getVisibleTripIds(user) : null;
  const advanceScope =
    visibleTripIds === null
      ? {}
      : { $or: [{ advanceType: 'General' }, { trip: { $in: visibleTripIds } }] };
  const tripRefScope = visibleTripIds === null ? {} : { trip: { $in: visibleTripIds } };

  const [trips, advances, allocations, payments] = await Promise.all([
    Trip.find({ transportPerson: personId, ...tripScope })
      .populate('vehicle', 'vehicleNumber')
      .sort({ tripDate: 1 })
      .lean(),
    Advance.find({ transportPerson: personId, ...advanceScope })
      .populate('trip', 'tripId')
      .sort({ date: 1 })
      .lean(),
    AdvanceAllocation.find({ transportPerson: personId, ...tripRefScope })
      .populate('advance', 'advanceId')
      .populate('trip', 'tripId')
      .sort({ allocationDate: 1 })
      .lean(),
    Payment.find({ transportPerson: personId, ...tripRefScope })
      .populate('trip', 'tripId')
      .sort({ paymentDate: 1 })
      .lean(),
  ]);

  const allocByTrip = new Map();
  for (const al of allocations) {
    if (al.isReversed) continue;
    const k = String(al.trip?._id || al.trip);
    allocByTrip.set(k, sumPaise(allocByTrip.get(k) || 0, al.allocatedAmount));
  }

  const paidByTrip = new Map();
  for (const pay of payments) {
    if (pay.status !== 'Completed') continue;
    const k = String(pay.trip?._id || pay.trip);
    paidByTrip.set(k, sumPaise(paidByTrip.get(k) || 0, pay.amount));
  }

  let earnedTransportationFare = 0;
  let tripWiseOutstanding = 0;

  for (const t of trips) {
    if (t.status === 'Cancelled') continue;
    const fare = toMoneyNumber(t.finalApprovedFare);
    const k = String(t._id);
    const settled = sumPaise(allocByTrip.get(k) || 0, paidByTrip.get(k) || 0);
    const out = diffPaise(fare, settled);
    earnedTransportationFare = sumPaise(earnedTransportationFare, fare);
    if (out > 0) {
      tripWiseOutstanding = sumPaise(tripWiseOutstanding, out);
    }
  }

  let totalAdvancesPaid = 0;
  let unallocatedAdvanceBalance = 0;
  for (const a of advances) {
    if (a.status !== 'Active') continue;
    totalAdvancesPaid = sumPaise(totalAdvancesPaid, a.amount);
    if (a.advanceType === 'General') {
      unallocatedAdvanceBalance = sumPaise(unallocatedAdvanceBalance, a.unallocatedBalance);
    }
  }

  const totalFinalPaymentsPaid = payments
    .filter((p) => p.status === 'Completed')
    .reduce((acc, p) => sumPaise(acc, p.amount), 0);

  const totalMoneyPaid = sumPaise(totalAdvancesPaid, totalFinalPaymentsPaid);

  const rawEntries = [];

  for (const t of trips) {
    if (t.status === 'Cancelled') continue;
    const fare = toMoneyNumber(t.finalApprovedFare);
    if (fare <= 0) continue;
    rawEntries.push({
      date: t.tripDate,
      transactionId: t.tripId,
      tripId: t.tripId,
      description: `Trip Fare (${t.loadingLocation} → ${t.unloadingLocation}) • ${t.vehicle?.vehicleNumber || ''}`,
      transactionType: 'Trip Fare',
      debit: 0,
      credit: fare,
      sortOrder: 1,
    });
  }

  for (const a of advances) {
    const amt = toMoneyNumber(a.amount);
    rawEntries.push({
      date: a.date,
      transactionId: a.advanceId,
      tripId: a.trip?.tripId || 'General',
      description: `${a.advanceType} Advance via ${a.paymentMode}${a.transactionReference ? ` (${a.transactionReference})` : ''}`,
      transactionType: a.advanceType === 'General' ? 'General Advance' : 'Trip Advance',
      debit: amt,
      credit: 0,
      sortOrder: 2,
    });

    if (a.status === 'Reversed') {
      rawEntries.push({
        date: a.updatedAt || a.date,
        transactionId: `${a.advanceId}-REV`,
        tripId: a.trip?.tripId || 'General',
        description: `Reversal of ${a.advanceId}`,
        transactionType: 'Reversal',
        debit: 0,
        credit: amt,
        sortOrder: 5,
      });
    }
  }

  for (const al of allocations) {
    if (al.isReversed) continue;
    const amt = toMoneyNumber(al.allocatedAmount);
    rawEntries.push({
      date: al.allocationDate,
      transactionId: al.allocationId,
      tripId: al.trip?.tripId || '—',
      description: `Advance ${al.advance?.advanceId || ''} allocated to ${al.trip?.tripId || ''} (Memo ₹${amt.toFixed(2)})`,
      transactionType: 'Advance Allocation',
      debit: 0,
      credit: 0,
      memoAmount: amt,
      sortOrder: 3,
    });
  }

  for (const p of payments) {
    const amt = toMoneyNumber(p.amount);
    rawEntries.push({
      date: p.paymentDate,
      transactionId: p.paymentId,
      tripId: p.trip?.tripId || '—',
      description: `Final Payment via ${p.paymentMode}${p.transactionReference ? ` (${p.transactionReference})` : ''}`,
      transactionType: 'Final Payment',
      debit: amt,
      credit: 0,
      sortOrder: 4,
    });

    if (p.status === 'Reversed') {
      rawEntries.push({
        date: p.reversedAt || p.updatedAt || p.paymentDate,
        transactionId: `${p.paymentId}-REV`,
        tripId: p.trip?.tripId || '—',
        description: `Payment Reversal (${p.reversalReason || 'Cancelled'})`,
        transactionType: 'Reversal',
        debit: 0,
        credit: amt,
        sortOrder: 5,
      });
    }
  }

  rawEntries.sort((a, b) => {
    const diff = dayjs(a.date).valueOf() - dayjs(b.date).valueOf();
    return diff !== 0 ? diff : a.sortOrder - b.sortOrder;
  });

  const startBoundary = startDate ? dayjs.tz(startDate, IST).startOf('day') : null;
  const endBoundary = endDate ? dayjs.tz(endDate, IST).endOf('day') : null;

  let running = 0;
  let openingBalance = 0;
  const entries = [];

  for (const entry of rawEntries) {
    const entryDay = dayjs(entry.date).tz(IST);
    running = diffPaise(sumPaise(running, entry.credit), entry.debit);

    if (startBoundary && entryDay.isBefore(startBoundary)) {
      openingBalance = running;
      continue;
    }
    if (endBoundary && entryDay.isAfter(endBoundary)) {
      continue;
    }

    entries.push({
      ...entry,
      runningBalance: running,
    });
  }

  return {
    person,
    summary: {
      earnedTransportationFare,
      totalMoneyPaid,
      totalAdvancesPaid,
      totalFinalPaymentsPaid,
      unallocatedAdvanceBalance,
      tripWiseOutstanding,
      overallAccountBalance: diffPaise(earnedTransportationFare, totalMoneyPaid),
      openingBalance,
      closingBalance: entries.length > 0 ? entries[entries.length - 1].runningBalance : openingBalance,
    },
    entries,
  };
};
