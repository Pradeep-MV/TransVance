import { z } from 'zod';

export const PAYMENT_MODES = ['Cash', 'UPI', 'Bank Transfer', 'Cheque', 'Other'];

export const createAdvanceSchema = z
  .object({
    date: z
      .union([z.string().trim(), z.date()])
      .transform((v) => new Date(v))
      .refine((d) => !Number.isNaN(d.getTime()), 'Valid advance date is required'),
    transportPerson: z.string().trim().min(1, 'Transport Person is required'),
    trip: z.string().trim().optional().nullable().default(null),
    advanceType: z.enum(['Trip', 'General']),
    amount: z.coerce
      .number({ invalid_type_error: 'Advance amount must be a number' })
      .positive('Advance amount must be greater than 0'),
    paymentMode: z.enum(PAYMENT_MODES),
    transactionReference: z.string().trim().max(100).optional().default(''),
    remarks: z.string().trim().max(500).optional().default(''),
    allowOverpaymentException: z.boolean().optional().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.advanceType === 'Trip' && !data.trip) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['trip'],
        message: 'Trip selection is required for Trip-linked advances.',
      });
    }
  });

export const updateAdvanceSchema = z.object({
  date: z
    .union([z.string().trim(), z.date()])
    .transform((v) => new Date(v))
    .refine((d) => !Number.isNaN(d.getTime()), 'Valid advance date is required'),
  paymentMode: z.enum(PAYMENT_MODES),
  transactionReference: z.string().trim().max(100).optional().default(''),
  remarks: z.string().trim().min(2, 'Audit remark is required when editing an advance').max(500),
});

export const allocateAdvanceSchema = z.object({
  trip: z.string().trim().min(1, 'Target trip is required'),
  allocatedAmount: z.coerce
    .number({ invalid_type_error: 'Allocation amount must be a number' })
    .positive('Allocation amount must be greater than 0'),
  allocationDate: z
    .union([z.string().trim(), z.date(), z.undefined(), z.null()])
    .transform((v) => (v ? new Date(v) : new Date())),
  remarks: z.string().trim().max(400).optional().default(''),
  authorizedException: z.boolean().optional().default(false),
});

export const reverseAdvanceSchema = z.object({
  reason: z.string().trim().min(3, 'Reversal reason is required').max(400),
});
