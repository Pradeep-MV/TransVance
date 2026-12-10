import { Router } from 'express';
import {
  getPersonSettlement,
  getTripSettlement,
  listSettlements,
} from '../controllers/settlementController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, authorize('Admin', 'Accounts'));

router.get('/', listSettlements);
router.get('/person/:personId', getPersonSettlement);
router.get('/:tripId', getTripSettlement);

export default router;
