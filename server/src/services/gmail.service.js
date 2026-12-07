import { google } from 'googleapis';
import { env } from '../config/env.js';
import { ConnectedEmailAccount } from '../models/ConnectedEmailAccount.model.js';
import { Email } from '../models/Email.model.js';
import { ClassificationResult } from '../models/ClassificationResult.model.js';
import { UserPreference } from '../models/UserPreference.model.js';
import { encryptSecret, decryptSecret } from '../utils/crypto.util.js';
import { signAccessToken, verifyAccessToken } from '../utils/jwt.util.js';
import { emailModelService } from '../ml/modelService.js';
import { stripHtml } from '../ml/textPreprocessor.js';

const GMAIL_SCOPES = [
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/userinfo.email',
];

const createOAuthClient = () => {
  if (!env.googleClientId || !env.googleClientSecret) {
    const err = new Error('Google OAuth client credentials are not configured on the server.');
    err.statusCode = 500;
    throw err;
  }

  return new google.auth.OAuth2(
    env.googleClientId,
    env.googleClientSecret,
    env.googleRedirectUri
  );
};

export const buildGoogleAuthUrl = (userId) => {
  const oauth2Client = createOAuthClient();
  const state = signAccessToken({
    sub: userId.toString(),
    purpose: 'gmail_oauth',
  });

  return oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: GMAIL_SCOPES,
    state,
  });
};

export const handleGoogleOAuthCallback = async (code, state) => {
  const decodedState = verifyAccessToken(state);
  if (decodedState.purpose !== 'gmail_oauth' || !decodedState.sub) {
    const err = new Error('Invalid OAuth state parameter.');
    err.statusCode = 400;
    throw err;
  }

  const userId = decodedState.sub;
  const oauth2Client = createOAuthClient();
  const { tokens } = await oauth2Client.getToken(code);
  oauth2Client.setCredentials(tokens);

  const oauth2Api = google.oauth2({ version: 'v2', auth: oauth2Client });
  const profileRes = await oauth2Api.userinfo.get();
  const providerEmail = (profileRes.data.email || '').toLowerCase().trim();

  if (!providerEmail) {
    const err = new Error('Unable to retrieve connected Gmail address.');
    err.statusCode = 400;
    throw err;
  }

  const existingAccount = await ConnectedEmailAccount.findOne({
    userId,
    providerEmail,
  }).select('+encryptedRefreshToken');

  const encryptedAccess = encryptSecret(tokens.access_token || '');
  const encryptedRefresh = tokens.refresh_token
    ? encryptSecret(tokens.refresh_token)
    : existingAccount?.encryptedRefreshToken || '';

  const account = await ConnectedEmailAccount.findOneAndUpdate(
    { userId, providerEmail },
    {
      $set: {
        provider: 'gmail',
        providerEmail,
        encryptedAccessToken: encryptedAccess,
        encryptedRefreshToken: encryptedRefresh,
        tokenExpiresAt: tokens.expiry_date ? new Date(tokens.expiry_date) : null,
        scopes: tokens.scope ? tokens.scope.split(' ') : GMAIL_SCOPES,
        status: 'active',
        lastError: '',
      },
    },
    { upsert: true, new: true, runValidators: true }
  );

  return account;
};

const getAuthorizedGmailClient = async (accountId, userId) => {
  const account = await ConnectedEmailAccount.findOne({
    _id: accountId,
    userId,
  }).select('+encryptedAccessToken +encryptedRefreshToken');

  if (!account) {
    const err = new Error('Connected Gmail account not found.');
    err.statusCode = 404;
    throw err;
  }

  const oauth2Client = createOAuthClient();
  const accessToken = decryptSecret(account.encryptedAccessToken);
  const refreshToken = decryptSecret(account.encryptedRefreshToken);

  oauth2Client.setCredentials({
    access_token: accessToken,
    refresh_token: refreshToken || undefined,
    expiry_date: account.tokenExpiresAt ? account.tokenExpiresAt.getTime() : undefined,
  });

  oauth2Client.on('tokens', async (newTokens) => {
    try {
      const updateFields = {
        status: 'active',
        lastError: '',
      };
      if (newTokens.access_token) {
        updateFields.encryptedAccessToken = encryptSecret(newTokens.access_token);
      }
      if (newTokens.refresh_token) {
        updateFields.encryptedRefreshToken = encryptSecret(newTokens.refresh_token);
      }
      if (newTokens.expiry_date) {
        updateFields.tokenExpiresAt = new Date(newTokens.expiry_date);
      }
      await ConnectedEmailAccount.findByIdAndUpdate(account._id, { $set: updateFields });
    } catch {
      // Token persistence errors are handled on subsequent sync/send calls
    }
  });

  const gmail = google.gmail({ version: 'v1', auth: oauth2Client });
  return { gmail, account };
};

