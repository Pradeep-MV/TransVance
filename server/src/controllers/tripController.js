import path from 'node:path';
import fs from 'node:fs';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import Trip from '../models/Trip.js';
import User from '../models/User.js';
import TripInvoice from '../models/TripInvoice.js';
import TransportPerson from '../models/TransportPerson.js';
import Vehicle from '../models/Vehicle.js';
import TripStatusHistory from '../models/TripStatusHistory.js';
import Advance from '../models/Advance.js';
import AdvanceAllocation from '../models/AdvanceAllocation.js';
import Payment from '../models/Payment.js';
import AuditLog from '../models/AuditLog.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { generateNextCode } from '../utils/idGenerator.js';
import { recordAuditLog } from '../services/auditService.js';
import {
  assertCanAccessTrip,
  buildTripScopeFilter,
  resolveAccountsAssignee,
} from '../services/tripAccessService.js';
import { ensureAndSyncTripInvoice } from '../services/invoiceService.js';
import { diffPaise, sumPaise, toDecimal128, toMoneyNumber } from '../utils/money.js';
import { TRIP_UPLOAD_DIR } from '../middleware/upload.js';

dayjs.extend(utc);
dayjs.extend(timezone);

const IST = 'Asia/Kolkata';

const computeFinalFare = (negotiatedFare, additionalCharges, deductions) => {
  const gross = sumPaise(negotiatedFare, additionalCharges);
  const net = diffPaise(gross, deductions);
  if (net < 0) {
    throw new AppError(
      'Final Approved Fare cannot be negative (Deductions exceed Negotiated Fare + Additional Charges).',
      400
    );
  }
  return net;
};

const validatePersonAndVehicleForTrip = async (transportPersonId, vehicleId, requireActive = true) => {
  const [person, vehicle] = await Promise.all([
    TransportPerson.findById(transportPersonId),
    Vehicle.findById(vehicleId),
  ]);

  if (!person) {
    throw new AppError('Selected Transport Person does not exist.', 404);
  }
  if (!vehicle) {
    throw new AppError('Selected Vehicle does not exist.', 404);
  }
  if (String(vehicle.transportPerson) !== String(person._id)) {
    throw new AppError(
      `Vehicle ${vehicle.vehicleNumber} belongs to another Transport Person and cannot be assigned to ${person.personName}.`,
      400
    );
  }
  if (requireActive) {
    if (person.status !== 'Active') {
      throw new AppError(
        `Inactive Transport Person (${person.personId} - ${person.personName}) cannot be assigned to new trips.`,
        400
      );
    }
    if (vehicle.status !== 'Active') {
      throw new AppError(
        `Vehicle ${vehicle.vehicleNumber} is currently ${vehicle.status} and cannot be assigned to new trips.`,
        400
      );
    }
  }

  return { person, vehicle };
};

const serializeTrip = (t, extras = {}) => ({
  ...t,
  negotiatedFare: toMoneyNumber(t.negotiatedFare),
  additionalCharges: toMoneyNumber(t.additionalCharges),
  deductions: toMoneyNumber(t.deductions),
  finalApprovedFare: toMoneyNumber(t.finalApprovedFare),
  fareApproval: t.fareApproval
    ? {
        ...t.fareApproval,
        proposedFare: toMoneyNumber(t.fareApproval.proposedFare),
        approvedFare: toMoneyNumber(t.fareApproval.approvedFare),
      }
    : { status: 'Pending', proposedFare: 0, approvedFare: 0, remarks: '' },
  ...extras,
});

export const listAccountsAssignees = asyncHandler(async (_req, res) => {
  const users = await User.find({ role: 'Accounts', isActive: true })
    .select('userId name email role')
    .sort({ name: 1 })
    .lean();

  return sendSuccess(res, {
    message: 'Active Accounts assignees fetched',
    data: users,
  });
});

