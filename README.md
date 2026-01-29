# 🚀 ReachInbox Email Scheduler - Production-Ready Implementation

A production-grade email scheduler service built with **TypeScript**, **Express.js**, **BullMQ**, **Redis**, and **PostgreSQL**. This system reliably schedules and sends emails at scale with proper rate limiting, concurrency control, and crash recovery.

## 📋 Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Setup Instructions](#setup-instructions)
- [Configuration](#configuration)
- [How It Works](#how-it-works)
- [API Documentation](#api-documentation)
- [Testing](#testing)

## ✨ Features

### Core Requirements ✅
- ✅ **Email Scheduling** - Schedule emails via API for specific future times
- ✅ **BullMQ Integration** - Persistent job scheduler using BullMQ + Redis (no cron)
- ✅ **Ethereal SMTP** - Sends emails via Ethereal Email for testing
- ✅ **Crash Recovery** - Jobs survive server restarts without data loss or duplication
- ✅ **Google OAuth** - Real Google OAuth login integration
- ✅ **Modern Dashboard** - React frontend matching Figma design

### Advanced Features ✅
- ✅ **Redis-based Rate Limiting** - Atomic operations prevent race conditions
- ✅ **Configurable Concurrency** - Worker concurrency via environment variables
- ✅ **Delay Between Sends** - Configurable minimum delay between emails
- ✅ **Hourly Rate Limits** - Per-sender email limits with automatic rescheduling
- ✅ **CSV Bulk Upload** - Parse and schedule emails from CSV files
- ✅ **Idempotency** - Prevents duplicate email jobs
- ✅ **Job Recovery** - Automatically re-queues jobs after restart
- ✅ **Multiple Senders** - Support for multiple SMTP senders
- ✅ **Comprehensive Logging** - Detailed logs for debugging

## 🛠 Tech Stack

### Backend
- **Runtime**: Node.js 22.x with TypeScript
- **Framework**: Express.js
- **Queue**: BullMQ (backed by Redis)
- **Database**: PostgreSQL with Prisma ORM
- **SMTP**: Ethereal Email
- **Auth**: Google OAuth 2.0

### Frontend
- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite
- **Styling**: Tailwind CSS v4
- **State**: React Context API
- **HTTP Client**: Axios

### Infrastructure
- **Redis**: For job queue and rate limiting
- **PostgreSQL**: For persistent data storage
- **Docker**: Recommended for Redis and Postgres

## 🏗 Architecture

### System Overview

```
┌─────────────┐                    ┌──────────────┐
│   Frontend  │──── HTTP/REST ────▶│   Express    │
│   (React)   │                    │   API Server │
└─────────────┘                    └───────┬──────┘
                                           │
                     ┌─────────────────────┼──────────────────┐
                     │                     │                  │
                     ▼                     ▼                  ▼
              ┌──────────┐          ┌──────────┐      ┌────────────┐
              │PostgreSQL│          │  BullMQ  │      │ Rate Limit │
              │  (Jobs)  │          │ (Queue)  │      │  (Redis)   │
              └──────────┘          └────┬─────┘      └────────────┘
                                         │
                                         ▼
                                  ┌─────────────┐
                                  │Email Worker │
                                  │(Concurrency)│
                                  └──────┬──────┘
                                         │
                                         ▼
                                  ┌──────────────┐
                                  │Ethereal SMTP │
                                  └──────────────┘
```

### How Jobs Flow

1. **API Request** → Email scheduling request received
2. **Database** → Job record created with `scheduled` status
3. **BullMQ** → Delayed job added to Redis queue
4. **Worker** → Picks up job when delay expires
5. **Rate Limit** → Redis atomic check/increment
6. **SMTP** → Email sent via Ethereal
7. **Update** → Job marked as `sent` with timestamp

### Crash Recovery

On server startup:
1. Query DB for all `scheduled` jobs with future `scheduledAt`
2. Check if job exists in BullMQ queue
3. Re-add missing jobs to queue with correct delays
4. Mark stale jobs (past schedule time) as `failed`

### Rate Limiting Strategy

Uses **Redis counters** with hourly windows:
- Key format: `rate:{senderId}:{YYYY-MM-DD-HH}`
- Atomic `INCR` operation before sending
- If limit exceeded → Reschedule to next hour
- If send fails → `DECR` to rollback
- Auto-expires at end of hour

## 🚀 Setup Instructions

### Prerequisites

- Node.js 22.x or later
- PostgreSQL (via Docker or local)
- Redis (via Docker or local)
- Google OAuth credentials

### 1. Clone and Install

```bash
cd ReachLnBox
```

### 2. Setup Backend

```bash
cd backend
npm install
```

### 3. Setup Environment Variables

Create `.env` file in `backend/`:

```env
PORT=5000
DATABASE_URL="postgresql://user:password@localhost:5432/reachinbox?schema=public"
REDIS_URL="redis://localhost:6379"

# Google OAuth (get from https://console.cloud.google.com/)
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
FRONTEND_URL="http://localhost:5173"
JWT_SECRET="your-random-secret-key"

# Worker Configuration
WORKER_CONCURRENCY=5
DELAY_BETWEEN_EMAILS_MS=2000
MAX_EMAILS_PER_HOUR_PER_SENDER=50

# Ethereal Email (get from https://ethereal.email/)
ETHEREAL_USER=your-ethereal-user@ethereal.email
ETHEREAL_PASS=your-ethereal-password
ETHEREAL_HOST=smtp.ethereal.email
ETHEREAL_PORT=587
```

### 4. Start Database and Redis (Docker)

```bash
# From project root
docker-compose up -d
```

OR manually:

```bash
# Redis
docker run -d -p 6379:6379 redis:alpine

# PostgreSQL
docker run -d -p 5432:5432 -e POSTGRES_PASSWORD=password postgres:15
```

### 5. Initialize Database

```bash
cd backend
npx prisma db push
node check-senders.js  # Seeds default sender
```

### 6. Start Backend

```bash
npm run dev
```

Backend runs on `http://localhost:5000`

### 7. Setup Frontend

```bash
cd frontend-app
npm install
```

Create `.env` in `frontend-app/`:

```env
VITE_API_URL=http://localhost:5000
VITE_GOOGLE_CLIENT_ID=your-google-client-id
```

### 8. Start Frontend

```bash
npm run dev
```

Frontend runs on `http://localhost:5173`

## ⚙️ Configuration

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `WORKER_CONCURRENCY` | `5` | Number of jobs processed in parallel |
| `DELAY_BETWEEN_EMAILS_MS` | `2000` | Minimum delay between email sends (ms) |
| `MAX_EMAILS_PER_HOUR_PER_SENDER` | `50` | Hourly rate limit per sender |

### Behavior Under Load

**Scenario**: 1000 emails scheduled for the same time, rate limit = 50/hour

1. **First Hour**: 50 emails send immediately
2. **Remaining**: Automatically rescheduled to subsequent hours
3. **Order**: Preserved as much as possible
4. **No Loss**: All jobs persisted in database

## 📡 API Documentation

### Schedule Single Email

```http
POST /api/schedule-email
Content-Type: application/json

{
  "senderId": "sender-id",
  "recipient": "user@example.com",
  "subject": "Test Email",
  "body": "Email body content",
  "scheduledAt": "2024-02-01T10:00:00Z"
}
```

### Bulk Schedule (CSV)

```http
POST /api/bulk-schedule
Content-Type: multipart/form-data

{
  "senderId": "sender-id",
  "subject": "Bulk Email",
  "body": "Email content",
  "scheduledAt": "2024-02-01T10:00:00Z",
  "delayBetweenEmails": "2",
  "file": <CSV file>
}
```

CSV Format:
```csv
email
user1@example.com
user2@example.com
```

### Get All Jobs

```http
GET /api/jobs
```

### Get Senders

```http
GET /api/senders
```

## 🧪 Testing

### Test Crash Recovery

1. Schedule 10 emails for 2 minutes in future
2. Stop server: `Ctrl+C`
3. Wait 30 seconds
4. Restart server: `npm run dev`
5. Verify logs show job recovery
6. Verify emails still send at scheduled time

### Test Rate Limiting

1. Set `MAX_EMAILS_PER_HOUR_PER_SENDER=5`
2. Schedule 20 emails for immediate sending
3. Observe: First 5 send, remaining reschedule to next hour
4. Check logs for rate limit messages

### Test Idempotency

1. Schedule same email twice
2. Verify only one job created
3. Check API response: "Email already scheduled"

### View Sent Emails

All emails go to Ethereal:
- Login at https://ethereal.email/
- Use credentials from `.env`
- View all sent emails with preview URLs

## 📁 Project Structure

```
backend/
├── src/
│   ├── controllers/       # Request handlers
│   ├── services/          # Business logic
│   │   ├── emailService.ts
│   │   ├── csvParser.ts
│   │   └── rateLimiter.ts
│   ├── queues/            # BullMQ queue setup
│   ├── workers/           # BullMQ workers
│   ├── routes/            # API routes
│   ├── startup/           # Job recovery logic
│   └── index.ts           # Server entry point
├── prisma/
│   └── schema.prisma      # Database schema
└── package.json

frontend-app/
├── src/
│   ├── components/        # React components
│   ├── pages/             # Page components
│   ├── services/          # API client
│   └── context/           # Auth context
└── package.json
```

## 🎯 Key Implementation Details

### 1. Persistence on Restart
- All jobs stored in PostgreSQL with `bullJobId`
- On startup, `recoverJobs()` re-queues future jobs
- Checks BullMQ for existing jobs to prevent duplicates

### 2. Idempotency
- Before creating job, checks DB for matching record
- Returns existing job if found
- Uses unique `jobId` in BullMQ: `email-${dbId}`

### 3. Rate Limiting (Redis)
- Atomic `INCR` operation prevents race conditions
- Safe across multiple worker instances
- Automatic rollback on send failure
- Hour-based windows with auto-expiry

### 4. Concurrency
- Worker processes N jobs in parallel (configurable)
- BullMQ limiter adds minimum delay between picks
- Safe for high-volume scenarios

## 🐛 Troubleshooting

**Redis Connection Error**
```bash
# Check Redis is running
docker ps | grep redis
# Or start it
docker run -d -p 6379:6379 redis:alpine
```

**Database Connection Error**
```bash
# Check PostgreSQL
docker ps | grep postgres
# Reset database
npx prisma db push --force-reset
```

**Jobs Not Sending**
```bash
# Check worker is running (should see logs)
# Check Redis queue
npx bull-board  # Install bull-board for UI
```

## 📝 License

MIT

## 👤 Author

Built for ReachInbox Hiring Assignment
