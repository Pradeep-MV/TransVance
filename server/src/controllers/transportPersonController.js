import dayjs from 'dayjs';
import TransportPerson from '../models/TransportPerson.js';
import Vehicle from '../models/Vehicle.js';
import Trip from '../models/Trip.js';
import Advance from '../models/Advance.js';
import AdvanceAllocation from '../models/AdvanceAllocation.js';
import Payment from '../models/Payment.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { generateNextCode } from '../utils/idGenerator.js';
import { recordAuditLog } from '../services/auditService.js';
import { diffPaise, sumPaise, toMoneyNumber } from '../utils/money.js';

const checkDuplicatePersonFields = async ({ mobile, panNumber, gstNumber, excludeId = null }) => {
  const orConditions = [{ mobile }];
  if (panNumber) orConditions.push({ panNumber });
  if (gstNumber) orConditions.push({ gstNumber });

  const filter = { $or: orConditions };
  if (excludeId) filter._id = { $ne: excludeId };

  const existing = await TransportPerson.findOne(filter).lean();
  if (existing) {
    if (existing.mobile === mobile) {
      throw new AppError(
        `A transport person with mobile ${mobile} already exists (${existing.personId} - ${existing.personName}).`,
        409
      );
    }
    if (panNumber && existing.panNumber === panNumber) {
      throw new AppError(
        `PAN ${panNumber} is already registered under ${existing.personId} (${existing.personName}).`,
        409
      );
    }
    if (gstNumber && existing.gstNumber === gstNumber) {
      throw new AppError(
        `GSTIN ${gstNumber} is already registered under ${existing.personId} (${existing.personName}).`,
        409
      );
    }
  }
};

export const listTransportPersons = asyncHandler(async (req, res) => {
  const { search = '', status = '', city = '', all = 'false', page = 1, limit = 10 } = req.query;
  const query = {};

  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [
      { personId: regex },
      { personName: regex },
      { companyName: regex },
      { mobile: regex },
      { city: regex },
    ];
  }
  if (status) query.status = status;
  if (city) {
    query.city = new RegExp(city.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  }

  // Fast dropdown mode for Vehicle / Trip forms
  if (all === 'true') {
    const items = await TransportPerson.find(query)
      .sort({ personName: 1 })
      .select('personId personName companyName mobile city status')
      .lean();
    return sendSuccess(res, { message: 'Transport persons fetched', data: items });
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));

  const [persons, total] = await Promise.all([
    TransportPerson.find(query)
      .sort({ createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .lean(),
    TransportPerson.countDocuments(query),
  ]);

  const personIds = persons.map((p) => p._id);

  const [vehicles, trips, allocations, payments, generalAdvances] = await Promise.all([
    Vehicle.find({ transportPerson: { $in: personIds } }).select('transportPerson').lean(),
    Trip.find({ transportPerson: { $in: personIds }, status: { $ne: 'Cancelled' } })
      .select('transportPerson finalApprovedFare')
      .lean(),
    AdvanceAllocation.find({ transportPerson: { $in: personIds }, isReversed: false })
      .select('transportPerson allocatedAmount')
      .lean(),
    Payment.find({ transportPerson: { $in: personIds }, status: 'Completed' })
      .select('transportPerson amount')
      .lean(),
    Advance.find({
      transportPerson: { $in: personIds },
      advanceType: 'General',
      status: 'Active',
    })
      .select('transportPerson unallocatedBalance')
      .lean(),
  ]);

  const statsMap = new Map();
  const ensure = (id) => {
    const k = String(id);
    if (!statsMap.has(k)) {
      statsMap.set(k, {
        vehicleCount: 0,
        tripCount: 0,
        totalFare: 0,
        allocatedAdvances: 0,
        finalPayments: 0,
        unallocatedAdvances: 0,
      });
    }
    return statsMap.get(k);
  };

  for (const v of vehicles) ensure(v.transportPerson).vehicleCount += 1;
  for (const t of trips) {
    const s = ensure(t.transportPerson);
    s.tripCount += 1;
    s.totalFare = sumPaise(s.totalFare, t.finalApprovedFare);
  }
  for (const a of allocations) {
    const s = ensure(a.transportPerson);
    s.allocatedAdvances = sumPaise(s.allocatedAdvances, a.allocatedAmount);
  }
  for (const p of payments) {
    const s = ensure(p.transportPerson);
    s.finalPayments = sumPaise(s.finalPayments, p.amount);
  }
  for (const g of generalAdvances) {
    const s = ensure(g.transportPerson);
    s.unallocatedAdvances = sumPaise(s.unallocatedAdvances, g.unallocatedBalance);
  }

  const enriched = persons.map((p) => {
    const st = ensure(p._id);
    const outstandingBalance = Math.max(
      0,
      diffPaise(st.totalFare, sumPaise(st.allocatedAdvances, st.finalPayments))
    );
    return {
      ...p,
      stats: {
        vehicleCount: st.vehicleCount,
        tripCount: st.tripCount,
        totalFare: st.totalFare,
        outstandingBalance,
        unallocatedAdvances: st.unallocatedAdvances,
      },
    };
  });

  return sendSuccess(res, {
    message: 'Transport persons fetched',
    data: enriched,
    meta: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    },
  });
});