const decodeBase64Url = (b64Url = '') => {
  if (!b64Url) return '';
  const normalized = b64Url.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(normalized, 'base64').toString('utf8');
};

const extractHeader = (headers = [], name) => {
  const found = headers.find((h) => h.name && h.name.toLowerCase() === name.toLowerCase());
  return found ? found.value : '';
};

const parseFromHeader = (rawFrom = '') => {
  const match = rawFrom.match(/^(?:"?([^"<]*)"?\s*)?<([^>]+)>$/);
  if (match) {
    return {
      name: (match[1] || '').trim(),
      email: (match[2] || '').trim().toLowerCase(),
    };
  }
  return {
    name: '',
    email: rawFrom.trim().toLowerCase(),
  };
};

const extractBodiesFromPayload = (payload) => {
  let bodyText = '';
  let bodyHtml = '';

  const walk = (part) => {
    if (!part) return;
    const mimeType = (part.mimeType || '').toLowerCase();
    const data = part.body?.data ? decodeBase64Url(part.body.data) : '';

    if (mimeType === 'text/plain' && data && !bodyText) {
      bodyText = data;
    } else if (mimeType === 'text/html' && data && !bodyHtml) {
      bodyHtml = data;
    }

    if (Array.isArray(part.parts)) {
      for (const subPart of part.parts) {
        walk(subPart);
      }
    }
  };

  walk(payload);
  return { bodyText, bodyHtml };
};

