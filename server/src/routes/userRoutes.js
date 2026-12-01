import { Router } from 'express';
import {
  createUser,
  listUsers,
  toggleUserStatus,
  updateUser,
} from '../controllers/userController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import {
  createUserSchema,
  toggleUserStatusSchema,
  updateUserSchema,
} from '../validators/userValidator.js';

const router = Router();

router.use(authenticate, authorize('Admin'));

router.get('/', listUsers);
router.post('/', validateBody(createUserSchema), createUser);
router.put('/:id', validateBody(updateUserSchema), updateUser);
router.patch('/:id/status', validateBody(toggleUserStatusSchema), toggleUserStatus);

export default router;
