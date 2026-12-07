import { Router } from 'express';
import { z } from 'zod';
import { getAnalyticsOverview, getAnalyticsTrends } from '../controllers/analytics.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';

const router = Router();

const trendsSchema = z.object({
  query: z.object({
    granularity: z.enum(['daily', 'weekly', 'monthly']).optional().default('daily'),
    days: z.coerce.number().int().min(1).max(365).optional().default(14),
  }),
  body: z.object({}).optional(),
  params: z.object({}).optional(),
});

router.get('/overview', requireAuth, getAnalyticsOverview);
router.get('/trends', requireAuth, validateRequest(trendsSchema), getAnalyticsTrends);

export default router;