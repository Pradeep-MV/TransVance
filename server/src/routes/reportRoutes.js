import { Router } from 'express';
import { generateReport } from '../controllers/reportController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

// Unified endpoint for all 16 reports
router.get('/generate/:reportKey', generateReport);

// Explicit Section 18 report routes
router.get('/trips', (req, res, next) => {
  req.params.reportKey = req.query.type || 'trip-register';
  return generateReport(req, res, next);
});
router.get('/advances', (req, res, next) => {
  req.params.reportKey = req.query.type || 'advance-payment';
  return generateReport(req, res, next);
});
router.get('/payments', (req, res, next) => {
  req.params.reportKey = req.query.type || 'final-payment';
  return generateReport(req, res, next);
});
router.get('/outstanding', (req, res, next) => {
  req.params.reportKey = 'pending-outstanding';
  return generateReport(req, res, next);
});
router.get('/monthly-expenses', (req, res, next) => {
  req.params.reportKey = 'monthly-expenses';
  return generateReport(req, res, next);
});

export default router;
