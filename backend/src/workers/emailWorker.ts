import { Worker, Job } from 'bullmq';
import { Redis } from 'ioredis';
import { PrismaClient } from '@prisma/client';
import { createTransporter, sendEmail } from '../services/emailService.js';
import { checkAndIncrementRateLimit, decrementRateLimit } from '../services/rateLimiter.js';

const prisma = new PrismaClient();
const connection = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
  maxRetriesPerRequest: null,
});

const WORKER_CONCURRENCY = parseInt(process.env.WORKER_CONCURRENCY || '5');
const DELAY_BETWEEN_EMAILS = parseInt(process.env.DELAY_BETWEEN_EMAILS_MS || '2000');

export const emailWorker = new Worker(
  'email-queue',
  async (job: Job) => {
    const { emailJobId } = job.data;

    console.log(`[Worker] Processing job ${job.id} for emailJobId ${emailJobId}`);

    const emailJob = await prisma.emailJob.findUnique({
      where: { id: emailJobId },
      include: { sender: true },
    });

    if (!emailJob) {
      console.error(`[Worker] EmailJob ${emailJobId} not found`);
      throw new Error(`EmailJob ${emailJobId} not found`);
    }

    // Skip if already sent
    if (emailJob.status === 'sent') {
      console.log(`[Worker] EmailJob ${emailJobId} already sent, skipping`);
      return;
    }

    try {
      // Redis-based atomic rate limit check
      const rateLimit = await checkAndIncrementRateLimit(
        emailJob.senderId,
        emailJob.sender.hourlyLimit
      );

      if (!rateLimit.allowed) {
        console.log(`[Worker] Rate limit hit for ${emailJob.sender.email}. ${rateLimit.current}/${rateLimit.limit}. Rescheduling to ${rateLimit.resetAt}`);
        
        // Decrement since we haven't actually sent
        await decrementRateLimit(emailJob.senderId);
        
        // Calculate delay to next hour
        const delayMs = rateLimit.resetAt.getTime() - Date.now();
        
        // Move job to delayed state and throw error to prevent completion
        await job.moveToDelayed(Date.now() + delayMs, job.token!);
        
        // Throw error to tell BullMQ this job is being rescheduled (prevents completion)
        throw new Error('RATE_LIMIT_RESCHEDULED');
      }

      console.log(`[Worker] Rate limit OK: ${rateLimit.current}/${rateLimit.limit} for ${emailJob.sender.email}`);

      // Create SMTP transporter
      const transporter = await createTransporter({
        host: emailJob.sender.smtpHost,
        port: emailJob.sender.smtpPort,
        user: emailJob.sender.smtpUser,
        pass: emailJob.sender.smtpPass,
      });

      // Send email
      const info = await sendEmail(transporter, {
        from: `"${emailJob.sender.name}" <${emailJob.sender.email}>`,
        to: emailJob.recipient,
        subject: emailJob.subject,
        text: emailJob.body,
      });

      // Update job status
      await prisma.emailJob.update({
        where: { id: emailJobId },
        data: {
          status: 'sent',
          sentAt: new Date(),
        },
      });

      console.log(`[Worker] ✅ Email sent to ${emailJob.recipient} (job ${emailJobId})`);
      console.log(`[Worker] Preview URL: ${(info as any).messageUrl || 'N/A'}`);
      
    } catch (error: any) {
      console.error(`[Worker] ❌ Failed to send email for job ${emailJobId}:`, error.message);
      
      // Rollback rate limit if send failed
      try {
        await decrementRateLimit(emailJob.senderId);
      } catch (rollbackError) {
        console.error(`[Worker] Failed to rollback rate limit:`, rollbackError);
      }
      
      // Update job with error
      await prisma.emailJob.update({
        where: { id: emailJobId },
        data: {
          status: 'failed',
          error: error.message,
        },
      });
      
      throw error;
    }
  },
  {
    connection,
    concurrency: WORKER_CONCURRENCY,
    limiter: {
      max: 1, // 1 job per duration
      duration: DELAY_BETWEEN_EMAILS, // Configurable delay between sends
    },
  }
);

emailWorker.on('completed', (job) => {
  console.log(`[Worker] Job ${job.id} completed successfully`);
});

emailWorker.on('failed', (job, err) => {
  // Don't log rate limit reschedules as errors
  if (err.message === 'RATE_LIMIT_RESCHEDULED') {
    console.log(`[Worker] Job ${job?.id} rescheduled due to rate limit`);
  } else {
    console.error(`[Worker] Job ${job?.id} failed:`, err.message);
  }
});

emailWorker.on('error', (err) => {
  console.error('[Worker] Worker error:', err);
});

console.log(`[Worker] Email worker started with concurrency=${WORKER_CONCURRENCY}, delay=${DELAY_BETWEEN_EMAILS}ms`);
