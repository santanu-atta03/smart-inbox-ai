import { Router } from 'express';
import { z } from 'zod';
import {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../controllers/category.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validateRequest } from '../middleware/validate.middleware.js';

const router = Router();
const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const hexColorRegex = /^#[0-9A-Fa-f]{6}$/;

const createCategorySchema = z.object({
  body: z.object({
    name: z.string().trim().min(2, 'Name is required').max(40),
    description: z.string().trim().max(200).optional().default(''),
    color: z.string().regex(hexColorRegex, 'Color must be a #RRGGBB hex string').optional().default('#2563EB'),
  }),
  query: z.object({}).optional(),
  params: z.object({}).optional(),
});

const updateCategorySchema = z.object({
  params: z.object({
    categoryId: z.string().regex(objectIdRegex, 'Valid categoryId is required'),
  }),
  body: z.object({
    name: z.string().trim().min(2).max(40).optional(),
    description: z.string().trim().max(200).optional(),
    color: z.string().regex(hexColorRegex).optional(),
  }),
  query: z.object({}).optional(),
});

const categoryIdParamSchema = z.object({
  params: z.object({
    categoryId: z.string().regex(objectIdRegex, 'Valid categoryId is required'),
  }),
  body: z.object({}).optional(),
  query: z.object({}).optional(),
});

router.get('/', requireAuth, listCategories);
router.post('/', requireAuth, validateRequest(createCategorySchema), createCategory);
router.patch('/:categoryId', requireAuth, validateRequest(updateCategorySchema), updateCategory);
router.delete('/:categoryId', requireAuth, validateRequest(categoryIdParamSchema), deleteCategory);

export default router;