export const listTrips = asyncHandler(async (req, res) => {
  const {
    search = '',
    startDate = '',
    endDate = '',
    transportPerson = '',
    vehicle = '',
    status = '',
    fareStatus = '',
    page = 1,
    limit = 10,
  } = req.query;

  const query = { ...buildTripScopeFilter(req.user) };
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [
      { tripId: regex },
      { loadingLocation: regex },
      { unloadingLocation: regex },
      { goodsDescription: regex },
      { referenceNumber: regex },
      { driverName: regex },
    ];
  }
  if (transportPerson) query.transportPerson = transportPerson;
  if (vehicle) query.vehicle = vehicle;
  if (status) query.status = status;
  if (fareStatus) query['fareApproval.status'] = fareStatus;

  if (startDate || endDate) {
    query.tripDate = {};
    if (startDate) query.tripDate.$gte = dayjs.tz(startDate, IST).startOf('day').toDate();
    if (endDate) query.tripDate.$lte = dayjs.tz(endDate, IST).endOf('day').toDate();
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));

  const [trips, total] = await Promise.all([
    Trip.find(query)
      .populate('transportPerson', 'personId personName companyName mobile status')
      .populate('vehicle', 'vehicleId vehicleNumber vehicleType vehicleCapacity capacityUnit status')
      .populate('fareApproval.approvedBy', 'userId name role')
      .populate('createdBy', 'userId name email role')
      .populate('assignedAccountsUser', 'userId name email role')
      .sort({ tripDate: -1, createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .lean(),
    Trip.countDocuments(query),
  ]);

  const tripIds = trips.map((t) => t._id);
  const [allocations, payments, invoices] = await Promise.all([
    AdvanceAllocation.find({ trip: { $in: tripIds }, isReversed: false })
      .select('trip allocatedAmount')
      .lean(),
    Payment.find({ trip: { $in: tripIds }, status: 'Completed' })
      .select('trip amount')
      .lean(),
    TripInvoice.find({ trip: { $in: tripIds } })
      .select('trip invoiceNumber paymentStatus')
      .lean(),
  ]);

  const invoiceMap = new Map(invoices.map((inv) => [String(inv.trip), inv]));

  const allocMap = new Map();
  for (const a of allocations) {
    const k = String(a.trip);
    allocMap.set(k, sumPaise(allocMap.get(k) || 0, a.allocatedAmount));
  }

  const payMap = new Map();
  for (const p of payments) {
    const k = String(p.trip);
    payMap.set(k, sumPaise(payMap.get(k) || 0, p.amount));
  }

  const serialized = trips.map((t) => {
    const k = String(t._id);
    const fare = toMoneyNumber(t.finalApprovedFare);
    const allocatedAdvances = allocMap.get(k) || 0;
    const finalPayments = payMap.get(k) || 0;
    const outstanding = t.status === 'Cancelled' ? 0 : diffPaise(fare, sumPaise(allocatedAdvances, finalPayments));
    const inv = invoiceMap.get(k) || null;
    return serializeTrip(t, {
      allocatedAdvances,
      finalPayments,
      outstanding,
      invoice: inv
        ? { _id: inv._id, invoiceNumber: inv.invoiceNumber, paymentStatus: inv.paymentStatus }
        : null,
    });
  });

  return sendSuccess(res, {
    message: 'Trips fetched',
    data: serialized,
    meta: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    },
  });
});

