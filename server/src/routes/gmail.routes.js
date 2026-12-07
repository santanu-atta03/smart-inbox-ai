import { Router } from 'express';
import { z } from 'zod';
import {
  getGmailAuthUrl,
  gmailOAuthCallback,
  listConnectedAccounts,
  syncGmailInbox,
  sendGmailEmail,
  disconnectGmailAccount,
} from '../controllers/gmail.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';

const router = Router();
const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const syncSchema = z.object({
  body: z.object({
    accountId: z.string().regex(objectIdRegex, 'Valid accountId is required'),
    maxResults: z.number().int().min(1).max(50).optional().default(20),
  }),
  query: z.object({}).optional(),
  params: z.object({}).optional(),
});

const sendSchema = z.object({
  body: z.object({
    accountId: z.string().regex(objectIdRegex, 'Valid accountId is required'),
    to: z.string().trim().email('Valid recipient email is required'),
    subject: z.string().trim().min(1, 'Subject is required').max(998),
    body: z.string().min(1, 'Email body is required').max(50000),
    threadId: z.string().trim().max(120).optional().default(''),
    confirmed: z.literal(true, {
      errorMap: () => ({ message: 'User confirmation (confirmed: true) is required to send.' }),
    }),
  }),
  query: z.object({}).optional(),
  params: z.object({}).optional(),
});

const accountIdParamSchema = z.object({
  params: z.object({
    accountId: z.string().regex(objectIdRegex, 'Valid accountId is required'),
  }),
  body: z.object({}).optional(),
  query: z.object({
    purge: z.enum(['true', 'false']).optional(),
  }).optional(),
});

router.get('/auth-url', requireAuth, getGmailAuthUrl);
router.get('/callback', gmailOAuthCallback);
router.get('/accounts', requireAuth, listConnectedAccounts);
router.post('/sync', requireAuth, validateRequest(syncSchema), syncGmailInbox);
router.post('/send', requireAuth, validateRequest(sendSchema), sendGmailEmail);
router.delete(
  '/accounts/:accountId',
  requireAuth,
  validateRequest(accountIdParamSchema),
  disconnectGmailAccount
);

export default router;