import { z } from 'zod';

export const updateSettingsSchema = z.object({
  companyName: z.string().trim().min(2, 'Company name is required').max(150),
  tagline: z.string().trim().max(150).optional().default('Transport Smarter. Settle Faster.'),
  gstNumber: z.string().trim().max(20).optional().default(''),
  panNumber: z.string().trim().max(15).optional().default(''),
  address: z.string().trim().max(300).optional().default(''),
  supportEmail: z.string().trim().email('Invalid support email').optional().or(z.literal('')),
  supportPhone: z.string().trim().max(20).optional().default(''),
  expiryAlertDays: z.coerce.number().int().min(5).max(180).default(30),
  requireFareApprovalForPayment: z.boolean().default(true),
  accountsAssignmentMode: z.enum(['default_user', 'least_loaded', 'manual']).default('default_user'),
  defaultAccountsUser: z.string().trim().optional().nullable().default(null),
});
