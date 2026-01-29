# 🧪 Testing Guide - Email Scheduler

This guide will walk you through testing all critical features of the email scheduler system.

## 📋 Pre-Test Setup

### 1. Get Ethereal Email Credentials

1. Go to https://ethereal.email/
2. Click "Create Ethereal Account"
3. Copy the credentials shown:
   ```
   Username: [generated-email]@ethereal.email
   Password: [generated-password]
   ```
4. Update `backend/.env`:
   ```env
   ETHEREAL_USER=your-email@ethereal.email
   ETHEREAL_PASS=your-password
   ETHEREAL_HOST=smtp.ethereal.email
   ETHEREAL_PORT=587
   ```

### 2. Start Infrastructure

```bash
# Start Redis and PostgreSQL
docker-compose up -d

# Verify they're running
docker ps
```

### 3. Initialize Database

```bash
cd backend
npx prisma db push
node check-senders.js  # This seeds a default sender
```

### 4. Start the Backend

```bash
cd backend
npm run dev
```

You should see:
```
🚀 Server running on port 5000
[Queue] Email queue initialized
[Worker] Email worker started with concurrency=5, delay=2000ms
[Recovery] Starting job recovery...
[Recovery] Found 0 scheduled jobs to recover
```

### 5. Start the Frontend

```bash
cd frontend-app
npm run dev
```

---

## ✅ Test 1: Single Email Scheduling (via Frontend)

### Steps:
1. Open browser: http://localhost:5173
2. Click "Login" and sign in with Google
3. Click "Compose" button
4. Fill in:
   - **To**: `test@example.com`
   - **Subject**: `Test Email 1`
   - **Body**: `This is a test email`
   - **Delay**: Keep default (0 seconds - sends immediately)
5. Click "Schedule Emails"

### Expected Result:
- Success message appears
- Check backend logs:
  ```
  [Worker] Processing job...
  [Worker] Rate limit OK: 1/50 for oliver.brown@domain.io
  [Worker] ✅ Email sent to test@example.com
  [Worker] Preview URL: https://ethereal.email/message/...
  ```
- Dashboard shows email in "Sent" section
- Copy the Preview URL from logs and open it to see the sent email

---

## ✅ Test 2: CSV Bulk Upload

### Steps:

1. Create a test CSV file `test-emails.csv`:
   ```csv
   email
   alice@example.com
   bob@example.com
   charlie@example.com
   dave@example.com
   eve@example.com
   ```

2. In the Compose modal:
   - Click "Upload List"
   - Select your CSV file
   - Subject: `Bulk Test Email`
   - Body: `This is a bulk email`
   - Delay between 2 emails: `3` (seconds)
3. Click "Schedule Emails"

### Expected Result:
- See message: "Scheduled 5 emails"
- Backend logs show emails sending with 3-second delays:
  ```
  [Worker] ✅ Email sent to alice@example.com
  (wait 3 seconds)
  [Worker] ✅ Email sent to bob@example.com
  (wait 3 seconds)
  ...
  ```
- All 5 emails appear in Dashboard

---

## ✅ Test 3: Rate Limiting (CRITICAL)

This tests the hourly email limit enforcement.

### Steps:

1. **Temporarily lower the rate limit** in `backend/.env`:
   ```env
   MAX_EMAILS_PER_HOUR_PER_SENDER=3
   ```

2. Restart backend: `Ctrl+C` then `npm run dev`

3. Schedule 10 emails for immediate sending:
   - Create CSV with 10 emails OR
   - Add manually 10 recipients in the "To" field

4. Click "Schedule Emails"

### Expected Result:

**Backend logs should show:**
```
[Worker] Rate limit OK: 1/3 for oliver.brown@domain.io
[Worker] ✅ Email sent to email1@example.com

[Worker] Rate limit OK: 2/3 for oliver.brown@domain.io
[Worker] ✅ Email sent to email2@example.com

[Worker] Rate limit OK: 3/3 for oliver.brown@domain.io
[Worker] ✅ Email sent to email3@example.com

[Worker] Rate limit hit for oliver.brown@domain.io. 4/3. Rescheduling to [next hour]
[Worker] Rate limit hit for oliver.brown@domain.io. 4/3. Rescheduling to [next hour]
...
```

**What happens:**
- First 3 emails send immediately
- Remaining 7 are automatically rescheduled to the next hour
- No emails are lost or duplicated

**Cleanup:** Restore the limit:
```env
MAX_EMAILS_PER_HOUR_PER_SENDER=50
```

---

## ✅ Test 4: Crash Recovery (MOST CRITICAL)

This proves the system survives server restarts.

### Steps:

1. **Schedule emails for 2 minutes in the future:**
   - Open Compose modal
   - Add 5 recipients (CSV or manual)
   - Subject: `Crash Recovery Test`
   - Body: `Testing persistence`
   - Make sure scheduled time is 2 minutes from now

2. **Click "Schedule Emails"**

3. **Check Dashboard** - You should see 5 scheduled emails

4. **Check backend logs** - Should show jobs queued:
   ```
   Scheduled 5 emails
   ```

5. **Stop the backend server:**
   ```bash
   # In the terminal running backend
   Ctrl + C
   ```

6. **Wait 30 seconds** (to simulate downtime)

7. **Restart the backend:**
   ```bash
   npm run dev
   ```

