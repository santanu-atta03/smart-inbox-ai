import { Router } from 'express';
import { z } from 'zod';
import {
  listEmails,
  getEmailById,
  updateEmailState,
  deleteEmailPermanently,
  bulkUpdateEmails,
} from '../controllers/email.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';
import { PRIORITY_LEVELS } from '../models/Email.model.js';

const router = Router();
const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const booleanQueryField = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .optional()
  .transform((val) => {
    if (typeof val === 'boolean') return val;
    if (val === 'true') return true;
    if (val === 'false') return false;
    return undefined;
  });

const listEmailsSchema = z.object({
  query: z.object({
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(25),
    search: z.string().max(200).optional().default(''),
    category: z.string().max(50).optional().default(''),
    priority: z.string().max(30).optional().default(''),
    labelId: z.string().regex(objectIdRegex).optional().or(z.literal('')).default(''),
    folder: z
      .enum(['inbox', 'archive', 'trash', 'spam', 'important', 'all'])
      .optional()
      .default('inbox'),
    isRead: booleanQueryField,
    isStarred: booleanQueryField,
    isSpam: booleanQueryField,
    sortBy: z
      .enum(['receivedAt', 'priorityScore', 'spamScore', 'subject'])
      .optional()
      .default('receivedAt'),
    sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
  }),
  body: z.object({}).optional(),
  params: z.object({}).optional(),
});

const emailIdParamSchema = z.object({
  params: z.object({
    emailId: z.string().regex(objectIdRegex, 'Valid emailId is required'),
  }),
  body: z.object({}).optional(),
  query: z.object({}).optional(),
});

const updateEmailSchema = z.object({
  params: z.object({
    emailId: z.string().regex(objectIdRegex, 'Valid emailId is required'),
  }),
  body: z.object({
    isRead: z.boolean().optional(),
    isStarred: z.boolean().optional(),
    isArchived: z.boolean().optional(),
    isTrashed: z.boolean().optional(),
    isSpam: z.boolean().optional(),
    category: z.string().trim().min(2).max(40).optional(),
    priority: z.enum(PRIORITY_LEVELS).optional(),
    labelIds: z.array(z.string().regex(objectIdRegex)).optional(),
  }),
  query: z.object({}).optional(),
});

const bulkSchema = z.object({
  body: z.object({
    emailIds: z.array(z.string().regex(objectIdRegex)).min(1).max(100),
    action: z.enum(['markRead', 'markUnread', 'archive', 'spam', 'notSpam', 'trash', 'delete']),
  }),
  query: z.object({}).optional(),
  params: z.object({}).optional(),
});

router.post('/bulk', requireAuth, validateRequest(bulkSchema), bulkUpdateEmails);
router.get('/', requireAuth, validateRequest(listEmailsSchema), listEmails);
router.get('/:emailId', requireAuth, validateRequest(emailIdParamSchema), getEmailById);
router.patch('/:emailId', requireAuth, validateRequest(updateEmailSchema), updateEmailState);
router.delete('/:emailId', requireAuth, validateRequest(emailIdParamSchema), deleteEmailPermanently);
router.post('/bulk-update', requireAuth, validateRequest(bulkSchema), bulkUpdateEmails);
export default router;