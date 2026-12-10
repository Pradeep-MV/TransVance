import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';
import Vehicle from '../models/Vehicle.js';
import TransportPerson from '../models/TransportPerson.js';
import Trip from '../models/Trip.js';
import CompanySetting from '../models/CompanySetting.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import { generateNextCode } from '../utils/idGenerator.js';
import { recordAuditLog } from '../services/auditService.js';
import { toMoneyNumber } from '../utils/money.js';

dayjs.extend(utc);
dayjs.extend(timezone);

const IST = 'Asia/Kolkata';

const EXPIRY_FIELDS = [
  { key: 'insuranceExpiry', label: 'Insurance' },
  { key: 'fitnessExpiry', label: 'Fitness Certificate' },
  { key: 'permitExpiry', label: 'Permit' },
  { key: 'pucExpiry', label: 'PUC' },
];

export const evaluateVehicleExpiries = (vehicle, alertDays = 30) => {
  const today = dayjs().tz(IST).startOf('day');
  const expired = [];
  const expiringSoon = [];

  for (const field of EXPIRY_FIELDS) {
    const dt = vehicle[field.key];
    if (!dt) continue;
    const exp = dayjs(dt).tz(IST).startOf('day');
    const daysLeft = exp.diff(today, 'day');
    if (daysLeft < 0) {
      expired.push({
        document: field.label,
        field: field.key,
        expiryDate: dt,
        daysOverdue: Math.abs(daysLeft),
      });
    } else if (daysLeft <= alertDays) {
      expiringSoon.push({
        document: field.label,
        field: field.key,
        expiryDate: dt,
        daysLeft,
      });
    }
  }

  return {
    expired,
    expiringSoon,
    hasAlert: expired.length > 0 || expiringSoon.length > 0,
    alertCount: expired.length + expiringSoon.length,
  };
};

export const listVehicles = asyncHandler(async (req, res) => {
  const {
    search = '',
    transportPerson = '',
    status = '',
    expiryFilter = 'all',
    all = 'false',
    page = 1,
    limit = 10,
  } = req.query;

  const query = {};
  if (search) {
    const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    query.$or = [
      { vehicleNumber: regex },
      { vehicleId: regex },
      { vehicleType: regex },
      { makeModel: regex },
    ];
  }
  if (transportPerson) query.transportPerson = transportPerson;
  if (status) query.status = status;

  if (all === 'true') {
    const items = await Vehicle.find(query)
      .populate('transportPerson', 'personId personName status')
      .sort({ vehicleNumber: 1 })
      .select('vehicleId vehicleNumber vehicleType vehicleCapacity capacityUnit transportPerson status')
      .lean();
    return sendSuccess(res, { message: 'Vehicles fetched', data: items });
  }

  const setting = await CompanySetting.findOne().select('expiryAlertDays').lean();
  const alertDays = setting?.expiryAlertDays || 30;

  const allMatching = await Vehicle.find(query)
    .populate('transportPerson', 'personId personName companyName mobile status')
    .sort({ createdAt: -1 })
    .lean();

  const withAlerts = allMatching.map((v) => ({
    ...v,
    expiryAlerts: evaluateVehicleExpiries(v, alertDays),
  }));

  const filtered = withAlerts.filter((v) => {
    if (expiryFilter === 'alerts') return v.expiryAlerts.hasAlert;
    if (expiryFilter === 'expired') return v.expiryAlerts.expired.length > 0;
    if (expiryFilter === 'expiring_soon') return v.expiryAlerts.expiringSoon.length > 0;
    return true;
  });

  const total = filtered.length;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
  const paginated = filtered.slice((pageNum - 1) * limitNum, pageNum * limitNum);

  const summaryAlerts = {
    expiredCount: withAlerts.filter((v) => v.expiryAlerts.expired.length > 0).length,
    expiringSoonCount: withAlerts.filter((v) => v.expiryAlerts.expiringSoon.length > 0).length,
    alertWindowDays: alertDays,
  };

  return sendSuccess(res, {
    message: 'Vehicles fetched',
    data: paginated,
    meta: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
      summaryAlerts,
    },
  });
});

