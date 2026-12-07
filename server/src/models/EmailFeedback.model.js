import mongoose from 'mongoose';
import { PRIORITY_LEVELS } from './Email.model.js';

const emailFeedbackSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    emailId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Email',
      required: true,
      index: true,
    },
    predictedCategory: {
      type: String,
      required: true,
      trim: true,
    },
    correctedCategory: {
      type: String,
      required: true,
      trim: true,
    },
    predictedPriority: {
      type: String,
      enum: PRIORITY_LEVELS,
      default: 'Medium',
    },
    correctedPriority: {
      type: String,
      enum: PRIORITY_LEVELS,
      default: null,
    },
    predictedIsSpam: {
      type: Boolean,
      default: false,
    },
    correctedIsSpam: {
      type: Boolean,
      default: null,
    },
    trainingTextSnapshot: {
      type: String,
      required: true,
      maxlength: 10000,
    },
    usedInTraining: {
      type: Boolean,
      default: false,
      index: true,
    },
    trainedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

emailFeedbackSchema.index({ userId: 1, createdAt: -1 });

export const EmailFeedback = mongoose.model('EmailFeedback', emailFeedbackSchema);