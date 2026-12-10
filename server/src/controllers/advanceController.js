import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import Advance from '../models/Advance.js';
import AdvanceAllocation from '../models/AdvanceAllocation.js';
import Payment from '../models/Payment.js';
import TransportPerson from '../models/TransportPerson.js';
import Trip from '../models/Trip.js';
import { withOptionalTransaction } from '../config/db.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { generateNextCode } from '../utils/idGenerator.js';
import { recordAuditLog } from '../services/auditService.js';
import {
  assertCanAccessTrip,
  buildTripScopeFilter,
  getVisibleTripIds,
} from '../services/tripAccessService.js';
import { ensureAndSyncTripInvoice } from '../services/invoiceService.js';
import { diffPaise, sumPaise, toDecimal128, toMoneyNumber } from '../utils/money.js';

dayjs.extend(utc);
dayjs.extend(timezone);

const IST = 'Asia/Kolkata';

const serializeAdvance = (a) => ({
  ...a,
  amount: toMoneyNumber(a.amount),
  allocatedAmount: toMoneyNumber(a.allocatedAmount),
  unallocatedBalance: toMoneyNumber(a.unallocatedBalance),
});

const getTripRemainingPayable = async (tripDoc, session = null) => {
  const [allocs, pays] = await Promise.all([
    AdvanceAllocation.find({ trip: tripDoc._id, isReversed: false })
      .session(session)
      .select('allocatedAmount')
      .lean(),
    Payment.find({ trip: tripDoc._id, status: 'Completed' })
      .session(session)
      .select('amount')
      .lean(),
  ]);

  const approvedFare = toMoneyNumber(tripDoc.finalApprovedFare);
  const allocated = allocs.reduce((acc, a) => sumPaise(acc, a.allocatedAmount), 0);
  const paid = pays.reduce((acc, p) => sumPaise(acc, p.amount), 0);
  const remainingPayable = diffPaise(approvedFare, sumPaise(allocated, paid));

  return { approvedFare, allocated, paid, remainingPayable };
};

export const listAdvances = asyncHandler(async (req, res) => {
  const {
    search = '',
    transportPerson = '',
    trip = '',
    advanceType = '',
    unallocatedOnly = 'false',
    status = '',
    startDate = '',
    endDate = '',
    page = 1,
    limit = 10,
  } = req.query;

  const query = {};
  const andConditions = [];
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    andConditions.push({ $or: [{ advanceId: regex }, { transactionReference: regex }, { remarks: regex }] });
  }
  const visibleTripIds = await getVisibleTripIds(req.user);
  if (visibleTripIds !== null) {
    andConditions.push({
      $or: [{ advanceType: 'General' }, { trip: { $in: visibleTripIds } }],
    });
  }
  if (andConditions.length > 0) {
    query.$and = andConditions;
  }
  if (transportPerson) query.transportPerson = transportPerson;
  if (trip) query.trip = trip;
  if (advanceType) query.advanceType = advanceType;
  if (status) query.status = status;

  if (startDate || endDate) {
    query.date = {};
    if (startDate) query.date.$gte = dayjs.tz(startDate, IST).startOf('day').toDate();
    if (endDate) query.date.$lte = dayjs.tz(endDate, IST).endOf('day').toDate();
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));

  const allMatching = await Advance.find(query)
    .populate('transportPerson', 'personId personName companyName mobile')
    .populate('trip', 'tripId loadingLocation unloadingLocation finalApprovedFare status')
    .populate('createdBy', 'userId name role')
    .sort({ date: -1, createdAt: -1 })
    .lean();

  const filtered =
    unallocatedOnly === 'true'
      ? allMatching.filter((a) => a.status === 'Active' && toMoneyNumber(a.unallocatedBalance) > 0)
      : allMatching;

  const total = filtered.length;
  const paginated = filtered.slice((pageNum - 1) * limitNum, pageNum * limitNum);

  let totalAdvances = 0;
  let totalAllocated = 0;
  let totalUnallocatedGeneral = 0;

  for (const a of filtered) {
    if (a.status !== 'Active') continue;
    totalAdvances = sumPaise(totalAdvances, a.amount);
    totalAllocated = sumPaise(totalAllocated, a.allocatedAmount);
    if (a.advanceType === 'General') {
      totalUnallocatedGeneral = sumPaise(totalUnallocatedGeneral, a.unallocatedBalance);
    }
  }

  return sendSuccess(res, {
    message: 'Advances fetched',
    data: paginated.map((a) => ({
      ...serializeAdvance(a),
      trip: a.trip
        ? { ...a.trip, finalApprovedFare: toMoneyNumber(a.trip.finalApprovedFare) }
        : null,
    })),
    meta: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
      summary: {
        totalAdvances,
        totalAllocated,
        totalUnallocatedGeneral,
      },
    },
  });
});