export const createTrip = asyncHandler(async (req, res) => {
  const payload = req.body;

  const { person, vehicle } = await validatePersonAndVehicleForTrip(
    payload.transportPerson,
    payload.vehicle,
    true
  );

  const computedFare = computeFinalFare(
    payload.negotiatedFare,
    payload.additionalCharges,
    payload.deductions
  );

  const assignedAccountsUserId = await resolveAccountsAssignee({
    requestedAccountsUserId: payload.assignedAccountsUser,
    actorUser: req.user,
  });

  const year = dayjs(payload.tripDate).tz(IST).format('YYYY');
  const tripId = await generateNextCode(Trip, 'tripId', `TRP-${year}-`, 4);

  const created = await Trip.create({
    tripId,
    tripDate: payload.tripDate,
    transportPerson: person._id,
    vehicle: vehicle._id,
    driverName: payload.driverName,
    driverMobile: payload.driverMobile,
    goodsDescription: payload.goodsDescription,
    referenceNumber: payload.referenceNumber,
    loadingLocation: payload.loadingLocation,
    unloadingLocation: payload.unloadingLocation,
    dropPoints: payload.dropPoints?.length
      ? payload.dropPoints
      : [{ address: payload.unloadingLocation, coords: payload.routeInfo?.destinationCoords || { lat: null, lng: null } }],
    routeInfo: {
      originAddress: payload.routeInfo?.originAddress || payload.loadingLocation,
      destinationAddress: payload.routeInfo?.destinationAddress || payload.unloadingLocation,
      originCoords: {
        lat: payload.routeInfo?.originCoords?.lat ?? null,
        lng: payload.routeInfo?.originCoords?.lng ?? null,
      },
      destinationCoords: {
        lat: payload.routeInfo?.destinationCoords?.lat ?? null,
        lng: payload.routeInfo?.destinationCoords?.lng ?? null,
      },
      waypoints: payload.routeInfo?.waypoints || [],
      estimatedDistanceKm: payload.routeInfo?.estimatedDistanceKm ?? payload.estimatedDistanceKm ?? null,
      estimatedDurationText: payload.routeInfo?.estimatedDurationText || payload.estimatedDurationText || '',
      estimatedDurationMinutes: payload.routeInfo?.estimatedDurationMinutes ?? null,
      encodedPolyline: payload.routeInfo?.encodedPolyline || '',
      source: payload.routeInfo?.source || '',
      calculatedAt:
        payload.routeInfo?.calculatedAt ||
        (payload.routeInfo?.estimatedDistanceKm || payload.estimatedDistanceKm ? new Date() : null),
    },
    loadingDate: payload.loadingDate,
    expectedDeliveryDate: payload.expectedDeliveryDate,
    actualDeliveryDate: payload.actualDeliveryDate,
    actualTravelledDistanceKm: payload.actualTravelledDistanceKm,
    negotiatedFare: toDecimal128(payload.negotiatedFare),
    additionalCharges: toDecimal128(payload.additionalCharges),
    deductions: toDecimal128(payload.deductions),
    finalApprovedFare: toDecimal128(payload.status === 'Cancelled' ? 0 : computedFare),
    fareApproval: {
      status: 'Pending',
      proposedFare: toDecimal128(computedFare),
      approvedFare: toDecimal128(0),
      approvedBy: null,
      approvedAt: null,
      remarks: 'Proposed manual negotiated fare awaiting Admin approval',
    },
    status: payload.status || 'Draft',
    remarks: payload.remarks,
    createdBy: req.user._id,
    assignedAccountsUser: assignedAccountsUserId,
  });

  const [invoice] = await Promise.all([
    ensureAndSyncTripInvoice(created),
    TripStatusHistory.create({
      trip: created._id,
      previousStatus: null,
      newStatus: created.status,
      changedBy: req.user._id,
      remarks: 'Trip created',
    }),
    recordAuditLog({
      req,
      action: 'CREATE_TRIP',
      module: 'Trips',
      recordId: created.tripId,
      updatedValues: {
        tripId: created.tripId,
        transportPerson: person.personId,
        vehicle: vehicle.vehicleNumber,
        negotiatedFare: payload.negotiatedFare,
        proposedFare: computedFare,
        status: created.status,
        assignedAccountsUser: String(assignedAccountsUserId),
      },
    }),
  ]);

  const populated = await Trip.findById(created._id)
    .populate('transportPerson', 'personId personName companyName mobile')
    .populate('vehicle', 'vehicleId vehicleNumber vehicleType')
    .populate('createdBy', 'userId name email role')
    .populate('assignedAccountsUser', 'userId name email role')
    .lean();

  return sendSuccess(res, {
    statusCode: 201,
    message: `Trip ${created.tripId} created successfully`,
    data: serializeTrip(populated, {
      invoice: invoice
        ? { _id: invoice._id, invoiceNumber: invoice.invoiceNumber, paymentStatus: invoice.paymentStatus }
        : null,
    }),
  });
});

