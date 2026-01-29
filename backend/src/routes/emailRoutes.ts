import { Router } from 'express';
import multer from 'multer';
import {
  scheduleEmail,
  bulkSchedule,
  getJobs,
  getSenders,
  createSender,
} from '../controllers/emailController.js';

const router = Router();
const upload = multer({ dest: 'uploads/' });

router.post('/schedule-email', scheduleEmail);
router.post('/bulk-schedule', upload.fields([
  { name: 'file', maxCount: 1 },
  { name: 'attachments', maxCount: 10 }
]), bulkSchedule);
router.get('/jobs', getJobs);
router.get('/senders', getSenders);
router.post('/senders', createSender);

export default router;
