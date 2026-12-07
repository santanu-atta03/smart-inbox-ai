import { User } from '../models/User.model.js';
import { UserPreference } from '../models/UserPreference.model.js';

export const getProfile = async (req, res, next) => {
  try {
    const preferences = await UserPreference.findOneAndUpdate(
      { userId: req.user._id },
      { $setOnInsert: { userId: req.user._id } },
      { upsert: true, new: true, runValidators: true }
    );

    return res.status(200).json({
      success: true,
      data: {
        user: {
          id: req.user._id,
          name: req.user.name,
          email: req.user.email,
          role: req.user.role,
          lastLoginAt: req.user.lastLoginAt,
          createdAt: req.user.createdAt,
        },
        preferences,
      },
    });
  } catch (err) {
    return next(err);
  }
};

export const updateProfile = async (req, res, next) => {
  try {
    const { name, email, preferences } = req.validated.body;
    const updates = {};

    if (typeof name === 'string') {
      updates.name = name.trim();
    }

    if (typeof email === 'string') {
      const normalizedEmail = email.toLowerCase().trim();
      const takenByOther = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: req.user._id },
      }).lean();

      if (takenByOther) {
        return res.status(409).json({
          success: false,
          error: 'That email address is already in use.',
        });
      }
      updates.email = normalizedEmail;
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { new: true, runValidators: true }
    ).select('-passwordHash');

    let updatedPreferences = null;
    if (preferences && typeof preferences === 'object') {
      updatedPreferences = await UserPreference.findOneAndUpdate(
        { userId: req.user._id },
        { $set: preferences },
        { upsert: true, new: true, runValidators: true }
      );
    } else {
      updatedPreferences = await UserPreference.findOne({ userId: req.user._id });
    }

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      data: {
        user: {
          id: updatedUser._id,
          name: updatedUser.name,
          email: updatedUser.email,
          role: updatedUser.role,
          lastLoginAt: updatedUser.lastLoginAt,
          createdAt: updatedUser.createdAt,
        },
        preferences: updatedPreferences,
      },
    });
  } catch (err) {
    return next(err);
  }
};