export const getTripById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const trip = await Trip.findById(id)
    .populate('transportPerson', 'personId personName companyName mobile city state bankDetails')
    .populate('vehicle', 'vehicleId vehicleNumber vehicleType vehicleCapacity capacityUnit makeModel')
    .populate('fareApproval.approvedBy', 'userId name role')
    .populate('createdBy', 'userId name email role')
    .populate('assignedAccountsUser', 'userId name email role')
    .lean();

  assertCanAccessTrip(trip, req.user);

  const [invoice, statusHistory, allocations, payments, auditLogs] = await Promise.all([
    ensureAndSyncTripInvoice(trip),
    TripStatusHistory.find({ trip: id })
      .populate('changedBy', 'userId name role')
      .sort({ changedAt: -1 })
      .lean(),
    AdvanceAllocation.find({ trip: id, isReversed: false })
      .populate('advance', 'advanceId advanceType date paymentMode')
      .sort({ allocationDate: -1 })
      .lean(),
    Payment.find({ trip: id })
      .populate('createdBy', 'userId name')
      .sort({ paymentDate: -1 })
      .lean(),
    AuditLog.find({ module: 'Trips', recordId: trip.tripId })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean(),
  ]);

  const approvedFare = toMoneyNumber(trip.finalApprovedFare);
  const allocatedAdvances = allocations.reduce(
    (acc, a) => sumPaise(acc, a.allocatedAmount),
    0
  );
  const finalPayments = payments
    .filter((p) => p.status === 'Completed')
    .reduce((acc, p) => sumPaise(acc, p.amount), 0);
  const settledTotal = sumPaise(allocatedAdvances, finalPayments);
  const outstanding = trip.status === 'Cancelled' ? 0 : diffPaise(approvedFare, settledTotal);

  let settlementStatus = 'Pending';
  if (outstanding < 0) settlementStatus = 'Overpaid';
  else if (approvedFare > 0 && outstanding === 0) settlementStatus = 'Fully Paid';
  else if (settledTotal > 0 && outstanding > 0) settlementStatus = 'Partially Paid';

  return sendSuccess(res, {
    message: 'Trip details fetched',
    data: {
      trip: serializeTrip(trip, {
        invoice: invoice
          ? {
              _id: invoice._id,
              invoiceNumber: invoice.invoiceNumber,
              invoiceDate: invoice.invoiceDate,
              paymentStatus: invoice.paymentStatus,
            }
          : null,
      }),
      invoice: invoice
        ? {
            _id: invoice._id,
            invoiceNumber: invoice.invoiceNumber,
            invoiceDate: invoice.invoiceDate,
            paymentStatus: invoice.paymentStatus,
          }
        : null,
      financialSummary: {
        negotiatedFare: toMoneyNumber(trip.negotiatedFare),
        additionalCharges: toMoneyNumber(trip.additionalCharges),
        deductions: toMoneyNumber(trip.deductions),
        finalApprovedFare: approvedFare,
        allocatedAdvances,
        finalPayments,
        outstanding,
        settlementStatus,
      },
      statusHistory,
      allocations: allocations.map((a) => ({
        ...a,
        allocatedAmount: toMoneyNumber(a.allocatedAmount),
      })),
      payments: payments.map((p) => ({
        ...p,
        amount: toMoneyNumber(p.amount),
      })),
      auditLogs,
    },
  });
});

