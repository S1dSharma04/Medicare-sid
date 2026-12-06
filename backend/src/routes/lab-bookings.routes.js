import express, { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { idParam, pageQuery } from '../utils/schemas.js';
import { isValidDateStr } from '../utils/dates.js';
import * as labs from '../services/labs.service.js';

const router = Router();

router.use(requireAuth, requireRole('PATIENT', 'DOCTOR', 'ADMIN'));

const date = z.string().refine(isValidDateStr, 'Date must be YYYY-MM-DD');

const bookBody = z.object({
  labTestId: z.coerce.number().int().positive(),
  date,
  prescriptionId: z.coerce.number().int().positive().optional(),
});

const listQuery = z.object({
  ...pageQuery,
  status: z.enum(['BOOKED', 'SAMPLE_COLLECTED', 'REPORT_READY', 'CANCELLED']).optional(),
  date: date.optional(),
  q: z.string().trim().max(100).optional(),
});

router.post('/', requireRole('PATIENT', 'DOCTOR'), validate({ body: bookBody }), async (req, res) => {
  res.status(201).json(await labs.book(req.user, req.body));
});

router.get('/', validate({ query: listQuery }), async (req, res) => {
  res.json(await labs.list(req.user, req.query));
});

router.get('/:id', validate({ params: idParam }), async (req, res) => {
  res.json(await labs.getOne(req.user, req.params.id));
});

router.get('/:id/report', validate({ params: idParam }), async (req, res) => {
  const { file, filename } = await labs.getReport(req.user, req.params.id);
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="${filename}"`,
    'Cache-Control': 'private, no-store',
  });
  res.send(file);
});

router.patch('/:id/collect', requireRole('ADMIN'), validate({ params: idParam }), async (req, res) => {
  res.json(await labs.collectSample(req.user, req.params.id));
});

// the body is the PDF itself (Content-Type: application/pdf), no multipart needed for one file
router.put(
  '/:id/report',
  requireRole('ADMIN'),
  express.raw({ type: 'application/pdf', limit: '5mb' }),
  validate({ params: idParam }),
  async (req, res) => {
    res.json(await labs.attachReport(req.user, req.params.id, req.body));
  },
);

router.patch('/:id/cancel', validate({ params: idParam }), async (req, res) => {
  res.json(await labs.cancel(req.user, req.params.id));
});

export default router;
