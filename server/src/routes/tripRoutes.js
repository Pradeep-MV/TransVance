import { Router } from 'express';
import {
  approveTripFare,
  assignAccountsUser,
  createTrip,
  deleteTrip,
  downloadTripDocument,
  getTripById,
  listAccountsAssignees,
  listTrips,
  updateTrip,
  updateTripStatus,
  uploadTripDocument,
} from '../controllers/tripController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { uploadTripDocMiddleware } from '../middleware/upload.js';
import {
  approveFareSchema,
  assignAccountsSchema,
  tripSchema,
  updateTripStatusSchema,
} from '../validators/tripValidator.js';

const router = Router();

router.use(authenticate);

router.get('/', listTrips);
router.get('/accounts-assignees', authorize('Admin', 'Operations'), listAccountsAssignees);
router.get('/:id', getTripById);
router.get('/:id/documents/:docId', downloadTripDocument);

router.post('/', authorize('Admin', 'Operations'), validateBody(tripSchema), createTrip);
router.put('/:id', authorize('Admin', 'Operations'), validateBody(tripSchema), updateTrip);
router.delete('/:id', authorize('Admin', 'Operations'), deleteTrip);
router.patch(
  '/:id/status',
  authorize('Admin', 'Operations'),
  validateBody(updateTripStatusSchema),
  updateTripStatus
);
router.patch(
  '/:id/assign-accounts',
  authorize('Admin'),
  validateBody(assignAccountsSchema),
  assignAccountsUser
);
router.post(
  '/:id/approve-fare',
  authorize('Admin'),
  validateBody(approveFareSchema),
  approveTripFare
);
router.post(
  '/:id/documents',
  authorize('Admin', 'Operations'),
  uploadTripDocMiddleware.single('file'),
  uploadTripDocument
);

export default router;