export const updateTrip = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const payload = req.body;

  const trip = await Trip.findById(id);
  assertCanAccessTrip(trip, req.user);

  const changingAssignment =
    String(trip.transportPerson) !== String(payload.transportPerson) ||
    String(trip.vehicle) !== String(payload.vehicle);

  const { person, vehicle } = await validatePersonAndVehicleForTrip(
    payload.transportPerson,
    payload.vehicle,
    changingAssignment
  );

  const prevNeg = toMoneyNumber(trip.negotiatedFare);
  const prevAdd = toMoneyNumber(trip.additionalCharges);
  const prevDed = toMoneyNumber(trip.deductions);

  const fareChanged =
    prevNeg !== payload.negotiatedFare ||
    prevAdd !== payload.additionalCharges ||
    prevDed !== payload.deductions;

  if (trip.fareApproval?.status === 'Approved' && fareChanged) {
    if (req.user.role !== 'Admin') {
      throw new AppError(
        'Cannot modify an already approved fare. Only an Admin can revise an approved fare with an audit record.',
        403
      );
    }
    if (!payload.fareChangeRemarks && !payload.remarks) {
      throw new AppError('Please provide remarks explaining the approved fare revision.', 400);
    }
  }

  const computedFare = computeFinalFare(
    payload.negotiatedFare,
    payload.additionalCharges,
    payload.deductions
  );

  const previousValues = {
    transportPerson: String(trip.transportPerson),
    vehicle: String(trip.vehicle),
    negotiatedFare: prevNeg,
    additionalCharges: prevAdd,
    deductions: prevDed,
    finalApprovedFare: toMoneyNumber(trip.finalApprovedFare),
    status: trip.status,
  };

  trip.tripDate = payload.tripDate;
  trip.transportPerson = person._id;
  trip.vehicle = vehicle._id;
  trip.driverName = payload.driverName;
  trip.driverMobile = payload.driverMobile;
  trip.goodsDescription = payload.goodsDescription;
  trip.referenceNumber = payload.referenceNumber;
  trip.loadingLocation = payload.loadingLocation;
  trip.unloadingLocation = payload.unloadingLocation;
  trip.dropPoints = payload.dropPoints?.length
    ? payload.dropPoints
    : [{ address: payload.unloadingLocation, coords: payload.routeInfo?.destinationCoords || { lat: null, lng: null } }];
  const existingRoute = trip.routeInfo?.toObject ? trip.routeInfo.toObject() : trip.routeInfo || {};
  trip.routeInfo = {
    ...existingRoute,
    originAddress: payload.routeInfo?.originAddress || payload.loadingLocation,
    destinationAddress: payload.routeInfo?.destinationAddress || payload.unloadingLocation,
    originCoords: payload.routeInfo?.originCoords
      ? {
          lat: payload.routeInfo.originCoords.lat ?? null,
          lng: payload.routeInfo.originCoords.lng ?? null,
        }
      : existingRoute.originCoords || { lat: null, lng: null },
    destinationCoords: payload.routeInfo?.destinationCoords
      ? {
          lat: payload.routeInfo.destinationCoords.lat ?? null,
          lng: payload.routeInfo.destinationCoords.lng ?? null,
        }
      : existingRoute.destinationCoords || { lat: null, lng: null },
    waypoints: payload.routeInfo?.waypoints ?? existingRoute.waypoints ?? [],
    estimatedDistanceKm: payload.routeInfo?.estimatedDistanceKm ?? payload.estimatedDistanceKm ?? null,
    estimatedDurationText: payload.routeInfo?.estimatedDurationText || payload.estimatedDurationText || '',
    estimatedDurationMinutes:
      payload.routeInfo?.estimatedDurationMinutes ?? existingRoute.estimatedDurationMinutes ?? null,
    encodedPolyline: payload.routeInfo?.encodedPolyline ?? existingRoute.encodedPolyline ?? '',
    source: payload.routeInfo?.source || existingRoute.source || '',
    calculatedAt:
      payload.routeInfo?.calculatedAt ||
      existingRoute.calculatedAt ||
      (payload.estimatedDistanceKm ? new Date() : null),
  };
  trip.loadingDate = payload.loadingDate;
  trip.expectedDeliveryDate = payload.expectedDeliveryDate;
  trip.actualDeliveryDate = payload.actualDeliveryDate;
  trip.actualTravelledDistanceKm = payload.actualTravelledDistanceKm;
  trip.negotiatedFare = toDecimal128(payload.negotiatedFare);
  trip.additionalCharges = toDecimal128(payload.additionalCharges);
  trip.deductions = toDecimal128(payload.deductions);
  trip.finalApprovedFare = toDecimal128(trip.status === 'Cancelled' ? 0 : computedFare);
  trip.remarks = payload.remarks;

  if (fareChanged) {
    trip.fareApproval.proposedFare = toDecimal128(computedFare);
    if (trip.fareApproval.status === 'Approved') {
      trip.fareApproval.approvedFare = toDecimal128(computedFare);
      trip.fareApproval.approvedBy = req.user._id;
      trip.fareApproval.approvedAt = new Date();
      trip.fareApproval.remarks =
        payload.fareChangeRemarks || payload.remarks || 'Approved fare revised by Admin';
    } else if (trip.fareApproval.status === 'Rejected') {
      trip.fareApproval.status = 'Pending';
    }
  }

  await trip.save();
  await ensureAndSyncTripInvoice(trip);

  await recordAuditLog({
    req,
    action: fareChanged && trip.fareApproval?.status === 'Approved' ? 'UPDATE_APPROVED_FARE' : 'UPDATE_TRIP',
    module: 'Trips',
    recordId: trip.tripId,
    previousValues,
    updatedValues: {
      transportPerson: person.personId,
      vehicle: vehicle.vehicleNumber,
      negotiatedFare: payload.negotiatedFare,
      additionalCharges: payload.additionalCharges,
      deductions: payload.deductions,
      finalApprovedFare: computedFare,
    },
    remarks: payload.fareChangeRemarks || payload.remarks || '',
  });

  const populated = await Trip.findById(trip._id)
    .populate('transportPerson', 'personId personName companyName mobile')
    .populate('vehicle', 'vehicleId vehicleNumber vehicleType')
    .populate('createdBy', 'userId name email role')
    .populate('assignedAccountsUser', 'userId name email role')
    .lean();

  return sendSuccess(res, {
    message: `Trip ${trip.tripId} updated successfully`,
    data: serializeTrip(populated),
  });
});

