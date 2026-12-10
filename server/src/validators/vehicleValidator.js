import { z } from 'zod';

const optionalDate = z
  .union([z.string().trim(), z.date(), z.null(), z.undefined()])
  .transform((v) => {
    if (!v) return null;
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  });

export const vehicleSchema = z.object({
  transportPerson: z.string().trim().min(1, 'Transport Person is required'),
  vehicleNumber: z
    .string()
    .trim()
    .toUpperCase()
    .min(5, 'Vehicle number is required')
    .max(20, 'Vehicle number is too long')
    .regex(/^[A-Z0-9-\s]+$/, 'Vehicle number may only contain letters, numbers, and hyphens'),
  vehicleType: z.string().trim().min(2, 'Vehicle type is required').max(80),
  vehicleCapacity: z.coerce
    .number({ invalid_type_error: 'Vehicle capacity must be a number' })
    .positive('Vehicle capacity must be greater than 0'),
  capacityUnit: z.enum(['MT', 'Ton', 'KG', 'KL', 'CFT']).default('MT'),
  makeModel: z.string().trim().max(100).optional().default(''),
  registrationDate: optionalDate,
  insuranceExpiry: optionalDate,
  fitnessExpiry: optionalDate,
  permitExpiry: optionalDate,
  pucExpiry: optionalDate,
  remarks: z.string().trim().max(500).optional().default(''),
  status: z.enum(['Active', 'Inactive', 'Maintenance']).optional().default('Active'),
});

export const vehicleStatusSchema = z.object({
  status: z.enum(['Active', 'Inactive', 'Maintenance']),
});
