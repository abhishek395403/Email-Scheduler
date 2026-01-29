import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { emailQueue } from './queues/emailQueue.js';

// Import worker to start it
import './workers/emailWorker.js';

// Import job recovery
import { recoverJobs } from './startup/recoverJobs.js';

import emailRoutes from './routes/emailRoutes.js';
import userRoutes from './routes/userRoutes.js';

dotenv.config();

const app = express();
const prisma = new PrismaClient();

app.use(cors());
app.use(express.json());

app.use('/api', emailRoutes);
app.use('/api/user', userRoutes);

const PORT = process.env.PORT || 5000;

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Basic route to schedule an email (for testing)
app.post('/api/schedule', async (req, res) => {
  const { senderId, recipient, subject, body, scheduledAt } = req.body;

  try {
    const emailJob = await prisma.emailJob.create({
      data: {
        senderId,
        recipient,
        subject,
        body,
        scheduledAt: new Date(scheduledAt),
        status: 'scheduled',
      },
    });

    const delay = new Date(scheduledAt).getTime() - Date.now();

    const bullJob = await emailQueue.add(
      'send-email',
      { emailJobId: emailJob.id },
      { 
        delay: delay > 0 ? delay : 0,
        jobId: `email-${emailJob.id}`
      }
    );

    await prisma.emailJob.update({
      where: { id: emailJob.id },
      data: { bullJobId: bullJob.id || null }
    });

    res.json({ success: true, jobId: emailJob.id });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Start server and recover jobs
app.listen(PORT, async () => {
  console.log(`🚀 Server running on port ${PORT}`);
  
  // Recover scheduled jobs after restart
  try {
    await recoverJobs();
  } catch (error) {
    console.error('Failed to recover jobs on startup:', error);
  }
});
