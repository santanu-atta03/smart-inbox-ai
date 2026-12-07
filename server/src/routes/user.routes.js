import { Router } from 'express';
import { z } from 'zod';
import { getProfile, updateProfile } from '../controllers/user.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';

const router = Router();

const updateProfileSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).max(100).optional(),
    email: z.string().trim().email().max(160).optional(),
    preferences: z
      .object({
        defaultReplyTone: z.enum(['formal', 'friendly', 'concise']).optional(),
        autoClassifyOnSync: z.boolean().optional(),
        spamConfidenceThreshold: z.number().min(0.1).max(0.99).optional(),
        emailsPerPage: z.number().int().min(10).max(100).optional(),
        digestNotifications: z.boolean().optional(),
      })
      .optional(),
  }),
  query: z.object({}).optional(),
  params: z.object({}).optional(),
});

router.get('/profile', requireAuth, getProfile);
router.patch('/profile', requireAuth, validateRequest(updateProfileSchema), updateProfile);

export default router;