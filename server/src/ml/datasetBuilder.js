import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_CATEGORIES } from '../models/Email.model.js';
import { EmailFeedback } from '../models/EmailFeedback.model.js';
import { normalizeEmailText } from './textPreprocessor.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const SEED_DATA_PATH = path.resolve(__dirname, '../../data/raw/emails_seed.json');

export const loadSeedDataset = async (seedPath = SEED_DATA_PATH) => {
  const raw = await fs.readFile(seedPath, 'utf-8');
  const parsed = JSON.parse(raw);

  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error('Seed dataset must be a non-empty JSON array.');
  }

  return parsed
    .map((item) => {
      const text = normalizeEmailText({
        subject: item.subject || '',
        bodyText: item.body || item.bodyText || '',
      });
      const category = DEFAULT_CATEGORIES.includes(item.category) ? item.category : 'Other';
      return { text, category, source: 'seed' };
    })
    .filter((row) => row.text.length > 0);
};

export const buildTrainingCorpus = async ({ includeDbFeedback = false } = {}) => {
  const seedRows = await loadSeedDataset();
  const combined = [...seedRows];

  if (includeDbFeedback) {
    const feedbackDocs = await EmailFeedback.find({
      correctedCategory: { $in: DEFAULT_CATEGORIES },
      trainingTextSnapshot: { $exists: true, $ne: '' },
    })
      .sort({ createdAt: -1 })
      .limit(2000)
      .lean();

    for (const fb of feedbackDocs) {
      const normalized = normalizeEmailText({
        bodyText: fb.trainingTextSnapshot,
      });
      if (normalized.length > 0) {
        // Weight user-corrected feedback slightly higher by including it cleanly
        combined.push({
          text: normalized,
          category: fb.correctedCategory,
          source: 'feedback',
        });
      }
    }
  }

  return combined;
};