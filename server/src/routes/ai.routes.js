import { Router } from 'express';
import { z } from 'zod';
import {
  getModelInfo,
  classifyIncomingEmail,
  scorePriorityAndSpam,
  suggestEmailReply,
  submitClassificationFeedback,
} from '../controllers/ai.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { DEFAULT_CATEGORIES, PRIORITY_LEVELS } from '../models/Email.model.js';

const router = Router();

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const classifySchema = z.object({
  body: z.object({
    emailId: z.string().regex(objectIdRegex, 'Invalid emailId').optional(),
    subject: z.string().max(998).optional(),
    bodyText: z.string().max(100000).optional(),
    bodyHtml: z.string().max(200000).optional(),
    snippet: z.string().max(1000).optional(),
    senderEmail: z.string().max(200).optional(),
  }),
  query: z.object({}).optional(),
  params: z.object({}).optional(),
});

const prioritySpamSchema = z.object({
  body: z.object({
    subject: z.string().max(998).optional(),
    bodyText: z.string().max(100000).optional(),
    bodyHtml: z.string().max(200000).optional(),
    snippet: z.string().max(1000).optional(),
    senderEmail: z.string().max(200).optional(),
  }),
  query: z.object({}).optional(),
  params: z.object({}).optional(),
});

const suggestReplySchema = z.object({
  body: z.object({
    emailId: z.string().regex(objectIdRegex, 'Invalid emailId').optional(),
    subject: z.string().max(998).optional(),
    bodyText: z.string().max(100000).optional(),
    bodyHtml: z.string().max(200000).optional(),
    snippet: z.string().max(1000).optional(),
    from: z
      .object({
        name: z.string().max(120).optional(),
        email: z.string().max(200).optional(),
      })
      .optional(),
    customInstructions: z.string().max(500).optional(),
  }),
  query: z.object({}).optional(),
  params: z.object({}).optional(),
});

const feedbackSchema = z.object({
  body: z.object({
    emailId: z.string().regex(objectIdRegex, 'Valid emailId is required'),
    correctedCategory: z.string().trim().min(2).max(40).optional(),
    correctedPriority: z.enum(PRIORITY_LEVELS).optional(),
    correctedIsSpam: z.boolean().optional(),
  }).refine(
    (data) =>
      Boolean(data.correctedCategory) ||
      Boolean(data.correctedPriority) ||
      typeof data.correctedIsSpam === 'boolean',
    { message: 'Provide at least one correction: correctedCategory, correctedPriority, or correctedIsSpam.' }
  ),
  query: z.object({}).optional(),
  params: z.object({}).optional(),
});

router.get('/model-info', requireAuth, getModelInfo);
router.post('/classify', requireAuth, validateRequest(classifySchema), classifyIncomingEmail);
router.post('/priority-spam', requireAuth, validateRequest(prioritySpamSchema), scorePriorityAndSpam);
router.post('/suggest-reply', requireAuth, validateRequest(suggestReplySchema), suggestEmailReply);
router.post('/feedback', requireAuth, validateRequest(feedbackSchema), submitClassificationFeedback);

export default router;