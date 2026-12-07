import { Email } from '../models/Email.model.js';
import { Label } from '../models/Label.model.js';

const escapeRegex = (str = '') => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const listEmails = async (req, res, next) => {
  try {
    const {
      page = 1,
      limit = 25,
      search = '',
      category = '',
      priority = '',
      labelId = '',
      folder = 'inbox',
      isRead,
      isStarred,
      isSpam,
      sortBy = 'receivedAt',
      sortOrder = 'desc',
    } = req.validated.query;

    const filter = { userId: req.user._id };

    if (folder === 'inbox') {
      filter.isTrashed = false;
      filter.isArchived = false;
      filter.isSpam = false;
    } else if (folder === 'archive') {
      filter.isTrashed = false;
      filter.isArchived = true;
    } else if (folder === 'trash') {
      filter.isTrashed = true;
    } else if (folder === 'spam') {
      filter.isTrashed = false;
      filter.isSpam = true;
    } else if (folder === 'important') {
      filter.isTrashed = false;
      filter.priority = { $in: ['Critical', 'High'] };
    } else if (folder === 'all') {
      filter.isTrashed = false;
    }

    if (category && category.toLowerCase() !== 'all') {
      filter.category = new RegExp(`^${escapeRegex(category.trim())}$`, 'i');
    }

    if (priority && priority.toLowerCase() !== 'all') {
      filter.priority = priority;
    }

    if (labelId) {
      filter.labels = labelId;
    }

    if (typeof isRead === 'boolean') {
      filter.isRead = isRead;
    }

    if (typeof isStarred === 'boolean') {
      filter.isStarred = isStarred;
    }

    if (typeof isSpam === 'boolean') {
      filter.isSpam = isSpam;
    }

    if (search && search.trim()) {
      const safe = escapeRegex(search.trim());
      const pattern = new RegExp(safe, 'i');
      filter.$or = [
        { subject: pattern },
        { snippet: pattern },
        { bodyText: pattern },
        { 'from.email': pattern },
        { 'from.name': pattern },
      ];
    }

    const allowedSortFields = {
      receivedAt: 'receivedAt',
      priorityScore: 'priorityScore',
      spamScore: 'spamScore',
      subject: 'subject',
    };
    const sortField = allowedSortFields[sortBy] || 'receivedAt';
    const direction = sortOrder === 'asc' ? 1 : -1;

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(100, Math.max(1, Number(limit) || 25));
    const skip = (pageNum - 1) * limitNum;

    const [emails, totalCount] = await Promise.all([
      Email.find(filter)
        .populate('labels', 'name color')
        .sort({ [sortField]: direction, _id: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Email.countDocuments(filter),
    ]);

    const totalPages = Math.max(1, Math.ceil(totalCount / limitNum));

    return res.status(200).json({
      success: true,
      data: {
        emails,
        pagination: {
          page: pageNum,
          limit: limitNum,
          totalCount,
          totalPages,
          hasNextPage: pageNum < totalPages,
          hasPrevPage: pageNum > 1,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
};

export const getEmailById = async (req, res, next) => {
  try {
    const { emailId } = req.validated.params;
    const email = await Email.findOne({ _id: emailId, userId: req.user._id })
      .populate('labels', 'name color')
      .lean();

    if (!email) {
      return res.status(404).json({
        success: false,
        error: 'Email not found.',
      });
    }

    return res.status(200).json({
      success: true,
      data: { email },
    });
  } catch (err) {
    return next(err);
  }
};

export const updateEmailState = async (req, res, next) => {
  try {
    const { emailId } = req.validated.params;
    const body = req.validated.body;

    const email = await Email.findOne({ _id: emailId, userId: req.user._id });
    if (!email) {
      return res.status(404).json({
        success: false,
        error: 'Email not found.',
      });
    }

    if (typeof body.isRead === 'boolean') email.isRead = body.isRead;
    if (typeof body.isStarred === 'boolean') email.isStarred = body.isStarred;
    if (typeof body.isArchived === 'boolean') email.isArchived = body.isArchived;
    if (typeof body.isTrashed === 'boolean') email.isTrashed = body.isTrashed;
    if (typeof body.isSpam === 'boolean') {
      email.isSpam = body.isSpam;
      email.spamScore = body.isSpam ? Math.max(email.spamScore, 0.9) : Math.min(email.spamScore, 0.1);
      if (body.isSpam) {
        email.category = 'Spam';
      }
    }
    if (typeof body.category === 'string' && body.category.trim()) {
      email.category = body.category.trim();
    }
    if (body.priority) {
      email.priority = body.priority;
    }

    if (Array.isArray(body.labelIds)) {
      const validLabels = await Label.find({
        _id: { $in: body.labelIds },
        userId: req.user._id,
      })
        .select('_id')
        .lean();
      email.labels = validLabels.map((l) => l._id);
    }

    await email.save();
    await email.populate('labels', 'name color');

    return res.status(200).json({
      success: true,
      message: 'Email updated.',
      data: { email },
    });
  } catch (err) {
    return next(err);
  }
};

export const deleteEmailPermanently = async (req, res, next) => {
  try {
    const { emailId } = req.validated.params;
    const deleted = await Email.findOneAndDelete({
      _id: emailId,
      userId: req.user._id,
    });

    if (!deleted) {
      return res.status(404).json({
        success: false,
        error: 'Email not found.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Email permanently deleted.',
    });
  } catch (err) {
    return next(err);
  }
};

// In server/src/controllers/email.controller.js
export const bulkUpdateEmails = async (req, res, next) => {
  try {
    const { emailIds, action } = req.validated.body;
    const ownedFilter = { _id: { $in: emailIds }, userId: req.user._id };

    if (action === 'delete') {
      const delRes = await Email.deleteMany(ownedFilter);
      return res.status(200).json({
        success: true,
        message: `Permanently deleted ${delRes.deletedCount} emails.`,
        data: { modifiedCount: delRes.deletedCount },
      });
    }

    const updateMap = {
      markRead: { $set: { isRead: true } },
      markUnread: { $set: { isRead: false } },
      archive: { $set: { isArchived: true } },
      spam: { $set: { isSpam: true, category: 'Spam' } },
      notSpam: { $set: { isSpam: false, spamScore: 0.05 } },
      trash: { $set: { isTrashed: true } },
    };

    const updateDoc = updateMap[action];
    if (!updateDoc) {
      return res.status(400).json({ success: false, error: 'Unsupported bulk action.' });
    }

    const result = await Email.updateMany(ownedFilter, updateDoc);
    return res.status(200).json({
      success: true,
      message: `Applied "${action}" to ${result.modifiedCount} emails.`,
      data: { modifiedCount: result.modifiedCount },
    });
  } catch (err) {
    return next(err);
  }
};