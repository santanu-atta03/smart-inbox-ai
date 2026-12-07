import mongoose from 'mongoose';
import { PRIORITY_LEVELS } from './Email.model.js';

const classificationResultSchema = new mongoose.Schema(
  {
    emailId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Email',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    modelVersion: {
      type: String,
      required: true,
      default: 'v1.0.0-baseline',
    },
    predictedCategory: {
      type: String,
      required: true,
      trim: true,
    },
    confidence: {
      type: Number,
      required: true,
      min: 0,
      max: 1,
    },
    categoryScores: {
      type: Map,
      of: Number,
      default: {},
    },
    predictedPriority: {
      type: String,
      enum: PRIORITY_LEVELS,
      required: true,
    },
    priorityScore: {
      type: Number,
      min: 0,
      max: 1,
      default: 0.5,
    },
    spamScore: {
      type: Number,
      min: 0,
      max: 1,
      default: 0,
    },
    isSpamPredicted: {
      type: Boolean,
      default: false,
    },
    inferenceLatencyMs: {
      type: Number,
      min: 0,
      default: 0,
    },
  },
  { timestamps: true }
);

classificationResultSchema.index({ emailId: 1, createdAt: -1 });

export const ClassificationResult = mongoose.model(
  'ClassificationResult',
  classificationResultSchema
);