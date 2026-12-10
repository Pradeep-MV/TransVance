import { Router } from 'express';
import {
  authorizeInvoiceDownload,
  getInvoiceById,
  getInvoiceByTripId,
  listInvoices,
  syncAllInvoices,
} from '../controllers/invoiceController.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', listInvoices);
router.post('/sync', authorize('Admin'), syncAllInvoices);
router.get('/trip/:tripId', getInvoiceByTripId);
router.get('/:id', getInvoiceById);
router.get('/:id/download', authorize('Admin', 'Accounts'), authorizeInvoiceDownload);

export default router;
