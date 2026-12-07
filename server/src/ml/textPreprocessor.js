const HTML_TAG_REGEX = /<[^>]*>/g;
const HTML_ENTITY_MAP = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&nbsp;': ' ',
};
const URL_REGEX = /https?:\/\/\S+|www\.\S+/gi;
const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const NUMBER_REGEX = /\b\d+(?:[.,]\d+)?\b/g;
const PUNCT_REGEX = /[^a-z0-9_\s]/g;
const WHITESPACE_REGEX = /\s+/g;

export const stripHtml = (raw = '') => {
  if (typeof raw !== 'string' || !raw.trim()) return '';

  let cleaned = raw
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(HTML_TAG_REGEX, ' ');

  for (const [entity, char] of Object.entries(HTML_ENTITY_MAP)) {
    cleaned = cleaned.split(entity).join(char);
  }

  return cleaned.replace(WHITESPACE_REGEX, ' ').trim();
};

export const normalizeEmailText = ({ subject = '', bodyText = '', bodyHtml = '', snippet = '' }) => {
  const extractedBody = bodyText && bodyText.trim()
    ? bodyText
    : bodyHtml
      ? stripHtml(bodyHtml)
      : stripHtml(snippet);

  const combined = `${stripHtml(subject)} ${extractedBody}`
    .toLowerCase()
    .replace(URL_REGEX, ' url_token ')
    .replace(EMAIL_REGEX, ' email_token ')
    .replace(NUMBER_REGEX, ' num_token ')
    .replace(PUNCT_REGEX, ' ')
    .replace(WHITESPACE_REGEX, ' ')
    .trim();

  return combined;
};

export const tokenizeText = (normalizedText = '') => {
  if (!normalizedText || !normalizedText.trim()) return [];
  return normalizedText.trim().split(/\s+/);
};