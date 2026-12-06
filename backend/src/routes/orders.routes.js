import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { idParam, pageQuery } from '../utils/schemas.js';
import * as orders from '../services/orders.service.js';

const router = Router();

router.use(requireAuth, requireRole('PATIENT', 'PHARMACIST', 'ADMIN'));

const orderBody = z.object({
  items: z
    .array(
      z.object({
        medicineId: z.coerce.number().int().positive(),
        quantity: z.coerce.number().int('Quantity must be a whole number').min(1, 'Quantity must be at least 1').max(100, 'At most 100 of one medicine per order'),
      }),
    )
    .min(1, 'Your cart is empty')
    .max(30),
  prescriptionId: z.coerce.number().int().positive().optional(),
  patientId: z.coerce.number().int().positive().optional(),
});

const listQuery = z.object({
  ...pageQuery,
  status: z.enum(['PENDING', 'DELIVERED', 'CANCELLED']).optional(),
  q: z.string().trim().max(100).optional(),
});

router.post('/', requireRole('PATIENT', 'ADMIN'), validate({ body: orderBody }), async (req, res) => {
  res.status(201).json(await orders.placeOrder(req.user, req.body));
});

router.get('/', validate({ query: listQuery }), async (req, res) => {
  res.json(await orders.list(req.user, req.query));
});

router.get('/:id', validate({ params: idParam }), async (req, res) => {
  res.json(await orders.getOne(req.user, req.params.id));
});

router.patch('/:id/deliver', requireRole('PHARMACIST', 'ADMIN'), validate({ params: idParam }), async (req, res) => {
  res.json(await orders.markDelivered(req.user, req.params.id));
});

router.patch('/:id/cancel', validate({ params: idParam }), async (req, res) => {
  res.json(await orders.cancel(req.user, req.params.id));
});

export default router;
