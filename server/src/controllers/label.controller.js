import { Label } from '../models/Label.model.js';
import { Email } from '../models/Email.model.js';

export const listLabels = async (req, res, next) => {
  try {
    const labels = await Label.find({ userId: req.user._id }).sort({ name: 1 }).lean();
    return res.status(200).json({
      success: true,
      data: { labels },
    });
  } catch (err) {
    return next(err);
  }
};

export const createLabel = async (req, res, next) => {
  try {
    const { name, color, description } = req.validated.body;
    const trimmedName = name.trim();

    const existing = await Label.findOne({
      userId: req.user._id,
      name: new RegExp(`^${trimmedName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    }).lean();

    if (existing) {
      return res.status(409).json({
        success: false,
        error: 'A label with this name already exists.',
      });
    }

    const label = await Label.create({
      userId: req.user._id,
      name: trimmedName,
      color: color || '#0F172A',
      description: description || '',
    });

    return res.status(201).json({
      success: true,
      message: 'Label created.',
      data: { label },
    });
  } catch (err) {
    return next(err);
  }
};

export const updateLabel = async (req, res, next) => {
  try {
    const { labelId } = req.validated.params;
    const { name, color, description } = req.validated.body;

    const label = await Label.findOne({ _id: labelId, userId: req.user._id });
    if (!label) {
      return res.status(404).json({
        success: false,
        error: 'Label not found.',
      });
    }

    if (typeof name === 'string' && name.trim()) label.name = name.trim();
    if (typeof color === 'string') label.color = color;
    if (typeof description === 'string') label.description = description.trim();

    await label.save();

    return res.status(200).json({
      success: true,
      message: 'Label updated.',
      data: { label },
    });
  } catch (err) {
    return next(err);
  }
};

export const deleteLabel = async (req, res, next) => {
  try {
    const { labelId } = req.validated.params;
    const deleted = await Label.findOneAndDelete({
      _id: labelId,
      userId: req.user._id,
    });

    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Label not found.',
      });
    }

    await Email.updateMany(
      { userId: req.user._id, labels: deleted._id },
      { $pull: { labels: deleted._id } }
    );

    return res.status(200).json({
      success: true,
      message: 'Label deleted and removed from emails.',
    });
  } catch (err) {
    return next(err);
  }
};