import { z } from 'zod';

export const createUserSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email address is required'),
  mobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number')
    .optional()
    .or(z.literal('')),
  password: z.string().min(6, 'Password must be at least 6 characters').max(72),
  role: z.enum(['Admin', 'Operations', 'Accounts']),
  isActive: z.boolean().optional(),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email address is required'),
  mobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number')
    .optional()
    .or(z.literal('')),
  role: z.enum(['Admin', 'Operations', 'Accounts']),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters')
    .max(72)
    .optional()
    .or(z.literal('')),
});

export const toggleUserStatusSchema = z.object({
  isActive: z.boolean(),
});
