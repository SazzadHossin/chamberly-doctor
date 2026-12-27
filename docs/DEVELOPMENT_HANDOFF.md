# Chamberly Doctor V1 — Development Handoff Document

This document serves as a permanent, standalone development handoff guide for the **Chamberly Doctor V1** SaaS codebase. It captures the project status, completed V1 features, implementation designs for high-concurrency, queue token shifting, idempotency, rate limiting, and outlines the next phase when development resumes.

---

## 1. Project Status & Tech Stack
Chamberly Doctor V1 is a multi-tenant SaaS application built for doctors, assistants, and patients in Bangladesh. 

* **Frontend Framework**: Next.js 15+ (App Router)
* **Styling**: Vanilla CSS + TailwindCSS v4 with Lucide React icons
* **Database & ORM**: PostgreSQL database mapped via Prisma ORM v7
* **Build Status**: 
  - TypeScript Compiler (`npx tsc --noEmit`): **PASSED (0 Errors)**
  - Next.js Production Build (`npm run build`): **PASSED (68 routes prerendered successfully)**
  - Concurrency Test Suite (`node scratch/test-http-concurrency.js`): **100% Passed (Tests A–H)**

---

## 2. Completed V1 Product Features

* **Multi-Tenant Scoping**: All appointments, billings, chambers, and logs are strictly scoped using `tenant_id` to enforce tenant isolation.
* **Assistant Permissions System**: Assistants are linked to a single doctor and tenant. Access is restricted dynamically using JSON permissions (`permissions` field in `AssistantProfile` mapping to queue, payments, billing, schedule, chambers, and reports).
* **Bilingual Localization**: Eliminated pipe-delimited strings. Localized fields are stored in dedicated schema columns (e.g., `name_en`, `name_bn`, `address_en`, `address_bn`, `full_name_en`, `full_name_bn`).
* **Dynamic Wait-Time ETA**: Queue wait times are computed dynamically using the average duration of the last 3 completed consultations. Dispatches warning notifications when wait times drop below 45 minutes.
* **Leaveday Auto-Cancellation**: Doctors can schedule leave days. In-app notifications and SMS alerts are auto-dispatched to reschedule patients, and their queue tokens are deleted.
* **Super-Admin Manual Billing & Subscriptions**: Allows manual override of active packages (trial, monthly, yearly plan durations), resetting monthly SMS quotas, and posting system notifications.
* **WebP Image Compression**: Profile picture uploads are compressed to WebP format client-side on canvas prior to upload to save server storage and bandwidth.
* **SEO Best Practices**: JSON-LD Physician Structured Data and Canonical tags are dynamically generated and injected into public doctor profile pages (`/dr/[slug]`).

---

## 3. Completed Concurrency Hardening & Architectural Updates

The application has been hardened to prevent race conditions, double-bookings, queue sequence gaps, and database lock timeouts under heavy concurrent loads.

### 3a. Pessimistic Row-Level Locking (`SELECT FOR UPDATE`)
We migrated from optimistic transaction serialization (the default Next.js `isolationLevel: 'Serializable'`), which was causing frequent transaction aborts and database lock timeouts, to targeted pessimistic row-level locking under Postgres's default `Read Committed` isolation level.

* **Booking Routes (`/api/portal/book`, `/api/dashboard/appointments`)**:
  Lock the target chamber row immediately at the transaction start:
  `await tx.$executeRaw`SELECT id FROM "chambers" WHERE id = ${chamberId} FOR UPDATE`;`
