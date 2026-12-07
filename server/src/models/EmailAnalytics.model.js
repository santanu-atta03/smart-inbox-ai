import mongoose from 'mongoose';

const emailAnalyticsSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    dateKey: {
      type: String,
      required: true,
      match: [/^\d{4}-\d{2}-\d{2}$/, 'dateKey must be in YYYY-MM-DD format'],
    },
    totalReceived: {
      type: Number,
      default: 0,
      min: 0,
    },
    unreadCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    spamCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    categoryBreakdown: {
      type: Map,
      of: Number,
      default: {},
    },
    priorityBreakdown: {
      type: Map,
      of: Number,
      default: {},
    },
    topSenders: [
      {
        email: { type: String, required: true },
        count: { type: Number, required: true, min: 1 },
      },
    ],
  },
  { timestamps: true }
);

emailAnalyticsSchema.index({ userId: 1, dateKey: 1 }, { unique: true });

export const EmailAnalytics = mongoose.model('EmailAnalytics', emailAnalyticsSchema);