8. **Check the startup logs:**
   ```
   [Recovery] Starting job recovery...
   [Recovery] Found 5 scheduled jobs to recover
   [Recovery] Recovered job [id] scheduled for [time]
   [Recovery] Recovery complete: 5 recovered, 0 skipped
   ```

9. **Wait for the scheduled time** (1.5 minutes remaining)

### Expected Result:

✅ **CRITICAL SUCCESS CRITERIA:**
- After restart, recovery logs show 5 jobs recovered
- When scheduled time arrives, all 5 emails send
- No emails are duplicated
- No emails are lost
- Emails send at the originally scheduled time (not restarted from scratch)

---

## ✅ Test 5: Idempotency (No Duplicates)

### Steps:

1. Schedule one email:
   - To: `unique-test@example.com`
   - Subject: `Idempotency Test`
   - Scheduled for 1 minute from now

2. **Immediately** schedule the SAME email again:
   - Same recipient
   - Same subject
   - Same scheduled time

### Expected Result:

**Frontend:** Shows success message but says "Email already scheduled"

**Backend logs:**
```
[API] Email already scheduled for unique-test@example.com
```

**Database:** Check Prisma Studio (http://localhost:5555) - Only ONE job exists

**Result:** Email sends only ONCE at scheduled time, not twice

---

## ✅ Test 6: View Sent Emails in Ethereal

### Steps:

1. Go to https://ethereal.email/
2. Click "Login"
3. Use the credentials from your `.env` file
4. You'll see inbox with all sent test emails
5. Click any email to see full preview

**You can also:**
- Copy preview URLs from backend logs
- Share preview URLs (they're temporary public links)

---

## 🔧 Test 7: Concurrency & Delays

### Verify Configuration:

Check `backend/.env`:
```env
WORKER_CONCURRENCY=5          # Process 5 jobs in parallel
DELAY_BETWEEN_EMAILS_MS=2000  # 2 seconds between picks
```

### Test:

1. Schedule 20 emails for immediate sending
2. Watch backend logs - should see:
   - Multiple emails processing simultaneously (up to 5)
   - Minimum 2-second gap between job starts

---

## 📊 Monitoring Tools

### Check Job Queue Status

```bash
# From backend directory
npx bull-repl
```

Commands:
- `jobs` - List all jobs
- `failed` - List failed jobs
- `completed` - List completed jobs

### Check Database

Prisma Studio runs on http://localhost:5555
- View `EmailJob` table
- Filter by status: `scheduled`, `sent`, `failed`
- Check `bullJobId` is populated

### Redis Monitoring

```bash
# Connect to Redis
docker exec -it reachinbox-redis redis-cli

# Check rate limit keys
KEYS rate:*

# Check specific sender's count
GET rate:sender-id:2024-1-23-14
```

---

## 🐛 Troubleshooting

### Issue: Emails not sending

**Check:**
1. Ethereal credentials are correct in `.env`
2. Worker is running (check logs for `[Worker]` messages)
3. Redis is running: `docker ps | grep redis`

### Issue: Jobs not recovered after restart

**Check:**
1. Jobs exist in database (Prisma Studio)
2. Jobs have `status = 'scheduled'`
3. Jobs have future `scheduledAt` time
4. Check recovery logs on startup

### Issue: Rate limiting not working

**Check:**
1. Redis is running
2. Environment variable `MAX_EMAILS_PER_HOUR_PER_SENDER` is set
3. Check Redis keys: `docker exec -it reachinbox-redis redis-cli KEYS rate:*`

---

## ✨ Success Checklist

After completing all tests, you should confirm:

- [ ] ✅ Can schedule single emails via frontend
- [ ] ✅ Can upload and schedule CSV bulk emails
- [ ] ✅ Rate limiting enforces hourly caps
- [ ] ✅ Excess emails reschedule to next hour (not dropped)
- [ ] ✅ Server restart recovers all scheduled jobs
- [ ] ✅ Restarted jobs send at correct original time
- [ ] ✅ No duplicate emails from same request
- [ ] ✅ All emails visible in Ethereal inbox
- [ ] ✅ Preview URLs work in logs
- [ ] ✅ Dashboard shows correct job statuses
- [ ] ✅ Worker concurrency and delays are working

---

## 🎥 Recording Demo Video

For the assignment submission, record:

1. **Scheduling** - Show creating jobs via frontend
2. **Dashboard** - Show scheduled and sent emails
3. **Crash Recovery** - Show:
   - Schedule jobs for future
   - Stop server
   - Restart server
   - Show recovery logs
   - Show emails still send at scheduled time
4. **Rate Limiting** (optional) - Show limit enforcement
5. **Ethereal** - Show viewing sent emails

**Tools:** OBS Studio, Loom, or QuickTime (Mac)

**Length:** Max 5 minutes as per assignment requirements

---

## 🚀 Production Checklist

Before deploying:

- [ ] Change `JWT_SECRET` to secure random value
- [ ] Update Google OAuth credentials for production domain
- [ ] Set appropriate `WORKER_CONCURRENCY` for server capacity
- [ ] Adjust `DELAY_BETWEEN_EMAILS_MS` based on SMTP provider
- [ ] Set realistic `MAX_EMAILS_PER_HOUR_PER_SENDER`
- [ ] Enable Redis persistence (already configured in docker-compose)
- [ ] Set up database backups
- [ ] Configure proper logging and monitoring
- [ ] Add error alerting (e.g., Sentry)

Good luck! 🎯
