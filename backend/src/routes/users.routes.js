import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { idParam, pageQuery, email, password, phone, name, doctorProfile, patientProfile } from '../utils/schemas.js';
import * as users from '../services/users.service.js';

const router = Router();

router.use(requireAuth, requireRole('ADMIN'));

const listQuery = z.object({
  ...pageQuery,
  q: z.string().trim().optional(),
  role: z.enum(['ADMIN', 'DOCTOR', 'PATIENT', 'PHARMACIST']).optional(),
  active: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
});

const createBody = z
  .object({
    role: z.enum(['ADMIN', 'DOCTOR', 'PATIENT', 'PHARMACIST']),
    name,
    email,
    phone,
    password,
    doctor: doctorProfile.optional(),
    patient: patientProfile.optional(),
  })
  .refine((v) => v.role !== 'DOCTOR' || v.doctor, { path: ['doctor'], message: 'Doctor details are required' });

const updateBody = z.object({ name, email, phone, doctor: doctorProfile.optional(), patient: patientProfile.optional() });

router.get('/', validate({ query: listQuery }), async (req, res) => {
  res.json(await users.listUsers(req.query));
});

router.post('/', validate({ body: createBody }), async (req, res) => {
  res.status(201).json(await users.createUser(req.body));
});

router.get('/:id', validate({ params: idParam }), async (req, res) => {
  res.json(await users.getUser(req.params.id));
});

router.put('/:id', validate({ params: idParam, body: updateBody }), async (req, res) => {
  res.json(await users.updateUser(req.params.id, req.body));
});

router.patch(
  '/:id/status',
  validate({ params: idParam, body: z.object({ isActive: z.boolean() }) }),
  async (req, res) => {
    res.json(await users.setActive(req.user.id, req.params.id, req.body.isActive));
  },
);

export default router;
