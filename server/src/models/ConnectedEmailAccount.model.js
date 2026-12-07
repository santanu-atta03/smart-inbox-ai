import mongoose from 'mongoose';

const connectedEmailAccountSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    provider: {
      type: String,
      enum: ['gmail', 'imap'],
      default: 'gmail',
    },
    providerEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    encryptedAccessToken: {
      type: String,
      required: true,
      select: false,
    },
    encryptedRefreshToken: {
      type: String,
      default: '',
      select: false,
    },
    tokenExpiresAt: {
      type: Date,
      default: null,
    },
    scopes: {
      type: [String],
      default: [],
    },
    historyId: {
      type: String,
      default: '',
    },
    lastSyncedAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['active', 'expired', 'revoked', 'error'],
      default: 'active',
    },
    lastError: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

connectedEmailAccountSchema.index({ userId: 1, providerEmail: 1 }, { unique: true });

export const ConnectedEmailAccount = mongoose.model(
  'ConnectedEmailAccount',
  connectedEmailAccountSchema
);