export const updateTripStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status, actualDeliveryDate, actualTravelledDistanceKm, remarks } = req.body;

  const trip = await Trip.findById(id);
  assertCanAccessTrip(trip, req.user);

  const prevStatus = trip.status;
  if (prevStatus === 'Cancelled' && status !== 'Cancelled') {
    throw new AppError('Cancelled trips cannot be reopened. Please create a new trip.', 400);
  }

  trip.status = status;
  if (actualDeliveryDate) {
    trip.actualDeliveryDate = actualDeliveryDate;
  } else if (status === 'Delivered' && !trip.actualDeliveryDate) {
    trip.actualDeliveryDate = new Date();
  }
  if (actualTravelledDistanceKm !== null && actualTravelledDistanceKm !== undefined) {
    trip.actualTravelledDistanceKm = actualTravelledDistanceKm;
  }

  await trip.save();
  await ensureAndSyncTripInvoice(trip);

  await Promise.all([
    TripStatusHistory.create({
      trip: trip._id,
      previousStatus: prevStatus,
      newStatus: status,
      changedBy: req.user._id,
      remarks: remarks || `Status updated from ${prevStatus} to ${status}`,
    }),
    recordAuditLog({
      req,
      action: 'UPDATE_TRIP_STATUS',
      module: 'Trips',
      recordId: trip.tripId,
      previousValues: { status: prevStatus },
      updatedValues: { status },
      remarks,
    }),
  ]);

  return sendSuccess(res, {
    message: `Trip ${trip.tripId} status updated to ${status}`,
    data: serializeTrip(trip.toObject()),
  });
});