export const createAdvance = asyncHandler(async (req, res) => {
  const payload = req.body;

  const person = await TransportPerson.findById(payload.transportPerson);
  if (!person) {
    throw new AppError('Selected Transport Person not found.', 404);
  }
  if (person.status !== 'Active') {
    throw new AppError(`Cannot record advance for inactive Transport Person ${person.personId}.`, 400);
  }

  const result = await withOptionalTransaction(async (session) => {
    const year = dayjs(payload.date).tz(IST).format('YYYY');
    const advanceId = await generateNextCode(Advance, 'advanceId', `ADV-${year}-`, 4);

    if (payload.advanceType === 'Trip') {
      const trip = await Trip.findById(payload.trip).session(session);
      assertCanAccessTrip(trip, req.user);
      if (String(trip.transportPerson) !== String(person._id)) {
        throw new AppError('Selected Trip does not belong to this Transport Person.', 400);
      }
      if (trip.status === 'Cancelled') {
        throw new AppError('Cannot record a Trip Advance against a Cancelled trip.', 400);
      }

      const { remainingPayable } = await getTripRemainingPayable(trip, session);
      if (payload.amount > remainingPayable) {
        if (!payload.allowOverpaymentException || req.user.role !== 'Admin') {
          throw new AppError(
            `Advance amount (₹${payload.amount.toFixed(2)}) exceeds trip remaining payable balance (₹${Math.max(0, remainingPayable).toFixed(2)}).`,
            400
          );
        }
      }

      const [createdAdv] = await Advance.create(
        [
          {
            advanceId,
            date: payload.date,
            transportPerson: person._id,
            trip: trip._id,
            advanceType: 'Trip',
            amount: toDecimal128(payload.amount),
            allocatedAmount: toDecimal128(payload.amount),
            unallocatedBalance: toDecimal128(0),
            paymentMode: payload.paymentMode,
            transactionReference: payload.transactionReference,
            remarks: payload.remarks,
            status: 'Active',
            createdBy: req.user._id,
          },
        ],
        { session }
      );

      const allocationId = await generateNextCode(
        AdvanceAllocation,
        'allocationId',
        `ALLOC-${year}-`,
        4
      );

      await AdvanceAllocation.create(
        [
          {
            allocationId,
            advance: createdAdv._id,
            trip: trip._id,
            transportPerson: person._id,
            allocatedAmount: toDecimal128(payload.amount),
            allocationDate: payload.date,
            remarks: payload.remarks || 'Direct Trip-linked advance allocation',
            createdBy: req.user._id,
          },
        ],
        { session }
      );

      await recordAuditLog({
        req,
        action: 'CREATE_TRIP_ADVANCE',
        module: 'Advances',
        recordId: advanceId,
        updatedValues: {
          advanceId,
          tripId: trip.tripId,
          transportPerson: person.personId,
          amount: payload.amount,
          paymentMode: payload.paymentMode,
        },
        remarks: payload.remarks,
        session,
      });

      return createdAdv;
    }

    // General advance — NEVER auto-allocated
    const [createdGen] = await Advance.create(
      [
        {
          advanceId,
          date: payload.date,
          transportPerson: person._id,
          trip: null,
          advanceType: 'General',
          amount: toDecimal128(payload.amount),
          allocatedAmount: toDecimal128(0),
          unallocatedBalance: toDecimal128(payload.amount),
          paymentMode: payload.paymentMode,
          transactionReference: payload.transactionReference,
          remarks: payload.remarks,
          status: 'Active',
          createdBy: req.user._id,
        },
      ],
      { session }
    );

    await recordAuditLog({
      req,
      action: 'CREATE_GENERAL_ADVANCE',
      module: 'Advances',
      recordId: advanceId,
      updatedValues: {
        advanceId,
        transportPerson: person.personId,
        amount: payload.amount,
        unallocatedBalance: payload.amount,
        paymentMode: payload.paymentMode,
      },
      remarks: payload.remarks,
      session,
    });

    return createdGen;
  });

  if (result.trip) {
    await ensureAndSyncTripInvoice(result.trip);
  }

  const populated = await Advance.findById(result._id)
    .populate('transportPerson', 'personId personName companyName mobile')
    .populate('trip', 'tripId loadingLocation unloadingLocation')
    .lean();

  return sendSuccess(res, {
    statusCode: 201,
    message: `${payload.advanceType} Advance ${result.advanceId} recorded successfully`,
    data: serializeAdvance(populated),
  });
});

