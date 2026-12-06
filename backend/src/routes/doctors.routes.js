import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { idParam, pageQuery } from '../utils/schemas.js';
import { isValidDateStr } from '../utils/dates.js';
import * as doctors from '../services/doctors.service.js';

const router = Router();

router.use(requireAuth, requireRole('PATIENT', 'ADMIN'));

const money = z.coerce.number().min(0);

const searchQuery = z
  .object({
    ...pageQuery,
    q: z.string().trim().max(100).optional(),
    specialization: z.string().trim().max(80).optional(),
    minFee: money.optional(),
    maxFee: money.optional(),
    minRating: z.coerce.number().min(0).max(5).optional(),
    minExp: z.coerce.number().int().min(0).optional(),
    available: z.enum(['today', 'tomorrow']).optional(),
    sort: z.enum(['rating', 'fee', 'fee_desc', 'experience']).default('rating'),
  })
  .refine((v) => v.minFee === undefined || v.maxFee === undefined || v.minFee <= v.maxFee, {
    path: ['maxFee'],
    message: 'maxFee must be greater than minFee',
  });

const slotsQuery = z.object({
  date: z.string().refine(isValidDateStr, 'date must be YYYY-MM-DD'),
});

router.get('/', validate({ query: searchQuery }), async (req, res) => {
  res.json(await doctors.searchDoctors(req.query));
});

router.get('/specializations', async (req, res) => {
  res.json(await doctors.listSpecializations());
});

router.get('/:id', validate({ params: idParam }), async (req, res) => {
  res.json(await doctors.getDoctor(req.params.id));
});

router.get('/:id/slots', validate({ params: idParam, query: slotsQuery }), async (req, res) => {
  res.json(await doctors.getSlots(req.params.id, req.query.date));
});

export default router;
