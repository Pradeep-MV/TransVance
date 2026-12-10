import { Router } from 'express';
import {
  createPayment,
  listPayments,
  reversePayment,
} from '../controllers/paymentController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createPaymentSchema, reversePaymentSchema } from '../validators/paymentValidator.js';

const router = Router();

router.use(authenticate, authorize('Admin', 'Accounts'));

router.get('/', listPayments);
router.post('/', validateBody(createPaymentSchema), createPayment);
router.post('/:id/reverse', validateBody(reversePaymentSchema), reversePayment);

export default router;