export const createTransportPerson = asyncHandler(async (req, res) => {
  const payload = req.body;
  await checkDuplicatePersonFields({
    mobile: payload.mobile,
    panNumber: payload.panNumber,
    gstNumber: payload.gstNumber,
  });

  const personId = await generateNextCode(TransportPerson, 'personId', 'TP-', 4);
  const created = await TransportPerson.create({
    ...payload,
    personId,
    createdBy: req.user._id,
  });

  await recordAuditLog({
    req,
    action: 'CREATE_TRANSPORT_PERSON',
    module: 'TransportPersons',
    recordId: created.personId,
    updatedValues: {
      personId: created.personId,
      personName: created.personName,
      mobile: created.mobile,
      status: created.status,
    },
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: `Transport Person ${created.personId} created successfully`,
    data: created,
  });
});

export const getTransportPersonById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const person = await TransportPerson.findById(id).lean();
  if (!person) {
    throw new AppError('Transport person not found', 404);
  }

  const [vehicles, trips, advances, allocations, payments] = await Promise.all([
    Vehicle.find({ transportPerson: id }).sort({ createdAt: -1 }).lean(),
    Trip.find({ transportPerson: id })
      .populate('vehicle', 'vehicleId vehicleNumber vehicleType')
      .sort({ tripDate: -1 })
      .lean(),
    Advance.find({ transportPerson: id, status: 'Active' })
      .populate('trip', 'tripId')
      .sort({ date: -1 })
      .lean(),
    AdvanceAllocation.find({ transportPerson: id, isReversed: false })
      .populate('advance', 'advanceId')
      .populate('trip', 'tripId')
      .sort({ allocationDate: -1 })
      .lean(),
    Payment.find({ transportPerson: id })
      .populate('trip', 'tripId')
      .sort({ paymentDate: -1 })
      .lean(),
  ]);

  const allocByTrip = new Map();
  for (const a of allocations) {
    const key = String(a.trip?._id || a.trip);
    allocByTrip.set(key, sumPaise(allocByTrip.get(key) || 0, a.allocatedAmount));
  }

  const paidByTrip = new Map();
  for (const p of payments) {
    if (p.status !== 'Completed') continue;
    const key = String(p.trip?._id || p.trip);
    paidByTrip.set(key, sumPaise(paidByTrip.get(key) || 0, p.amount));
  }

  let totalAgreedFare = 0;
  let totalAllocatedAdvances = 0;
  let totalFinalPayments = 0;
  let totalTripOutstanding = 0;

  const formattedTrips = trips.map((t) => {
    const key = String(t._id);
    const fare = toMoneyNumber(t.finalApprovedFare);
    const allocated = allocByTrip.get(key) || 0;
    const paid = paidByTrip.get(key) || 0;
    const outstanding = t.status === 'Cancelled' ? 0 : diffPaise(fare, sumPaise(allocated, paid));

    if (t.status !== 'Cancelled') {
      totalAgreedFare = sumPaise(totalAgreedFare, fare);
      totalAllocatedAdvances = sumPaise(totalAllocatedAdvances, allocated);
      totalFinalPayments = sumPaise(totalFinalPayments, paid);
      if (outstanding > 0) {
        totalTripOutstanding = sumPaise(totalTripOutstanding, outstanding);
      }
    }

    return {
      ...t,
      negotiatedFare: toMoneyNumber(t.negotiatedFare),
      additionalCharges: toMoneyNumber(t.additionalCharges),
      deductions: toMoneyNumber(t.deductions),
      finalApprovedFare: fare,
      allocatedAdvances: allocated,
      finalPayments: paid,
      outstanding,
    };
  });

  let totalAdvancesPaid = 0;
  let unallocatedGeneralBalance = 0;
  const formattedAdvances = advances.map((a) => {
    const amount = toMoneyNumber(a.amount);
    const allocatedAmount = toMoneyNumber(a.allocatedAmount);
    const unallocatedBalance = toMoneyNumber(a.unallocatedBalance);
    totalAdvancesPaid = sumPaise(totalAdvancesPaid, amount);
    if (a.advanceType === 'General') {
      unallocatedGeneralBalance = sumPaise(unallocatedGeneralBalance, unallocatedBalance);
    }
    return {
      ...a,
      amount,
      allocatedAmount,
      unallocatedBalance,
    };
  });

  const formattedPayments = payments.map((p) => ({
    ...p,
    amount: toMoneyNumber(p.amount),
  }));

  // Chronological Ledger preview (Credit = Earned Trip Fare, Debit = Paid Advances & Final Payments)
  const rawEntries = [];
  for (const t of formattedTrips) {
    if (t.status === 'Cancelled' || t.finalApprovedFare <= 0) continue;
    rawEntries.push({
      date: t.tripDate,
      transactionId: t.tripId,
      tripId: t.tripId,
      description: `Trip Fare (${t.loadingLocation} → ${t.unloadingLocation})`,
      type: 'Trip Fare',
      credit: t.finalApprovedFare,
      debit: 0,
    });
  }
  for (const a of formattedAdvances) {
    rawEntries.push({
      date: a.date,
      transactionId: a.advanceId,
      tripId: a.trip?.tripId || 'General',
      description: `${a.advanceType} Advance (${a.paymentMode})`,
      type: a.advanceType === 'General' ? 'General Advance' : 'Trip Advance',
      credit: 0,
      debit: a.amount,
    });
  }
  for (const p of formattedPayments) {
    if (p.status !== 'Completed') continue;
    rawEntries.push({
      date: p.paymentDate,
      transactionId: p.paymentId,
      tripId: p.trip?.tripId || '—',
      description: `Final Payment (${p.paymentMode})`,
      type: 'Final Payment',
      credit: 0,
      debit: p.amount,
    });
  }

  rawEntries.sort((a, b) => dayjs(a.date).valueOf() - dayjs(b.date).valueOf());
  let running = 0;
  const ledgerPreview = rawEntries.map((entry) => {
    running = diffPaise(sumPaise(running, entry.credit), entry.debit);
    return {
      ...entry,
      runningBalance: running,
    };
  });

  return sendSuccess(res, {
    message: 'Transport person profile fetched',
    data: {
      person,
      vehicles,
      trips: formattedTrips,
      advances: formattedAdvances,
      payments: formattedPayments,
      ledgerPreview,
      financialSummary: {
        totalAgreedFare,
        totalAdvancesPaid,
        totalAllocatedAdvances,
        unallocatedGeneralBalance,
        totalFinalPayments,
        totalTripOutstanding,
        netAccountPosition: diffPaise(totalTripOutstanding, unallocatedGeneralBalance),
      },
    },
  });
});

