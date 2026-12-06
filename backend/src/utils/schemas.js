import { z } from 'zod';
import { toMinutes } from './dates.js';

export const email = z.string().trim().toLowerCase().email('Enter a valid email address');
export const password = z.string().min(6, 'Password must be at least 6 characters').max(72, 'Password is too long');
export const phone = z.string().trim().regex(/^[6-9]\d{9}$/, 'Phone must be a 10-digit Indian mobile number');
export const name = z.string().trim().min(2, 'Name is too short').max(100, 'Name is too long');

export const idParam = z.object({ id: z.coerce.number().int().positive('Invalid id') });

export const pageQuery = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
};

export function paginate({ page, limit }) {
  return { skip: (page - 1) * limit, take: limit };
}

export function pageResult(items, total, { page, limit }) {
  return { items, page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24-hour HH:MM');

export const timings = z
  .object({
    days: z.array(z.number().int().min(0).max(6)).min(1, 'Pick at least one working day')
      .refine((d) => new Set(d).size === d.length, 'A day is listed twice'),
    start: hhmm,
    end: hhmm,
    slotMinutes: z.number().int().refine((m) => [10, 15, 20, 30, 45, 60].includes(m), 'Slot length must be 10, 15, 20, 30, 45 or 60 minutes'),
  })
  .refine((t) => toMinutes(t.end) - toMinutes(t.start) >= t.slotMinutes, {
    path: ['end'],
    message: 'End time must leave room for at least one slot',
  });

const optionalText = (max) => z.string().trim().max(max).nullable().optional().transform((v) => v || null);

export const doctorProfile = z.object({
  specialization: z.string().trim().min(2, 'Specialization is required').max(80),
  qualifications: z.string().trim().min(2, 'Qualifications are required').max(200),
  experienceYears: z.coerce.number().int('Whole years only').min(0).max(60),
  consultationFee: z.coerce.number().min(0, 'Fee cannot be negative').max(100000),
  bio: optionalText(2000),
  timings,
  isAvailable: z.boolean().optional(),
});

export const patientProfile = z.object({
  age: z.coerce.number().int().min(0).max(120).nullable().optional(),
  gender: z.enum(['Male', 'Female', 'Other']).nullable().optional(),
  bloodGroup: z.enum(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']).nullable().optional(),
  address: optionalText(255),
  allergies: optionalText(255),
  emergencyContact: phone.nullable().optional(),
});
