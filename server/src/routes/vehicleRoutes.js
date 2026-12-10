import { Router } from 'express';
import {
  createVehicle,
  getVehicleById,
  listVehicles,
  toggleVehicleStatus,
  updateVehicle,
} from '../controllers/vehicleController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { vehicleSchema, vehicleStatusSchema } from '../validators/vehicleValidator.js';

const router = Router();

router.use(authenticate);

router.get('/', listVehicles);
router.get('/:id', getVehicleById);

router.post('/', authorize('Admin', 'Operations'), validateBody(vehicleSchema), createVehicle);
router.put('/:id', authorize('Admin', 'Operations'), validateBody(vehicleSchema), updateVehicle);
router.patch(
  '/:id/status',
  authorize('Admin', 'Operations'),
  validateBody(vehicleStatusSchema),
  toggleVehicleStatus
);

export default router;
