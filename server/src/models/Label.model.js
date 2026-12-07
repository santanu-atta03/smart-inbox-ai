import mongoose from 'mongoose';

const labelSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Label name is required'],
      trim: true,
      minlength: 1,
      maxlength: 40,
    },
    color: {
      type: String,
      default: '#0F172A',
      match: [/^#[0-9A-Fa-f]{6}$/, 'Color must be a valid 6-digit hex code'],
    },
    description: {
      type: String,
      default: '',
      maxlength: 160,
    },
  },
  { timestamps: true }
);

labelSchema.index({ userId: 1, name: 1 }, { unique: true });

export const Label = mongoose.model('Label', labelSchema);