export const getAdvanceById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const advance = await Advance.findById(id)
    .populate('transportPerson', 'personId personName companyName mobile')
    .populate('trip', 'tripId loadingLocation unloadingLocation finalApprovedFare status createdBy assignedAccountsUser')
    .populate('createdBy', 'userId name role')
    .lean();

  if (!advance) {
    throw new AppError('Advance record not found', 404);
  }

  if (advance.advanceType === 'Trip' && advance.trip) {
    assertCanAccessTrip(advance.trip, req.user);
  }

  const tripScopeFilter = buildTripScopeFilter(req.user);

  const [allocations, personTrips] = await Promise.all([
    AdvanceAllocation.find({ advance: id })
      .populate('trip', 'tripId loadingLocation unloadingLocation finalApprovedFare status createdBy assignedAccountsUser')
      .populate('createdBy', 'userId name role')
      .sort({ allocationDate: -1, createdAt: -1 })
      .lean(),
    Trip.find({
      ...tripScopeFilter,
      transportPerson: advance.transportPerson._id,
      status: { $ne: 'Cancelled' },
    })
      .sort({ tripDate: -1 })
      .lean(),
  ]);

  const eligibleTrips = await Promise.all(
    personTrips.map(async (t) => {
      const fin = await getTripRemainingPayable(t);
      return {
        _id: t._id,
        tripId: t.tripId,
        tripDate: t.tripDate,
        loadingLocation: t.loadingLocation,
        unloadingLocation: t.unloadingLocation,
        status: t.status,
        ...fin,
      };
    })
  );

  return sendSuccess(res, {
    message: 'Advance details fetched',
    data: {
      advance: serializeAdvance(advance),
      allocations: allocations.map((al) => ({
        ...al,
        allocatedAmount: toMoneyNumber(al.allocatedAmount),
      })),
      eligibleTrips: eligibleTrips.filter((t) => t.remainingPayable > 0),
    },
  });
});

export const updateAdvance = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { date, paymentMode, transactionReference, remarks } = req.body;

  const advance = await Advance.findById(id);
  if (!advance) throw new AppError('Advance record not found', 404);
  if (advance.trip) {
    const linkedTrip = await Trip.findById(advance.trip).lean();
    assertCanAccessTrip(linkedTrip, req.user);
  }
  if (advance.status === 'Reversed') {
    throw new AppError('Reversed advance entries cannot be edited.', 400);
  }

  const previousValues = {
    date: advance.date,
    paymentMode: advance.paymentMode,
    transactionReference: advance.transactionReference,
    remarks: advance.remarks,
  };

  advance.date = date;
  advance.paymentMode = paymentMode;
  advance.transactionReference = transactionReference;
  advance.remarks = remarks;
  await advance.save();

  await recordAuditLog({
    req,
    action: 'UPDATE_ADVANCE',
    module: 'Advances',
    recordId: advance.advanceId,
    previousValues,
    updatedValues: { date, paymentMode, transactionReference, remarks },
    remarks,
  });

  return sendSuccess(res, {
    message: `Advance ${advance.advanceId} updated with audit record`,
    data: serializeAdvance(advance.toObject()),
  });
});

