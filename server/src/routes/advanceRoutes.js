import { Router } from 'express';
import {
  allocateAdvanceToTrip,
  createAdvance,
  getAdvanceById,
  listAdvances,
  reverseAdvance,
  updateAdvance,
} from '../controllers/advanceController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import {
  allocateAdvanceSchema,
  createAdvanceSchema,
  reverseAdvanceSchema,
  updateAdvanceSchema,
} from '../validators/advanceValidator.js';

const router = Router();

router.use(authenticate, authorize('Admin', 'Accounts'));

router.get('/', listAdvances);
router.get('/:id', getAdvanceById);
router.post('/', validateBody(createAdvanceSchema), createAdvance);
router.put('/:id', validateBody(updateAdvanceSchema), updateAdvance);
router.post('/:id/allocate', validateBody(allocateAdvanceSchema), allocateAdvanceToTrip);
router.post('/:id/reverse', validateBody(reverseAdvanceSchema), reverseAdvance);

export default router;