export const syncGmailAccountMessages = async (accountId, userId, maxResults = 20) => {
  const { gmail, account } = await getAuthorizedGmailClient(accountId, userId);

  try {
    const prefs = await UserPreference.findOne({ userId }).lean();
    const spamThreshold = prefs?.spamConfidenceThreshold ?? 0.75;
    const autoClassify = prefs?.autoClassifyOnSync ?? true;

    const listRes = await gmail.users.messages.list({
      userId: 'me',
      maxResults,
      q: '-in:trash',
    });

    const messageRefs = listRes.data.messages || [];
    let syncedCount = 0;
    let skippedExistingCount = 0;

    for (const ref of messageRefs) {
      if (!ref.id) continue;

      const existing = await Email.findOne({
        userId,
        externalMessageId: ref.id,
      }).lean();

      if (existing) {
        skippedExistingCount += 1;
        continue;
      }

      const fullRes = await gmail.users.messages.get({
        userId: 'me',
        id: ref.id,
        format: 'full',
      });

      const msg = fullRes.data;
      const headers = msg.payload?.headers || [];
      const fromParsed = parseFromHeader(extractHeader(headers, 'From'));
      const toRaw = extractHeader(headers, 'To');
      const subject = extractHeader(headers, 'Subject') || '(No Subject)';
      const dateHeader = extractHeader(headers, 'Date');
      const receivedAt = msg.internalDate
        ? new Date(Number.parseInt(msg.internalDate, 10))
        : dateHeader
          ? new Date(dateHeader)
          : new Date();

      const labelIds = new Set(msg.labelIds || []);
      const isRead = !labelIds.has('UNREAD');
      const isStarred = labelIds.has('STARRED');
      const isSpamLabel = labelIds.has('SPAM');

      const { bodyText, bodyHtml } = extractBodiesFromPayload(msg.payload);
      const plainText = bodyText || stripHtml(bodyHtml) || msg.snippet || '';

      let classification = {
        modelVersion: 'unclassified',
        predictedCategory: isSpamLabel ? 'Spam' : 'Other',
        confidence: 0.5,
        categoryScores: {},
        predictedPriority: 'Medium',
        priorityScore: 0.5,
        spamScore: isSpamLabel ? 0.9 : 0.05,
        isSpamPredicted: isSpamLabel,
        inferenceLatencyMs: 0,
      };

      if (autoClassify) {
        classification = await emailModelService.analyzeEmail({
          subject,
          bodyText: plainText,
          bodyHtml,
          snippet: msg.snippet || '',
          senderEmail: fromParsed.email,
          spamThreshold,
        });
      }

      const createdEmail = await Email.create({
        userId,
        connectedAccountId: account._id,
        externalMessageId: msg.id,
        threadId: msg.threadId || '',
        from: {
          name: fromParsed.name,
          email: fromParsed.email || 'unknown@sender.local',
        },
        to: toRaw
          ? toRaw
              .split(',')
              .map((addr) => addr.trim())
              .filter(Boolean)
          : [],
        subject,
        snippet: (msg.snippet || plainText).slice(0, 1000),
        bodyText: plainText,
        bodyHtml,
        receivedAt: Number.isNaN(receivedAt.getTime()) ? new Date() : receivedAt,
        isRead,
        isStarred,
        isSpam: Boolean(classification.isSpamPredicted || isSpamLabel),
        spamScore: classification.spamScore,
        category: classification.predictedCategory,
        categoryConfidence: classification.confidence,
        priority: classification.predictedPriority,
        priorityScore: classification.priorityScore,
        source: 'gmail',
      });

      if (autoClassify) {
        await ClassificationResult.create({
          emailId: createdEmail._id,
          userId,
          modelVersion: classification.modelVersion,
          predictedCategory: classification.predictedCategory,
          confidence: classification.confidence,
          categoryScores: classification.categoryScores,
          predictedPriority: classification.predictedPriority,
          priorityScore: classification.priorityScore,
          spamScore: classification.spamScore,
          isSpamPredicted: classification.isSpamPredicted,
          inferenceLatencyMs: classification.inferenceLatencyMs,
        });
      }

      syncedCount += 1;
    }

    account.lastSyncedAt = new Date();
    account.status = 'active';
    account.lastError = '';
    await account.save();

    return {
      accountId: account._id,
      providerEmail: account.providerEmail,
      syncedCount,
      skippedExistingCount,
      lastSyncedAt: account.lastSyncedAt,
    };
  } catch (err) {
    const status = err.code || err.response?.status;
    if (status === 401 || status === 403) {
      account.status = 'expired';
      account.lastError = err.message;
      await account.save();
    }
    throw err;
  }
};

export const sendConfirmedGmailMessage = async ({
  accountId,
  userId,
  to,
  subject,
  body,
  threadId = '',
}) => {
  const { gmail, account } = await getAuthorizedGmailClient(accountId, userId);

  const mimeLines = [
    `To: ${to}`,
    `Subject: ${subject}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'MIME-Version: 1.0',
    '',
    body,
  ];

  const rawBase64Url = Buffer.from(mimeLines.join('\r\n'), 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  const sentRes = await gmail.users.messages.send({
    userId: 'me',
    requestBody: {
      raw: rawBase64Url,
      ...(threadId ? { threadId } : {}),
    },
  });

  return {
    messageId: sentRes.data.id,
    threadId: sentRes.data.threadId || threadId,
    sentFrom: account.providerEmail,
    to,
    subject,
  };
};

export const purgeConnectedAccountData = async (accountId, userId) => {
  const account = await ConnectedEmailAccount.findOneAndDelete({
    _id: accountId,
    userId,
  });

  if (!account) {
    return null;
  }

  const emailDocs = await Email.find({
    userId,
    connectedAccountId: account._id,
  })
    .select('_id')
    .lean();

  const emailIds = emailDocs.map((d) => d._id);

  const [deletedResults, deletedEmails] = await Promise.all([
    emailIds.length > 0
      ? ClassificationResult.deleteMany({ userId, emailId: { $in: emailIds } })
      : { deletedCount: 0 },
    Email.deleteMany({ userId, connectedAccountId: account._id }),
  ]);

  return {
    providerEmail: account.providerEmail,
    deletedEmailsCount: deletedEmails.deletedCount || 0,
    deletedClassificationResultsCount: deletedResults.deletedCount || 0,
  };
};