export const updateTransportPerson = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const payload = req.body;

  const person = await TransportPerson.findById(id);
  if (!person) {
    throw new AppError('Transport person not found', 404);
  }

  await checkDuplicatePersonFields({
    mobile: payload.mobile,
    panNumber: payload.panNumber,
    gstNumber: payload.gstNumber,
    excludeId: id,
  });

  const previousValues = {
    personName: person.personName,
    mobile: person.mobile,
    city: person.city,
    status: person.status,
  };

  Object.assign(person, payload);
  await person.save();

  await recordAuditLog({
    req,
    action: 'UPDATE_TRANSPORT_PERSON',
    module: 'TransportPersons',
    recordId: person.personId,
    previousValues,
    updatedValues: {
      personName: person.personName,
      mobile: person.mobile,
      city: person.city,
      status: person.status,
    },
  });

  return sendSuccess(res, {
    message: `Transport Person ${person.personId} updated successfully`,
    data: person,
  });
});

export const toggleTransportPersonStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  const person = await TransportPerson.findById(id);
  if (!person) {
    throw new AppError('Transport person not found', 404);
  }

  const prevStatus = person.status;
  person.status = status;
  await person.save();

  await recordAuditLog({
    req,
    action: status === 'Active' ? 'ACTIVATE_TRANSPORT_PERSON' : 'DEACTIVATE_TRANSPORT_PERSON',
    module: 'TransportPersons',
    recordId: person.personId,
    previousValues: { status: prevStatus },
    updatedValues: { status },
  });

  return sendSuccess(res, {
    message: `Transport Person ${person.personId} marked as ${status}`,
    data: person,
  });
});
