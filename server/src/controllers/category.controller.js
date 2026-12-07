import { Category } from '../models/Category.model.js';
import { DEFAULT_CATEGORIES } from '../models/Email.model.js';

const toSlug = (name = '') =>
  name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const listCategories = async (req, res, next) => {
  try {
    const systemCategories = DEFAULT_CATEGORIES.map((name, idx) => ({
      id: `system-${idx}`,
      name,
      slug: toSlug(name),
      isSystem: true,
      color: '#1E293B',
      description: 'Built-in system category',
    }));

    const customCategories = await Category.find({ userId: req.user._id })
      .sort({ createdAt: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: {
        systemCategories,
        customCategories,
      },
    });
  } catch (err) {
    return next(err);
  }
};

export const createCategory = async (req, res, next) => {
  try {
    const { name, description, color } = req.validated.body;
    const trimmedName = name.trim();
    const slug = toSlug(trimmedName);

    if (!slug) {
      return res.status(400).json({
        success: false,
        error: 'Category name must contain alphanumeric characters.',
      });
    }

    const isDefaultConflict = DEFAULT_CATEGORIES.some(
      (c) => c.toLowerCase() === trimmedName.toLowerCase()
    );
    if (isDefaultConflict) {
      return res.status(409).json({
        success: false,
        error: `"${trimmedName}" is already a built-in category.`,
      });
    }

    const existing = await Category.findOne({ userId: req.user._id, slug }).lean();
    if (existing) {
      return res.status(409).json({
        success: false,
        error: 'A custom category with this name already exists.',
      });
    }

    const category = await Category.create({
      userId: req.user._id,
      name: trimmedName,
      slug,
      description: description || '',
      color: color || '#2563EB',
      isSystem: false,
    });

    return res.status(201).json({
      success: true,
      message: 'Custom category created.',
      data: { category },
    });
  } catch (err) {
    return next(err);
  }
};

export const updateCategory = async (req, res, next) => {
  try {
    const { categoryId } = req.validated.params;
    const { name, description, color } = req.validated.body;

    const category = await Category.findOne({ _id: categoryId, userId: req.user._id });
    if (!category) {
      return res.status(404).json({
        success: false,
        error: 'Custom category not found.',
      });
    }

    if (typeof name === 'string' && name.trim()) {
      category.name = name.trim();
      category.slug = toSlug(name.trim());
    }
    if (typeof description === 'string') {
      category.description = description.trim();
    }
    if (typeof color === 'string') {
      category.color = color;
    }

    await category.save();

    return res.status(200).json({
      success: true,
      message: 'Custom category updated.',
      data: { category },
    });
  } catch (err) {
    return next(err);
  }
};

export const deleteCategory = async (req, res, next) => {
  try {
    const { categoryId } = req.validated.params;
    const deleted = await Category.findOneAndDelete({
      _id: categoryId,
      userId: req.user._id,
    });

    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Custom category not found.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Custom category deleted.',
    });
  } catch (err) {
    return next(err);
  }
};