import { z } from 'zod';

const optionalMobile = z
  .string()
  .trim()
  .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number')
  .optional()
  .or(z.literal(''));

const optionalPin = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'PIN code must be 6 digits')
  .optional()
  .or(z.literal(''));

const optionalPan = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'Invalid PAN format (e.g. ABCDE1234F)')
  .optional()
  .or(z.literal(''));

const optionalGst = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, 'Invalid 15-character GSTIN format')
  .optional()
  .or(z.literal(''));

const optionalIfsc = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Invalid IFSC code (e.g. HDFC0001234)')
  .optional()
  .or(z.literal(''));

export const transportPersonSchema = z.object({
  personName: z.string().trim().min(2, 'Person name must be at least 2 characters').max(120),
  companyName: z.string().trim().max(150).optional().default(''),
  mobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
  alternateMobile: optionalMobile.default(''),
  address: z.string().trim().max(300).optional().default(''),
  city: z.string().trim().max(80).optional().default(''),
  state: z.string().trim().max(80).optional().default(''),
  pinCode: optionalPin.default(''),
  panNumber: optionalPan.default(''),
  gstNumber: optionalGst.default(''),
  bankDetails: z
    .object({
      bankName: z.string().trim().max(120).optional().default(''),
      accountHolderName: z.string().trim().max(120).optional().default(''),
      accountNumber: z.string().trim().max(30).optional().default(''),
      ifscCode: optionalIfsc.default(''),
      upiId: z.string().trim().max(100).optional().default(''),
    })
    .optional()
    .default({}),
  remarks: z.string().trim().max(500).optional().default(''),
  status: z.enum(['Active', 'Inactive']).optional().default('Active'),
});

export const transportPersonStatusSchema = z.object({
  status: z.enum(['Active', 'Inactive']),
});
