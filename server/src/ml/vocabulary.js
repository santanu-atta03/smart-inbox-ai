import { tokenizeText } from './textPreprocessor.js';

export const PAD_TOKEN = '<PAD>';
export const OOV_TOKEN = '<OOV>';
export const DEFAULT_MAX_VOCAB_SIZE = 4000;
export const DEFAULT_MAX_SEQ_LEN = 80;

export const buildVocabulary = (texts, maxVocabSize = DEFAULT_MAX_VOCAB_SIZE) => {
  const freq = new Map();

  for (const text of texts) {
    const tokens = tokenizeText(text);
    for (const token of tokens) {
      freq.set(token, (freq.get(token) || 0) + 1);
    }
  }

  const sortedTokens = [...freq.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, Math.max(0, maxVocabSize - 2))
    .map(([token]) => token);

  const tokenToIndex = {
    [PAD_TOKEN]: 0,
    [OOV_TOKEN]: 1,
  };

  sortedTokens.forEach((token, idx) => {
    tokenToIndex[token] = idx + 2;
  });

  return tokenToIndex;
};

export const encodeAndPadSequence = (
  text,
  tokenToIndex,
  maxSeqLen = DEFAULT_MAX_SEQ_LEN
) => {
  const oovId = tokenToIndex[OOV_TOKEN] ?? 1;
  const padId = tokenToIndex[PAD_TOKEN] ?? 0;
  const tokens = tokenizeText(text);

  const ids = tokens
    .slice(0, maxSeqLen)
    .map((token) => (Object.prototype.hasOwnProperty.call(tokenToIndex, token) ? tokenToIndex[token] : oovId));

  while (ids.length < maxSeqLen) {
    ids.push(padId);
  }

  return ids;
};