import { Email } from '../models/Email.model.js';
import { ClassificationResult } from '../models/ClassificationResult.model.js';
import { EmailFeedback } from '../models/EmailFeedback.model.js';
import { UserPreference } from '../models/UserPreference.model.js';
import { emailModelService } from '../ml/modelService.js';
import { generateReplySuggestions } from '../ml/replyGenerator.js';
import { normalizeEmailText } from '../ml/textPreprocessor.js';

export const getModelInfo = async (req, res, next) => {
  try {
    const info = await emailModelService.getModelMetadata();
    return res.status(200).json({
      success: true,
      data: info,
    });
  } catch (err) {
    return next(err);
  }
};

export const classifyIncomingEmail = async (req, res, next) => {
  try {
    const { subject, bodyText, bodyHtml, snippet, senderEmail, emailId } = req.validated.body;

    const prefs = await UserPreference.findOne({ userId: req.user._id }).lean();
    const spamThreshold = prefs?.spamConfidenceThreshold ?? 0.75;

    const prediction = await emailModelService.analyzeEmail({
      subject,
      bodyText,
      bodyHtml,
      snippet,
      senderEmail,
      spamThreshold,
    });

    let linkedEmail = null;
    if (emailId) {
      linkedEmail = await Email.findOne({ _id: emailId, userId: req.user._id });
      if (!linkedEmail) {
        return res.status(404).json({
          success: false,
          error: 'Target email not found for this user.',
        });
      }

      linkedEmail.category = prediction.predictedCategory;
      linkedEmail.categoryConfidence = prediction.confidence;
      linkedEmail.priority = prediction.predictedPriority;
      linkedEmail.priorityScore = prediction.priorityScore;
      linkedEmail.spamScore = prediction.spamScore;
      linkedEmail.isSpam = prediction.isSpamPredicted;
      await linkedEmail.save();

      await ClassificationResult.create({
        emailId: linkedEmail._id,
        userId: req.user._id,
        modelVersion: prediction.modelVersion,
        predictedCategory: prediction.predictedCategory,
        confidence: prediction.confidence,
        categoryScores: prediction.categoryScores,
        predictedPriority: prediction.predictedPriority,
        priorityScore: prediction.priorityScore,
        spamScore: prediction.spamScore,
        isSpamPredicted: prediction.isSpamPredicted,
        inferenceLatencyMs: prediction.inferenceLatencyMs,
      });
    }

    return res.status(200).json({
      success: true,
      data: {
        ...prediction,
        emailId: linkedEmail ? linkedEmail._id : null,
      },
    });
  } catch (err) {
    return next(err);
  }
};

export const scorePriorityAndSpam = async (req, res, next) => {
  try {
    const { subject, bodyText, bodyHtml, snippet, senderEmail } = req.validated.body;
    const prefs = await UserPreference.findOne({ userId: req.user._id }).lean();
    const spamThreshold = prefs?.spamConfidenceThreshold ?? 0.75;

    const prediction = await emailModelService.analyzeEmail({
      subject,
      bodyText,
      bodyHtml,
      snippet,
      senderEmail,
      spamThreshold,
    });

    return res.status(200).json({
      success: true,
      data: {
        modelVersion: prediction.modelVersion,
        predictedCategory: prediction.predictedCategory,
        priority: prediction.predictedPriority,
        priorityScore: prediction.priorityScore,
        spamScore: prediction.spamScore,
        isSpam: prediction.isSpamPredicted,
      },
    });
  } catch (err) {
    return next(err);
  }
};

export const suggestEmailReply = async (req, res, next) => {
  try {
    const { emailId, subject, bodyText, bodyHtml, snippet, from, customInstructions } =
      req.validated.body;

    let contextData = {
      subject: subject || '',
      bodyText: bodyText || '',
      bodyHtml: bodyHtml || '',
      snippet: snippet || '',
      from: from || {},
      category: 'Other',
      priority: 'Medium',
    };

    if (emailId) {
      const emailDoc = await Email.find({ userId: req.user._id, threadId: emailDoc.threadId }).sort({ receivedAt: 1 }).limit(8).lean();
      if (!emailDoc) {
        return res.status(404).json({
          success: false,
          error: 'Email not found for this user.',
        });
      }

      contextData = {
        subject: subject || emailDoc.subject,
        bodyText: bodyText || emailDoc.bodyText,
        bodyHtml: bodyHtml || emailDoc.bodyHtml,
        snippet: snippet || emailDoc.snippet,
        from: from || emailDoc.from,
        category: emailDoc.category,
        priority: emailDoc.priority,
      };
    }

    const suggestions = generateReplySuggestions({
      ...contextData,
      customInstructions: customInstructions || '',
    });

    return res.status(200).json({
      success: true,
      data: suggestions,
    });
  } catch (err) {
    return next(err);
  }
};

export const submitClassificationFeedback = async (req, res, next) => {
  try {
    const {
      emailId,
      correctedCategory,
      correctedPriority,
      correctedIsSpam,
    } = req.validated.body;

    const emailDoc = await Email.findOne({ _id: emailId, userId: req.user._id });
    if (!emailDoc) {
      return res.status(404).json({
        success: false,
        error: 'Email not found for this user.',
      });
    }

    const predictedCategory = emailDoc.category || 'Other';
    const predictedPriority = emailDoc.priority || 'Medium';
    const predictedIsSpam = Boolean(emailDoc.isSpam);

    const snapshot =
      normalizeEmailText({
        subject: emailDoc.subject,
        bodyText: emailDoc.bodyText,
        bodyHtml: emailDoc.bodyHtml,
        snippet: emailDoc.snippet,
      }) || `${emailDoc.subject} ${emailDoc.snippet}`.trim();

    const feedback = await EmailFeedback.create({
      userId: req.user._id,
      emailId: emailDoc._id,
      predictedCategory,
      correctedCategory: correctedCategory || predictedCategory,
      predictedPriority,
      correctedPriority: correctedPriority ?? null,
      predictedIsSpam,
      correctedIsSpam: typeof correctedIsSpam === 'boolean' ? correctedIsSpam : null,
      trainingTextSnapshot: snapshot.slice(0, 10000),
      usedInTraining: false,
    });

    if (correctedCategory) {
      emailDoc.category = correctedCategory;
      emailDoc.categoryConfidence = 1.0;
    }
    if (correctedPriority) {
      emailDoc.priority = correctedPriority;
    }
    if (typeof correctedIsSpam === 'boolean') {
      emailDoc.isSpam = correctedIsSpam;
      emailDoc.spamScore = correctedIsSpam ? 0.99 : 0.01;
    }
    await emailDoc.save();

    return res.status(201).json({
      success: true,
      message:
        'Feedback stored for the training dataset. Model weights update when a retraining pipeline runs.',
      data: {
        feedback,
        email: emailDoc,
      },
    });
  } catch (err) {
    return next(err);
  }
};