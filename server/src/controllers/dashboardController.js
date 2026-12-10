import { asyncHandler, sendSuccess } from '../utils/apiResponse.js';
import {
  getDashboardCharts,
  getDashboardSummary,
  getRecentActivity,
  globalSearch,
} from '../services/dashboardService.js';

export const fetchSummary = asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;
  const summary = await getDashboardSummary({ startDate, endDate, user: req.user });
  return sendSuccess(res, {
    message: 'Dashboard summary fetched',
    data: summary,
  });
});

export const fetchCharts = asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;
  const charts = await getDashboardCharts({ startDate, endDate, user: req.user });
  return sendSuccess(res, {
    message: 'Dashboard charts fetched',
    data: charts,
  });
});

export const fetchRecentActivity = asyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;
  const activity = await getRecentActivity({ startDate, endDate, user: req.user });
  return sendSuccess(res, {
    message: 'Recent activity fetched',
    data: activity,
  });
});

export const searchGlobal = asyncHandler(async (req, res) => {
  const { q = '' } = req.query;
  const results = await globalSearch(q, req.user);
  return sendSuccess(res, {
    message: 'Global search results',
    data: results,
  });
});
