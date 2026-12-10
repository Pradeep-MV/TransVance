import { z } from 'zod';

const optionalDate = z
  .union([z.string().trim(), z.date(), z.null(), z.undefined()])
  .transform((v) => {
    if (!v) return null;
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  });

const optionalMobile = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, 'Driver mobile must be a valid 10-digit Indian mobile number')
  .optional()
  .or(z.literal(''));

export const TRIP_STATUSES = [
  'Draft',
  'Assigned',
  'In Transit',
  'Delivered',
  'Completed',
  'Cancelled',
];

export const tripSchema = z.object({
  tripDate: z
    .union([z.string().trim(), z.date()])
    .transform((v) => new Date(v))
    .refine((d) => !Number.isNaN(d.getTime()), 'Valid trip date is required'),
  transportPerson: z.string().trim().min(1, 'Transport Person is required'),
  vehicle: z.string().trim().min(1, 'Vehicle is required'),
  driverName: z.string().trim().max(100).optional().default(''),
  driverMobile: optionalMobile.default(''),
  goodsDescription: z.string().trim().min(2, 'Goods description is required').max(300),
  referenceNumber: z.string().trim().max(80).optional().default(''),
  loadingLocation: z.string().trim().min(2, 'Loading location is required').max(200),
  unloadingLocation: z.string().trim().min(2, 'Unloading location is required').max(300),
  dropPoints: z
    .array(
      z.object({
        address: z.string().trim().min(2).max(200),
        coords: z
          .object({
            lat: z.coerce.number().nullable().optional().default(null),
            lng: z.coerce.number().nullable().optional().default(null),
          })
          .optional(),
      })
    )
    .optional()
    .default([]),
  estimatedDistanceKm: z
    .union([z.coerce.number().nonnegative(), z.literal(''), z.null(), z.undefined()])
    .transform((v) => (v === '' || v === null || v === undefined ? null : Number(v))),
  estimatedDurationText: z.string().trim().max(80).optional().default(''),
  routeInfo: z
    .object({
      originAddress: z.string().trim().max(300).optional().default(''),
      destinationAddress: z.string().trim().max(300).optional().default(''),
      originCoords: z
        .object({
          lat: z.coerce.number().nullable().optional().default(null),
          lng: z.coerce.number().nullable().optional().default(null),
        })
        .optional(),
      destinationCoords: z
        .object({
          lat: z.coerce.number().nullable().optional().default(null),
          lng: z.coerce.number().nullable().optional().default(null),
        })
        .optional(),
      waypoints: z
        .array(
          z.object({
            address: z.string().trim().max(200).optional().default(''),
            coords: z
              .object({
                lat: z.coerce.number().nullable().optional().default(null),
                lng: z.coerce.number().nullable().optional().default(null),
              })
              .optional(),
          })
        )
        .optional()
        .default([]),
      estimatedDistanceKm: z.coerce.number().nonnegative().nullable().optional().default(null),
      estimatedDurationText: z.string().trim().max(80).optional().default(''),
      estimatedDurationMinutes: z.coerce.number().nonnegative().nullable().optional().default(null),
      encodedPolyline: z.string().optional().default(''),
      source: z.string().trim().max(40).optional().default(''),
      calculatedAt: optionalDate,
    })
    .optional(),
  loadingDate: optionalDate,
  expectedDeliveryDate: optionalDate,
  actualDeliveryDate: optionalDate,
  actualTravelledDistanceKm: z
    .union([z.coerce.number().nonnegative(), z.literal(''), z.null(), z.undefined()])
    .transform((v) => (v === '' || v === null || v === undefined ? null : Number(v))),
  negotiatedFare: z.coerce
    .number({ invalid_type_error: 'Negotiated fare must be a valid number' })
    .min(0, 'Negotiated fare cannot be negative'),
  additionalCharges: z.coerce
    .number({ invalid_type_error: 'Additional charges must be a valid number' })
    .min(0, 'Additional charges cannot be negative')
    .default(0),
  deductions: z.coerce
    .number({ invalid_type_error: 'Deductions must be a valid number' })
    .min(0, 'Deductions cannot be negative')
    .default(0),
  status: z.enum(TRIP_STATUSES).optional().default('Draft'),
  assignedAccountsUser: z.string().trim().optional().nullable().default(null),
  remarks: z.string().trim().max(500).optional().default(''),
  fareChangeRemarks: z.string().trim().max(300).optional().default(''),
});

export const assignAccountsSchema = z.object({
  assignedAccountsUser: z.string().trim().min(1, 'Accounts user is required'),
  remarks: z.string().trim().max(400).optional().default(''),
});

export const updateTripStatusSchema = z.object({
  status: z.enum(TRIP_STATUSES),
  actualDeliveryDate: optionalDate,
  actualTravelledDistanceKm: z
    .union([z.coerce.number().nonnegative(), z.literal(''), z.null(), z.undefined()])
    .transform((v) => (v === '' || v === null || v === undefined ? null : Number(v))),
  remarks: z.string().trim().max(400).optional().default(''),
});

export const approveFareSchema = z.object({
  action: z.enum(['Approved', 'Rejected']),
  negotiatedFare: z.coerce.number().min(0).optional(),
  additionalCharges: z.coerce.number().min(0).optional(),
  deductions: z.coerce.number().min(0).optional(),
  remarks: z.string().trim().max(400).optional().default(''),
});
