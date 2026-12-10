import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import Payment from '../models/Payment.js';
import TransportPerson from '../models/TransportPerson.js';
import Trip from '../models/Trip.js';
import AdvanceAllocation from '../models/AdvanceAllocation.js';
import CompanySetting from '../models/CompanySetting.js';
import { withOptionalTransaction } from '../config/db.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { generateNextCode } from '../utils/idGenerator.js';
import { recordAuditLog } from '../services/auditService.js';
import { assertCanAccessTrip, getVisibleTripIds } from '../services/tripAccessService.js';
import { ensureAndSyncTripInvoice } from '../services/invoiceService.js';
import { diffPaise, sumPaise, toDecimal128, toMoneyNumber } from '../utils/money.js';

dayjs.extend(utc);
dayjs.extend(timezone);

const IST = 'Asia/Kolkata';

const serializePayment = (p) => ({
  ...p,
  amount: toMoneyNumber(p.amount),
});

export const listPayments = asyncHandler(async (req, res) => {
  const {
    search = '',
    transportPerson = '',
    trip = '',
    paymentMode = '',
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
    andConditions.push({ $or: [{ paymentId: regex }, { transactionReference: regex }, { remarks: regex }] });
  }
  const visibleTripIds = await getVisibleTripIds(req.user);
  if (visibleTripIds !== null) {
    andConditions.push({ trip: { $in: visibleTripIds } });
  }
  if (andConditions.length > 0) {
    query.$and = andConditions;
  }
  if (transportPerson) query.transportPerson = transportPerson;
  if (trip) query.trip = trip;
  if (paymentMode) query.paymentMode = paymentMode;
  if (status) query.status = status;

  if (startDate || endDate) {
    query.paymentDate = {};
    if (startDate) query.paymentDate.$gte = dayjs.tz(startDate, IST).startOf('day').toDate();
    if (endDate) query.paymentDate.$lte = dayjs.tz(endDate, IST).endOf('day').toDate();
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));

  const [payments, total, allCompleted] = await Promise.all([
    Payment.find(query)
      .populate('transportPerson', 'personId personName companyName mobile bankDetails')
      .populate('trip', 'tripId loadingLocation unloadingLocation finalApprovedFare status')
      .populate('createdBy', 'userId name role')
      .populate('reversedBy', 'userId name role')
      .sort({ paymentDate: -1, createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .lean(),
    Payment.countDocuments(query),
    Payment.find({ ...query, status: 'Completed' }).select('amount').lean(),
  ]);

  const totalCompletedAmount = allCompleted.reduce((acc, p) => sumPaise(acc, p.amount), 0);

  return sendSuccess(res, {
    message: 'Final payments fetched',
    data: payments.map((p) => ({
      ...serializePayment(p),
      trip: p.trip
        ? { ...p.trip, finalApprovedFare: toMoneyNumber(p.trip.finalApprovedFare) }
        : null,
    })),
    meta: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
      totalCompletedAmount,
    },
  });
});

