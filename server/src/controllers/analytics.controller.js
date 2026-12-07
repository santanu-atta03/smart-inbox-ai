import { getInboxOverviewStats, getEmailTrendSeries } from '../services/analytics.service.js';

export const getAnalyticsOverview = async (req, res, next) => {
  try {
    const overview = await getInboxOverviewStats(req.user._id);
    return res.status(200).json({
      success: true,
      data: overview,
    });
  } catch (err) {
    return next(err);
  }
};

export const getAnalyticsTrends = async (req, res, next) => {
  try {
    const { granularity, days } = req.validated.query;
    const series = await getEmailTrendSeries(req.user._id, granularity, days);
    return res.status(200).json({
      success: true,
      data: series,
    });
  } catch (err) {
    return next(err);
  }
};