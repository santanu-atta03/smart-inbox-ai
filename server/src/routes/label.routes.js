import { Router } from 'express';
import { z } from 'zod';
import {
  listLabels,
  createLabel,
  updateLabel,
  deleteLabel,
} from '../controllers/label.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';

const router = Router();
const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const hexColorRegex = /^#[0-9A-Fa-f]{6}$/;

const createLabelSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1, 'Label name is required').max(40),
    color: z.string().regex(hexColorRegex, 'Color must be a #RRGGBB hex string').optional().default('#0F172A'),
    description: z.string().trim().max(160).optional().default(''),
  }),
  query: z.object({}).optional(),
  params: z.object({}).optional(),
});

const updateLabelSchema = z.object({
  params: z.object({
    labelId: z.string().regex(objectIdRegex, 'Valid labelId is required'),
  }),
  body: z.object({
    name: z.string().trim().min(1).max(40).optional(),
    color: z.string().regex(hexColorRegex).optional(),
    description: z.string().trim().max(160).optional(),
  }),
  query: z.object({}).optional(),
});

const labelIdParamSchema = z.object({
  params: z.object({
    labelId: z.string().regex(objectIdRegex, 'Valid labelId is required'),
  }),
  body: z.object({}).optional(),
  query: z.object({}).optional(),
});

router.get('/', requireAuth, listLabels);
router.post('/', requireAuth, validateRequest(createLabelSchema), createLabel);
router.patch('/:labelId', requireAuth, validateRequest(updateLabelSchema), updateLabel);
router.delete('/:labelId', requireAuth, validateRequest(labelIdParamSchema), deleteLabel);

export default router;