export const approveTripFare = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { action, negotiatedFare, additionalCharges, deductions, remarks } = req.body;

  const trip = await Trip.findById(id);
  if (!trip) {
    throw new AppError('Trip not found', 404);
  }
  if (trip.status === 'Cancelled') {
    throw new AppError('Cannot approve or reject fare for a cancelled trip.', 400);
  }

  const prevState = {
    fareApprovalStatus: trip.fareApproval?.status,
    negotiatedFare: toMoneyNumber(trip.negotiatedFare),
    additionalCharges: toMoneyNumber(trip.additionalCharges),
    deductions: toMoneyNumber(trip.deductions),
    finalApprovedFare: toMoneyNumber(trip.finalApprovedFare),
  };

  const nextNeg = negotiatedFare !== undefined ? negotiatedFare : prevState.negotiatedFare;
  const nextAdd = additionalCharges !== undefined ? additionalCharges : prevState.additionalCharges;
  const nextDed = deductions !== undefined ? deductions : prevState.deductions;

  const finalFare = computeFinalFare(nextNeg, nextAdd, nextDed);

  trip.negotiatedFare = toDecimal128(nextNeg);
  trip.additionalCharges = toDecimal128(nextAdd);
  trip.deductions = toDecimal128(nextDed);
  trip.finalApprovedFare = toDecimal128(finalFare);
  trip.fareApproval = {
    status: action,
    proposedFare: toDecimal128(finalFare),
    approvedFare: toDecimal128(action === 'Approved' ? finalFare : 0),
    approvedBy: req.user._id,
    approvedAt: new Date(),
    remarks: remarks || `Fare ${action.toLowerCase()} by ${req.user.name}`,
  };

  await trip.save();
  await ensureAndSyncTripInvoice(trip);

  await recordAuditLog({
    req,
    action: action === 'Approved' ? 'APPROVE_TRIP_FARE' : 'REJECT_TRIP_FARE',
    module: 'Trips',
    recordId: trip.tripId,
    previousValues: prevState,
    updatedValues: {
      fareApprovalStatus: action,
      negotiatedFare: nextNeg,
      additionalCharges: nextAdd,
      deductions: nextDed,
      finalApprovedFare: finalFare,
    },
    remarks: remarks || '',
  });

  const populated = await Trip.findById(trip._id)
    .populate('transportPerson', 'personId personName companyName mobile')
    .populate('vehicle', 'vehicleId vehicleNumber vehicleType')
    .populate('fareApproval.approvedBy', 'userId name role')
    .lean();

  return sendSuccess(res, {
    message: `Trip ${trip.tripId} fare ${action.toLowerCase()} successfully`,
    data: serializeTrip(populated),
  });
});

export const uploadTripDocument = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!req.file) {
    throw new AppError('Please choose a supporting document file to upload.', 400);
  }

  const trip = await Trip.findById(id);
  try {
    assertCanAccessTrip(trip, req.user);
  } catch (err) {
    fs.unlink(req.file.path, () => {});
    throw err;
  }

  const docEntry = {
    documentName: req.body.documentName?.trim() || req.file.originalname,
    fileName: req.file.filename,
    mimeType: req.file.mimetype,
    size: req.file.size,
    uploadedAt: new Date(),
    uploadedBy: req.user._id,
  };

  trip.supportingDocuments.push(docEntry);
  await trip.save();

  await recordAuditLog({
    req,
    action: 'UPLOAD_TRIP_DOCUMENT',
    module: 'Trips',
    recordId: trip.tripId,
    updatedValues: { documentName: docEntry.documentName, size: docEntry.size },
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Supporting document uploaded successfully',
    data: trip.supportingDocuments,
  });
});

