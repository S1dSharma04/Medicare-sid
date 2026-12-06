import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { idParam, pageQuery } from '../utils/schemas.js';
import { isValidDateStr } from '../utils/dates.js';
import * as medicines from '../services/medicines.service.js';

const router = Router();

router.use(requireAuth);

const staffOnly = requireRole('PHARMACIST', 'ADMIN');

const listQuery = z.object({
  ...pageQuery,
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(60).optional(),
  alert: z.enum(['low', 'out', 'expired', 'expiring']).optional(),
  inactive: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
});

const medicineBody = z.object({
  name: z.string().trim().min(2, 'Name is too short').max(120),
  category: z.string().trim().min(2, 'Category is required').max(60),
  description: z.string().trim().max(1000).optional().nullable(),
  price: z.coerce.number().min(0, 'Price cannot be negative').max(100000),
  stock: z.coerce.number().int('Stock must be a whole number').min(0, 'Stock cannot be negative').max(100000),
  expiryDate: z.string().refine(isValidDateStr, 'Expiry must be a valid date (YYYY-MM-DD)'),
});

router.get('/', validate({ query: listQuery }), async (req, res) => {
  res.json(await medicines.listMedicines(req.user, req.query));
});

router.get('/categories', async (req, res) => {
  res.json(await medicines.listCategories());
});

router.get('/alerts', staffOnly, async (req, res) => {
  res.json(await medicines.alertCounts());
});

router.post('/', staffOnly, validate({ body: medicineBody }), async (req, res) => {
  res.status(201).json(await medicines.createMedicine(req.body));
});

// stock is left out on edit: it only moves through restock (increment) and orders (conditional decrement),
// so an edit form opened before a sale can't write an old count back
router.put('/:id', staffOnly, validate({ params: idParam, body: medicineBody.omit({ stock: true }) }), async (req, res) => {
  res.json(await medicines.updateMedicine(req.params.id, req.body));
});

router.patch(
  '/:id/restock',
  staffOnly,
  validate({ params: idParam, body: z.object({ quantity: z.coerce.number().int().min(1, 'Add at least 1 unit').max(10000) }) }),
  async (req, res) => {
    res.json(await medicines.restock(req.params.id, req.body.quantity));
  },
);

router.delete('/:id', staffOnly, validate({ params: idParam }), async (req, res) => {
  res.json(await medicines.setActive(req.params.id, false));
});

router.patch('/:id/restore', staffOnly, validate({ params: idParam }), async (req, res) => {
  res.json(await medicines.setActive(req.params.id, true));
});

export default router;
