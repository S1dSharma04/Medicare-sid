import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { email, password, phone, name, doctorProfile, patientProfile } from '../utils/schemas.js';
import * as auth from '../services/auth.service.js';

const router = Router();

const registerBody = z.object({ name, email, password, phone });

const loginBody = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
  role: z.enum(['ADMIN', 'DOCTOR', 'PATIENT', 'PHARMACIST']).optional(),
});

// people edit their own details; email, role and a doctor's specialization stay with the admin
const profileBody = z.object({
  name,
  phone,
  doctor: doctorProfile.omit({ specialization: true }).optional(),
  patient: patientProfile.optional(),
});

const passwordBody = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: password,
});

router.post('/register', validate({ body: registerBody }), async (req, res) => {
  res.status(201).json(await auth.register(req.body));
});

router.post('/login', validate({ body: loginBody }), async (req, res) => {
  res.json(await auth.login(req.body));
});

router.get('/me', requireAuth, async (req, res) => {
  res.json(await auth.getProfile(req.user.id));
});

router.put('/me', requireAuth, validate({ body: profileBody }), async (req, res) => {
  res.json(await auth.updateProfile(req.user, req.body));
});

router.put('/password', requireAuth, validate({ body: passwordBody }), async (req, res) => {
  await auth.changePassword(req.user.id, req.body);
  res.json({ message: 'Password updated' });
});

export default router;
