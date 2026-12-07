import mongoose from 'mongoose';

const userPreferenceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    defaultReplyTone: {
      type: String,
      enum: ['formal', 'friendly', 'concise'],
      default: 'formal',
    },
    autoClassifyOnSync: {
      type: Boolean,
      default: true,
    },
    spamConfidenceThreshold: {
      type: Number,
      min: 0.1,
      max: 0.99,
      default: 0.75,
    },
    emailsPerPage: {
      type: Number,
      min: 10,
      max: 100,
      default: 25,
    },
    digestNotifications: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export const UserPreference = mongoose.model('UserPreference', userPreferenceSchema);