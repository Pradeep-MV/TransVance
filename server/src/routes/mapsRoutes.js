import { Router } from 'express';
import {
  computeRoute,
  fetchPlaceDetails,
  getMapsStatus,
  searchPlaces,
} from '../controllers/mapsController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { routeCalculationSchema } from '../validators/mapsValidator.js';

const router = Router();

router.use(authenticate);

router.get('/status', getMapsStatus);
router.get('/places/autocomplete', searchPlaces);
router.get('/places/details', fetchPlaceDetails);
router.post('/route', authorize('Admin', 'Operations'), validateBody(routeCalculationSchema), computeRoute);

export default router;
