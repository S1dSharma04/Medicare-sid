import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import * as labs from '../services/labs.service.js';

const router = Router();

router.get('/', requireAuth, async (req, res) => {
  res.json(await labs.listTests());
});

export default router;
