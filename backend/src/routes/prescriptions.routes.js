import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { idParam, pageQuery } from '../utils/schemas.js';
import * as prescriptions from '../services/prescriptions.service.js';

const router = Router();

router.use(requireAuth);

const text = (label, max = 50) => z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long`);

const item = z.object({
  medicineId: z.coerce.number().int().positive(),
  dose: text('Dose'),
  frequency: text('Frequency'),
  duration: text('Duration'),
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(500),
});

const rxBody = {
  notes: z.string().trim().max(2000).optional().default(''),
  items: z.array(item).min(1, 'Add at least one medicine').max(15, 'Too many medicines on one prescription'),
};

const createBody = z.object({ appointmentId: z.coerce.number().int().positive(), ...rxBody });
const updateBody = z.object(rxBody);

const listQuery = z.object({ ...pageQuery, q: z.string().trim().max(100).optional() });

router.post('/', requireRole('DOCTOR', 'ADMIN'), validate({ body: createBody }), async (req, res) => {
  res.status(201).json(await prescriptions.create(req.user, req.body));
});

router.get('/', validate({ query: listQuery }), async (req, res) => {
  res.json(await prescriptions.list(req.user, req.query));
});

router.get('/:id', validate({ params: idParam }), async (req, res) => {
  res.json(await prescriptions.getOne(req.user, req.params.id));
});

router.put('/:id', requireRole('DOCTOR', 'ADMIN'), validate({ params: idParam, body: updateBody }), async (req, res) => {
  res.json(await prescriptions.update(req.user, req.params.id, req.body));
});

export default router;
