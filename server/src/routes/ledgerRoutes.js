import { Router } from 'express';
import { getPersonLedger } from '../controllers/ledgerController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, authorize('Admin', 'Accounts'));

router.get('/person/:personId', getPersonLedger);

export default router;