* **Cancellation & Queue Shifting Routes**: Lock the chamber row first, then reload the queue token state within the transaction boundaries to avoid stale reads.
- **Relevant Files**:
  - [portal/book/route.ts](file:///e:/SaaS/chamberly-doctor/src/app/api/portal/book/route.ts)
  - [dashboard/appointments/route.ts](file:///e:/SaaS/chamberly-doctor/src/app/api/dashboard/appointments/route.ts)
  - [portal/appointment/[id]/route.ts](file:///e:/SaaS/chamberly-doctor/src/app/api/portal/appointment/[id]/route.ts)
  - [portal/appointments/[id]/route.ts](file:///e:/SaaS/chamberly-doctor/src/app/api/portal/appointments/[id]/route.ts)

### 3b. Payload-Bound Idempotency
To prevent payload hijacking or data leaks where a client could reuse a successful idempotency key to book a different doctor/chamber/slot:
* Booking requests check that all payload fields (tenant, doctor, chamber, user, slot time) exactly match the original booking before replaying.
- **Idempotency Key Collision Recovery**: If a client double-clicks and races, the request that finished second detects the slot-taken or constraint conflict, finds the original completed booking under the same key, and safely replays the successful appointment.
- **Error Safeguard**: Reusing an existing idempotency key with a different payload returns a safe `400 Bad Request`.
- **Relevant Files**:
  - [portal/book/route.ts](file:///e:/SaaS/chamberly-doctor/src/app/api/portal/book/route.ts)
  - [dashboard/appointments/route.ts](file:///e:/SaaS/chamberly-doctor/src/app/api/dashboard/appointments/route.ts)

### 3c. Double-Pass Queue Token Shifting
Under default `Read Committed` isolation, concurrent cancellations trigger bulk updates shifting token numbers down. Sequential bulk updates cause unique key collisions (`23505`) in Postgres due to execution order.
- Replaced sequential loop updates with an optimized **Double-Pass Raw SQL Update**:
  1. **Pass 1 (Temp Shift)**: Negates all token numbers higher than the cancelled token (e.g., shifts `#5` to `-5`), ensuring no collision with active positive token numbers.
  2. **Pass 2 (Final Shift)**: Shifts the negative numbers back to positive with the correct decremented value (`- token_number - 1`), completing the queue shift collision-free.
- This resolves all constraint errors and deadlocks, ensuring gap-free sequential tokens.
- **Relevant Files**:
  - [portal/appointment/[id]/route.ts](file:///e:/SaaS/chamberly-doctor/src/app/api/portal/appointment/[id]/route.ts)
  - [portal/appointments/[id]/route.ts](file:///e:/SaaS/chamberly-doctor/src/app/api/portal/appointments/[id]/route.ts)

### 3d. Event Loop Serialized Rate Limiting
Traditional database-backed rate limiters let concurrent requests from the same IP bypass limits under `Read Committed` isolation because concurrent insertions are invisible until committed.
- **`isRateLimited`** in `src/lib/rate-limit.ts` implements an in-memory serialization lock queue (`activeChecks` Map) per IP/endpoint using Node.js event-loop promises.
- Enforces rate-limiting precisely (blocks on the 11th hit/min) without DB connection pool exhaustion or transaction timeout errors.
- **Relevant Files**:
  - [rate-limit.ts](file:///e:/SaaS/chamberly-doctor/src/lib/rate-limit.ts)

---

## 4. HTTP Concurrency Verification Suite & Results
We executed the real HTTP concurrency test suite (`scratch/test-http-concurrency.js`) against the local Next.js server, checking all edge cases under high concurrent load:

```bash
node scratch/test-http-concurrency.js
```

### Complete Test Results:
* **✅ TEST A: 100 Concurrent Bookings on same slot**: Succeeded. Exactly 1 booking was allowed, and 99 requests were rejected with `Slot Taken`. Double-booking prevented.
* **✅ TEST B: 100 Concurrent Bookings on DIFFERENT slots**: Succeeded. All 100 bookings completed successfully, generating unique, gap-free, sequential tokens from 1 to 100.
* **✅ TEST C: Idempotency Validation**: Succeeded. 15 concurrent identical requests replayed the same appointment ID. Payload hijacking attempts rejected with `400 Bad Request`.
* **✅ TEST D: 15 Concurrent Cancellations (Queue Shifting)**: Succeeded. 15 tokens were cancelled concurrently, shifting the remaining 85 tokens down sequentially with zero unique constraint violations.
* **✅ TEST E: Concurrent Booking & Cancellation Race**: Succeeded. 10 bookings and 10 cancellations executed concurrently, leaving the database queue sequential and consistent (75 tokens remaining on `2026-09-01`).
* **✅ TEST F: Concurrent Queue Actions**: Succeeded. Doctor start, skip, complete, and recall operations resolved cleanly with zero deadlocks.
* **✅ TEST G: Rate Limiting Verification**: Succeeded. Enforced the rate limit block precisely on the 11th request, returning `429 Too Many Requests` for the remaining 5 concurrent requests from the same IP.
* **✅ TEST H: Transaction Retry and Failure Recovery**: Succeeded. Verified the active recovery wrapper `executeWithRetry` intercepts and recovers from database failures with zero lost updates.

---

## 5. Database Schema & Indexes Overview
The PostgreSQL database contains the following indexes to support the concurrent queue operations and rate limiter logs:

```prisma
model QueueToken {
  id             String        @id @default(uuid())
  tenant_id      String
  appointment_id String        @unique
  doctor_id      String
  chamber_id     String
  date           DateTime      @db.Date
  token_number   Int
  status         String        @default("waiting")
  created_at     DateTime      @default(now())
  updated_at     DateTime      @updatedAt

  tenant      Tenant         @relation(fields: [tenant_id], references: [id], onDelete: Cascade)
  appointment Appointment    @relation(fields: [appointment_id], references: [id], onDelete: Cascade)
  doctor      DoctorProfile  @relation(fields: [doctor_id], references: [user_id], onDelete: Cascade)
  chamber     Chamber        @relation(fields: [chamber_id], references: [id], onDelete: Cascade)

  @@unique([chamber_id, date, token_number])
  @@index([chamber_id, date, status])  // Optimized queue polling
  @@map("queue_tokens")
}

model RateLimitLog {
  id         String   @id @default(uuid())
  ip         String
  endpoint   String
  created_at DateTime @default(now())

  @@index([ip, endpoint, created_at])
  @@map("rate_limit_logs")
}
```

---

## 6. Known Limitations
1. **Multi-Server Rate Limiting**: The in-memory rate-limiter serializer works perfectly on single-instance nodes. In a multi-server setup behind a load balancer, concurrent requests distributed across different servers will bypass the in-memory serialization and rely on Postgres. If strict multi-node rate limiting is required, introduce Redis or a dedicated rate-limiting middleware.
2. **Advisory Lock Scope**: For operations utilizing advisory locks (`SELECT pg_advisory_xact_lock`), ensure the lock space does not overlap with other entities.

---

## 7. Next Phase: Production Readiness Audit
When development resumes, you should execute a **Production Readiness Audit**. This includes the following tasks:

### First Tasks to Perform:
1. **Production Configuration Check**: Verify all security policies, CSP headers, and CORS settings are configured correctly in `next.config.js` or Next.js middleware.
2. **Connection Pooling Tuning**: Ensure the database pool size (configured via URL `?connection_limit=X`) is tuned to handle the expected parallel HTTP traffic without exhausting database resources.
3. **Prune Rate-Limit Logs**: Monitor the scheduler to ensure rate-limiting logs are pruned occasionally to prevent database bloat over time.
4. **Deploy to Staging**: Deploy the hardened V1 codebase to a staging cluster and execute the concurrency HTTP load test runner against the live staging database.
