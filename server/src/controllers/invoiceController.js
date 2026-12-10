import Trip from '../models/Trip.js';
import TripInvoice from '../models/TripInvoice.js';
import { AppError, asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import {
  assertCanAccessTrip,
  buildTripScopeFilter,
  getVisibleTripIds,
} from '../services/tripAccessService.js';
import {
  buildInvoiceDetail,
  ensureAndSyncTripInvoice,
} from '../services/invoiceService.js';
import { recordAuditLog } from '../services/auditService.js';

export const listInvoices = asyncHandler(async (req, res) => {
  const {
    search = '',
    paymentStatus = '',
    startDate = '',
    endDate = '',
    page = 1,
    limit = 15,
  } = req.query;

  const tripScope = buildTripScopeFilter(req.user);
  const visibleTripIds = await getVisibleTripIds(req.user, tripScope);

  const query = {};
  if (visibleTripIds !== null) {
    query.trip = { $in: visibleTripIds };
  }

  if (paymentStatus) {
    query.paymentStatus = paymentStatus;
  }

  if (startDate || endDate) {
    query.invoiceDate = {};
    if (startDate) query.invoiceDate.$gte = new Date(startDate);
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      query.invoiceDate.$lte = end;
    }
  }

  if (search) {
    const safeRegex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const matchingTrips = await Trip.find({
      ...tripScope,
      $or: [
        { tripId: safeRegex },
        { loadingLocation: safeRegex },
        { unloadingLocation: safeRegex },
        { goodsDescription: safeRegex },
      ],
    })
      .select('_id')
      .lean();
    const tripIds = matchingTrips.map((t) => t._id);

    query.$or = [
      { invoiceNumber: safeRegex },
      ...(tripIds.length ? [{ trip: { $in: tripIds } }] : []),
    ];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 15));

  const [invoices, total] = await Promise.all([
    TripInvoice.find(query)
      .sort({ invoiceDate: -1, createdAt: -1 })
      .skip((pageNum - 1) * limitNum)
      .limit(limitNum)
      .lean(),
    TripInvoice.countDocuments(query),
  ]);

  const enriched = await Promise.all(invoices.map((inv) => buildInvoiceDetail(inv)));

  return sendSuccess(res, {
    message: 'Invoices retrieved',
    data: enriched.filter(Boolean),
    meta: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum) || 1,
    },
  });
});

export const getInvoiceById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  let invoice = await TripInvoice.findById(id).lean();
  if (!invoice) {
    throw new AppError('Invoice not found', 404);
  }

  const trip = await Trip.findById(invoice.trip).lean();
  assertCanAccessTrip(trip, req.user);

  await ensureAndSyncTripInvoice(trip);
  invoice = await TripInvoice.findById(id).lean();
  const detail = await buildInvoiceDetail(invoice);

  return sendSuccess(res, {
    message: 'Invoice retrieved',
    data: detail,
  });
});

export const getInvoiceByTripId = asyncHandler(async (req, res) => {
  const { tripId } = req.params;
  const trip = await Trip.findById(tripId).lean();
  assertCanAccessTrip(trip, req.user);

  const synced = await ensureAndSyncTripInvoice(trip);
  const invoice = await TripInvoice.findById(synced._id).lean();
  const detail = await buildInvoiceDetail(invoice);

  return sendSuccess(res, {
    message: 'Trip invoice retrieved',
    data: detail,
  });
});

export const authorizeInvoiceDownload = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const invoice = await TripInvoice.findById(id).lean();
  if (!invoice) {
    throw new AppError('Invoice not found', 404);
  }

  const trip = await Trip.findById(invoice.trip).lean();
  assertCanAccessTrip(trip, req.user);

  if (!['Admin', 'Accounts'].includes(req.user.role)) {
    throw new AppError('Only authorized Accounts or Admin users can download or print invoice PDFs.', 403);
  }

  await ensureAndSyncTripInvoice(trip);
  const refreshed = await TripInvoice.findById(id).lean();
  const detail = await buildInvoiceDetail(refreshed);

  await recordAuditLog({
    req,
    action: 'DOWNLOAD_INVOICE_PDF',
    module: 'Invoice',
    recordId: refreshed.invoiceNumber,
    updatedValues: {
      tripId: trip.tripId,
      paymentStatus: detail.paymentStatus,
    },
  });

  return sendSuccess(res, {
    message: 'Invoice authorized for PDF download',
    data: detail,
  });
});

export const syncAllInvoices = asyncHandler(async (_req, res) => {
  const trips = await Trip.find({}).lean();
  let syncedCount = 0;
  for (const trip of trips) {
    await ensureAndSyncTripInvoice(trip);
    syncedCount += 1;
  }

  return sendSuccess(res, {
    message: `Synchronized ${syncedCount} trip invoices`,
    data: { syncedCount },
  });
});