export const downloadTripDocument = asyncHandler(async (req, res) => {
  const { id, docId } = req.params;
  const trip = await Trip.findById(id)
    .select('tripId supportingDocuments createdBy assignedAccountsUser')
    .lean();
  assertCanAccessTrip(trip, req.user);

  const doc = (trip.supportingDocuments || []).find((d) => String(d._id) === String(docId));
  if (!doc) {
    throw new AppError('Document not found', 404);
  }

  const safeBaseName = path.basename(doc.fileName);
  const fullPath = path.join(TRIP_UPLOAD_DIR, safeBaseName);
  if (!fs.existsSync(fullPath)) {
    throw new AppError('File no longer exists on server storage', 404);
  }

  return res.download(fullPath, doc.documentName);
});

export const assignAccountsUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { assignedAccountsUser, remarks } = req.body;

  const trip = await Trip.findById(id).populate('assignedAccountsUser', 'userId name email');
  if (!trip) {
    throw new AppError('Trip not found', 404);
  }

  const targetUser = await User.findOne({
    _id: assignedAccountsUser,
    role: 'Accounts',
    isActive: true,
  }).lean();

  if (!targetUser) {
    throw new AppError('Selected Accounts user must be an active Accounts staff member.', 400);
  }

  const previousAssignee = trip.assignedAccountsUser
    ? {
        id: String(trip.assignedAccountsUser._id),
        userId: trip.assignedAccountsUser.userId,
        name: trip.assignedAccountsUser.name,
      }
    : null;

  trip.assignedAccountsUser = targetUser._id;
  await trip.save();
  await ensureAndSyncTripInvoice(trip);

  await recordAuditLog({
    req,
    action: 'REASSIGN_ACCOUNTS_USER',
    module: 'Trips',
    recordId: trip.tripId,
    previousValues: { assignedAccountsUser: previousAssignee },
    updatedValues: {
      assignedAccountsUser: {
        id: String(targetUser._id),
        userId: targetUser.userId,
        name: targetUser.name,
      },
    },
    remarks: remarks || `Reassigned Accounts owner to ${targetUser.name} (${targetUser.userId})`,
  });

  const populated = await Trip.findById(trip._id)
    .populate('transportPerson', 'personId personName companyName mobile')
    .populate('vehicle', 'vehicleId vehicleNumber vehicleType')
    .populate('createdBy', 'userId name email role')
    .populate('assignedAccountsUser', 'userId name email role')
    .lean();

  return sendSuccess(res, {
    message: `Trip ${trip.tripId} assigned to ${targetUser.name}`,
    data: serializeTrip(populated),
  });
});

export const deleteTrip = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const trip = await Trip.findById(id);
  assertCanAccessTrip(trip, req.user);

  const [allocCount, advCount, payCount] = await Promise.all([
    AdvanceAllocation.countDocuments({ trip: trip._id, isReversed: false }),
    Advance.countDocuments({ trip: trip._id, status: { $ne: 'Reversed' } }),
    Payment.countDocuments({ trip: trip._id, status: 'Completed' }),
  ]);

  if (allocCount > 0 || advCount > 0 || payCount > 0) {
    throw new AppError(
      'Cannot delete trip with recorded advances or payments. Cancel the trip instead to preserve financial history.',
      400
    );
  }

  const tripCode = trip.tripId;
  await Promise.all([
    Trip.deleteOne({ _id: trip._id }),
    TripInvoice.deleteOne({ trip: trip._id }),
    TripStatusHistory.deleteMany({ trip: trip._id }),
    recordAuditLog({
      req,
      action: 'DELETE_TRIP',
      module: 'Trips',
      recordId: tripCode,
      previousValues: {
        tripId: tripCode,
        status: trip.status,
        loadingLocation: trip.loadingLocation,
        unloadingLocation: trip.unloadingLocation,
      },
    }),
  ]);

  return sendSuccess(res, {
    message: `Trip ${tripCode} deleted successfully`,
    data: { deletedTripId: tripCode },
  });
});
