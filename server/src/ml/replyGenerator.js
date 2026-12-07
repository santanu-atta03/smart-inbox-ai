import { stripHtml } from './textPreprocessor.js';

const extractSenderFirstName = (from = {}) => {
  const rawName = (from.name || '').trim();
  if (rawName) {
    const first = rawName.split(/\s+/)[0];
    if (first && !first.includes('@')) {
      return first;
    }
  }
  const emailAddr = (from.email || '').trim();
  if (emailAddr.includes('@')) {
    const localPart = emailAddr.split('@')[0].split(/[._+-]/)[0];
    if (localPart) {
      return localPart.charAt(0).toUpperCase() + localPart.slice(1);
    }
  }
  return 'there';
};

const extractTopicSummary = (subject = '', bodyText = '') => {
  const cleanSubject = stripHtml(subject)
    .replace(/^(re|fwd?)\s*:\s*/i, '')
    .trim();
  if (cleanSubject) {
    return cleanSubject.slice(0, 90);
  }
  const cleanBody = stripHtml(bodyText).trim();
  return cleanBody ? cleanBody.slice(0, 70) : 'your message';
};

export const generateReplySuggestions = ({
  subject = '',
  bodyText = '',
  bodyHtml = '',
  snippet = '',
  from = {},
  category = 'Other',
  priority = 'Medium',
  customInstructions = '',
  threadMessages = [],
}) => {
  const name = extractSenderFirstName(from);
  const cleanBody = bodyText || bodyHtml || snippet;
  const topic = extractTopicSummary(subject, cleanBody);
  const replySubject = /^re\s*:/i.test(subject.trim())
    ? subject.trim()
    : `Re: ${topic}`;

  const threadNote =
    Array.isArray(threadMessages) && threadMessages.length > 1
      ? ` across our ${threadMessages.length}-message thread`
      : '';

  const urgencyNote =
    priority === 'Critical' || priority === 'High'
      ? ' Given the priority of this item, I am reviewing it promptly.'
      : '';

  const instructionSuffix = customInstructions.trim()
    ? ` Note: ${customInstructions.trim()}`
    : '';

  const formal = [
    `Dear ${name},`,
    '',
    `Thank you for following up regarding "${topic}"${threadNote}.${urgencyNote} I have reviewed the latest context and will get back to you shortly.${instructionSuffix}`,
    '',
    'Best regards,',
  ].join('\n');

  const friendly = [
    `Hi ${name},`,
    '',
    `Thanks for the update on "${topic}"${threadNote}!${urgencyNote} I'll take a look and reply soon.${instructionSuffix}`,
    '',
    'Best,',
  ].join('\n');

  const concise = `Hi ${name} — noted on "${topic}"${threadNote}. Will follow up shortly.${instructionSuffix}`.trim();

  return {
    replySubject,
    category,
    priority,
    threadMessageCount: Array.isArray(threadMessages) ? threadMessages.length : 1,
    requiresUserConfirmation: true,
    drafts: {
      formal,
      friendly,
      concise,
    },
  };
};