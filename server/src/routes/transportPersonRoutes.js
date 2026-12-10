import { Router } from 'express';
import {
  createTransportPerson,
  getTransportPersonById,
  listTransportPersons,
  toggleTransportPersonStatus,
  updateTransportPerson,
} from '../controllers/transportPersonController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import {
  transportPersonSchema,
  transportPersonStatusSchema,
} from '../validators/transportPersonValidator.js';

const router = Router();

router.use(authenticate);

router.get('/', listTransportPersons);
router.get('/:id', getTransportPersonById);

router.post('/', authorize('Admin', 'Operations'), validateBody(transportPersonSchema), createTransportPerson);
router.put('/:id', authorize('Admin', 'Operations'), validateBody(transportPersonSchema), updateTransportPerson);
router.patch(
  '/:id/status',
  authorize('Admin', 'Operations'),
  validateBody(transportPersonStatusSchema),
  toggleTransportPersonStatus
);

export default router;
