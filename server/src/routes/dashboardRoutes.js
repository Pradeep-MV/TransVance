import { Router } from 'express';
import {
  fetchCharts,
  fetchRecentActivity,
  fetchSummary,
  searchGlobal,
} from '../controllers/dashboardController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/summary', fetchSummary);
router.get('/charts', fetchCharts);
router.get('/recent-activity', fetchRecentActivity);
router.get('/search', searchGlobal);

export default router;
