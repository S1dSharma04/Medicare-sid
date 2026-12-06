import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { idParam, pageQuery } from '../utils/schemas.js';
import { isValidDateStr, todayStr } from '../utils/dates.js';
import { toCsv } from '../utils/csv.js';
import * as appointments from '../services/appointments.service.js';

const router = Router();

router.use(requireAuth, requireRole('PATIENT', 'DOCTOR', 'ADMIN'));

const date = z.string().refine(isValidDateStr, 'date must be YYYY-MM-DD');
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'time must be HH:MM');

const bookBody = z.object({
  doctorId: z.coerce.number().int().positive(),
  date,
  time,
  reason: z.string().trim().min(3, 'Tell the doctor briefly why you are visiting').max(500),
  patientId: z.coerce.number().int().positive().optional(),
});

const listQuery = z.object({
  ...pageQuery,
  when: z.enum(['upcoming', 'past']).optional(),
  status: z.enum(['CONFIRMED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']).optional(),
  date: date.optional(),
  doctorId: z.coerce.number().int().positive().optional(),
  q: z.string().trim().max(100).optional(),
});

const queueQuery = z.object({
  date: date.optional(),
  doctorId: z.coerce.number().int().positive().optional(),
});

router.post('/', requireRole('PATIENT', 'ADMIN'), validate({ body: bookBody }), async (req, res) => {
  res.status(201).json(await appointments.book(req.user, req.body));
});

router.get('/', validate({ query: listQuery }), async (req, res) => {
  res.json(await appointments.list(req.user, req.query));
});

router.get('/export.csv', requireRole('ADMIN'), validate({ query: listQuery.omit({ page: true, limit: true }) }), async (req, res) => {
  const rows = await appointments.exportRows(req.user, req.query);
  const headers = ['Appointment', 'Date', 'Time', 'Status', 'Patient', 'Patient phone', 'Doctor', 'Specialization', 'Fee', 'Reason', 'Booked at'];
  res.set({
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="appointments-${todayStr()}.csv"`,
  });
  res.send(toCsv(headers, rows));
});

router.get('/queue', requireRole('DOCTOR', 'ADMIN'), validate({ query: queueQuery }), async (req, res) => {
  res.json(await appointments.queue(req.user, req.query));
});

router.get('/:id', validate({ params: idParam }), async (req, res) => {
  res.json(await appointments.getOne(req.user, req.params.id));
});

router.patch('/:id/cancel', requireRole('PATIENT', 'ADMIN'), validate({ params: idParam }), async (req, res) => {
  res.json(await appointments.cancel(req.user, req.params.id));
});

router.patch(
  '/:id/reschedule',
  requireRole('PATIENT', 'ADMIN'),
  validate({ params: idParam, body: z.object({ date, time }) }),
  async (req, res) => {
    res.json(await appointments.reschedule(req.user, req.params.id, req.body));
  },
);

router.patch(
  '/:id/status',
  requireRole('DOCTOR', 'ADMIN'),
  validate({ params: idParam, body: z.object({ status: z.enum(['COMPLETED', 'NO_SHOW']) }) }),
  async (req, res) => {
    res.json(await appointments.setOutcome(req.user, req.params.id, req.body.status));
  },
);

export default router;
