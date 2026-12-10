import { z } from 'zod';
import { PAYMENT_MODES } from './advanceValidator.js';

export const createPaymentSchema = z.object({
  paymentDate: z
    .union([z.string().trim(), z.date()])
    .transform((v) => new Date(v))
    .refine((d) => !Number.isNaN(d.getTime()), 'Valid payment date is required'),
  transportPerson: z.string().trim().min(1, 'Transport Person is required'),
  trip: z.string().trim().min(1, 'Trip is required'),
  amount: z.coerce
    .number({ invalid_type_error: 'Payment amount must be a number' })
    .positive('Payment amount must be greater than 0'),
  paymentMode: z.enum(PAYMENT_MODES),
  transactionReference: z.string().trim().max(100).optional().default(''),
  remarks: z.string().trim().max(500).optional().default(''),
  authorizedException: z.boolean().optional().default(false),
});

export const reversePaymentSchema = z.object({
  reason: z.string().trim().min(3, 'Reversal reason is required').max(400),
});
