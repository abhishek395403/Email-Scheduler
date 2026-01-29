import { PrismaClient } from '@prisma/client';
import { emailQueue } from '../queues/emailQueue.js';

const prisma = new PrismaClient();

/**
 * Recover and re-queue jobs on server restart
 * This ensures scheduled emails still send after a restart
 */
export const recoverJobs = async () => {
  console.log('[Recovery] Starting job recovery...');
  
  try {
    const now = new Date();
    
    // Find all scheduled jobs that should run in the future
    const scheduledJobs = await prisma.emailJob.findMany({
      where: {
        status: 'scheduled',
        scheduledAt: {
          gte: now
        }
      },
      orderBy: {
        scheduledAt: 'asc'
      }
    });

    console.log(`[Recovery] Found ${scheduledJobs.length} scheduled jobs to recover`);

    let recovered = 0;
    let skipped = 0;

    for (const job of scheduledJobs) {
      try {
        // Check if job already exists in BullMQ
        const jobId = `email-${job.id}`;
        const existingJob = await emailQueue.getJob(jobId);
        
        if (existingJob) {
          console.log(`[Recovery] Job ${jobId} already exists in queue, skipping`);
          skipped++;
          continue;
        }

        // Re-add job to queue
        const delay = job.scheduledAt.getTime() - Date.now();
        
        const bullJob = await emailQueue.add(
          'send-email',
          { emailJobId: job.id },
          {
            delay: delay > 0 ? delay : 0,
            jobId
          }
        );

        // Update database with BullMQ job ID
        await prisma.emailJob.update({
          where: { id: job.id },
          data: { bullJobId: bullJob.id || null }
        });

        recovered++;
        console.log(`[Recovery] Recovered job ${job.id} scheduled for ${job.scheduledAt}`);
        
      } catch (error: any) {
        console.error(`[Recovery] Failed to recover job ${job.id}:`, error.message);
      }
    }

    // Find jobs that were scheduled in the past but never sent (stale)
    const staleJobs = await prisma.emailJob.findMany({
      where: {
        status: 'scheduled',
        scheduledAt: {
          lt: now
        }
      }
    });

    if (staleJobs.length > 0) {
      console.log(`[Recovery] Found ${staleJobs.length} stale jobs (scheduled in past but not sent)`);
      
      // Optionally mark them as failed or try to send them now
      for (const staleJob of staleJobs) {
        await prisma.emailJob.update({
          where: { id: staleJob.id },
          data: {
            status: 'failed',
            error: 'Job became stale during server downtime'
          }
        });
      }
    }

    console.log(`[Recovery] Recovery complete: ${recovered} recovered, ${skipped} skipped, ${staleJobs.length} marked as stale`);
    
  } catch (error) {
    console.error('[Recovery] Job recovery failed:', error);
    throw error;
  }
};
