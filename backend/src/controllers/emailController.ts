import type { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { emailQueue } from '../queues/emailQueue.js';
import { parseCSV } from '../services/csvParser.js';
import fs from 'fs';

const prisma = new PrismaClient();

export const scheduleEmail = async (req: Request, res: Response) => {
  const { senderId, recipient, subject, body, scheduledAt } = req.body;

  try {
    // Validate required fields
    if (!senderId || !recipient || !subject || !scheduledAt) {
      return res.status(400).json({ 
        success: false, 
        error: 'Missing required fields: senderId, recipient, subject, scheduledAt' 
      });
    }

    // Verify sender exists
    const sender = await prisma.sender.findUnique({ where: { id: senderId } });
    if (!sender) {
      return res.status(404).json({ success: false, error: 'Sender not found' });
    }

    // Create unique job identifier for idempotency
    const jobIdentifier = `${senderId}-${recipient}-${subject}-${new Date(scheduledAt).getTime()}`;
    
    // Check if this exact job already exists (idempotency)
    const existingJob = await prisma.emailJob.findFirst({
      where: {
        senderId,
        recipient,
        subject,
        scheduledAt: new Date(scheduledAt),
        status: { in: ['scheduled', 'sent'] }
      }
    });

    if (existingJob) {
      return res.status(200).json({ 
        success: true, 
        emailJob: existingJob,
        message: 'Email already scheduled'
      });
    }

    const emailJob = await prisma.emailJob.create({
      data: {
        senderId,
        recipient,
        subject,
        body: body || '',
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
        jobId: `email-${emailJob.id}` // Unique job ID for idempotency
      }
    );

    // Store BullMQ job ID for tracking
    await prisma.emailJob.update({
      where: { id: emailJob.id },
      data: { bullJobId: bullJob.id }
    });

    res.json({ success: true, emailJob });
  } catch (error: any) {
    console.error('Error scheduling email:', error);
    res.status(500).json({ success: false, error: error.message });
  }
};

export const bulkSchedule = async (req: Request, res: Response) => {
  const { senderId, subject, body, scheduledAt, delayBetweenEmails, hourlyLimit } = req.body;
  const files = req.files as { [fieldname: string]: Express.Multer.File[] };
  const csvFile = files?.file?.[0];
  const attachmentFiles = files?.attachments || [];

  try {
    if (!senderId || !subject || !scheduledAt) {
      return res.status(400).json({ 
        success: false, 
        error: 'Missing required fields: senderId, subject, scheduledAt' 
      });
    }

    // Verify sender exists
    const sender = await prisma.sender.findUnique({ where: { id: senderId } });
    if (!sender) {
      return res.status(404).json({ success: false, error: 'Sender not found' });
    }

    // Update sender's hourly limit if provided
    if (hourlyLimit) {
      await prisma.sender.update({
        where: { id: senderId },
        data: { hourlyLimit: parseInt(hourlyLimit) }
      });
      console.log(`Updated sender ${sender.email} hourly limit to ${hourlyLimit}`);
    }

    let recipients: string[] = [];

    // Parse CSV file if uploaded
    if (csvFile) {
      try {
        recipients = await parseCSV(csvFile.path);
        // Clean up uploaded file
        fs.unlinkSync(csvFile.path);
      } catch (parseError: any) {
        console.error('CSV parse error:', parseError);
        return res.status(400).json({ 
          success: false, 
          error: `Failed to parse CSV: ${parseError.message}` 
        });
      }
    }

    // Also check for recipients in body (from frontend)
    if (req.body.recipients) {
      try {
        const bodyRecipients = typeof req.body.recipients === 'string' 
          ? JSON.parse(req.body.recipients) 
          : req.body.recipients;
        recipients = [...recipients, ...bodyRecipients];
      } catch (e) {
        console.error('Failed to parse recipients from body:', e);
      }
    }

    if (recipients.length === 0) {
      return res.status(400).json({ 
        success: false, 
        error: 'No valid recipients found. Please upload a CSV file or provide recipients.' 
      });
    }

    // Remove duplicates
    recipients = [...new Set(recipients)];

    let currentScheduledTime = new Date(scheduledAt);
    const delay = parseInt(delayBetweenEmails as string) || 2;
    const createdJobs: any[] = [];
    const skippedJobs: any[] = [];

    for (const recipient of recipients) {
      // Check for existing job (idempotency)
      const existingJob = await prisma.emailJob.findFirst({
        where: {
          senderId,
          recipient,
          subject,
          scheduledAt: currentScheduledTime,
          status: { in: ['scheduled', 'sent'] }
        }
      });

      if (existingJob) {
        skippedJobs.push({ recipient, reason: 'Already scheduled' });
        continue;
      }

      const emailJob = await prisma.emailJob.create({
        data: {
          senderId,
          recipient,
          subject,
          body: body || '',
          scheduledAt: currentScheduledTime,
          status: 'scheduled',
        },
      });

      const jobDelay = currentScheduledTime.getTime() - Date.now();

      const bullJob = await emailQueue.add(
        'send-email',
        { emailJobId: emailJob.id },
        { 
          delay: jobDelay > 0 ? jobDelay : 0,
          jobId: `email-${emailJob.id}`
        }
      );

      await prisma.emailJob.update({
        where: { id: emailJob.id },
        data: { bullJobId: bullJob.id }
      });

      createdJobs.push(emailJob);

      // Increment time for next email
      currentScheduledTime = new Date(currentScheduledTime.getTime() + delay * 1000);
    }

    res.json({ 
      success: true, 
      count: createdJobs.length,
      skipped: skippedJobs.length,
      jobs: createdJobs,
      message: `Scheduled ${createdJobs.length} emails, skipped ${skippedJobs.length} duplicates`
    });
  } catch (error: any) {
    console.error('Bulk schedule error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
};

export const getJobs = async (req: Request, res: Response) => {
  try {
    const jobs = await prisma.emailJob.findMany({
      orderBy: { createdAt: 'desc' },
      include: { sender: true },
    });
    res.json({ success: true, jobs });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
};

export const getSenders = async (req: Request, res: Response) => {
  try {
    const senders = await prisma.sender.findMany();
    res.json({ success: true, senders });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
};

export const createSender = async (req: Request, res: Response) => {
  const { name, email, smtpHost, smtpPort, smtpUser, smtpPass, userId, hourlyLimit } = req.body;

  try {
    const sender = await prisma.sender.create({
      data: {
        name,
        email,
        smtpHost,
        smtpPort,
        smtpUser,
        smtpPass,
        userId,
        hourlyLimit: hourlyLimit || parseInt(process.env.MAX_EMAILS_PER_HOUR_PER_SENDER || '50'),
      },
    });
    res.json({ success: true, sender });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
};