export const createVehicle = asyncHandler(async (req, res) => {
  const payload = req.body;

  const person = await TransportPerson.findById(payload.transportPerson);
  if (!person) {
    throw new AppError('Selected Transport Person does not exist.', 404);
  }
  if (person.status !== 'Active' && payload.status === 'Active') {
    throw new AppError(
      `Cannot register an active vehicle under inactive Transport Person ${person.personId}.`,
      400
    );
  }

  const normalizedReg = payload.vehicleNumber.replace(/\s+/g, '-').toUpperCase();
  const duplicate = await Vehicle.findOne({ vehicleNumber: normalizedReg }).lean();
  if (duplicate) {
    throw new AppError(`Vehicle ${normalizedReg} already exists (${duplicate.vehicleId}).`, 409);
  }

  const vehicleId = await generateNextCode(Vehicle, 'vehicleId', 'VEH-', 4);
  const created = await Vehicle.create({
    ...payload,
    vehicleNumber: normalizedReg,
    vehicleId,
    createdBy: req.user._id,
  });

  const populated = await Vehicle.findById(created._id)
    .populate('transportPerson', 'personId personName companyName mobile status')
    .lean();

  await recordAuditLog({
    req,
    action: 'CREATE_VEHICLE',
    module: 'Vehicles',
    recordId: created.vehicleId,
    updatedValues: {
      vehicleId: created.vehicleId,
      vehicleNumber: created.vehicleNumber,
      transportPerson: person.personId,
      status: created.status,
    },
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: `Vehicle ${created.vehicleNumber} (${created.vehicleId}) added successfully`,
    data: populated,
  });
});

export const getVehicleById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const setting = await CompanySetting.findOne().select('expiryAlertDays').lean();
  const alertDays = setting?.expiryAlertDays || 30;

  const vehicle = await Vehicle.findById(id)
    .populate('transportPerson', 'personId personName companyName mobile city status')
    .lean();

  if (!vehicle) {
    throw new AppError('Vehicle not found', 404);
  }

  const trips = await Trip.find({ vehicle: id })
    .populate('transportPerson', 'personId personName')
    .sort({ tripDate: -1 })
    .lean();

  return sendSuccess(res, {
    message: 'Vehicle details fetched',
    data: {
      vehicle: {
        ...vehicle,
        expiryAlerts: evaluateVehicleExpiries(vehicle, alertDays),
      },
      trips: trips.map((t) => ({
        ...t,
        finalApprovedFare: toMoneyNumber(t.finalApprovedFare),
      })),
    },
  });
});

export const updateVehicle = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const payload = req.body;

  const vehicle = await Vehicle.findById(id);
  if (!vehicle) {
    throw new AppError('Vehicle not found', 404);
  }

  const person = await TransportPerson.findById(payload.transportPerson);
  if (!person) {
    throw new AppError('Selected Transport Person does not exist.', 404);
  }

  const normalizedReg = payload.vehicleNumber.replace(/\s+/g, '-').toUpperCase();
  const duplicate = await Vehicle.findOne({
    vehicleNumber: normalizedReg,
    _id: { $ne: id },
  }).lean();
  if (duplicate) {
    throw new AppError(`Vehicle ${normalizedReg} is already registered (${duplicate.vehicleId}).`, 409);
  }

  const previousValues = {
    vehicleNumber: vehicle.vehicleNumber,
    transportPerson: String(vehicle.transportPerson),
    vehicleType: vehicle.vehicleType,
    status: vehicle.status,
  };

  Object.assign(vehicle, payload, { vehicleNumber: normalizedReg });
  await vehicle.save();

  await recordAuditLog({
    req,
    action: 'UPDATE_VEHICLE',
    module: 'Vehicles',
    recordId: vehicle.vehicleId,
    previousValues,
    updatedValues: {
      vehicleNumber: vehicle.vehicleNumber,
      transportPerson: person.personId,
      vehicleType: vehicle.vehicleType,
      status: vehicle.status,
    },
  });

  const populated = await Vehicle.findById(vehicle._id)
    .populate('transportPerson', 'personId personName companyName mobile status')
    .lean();

  return sendSuccess(res, {
    message: `Vehicle ${vehicle.vehicleNumber} updated successfully`,
    data: populated,
  });
});

export const toggleVehicleStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;

  const vehicle = await Vehicle.findById(id);
  if (!vehicle) {
    throw new AppError('Vehicle not found', 404);
  }

  const prevStatus = vehicle.status;
  vehicle.status = status;
  await vehicle.save();

  await recordAuditLog({
    req,
    action: 'UPDATE_VEHICLE_STATUS',
    module: 'Vehicles',
    recordId: vehicle.vehicleId,
    previousValues: { status: prevStatus },
    updatedValues: { status },
  });

  return sendSuccess(res, {
    message: `Vehicle ${vehicle.vehicleNumber} status changed to ${status}`,
    data: vehicle,
  });
});