export const allocateAdvanceToTrip = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { trip: tripId, allocatedAmount, allocationDate, remarks, authorizedException } = req.body;

  const allocationResult = await withOptionalTransaction(async (session) => {
    const advance = await Advance.findById(id).session(session);
    if (!advance) throw new AppError('Advance record not found', 404);
    if (advance.status !== 'Active') {
      throw new AppError('Cannot allocate from a reversed advance.', 400);
    }

    const available = toMoneyNumber(advance.unallocatedBalance);
    if (allocatedAmount > available) {
      throw new AppError(
        `Allocation amount (₹${allocatedAmount.toFixed(2)}) exceeds available unallocated balance (₹${available.toFixed(2)}).`,
        400
      );
    }

    const trip = await Trip.findById(tripId).session(session);
    assertCanAccessTrip(trip, req.user);
    if (String(trip.transportPerson) !== String(advance.transportPerson)) {
      throw new AppError('Target trip does not belong to the same Transport Person as this advance.', 400);
    }
    if (trip.status === 'Cancelled') {
      throw new AppError('Cannot allocate an advance to a Cancelled trip.', 400);
    }

    const { remainingPayable } = await getTripRemainingPayable(trip, session);
    if (allocatedAmount > remainingPayable) {
      if (!authorizedException || req.user.role !== 'Admin' || !remarks) {
        throw new AppError(
          `Allocation (₹${allocatedAmount.toFixed(2)}) exceeds trip remaining payable balance (₹${Math.max(0, remainingPayable).toFixed(2)}). Only an Admin can record an authorized exception with remarks.`,
          400
        );
      }
    }

    const year = dayjs(allocationDate).tz(IST).format('YYYY');
    const allocationId = await generateNextCode(
      AdvanceAllocation,
      'allocationId',
      `ALLOC-${year}-`,
      4
    );

    const [createdAlloc] = await AdvanceAllocation.create(
      [
        {
          allocationId,
          advance: advance._id,
          trip: trip._id,
          transportPerson: advance.transportPerson,
          allocatedAmount: toDecimal128(allocatedAmount),
          allocationDate,
          remarks: authorizedException ? `[AUTHORIZED EXCEPTION] ${remarks}` : remarks,
          createdBy: req.user._id,
        },
      ],
      { session }
    );

    const nextAllocated = sumPaise(advance.allocatedAmount, allocatedAmount);
    const nextUnallocated = diffPaise(advance.amount, nextAllocated);

    advance.allocatedAmount = toDecimal128(nextAllocated);
    advance.unallocatedBalance = toDecimal128(nextUnallocated);
    await advance.save({ session });

    await recordAuditLog({
      req,
      action: 'ALLOCATE_GENERAL_ADVANCE',
      module: 'Advances',
      recordId: advance.advanceId,
      previousValues: { unallocatedBalance: available },
      updatedValues: {
        allocationId,
        tripId: trip.tripId,
        allocatedAmount,
        unallocatedBalance: nextUnallocated,
      },
      remarks,
      session,
    });

    return { advance, createdAlloc, trip };
  });

  await ensureAndSyncTripInvoice(allocationResult.trip);

  return sendSuccess(res, {
    statusCode: 201,
    message: `Allocated ₹${allocatedAmount.toFixed(2)} to ${allocationResult.trip.tripId}`,
    data: {
      advance: serializeAdvance(allocationResult.advance.toObject()),
      allocation: {
        ...allocationResult.createdAlloc.toObject(),
        allocatedAmount: toMoneyNumber(allocationResult.createdAlloc.allocatedAmount),
      },
    },
  });
});

export const reverseAdvance = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;

  const { updated, affectedTripIds } = await withOptionalTransaction(async (session) => {
    const advance = await Advance.findById(id).session(session);
    if (!advance) throw new AppError('Advance record not found', 404);
    if (advance.status === 'Reversed') {
      throw new AppError('This advance is already reversed.', 400);
    }

    if (advance.trip) {
      const linkedTrip = await Trip.findById(advance.trip).session(session);
      assertCanAccessTrip(linkedTrip, req.user);
    }

    const activeAllocs = await AdvanceAllocation.find({
      advance: advance._id,
      isReversed: false,
    })
      .populate('trip', 'createdBy assignedAccountsUser')
      .session(session)
      .lean();

    for (const al of activeAllocs) {
      if (al.trip) {
        assertCanAccessTrip(al.trip, req.user);
      }
    }

    const tripIdsToSync = Array.from(
      new Set([
        ...(advance.trip ? [String(advance.trip)] : []),
        ...activeAllocs.map((al) => String(al.trip?._id || al.trip)).filter(Boolean),
      ])
    );

    const prevState = {
      status: advance.status,
      allocatedAmount: toMoneyNumber(advance.allocatedAmount),
      unallocatedBalance: toMoneyNumber(advance.unallocatedBalance),
    };

    await AdvanceAllocation.updateMany(
      { advance: advance._id, isReversed: false },
      { $set: { isReversed: true } },
      { session }
    );

    advance.status = 'Reversed';
    advance.allocatedAmount = toDecimal128(0);
    advance.unallocatedBalance = toDecimal128(0);
    advance.remarks = `${advance.remarks ? `${advance.remarks} | ` : ''}[REVERSED by ${req.user.name}: ${reason}]`;
    await advance.save({ session });

    await recordAuditLog({
      req,
      action: 'REVERSE_ADVANCE',
      module: 'Advances',
      recordId: advance.advanceId,
      previousValues: prevState,
      updatedValues: { status: 'Reversed' },
      remarks: reason,
      session,
    });

    return { updated: advance, affectedTripIds: tripIdsToSync };
  });

  await Promise.all(affectedTripIds.map((tid) => ensureAndSyncTripInvoice(tid)));

  return sendSuccess(res, {
    message: `Advance ${updated.advanceId} reversed with audit trail`,
    data: serializeAdvance(updated.toObject()),
  });
});
