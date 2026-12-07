import mongoose from 'mongoose';

export const DEFAULT_CATEGORIES = [
  'Work',
  'Personal',
  'Promotions',
  'Social',
  'Finance',
  'Education',
  'Updates',
  'Spam',
  'Other',
];

export const PRIORITY_LEVELS = ['Critical', 'High', 'Medium', 'Low'];

const emailSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    connectedAccountId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ConnectedEmailAccount',
      default: null,
    },
    externalMessageId: {
      type: String,
      required: true,
      trim: true,
    },
    threadId: {
      type: String,
      default: '',
      trim: true,
    },
    from: {
      name: { type: String, default: '', trim: true },
      email: { type: String, required: true, lowercase: true, trim: true },
    },
    to: {
      type: [String],
      default: [],
    },
    subject: {
      type: String,
      default: '(No Subject)',
      trim: true,
      maxlength: 998,
    },
    snippet: {
      type: String,
      default: '',
      maxlength: 1000,
    },
    bodyText: {
      type: String,
      default: '',
    },
    bodyHtml: {
      type: String,
      default: '',
    },
    receivedAt: {
      type: Date,
      required: true,
      index: true,
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    isStarred: {
      type: Boolean,
      default: false,
      index: true,
    },
    isArchived: {
      type: Boolean,
      default: false,
      index: true,
    },
    isTrashed: {
      type: Boolean,
      default: false,
      index: true,
    },
    isSpam: {
      type: Boolean,
      default: false,
      index: true,
    },
    spamScore: {
      type: Number,
      min: 0,
      max: 1,
      default: 0,
    },
    category: {
      type: String,
      default: 'Other',
      trim: true,
      index: true,
    },
    categoryConfidence: {
      type: Number,
      min: 0,
      max: 1,
      default: 0,
    },
    priority: {
      type: String,
      enum: PRIORITY_LEVELS,
      default: 'Medium',
      index: true,
    },
    priorityScore: {
      type: Number,
      min: 0,
      max: 1,
      default: 0.5,
    },
    labels: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Label',
      },
    ],
    source: {
      type: String,
      enum: ['gmail', 'sample', 'manual'],
      default: 'sample',
    },
  },
  { timestamps: true }
);

emailSchema.index({ userId: 1, externalMessageId: 1 }, { unique: true });
emailSchema.index({ userId: 1, isTrashed: 1, isArchived: 1, receivedAt: -1 });
emailSchema.index({ userId: 1, category: 1, receivedAt: -1 });
emailSchema.index({ userId: 1, priority: 1, receivedAt: -1 });
emailSchema.index({ subject: 'text', snippet: 'text', bodyText: 'text', 'from.email': 'text' });

export const Email = mongoose.model('Email', emailSchema);