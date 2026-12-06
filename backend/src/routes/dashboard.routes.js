import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import * as dashboard from '../services/dashboard.service.js';

const router = Router();

router.use(requireAuth);

router.get('/patient', requireRole('PATIENT'), async (req, res) => {
  res.json(await dashboard.patient(req.user));
});

router.get('/doctor', requireRole('DOCTOR'), async (req, res) => {
  res.json(await dashboard.doctor(req.user));
});

router.get('/pharmacy', requireRole('PHARMACIST'), async (req, res) => {
  res.json(await dashboard.pharmacy());
});

router.get('/admin', requireRole('ADMIN'), async (req, res) => {
  res.json(await dashboard.admin());
});

export default router;
