import { ConnectedEmailAccount } from '../models/ConnectedEmailAccount.model.js';
import {
  buildGoogleAuthUrl,
  handleGoogleOAuthCallback,
  syncGmailAccountMessages,
  sendConfirmedGmailMessage,
} from '../services/gmail.service.js';
import { env } from '../config/env.js';

export const getGmailAuthUrl = async (req, res, next) => {
  try {
    const authUrl = buildGoogleAuthUrl(req.user._id);
    return res.status(200).json({
      success: true,
      data: { authUrl },
    });
  } catch (err) {
    return next(err);
  }
};

export const gmailOAuthCallback = async (req, res, next) => {
  try {
    const { code, state, error } = req.query;

    if (error) {
      return res.redirect(
        `${env.clientUrl}/settings?gmail=error&reason=${encodeURIComponent(String(error))}`
      );
    }

    if (!code || !state) {
      return res.status(400).json({
        success: false,
        error: 'Missing OAuth authorization code or state.',
      });
    }

    const account = await handleGoogleOAuthCallback(String(code), String(state));

    return res.redirect(
      `${env.clientUrl}/settings?gmail=connected&email=${encodeURIComponent(account.providerEmail)}`
    );
  } catch (err) {
    return next(err);
  }
};

export const listConnectedAccounts = async (req, res, next) => {
  try {
    const accounts = await ConnectedEmailAccount.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      data: { accounts },
    });
  } catch (err) {
    return next(err);
  }
};

export const syncGmailInbox = async (req, res, next) => {
  try {
    const { accountId, maxResults } = req.validated.body;
    const summary = await syncGmailAccountMessages(accountId, req.user._id, maxResults);

    return res.status(200).json({
      success: true,
      message: 'Gmail inbox synchronized.',
      data: summary,
    });
  } catch (err) {
    return next(err);
  }
};

export const sendGmailEmail = async (req, res, next) => {
  try {
    const { accountId, to, subject, body, threadId, confirmed } = req.validated.body;

    if (confirmed !== true) {
      return res.status(400).json({
        success: false,
        error: 'Explicit user confirmation (confirmed: true) is required before sending an email.',
      });
    }

    const result = await sendConfirmedGmailMessage({
      accountId,
      userId: req.user._id,
      to,
      subject,
      body,
      threadId,
    });

    return res.status(200).json({
      success: true,
      message: 'Email sent after user confirmation.',
      data: result,
    });
  } catch (err) {
    return next(err);
  }
};

export const disconnectGmailAccount = async (req, res, next) => {
  try {
    const { accountId } = req.validated.params;
    const purgeData = req.query.purge === 'true';

    if (purgeData) {
      const summary = await purgeConnectedAccountData(accountId, req.user._id);
      if (!summary) {
        return res.status(404).json({
          success: false,
          error: 'Connected Gmail account not found.',
        });
      }
      return res.status(200).json({
        success: true,
        message: 'Gmail account disconnected, encrypted tokens removed, and synced data purged.',
        data: summary,
      });
    }

    const deleted = await ConnectedEmailAccount.findOneAndDelete({
      _id: accountId,
      userId: req.user._id,
    });

    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Connected Gmail account not found.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Gmail account disconnected and encrypted tokens removed.',
    });
  } catch (err) {
    return next(err);
  }
};