export const createPayment = asyncHandler(async (req, res) => {
  const payload = req.body;

  const [person, trip, setting] = await Promise.all([
    TransportPerson.findById(payload.transportPerson),
    Trip.findById(payload.trip),
    CompanySetting.findOne().select('requireFareApprovalForPayment').lean(),
  ]);

  if (!person) throw new AppError('Transport Person not found.', 404);
  assertCanAccessTrip(trip, req.user);
  if (String(trip.transportPerson) !== String(person._id)) {
    throw new AppError('Selected Trip does not belong to this Transport Person.', 400);
  }
  if (trip.status === 'Cancelled') {
    throw new AppError('Cannot record a final payment against a Cancelled trip.', 400);
  }

  const requireApproval = setting?.requireFareApprovalForPayment ?? true;
  if (requireApproval && trip.fareApproval?.status !== 'Approved') {
    throw new AppError(
      `Trip ${trip.tripId} fare is currently ${trip.fareApproval?.status || 'Pending'}. Admin fare approval is required before recording final payments.`,
      400
    );
  }

  // Duplicate payment prevention
  if (payload.transactionReference) {
    const dupRef = await Payment.findOne({
      trip: trip._id,
      transactionReference: payload.transactionReference,
      status: 'Completed',
    }).lean();
    if (dupRef) {
      throw new AppError(
        `Duplicate payment reference "${payload.transactionReference}" already recorded (${dupRef.paymentId}).`,
        409
      );
    }
  }

  const recentIdentical = await Payment.findOne({
    trip: trip._id,
    amount: toDecimal128(payload.amount),
    paymentMode: payload.paymentMode,
    status: 'Completed',
    createdAt: { $gte: new Date(Date.now() - 60 * 1000) },
  }).lean();
  if (recentIdentical) {
    throw new AppError(
      `Duplicate submission blocked: an identical payment (${recentIdentical.paymentId}) was just recorded within the last minute.`,
      409
    );
  }

  const created = await withOptionalTransaction(async (session) => {
    const [allocs, pays] = await Promise.all([
      AdvanceAllocation.find({ trip: trip._id, isReversed: false })
        .session(session)
        .select('allocatedAmount')
        .lean(),
      Payment.find({ trip: trip._id, status: 'Completed' })
        .session(session)
        .select('amount')
        .lean(),
    ]);

    const approvedFare = toMoneyNumber(trip.finalApprovedFare);
    const allocated = allocs.reduce((acc, a) => sumPaise(acc, a.allocatedAmount), 0);
    const paid = pays.reduce((acc, p) => sumPaise(acc, p.amount), 0);
    const remaining = diffPaise(approvedFare, sumPaise(allocated, paid));

    if (payload.amount > remaining) {
      if (!payload.authorizedException || req.user.role !== 'Admin' || !payload.remarks) {
        throw new AppError(
          `Payment amount (₹${payload.amount.toFixed(2)}) exceeds trip remaining outstanding balance (₹${Math.max(0, remaining).toFixed(2)}).`,
          400
        );
      }
    }

    const year = dayjs(payload.paymentDate).tz(IST).format('YYYY');
    const paymentId = await generateNextCode(Payment, 'paymentId', `PAY-${year}-`, 4);

    const [doc] = await Payment.create(
      [
        {
          paymentId,
          paymentDate: payload.paymentDate,
          transportPerson: person._id,
          trip: trip._id,
          amount: toDecimal128(payload.amount),
          paymentMode: payload.paymentMode,
          transactionReference: payload.transactionReference,
          remarks: payload.authorizedException
            ? `[AUTHORIZED EXCEPTION] ${payload.remarks}`
            : payload.remarks,
          status: 'Completed',
          createdBy: req.user._id,
        },
      ],
      { session }
    );

    await recordAuditLog({
      req,
      action: 'CREATE_FINAL_PAYMENT',
      module: 'Payments',
      recordId: paymentId,
      updatedValues: {
        paymentId,
        tripId: trip.tripId,
        transportPerson: person.personId,
        amount: payload.amount,
        paymentMode: payload.paymentMode,
      },
      remarks: payload.remarks,
      session,
    });

    return doc;
  });

  await ensureAndSyncTripInvoice(trip);

  const populated = await Payment.findById(created._id)
    .populate('transportPerson', 'personId personName companyName mobile bankDetails')
    .populate('trip', 'tripId loadingLocation unloadingLocation finalApprovedFare status')
    .lean();

  return sendSuccess(res, {
    statusCode: 201,
    message: `Final Payment ${created.paymentId} recorded successfully`,
    data: serializePayment(populated),
  });
});

export const reversePayment = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;

  const updated = await withOptionalTransaction(async (session) => {
    const payment = await Payment.findById(id).session(session);
    if (!payment) throw new AppError('Payment record not found.', 404);

    const trip = await Trip.findById(payment.trip).session(session);
    assertCanAccessTrip(trip, req.user);

    if (payment.status === 'Reversed') {
      throw new AppError('This payment has already been reversed.', 400);
    }

    const prevValues = {
      status: payment.status,
      amount: toMoneyNumber(payment.amount),
    };

    payment.status = 'Reversed';
    payment.reversedBy = req.user._id;
    payment.reversedAt = new Date();
    payment.reversalReason = reason;
    await payment.save({ session });

    await recordAuditLog({
      req,
      action: 'REVERSE_FINAL_PAYMENT',
      module: 'Payments',
      recordId: payment.paymentId,
      previousValues: prevValues,
      updatedValues: { status: 'Reversed', reversalReason: reason },
      remarks: reason,
      session,
    });

    return payment;
  });

  await ensureAndSyncTripInvoice(updated.trip);

  return sendSuccess(res, {
    message: `Payment ${updated.paymentId} reversed while preserving audit history`,
    data: serializePayment(updated.toObject()),
  });
});
