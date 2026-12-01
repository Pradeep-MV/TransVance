import { Router } from 'express';
import {
  getRecentAuditLogs,
  getSettings,
  updateSettings,
} from '../controllers/settingsController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { updateSettingsSchema } from '../validators/settingsValidator.js';

const router = Router();

router.use(authenticate);

router.get('/', getSettings);
router.put('/', authorize('Admin'), validateBody(updateSettingsSchema), updateSettings);
router.get('/audit-logs', authorize('Admin'), getRecentAuditLogs);

export default router;
