import { Router } from 'express';
import { googleAuth, getProfile } from '../controllers/userController.js';
import { authMiddleware } from '../middleware/auth.js';

const router = Router();

router.post('/google', googleAuth);
router.get('/profile', authMiddleware, getProfile);

export default router;
