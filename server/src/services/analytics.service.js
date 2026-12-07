import mongoose from 'mongoose';
import { Email } from '../models/Email.model.js';

const toObjectId = (userId) =>
  typeof userId === 'string' ? new mongoose.Types.ObjectId(userId) : userId;

export const getInboxOverviewStats = async (userId) => {
  const uid = toObjectId(userId);

  const [result] = await Email.aggregate([
    { $match: { userId: uid, isTrashed: false } },
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              totalEmails: { $sum: 1 },
              unreadEmails: {
                $sum: { $cond: [{ $eq: ['$isRead', false] }, 1, 0] },
              },
              readEmails: {
                $sum: { $cond: [{ $eq: ['$isRead', true] }, 1, 0] },
              },
              starredEmails: {
                $sum: { $cond: [{ $eq: ['$isStarred', true] }, 1, 0] },
              },
              archivedEmails: {
                $sum: { $cond: [{ $eq: ['$isArchived', true] }, 1, 0] },
              },
              spamEmails: {
                $sum: { $cond: [{ $eq: ['$isSpam', true] }, 1, 0] },
              },
              avgCategoryConfidence: { $avg: '$categoryConfidence' },
            },
          },
        ],
        byCategory: [
          {
            $group: {
              _id: { $ifNull: ['$category', 'Other'] },
              count: { $sum: 1 },
            },
          },
          { $sort: { count: -1 } },
        ],
        byPriority: [
          {
            $group: {
              _id: { $ifNull: ['$priority', 'Medium'] },
              count: { $sum: 1 },
            },
          },
          { $sort: { count: -1 } },
        ],
        topSenders: [
          {
            $group: {
              _id: { $ifNull: ['$from.email', 'unknown'] },
              name: { $first: '$from.name' },
              count: { $sum: 1 },
              unreadCount: {
                $sum: { $cond: [{ $eq: ['$isRead', false] }, 1, 0] },
              },
            },
          },
          { $sort: { count: -1 } },
          { $limit: 10 },
        ],
      },
    },
  ]);

  const summary = result?.totals?.[0] || {
    totalEmails: 0,
    unreadEmails: 0,
    readEmails: 0,
    starredEmails: 0,
    archivedEmails: 0,
    spamEmails: 0,
    avgCategoryConfidence: 0,
  };

  const spamRate =
    summary.totalEmails > 0
      ? Number(((summary.spamEmails / summary.totalEmails) * 100).toFixed(2))
      : 0;

  const readRate =
    summary.totalEmails > 0
      ? Number(((summary.readEmails / summary.totalEmails) * 100).toFixed(2))
      : 0;

  return {
    summary: {
      totalEmails: summary.totalEmails,
      unreadEmails: summary.unreadEmails,
      readEmails: summary.readEmails,
      starredEmails: summary.starredEmails,
      archivedEmails: summary.archivedEmails,
      spamEmails: summary.spamEmails,
      spamRatePercent: spamRate,
      readRatePercent: readRate,
      avgCategoryConfidence: Number((summary.avgCategoryConfidence || 0).toFixed(4)),
    },
    categoryDistribution: (result?.byCategory || []).map((item) => ({
      category: item._id,
      count: item.count,
    })),
    priorityDistribution: (result?.byPriority || []).map((item) => ({
      priority: item._id,
      count: item.count,
    })),
    topSenders: (result?.topSenders || []).map((sender) => ({
      email: sender._id,
      name: sender.name || '',
      count: sender.count,
      unreadCount: sender.unreadCount,
    })),
  };
};

export const getEmailTrendSeries = async (userId, granularity = 'daily', days = 14) => {
  const uid = toObjectId(userId);
  const lookbackDays = Math.min(365, Math.max(1, Number(days) || 14));
  const startDate = new Date();
  startDate.setUTCDate(startDate.getUTCDate() - lookbackDays);
  startDate.setUTCHours(0, 0, 0, 0);

  const unitMap = {
    daily: 'day',
    weekly: 'week',
    monthly: 'month',
  };
  const dateUnit = unitMap[granularity] || 'day';

  const rows = await Email.aggregate([
    {
      $match: {
        userId: uid,
        isTrashed: false,
        receivedAt: { $gte: startDate },
      },
    },
    {
      $addFields: {
        bucketDate: {
          $dateTrunc: {
            date: '$receivedAt',
            unit: dateUnit,
            timezone: 'UTC',
          },
        },
      },
    },
    {
      $group: {
        _id: '$bucketDate',
        total: { $sum: 1 },
        unread: { $sum: { $cond: [{ $eq: ['$isRead', false] }, 1, 0] } },
        spam: { $sum: { $cond: [{ $eq: ['$isSpam', true] }, 1, 0] } },
        highOrCritical: {
          $sum: {
            $cond: [{ $in: ['$priority', ['Critical', 'High']] }, 1, 0],
          },
        },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  return {
    granularity: dateUnit === 'day' ? 'daily' : dateUnit === 'week' ? 'weekly' : 'monthly',
    lookbackDays,
    points: rows.map((row) => ({
      periodStart: row._id,
      label:
        dateUnit === 'month'
          ? new Date(row._id).toISOString().slice(0, 7)
          : new Date(row._id).toISOString().slice(0, 10),
      total: row.total,
      unread: row.unread,
      spam: row.spam,
      highOrCritical: row.highOrCritical,
    })),
  };
};