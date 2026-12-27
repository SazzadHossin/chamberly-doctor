# Chamberly Doctor

A multi-role SaaS platform for private medical chamber management, real-time patient queue tracking, appointment booking, digital prescriptions, billing, and practice analytics — built for doctors, chamber assistants, patients, and platform administrators in Bangladesh with full **English** and **Bangla (বাংলা)** support.

---

## Key Features

### 1. Multi-Role Portals & Access Control
- **Doctor (`/dashboard`)**: Complete practice workspace after BMDC & NID verification.
- **Chamber Assistant (`/dashboard`)**: Doctor-delegated access scoped to assigned chambers and 6 granular permissions (`can_manage_queue`, `can_manage_appointments`, `can_collect_billing`, `can_edit_chamber`, `can_view_reports`, `can_manage_support`). Prescriptions and settings remain doctor-only.
- **Patient (`/portal` & `/dr/[slug]`)**: Doctor discovery, online booking (self & family members), real-time queue tracking via Server-Sent Events (SSE), digital prescription records, and verified reviews.
- **Super Admin (`/admin`)**: BMDC/NID document verification, doctor account & subscription lifecycle management, support staff permissions, SMS gateway/quota controls, global clinical master data, support ticket resolution, and audit logs.
- **Support Staff (`/staff`)**: Admin-created staff accounts with 8 configurable permission flags across verifications, doctor management, billing/subscriptions, tickets, patients, and master data.

### 2. Core Clinical & Practice Workflows
- **3-Step Doctor Onboarding & Verification**: Profile setup, BMDC certificate + NID upload (`/api/upload` -> `storage/secure_uploads`), primary chamber, fees, and weekly schedules (`/dashboard/setup`). Protected by admin review and automatic re-verification if BMDC number or degrees are modified.
- **Real-Time Queue & TV Display Board**:
  - Call next patient, mark visit complete, skip, recall/re-queue (`max + 1`), add walk-in patients, and broadcast session delays (`/dashboard/queue`).
  - Waiting room TV display (`/portal/display/[tenant_id]`) with audio chime and speech synthesis announcements.
  - Patient live tracker (`/portal/appointment/[id]`, `/portal/live`) powered by SSE (`/api/portal/appointment/[id]/stream`).
- **Digital Prescriptions & Custom Pad Layout**:
  - Autocomplete against global `drug_database`, `diagnoses`, `investigations`, and `symptoms` master tables.
  - Customizable Bangla/English header, clinic logo, watermark, footer schedule, and print margins (`/dashboard/settings/prescription`), plus A4 print and blank pad printing.
- **Cross-Doctor Patient Consent Engine**: 15-minute OTP-verified consent (`patient_consent_grants`) for accessing cross-doctor patient history.
- **Chambers, Schedules & Leave Management**: Multiple chambers (per plan limits), weekly slot configuration, consultation duration & buffer time, and specific/recurring leave management with appointment conflict alerts and SMS notifications.
- **Billing & Earnings Analytics**: Collect consultation fees (`cash`, `card`, `bkash`, `nagad`, `mobile_banking`), apply discounts, and inspect daily revenue trends & transaction history (`/dashboard/billing`, `/dashboard/reports/earnings`).
- **Subscriptions & SMS Infrastructure**:
  - Plans: `trial` (1 chamber, 1 assistant), `solo_basic` (৳2,999/mo — 1 chamber, 1 assistant, 500 SMS/mo), `solo_pro` (৳4,499/mo — 3 chambers, 3 assistants, 1,500 SMS/mo), `solo_premium` (৳6,999/mo — 10 chambers, 10 assistants, 3,000 SMS/mo) with a 10-day grace period before `read_only` mode.
  - Manual bKash/Nagad/Bank TrxID verification and webhook support (`/api/webhooks/payment`).
  - Configurable `BULKSMSBD` and `GREENWEB` SMS gateways (with mock fallback) and per-doctor SMS credit quotas.

---

## Tech Stack

- **Framework**: Next.js `16.2.12` (App Router), React `19.2.4`, TypeScript `^5`
- **Styling & UI**: Tailwind CSS v4, `lucide-react`, `@dnd-kit/*`
- **Database**: PostgreSQL (Neon) + Prisma ORM `^7.9.1` (`@prisma/adapter-pg`, `pg`) + PostgreSQL RLS, triggers, and `SECURITY DEFINER` RPCs ([`blueprint.sql`](./blueprint.sql))
- **Authentication & Security**: HTTP-only JWT cookies (`jose`, `jsonwebtoken`), `bcryptjs`, `zod` `^4.4.3`, role-based route protection (`src/middleware.ts`), Upstash Redis / in-memory rate limiting
- **Documents & Data**: `papaparse` (CSV bulk imports), `jspdf`, `html2canvas`, `nodemailer`
- **Scheduled Jobs**: Vercel Cron (`/api/cron/bmdc-reminder` daily at `08:00 UTC` via [`vercel.json`](./vercel.json))

---

## Project Structure

```text
chamberly-doctor/
├── prisma/
│   └── schema.prisma              # Database models & enums (5 user roles, chambers, queue, Rx, billing, subscriptions)
├── blueprint.sql                  # PostgreSQL DDL, RLS policies, state-machine triggers & SECURITY DEFINER RPCs
├── scripts/
│   ├── seed_master_data.ts        # Seed clinical master data & specialties
│   └── seed_test_accounts.ts      # Seed sample development accounts
├── public/                        # Static assets & sample CSV templates
├── src/
│   ├── middleware.ts              # JWT cookie verification & role-based routing (/admin, /staff, /dashboard, /portal)
│   ├── locales/                   # Bilingual EN & BN dictionaries (en.json, bn.json)
│   ├── context/                   # LanguageContext, AssistantDoctorContext
│   ├── hooks/                     # Custom React hooks (useTransliterate)
│   ├── lib/                       # Auth, Prisma/RLS helpers, permission checks, plan limits, SMS/email, rate limiting
│   ├── components/                # Sidebars, BottomNav, PortalNav, FamilyMembers, NotificationBell, etc.
│   └── app/
│       ├── (auth)/                # Login, doctor/patient registration, forgot-password
│       ├── admin/                 # Super Admin UI pages
│       ├── staff/                 # Support Staff UI pages
│       ├── dashboard/             # Doctor & Assistant workspace UI pages
│       ├── portal/                # Patient Portal & Waiting Room TV display
│       ├── dr/[slug]/             # Public doctor profile, booking & verified reviews
│       ├── claim/                 # Doctor profile registration / claim page
│       └── api/                   # Route Handlers (auth, dashboard, portal, admin, staff, upload, webhooks, cron)
├── .env.example                   # Environment variable template
├── next.config.ts                 # Security headers & Next.js configuration
├── prisma.config.ts               # Prisma v7 datasource configuration
└── vercel.json                    # Vercel cron job schedule
```

---

## Getting Started

### Prerequisites
- Node.js 20+
- PostgreSQL database (local or Neon/managed PostgreSQL)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your credentials:
```bash
cp .env.example .env
```

Key variables (see [`.env.example`](./.env.example) for the complete list):
- `DATABASE_URL` (and optional `DIRECT_URL` for Prisma CLI / migrations)
- `JWT_SECRET` (strong 32–64+ char secret required in production)
- `NEXT_PUBLIC_APP_URL`
- `NODE_ENV`
- `SMS_API_URL`, `SMS_API_KEY`, `SMS_SENDER_ID` (BulkSMSBD / GreenWeb)
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`
- `PAYMENT_WEBHOOK_SECRET`, `CRON_SECRET`
- Optional: `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`

### 3. Database Setup & Seeding
Generate the Prisma client and apply schema/SQL functions:
```bash
npx prisma generate
npx prisma db push
```
> Note: Database-level triggers, Row-Level Security (RLS) policies, views, and `SECURITY DEFINER` RPCs are defined in [`blueprint.sql`](./blueprint.sql). Apply it to your PostgreSQL database as part of initial DB provisioning.

Seed master data and test accounts (optional):
```bash
npm run seed:master
npm run seed:accounts
```

### 4. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Next.js development server |
| `npm run build` | Build production bundle |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm run test` | Type-check (`tsc --noEmit`) and lint (`eslint .`) |
| `npm run seed:master` | Seed master clinical datasets & specialties |
| `npm run seed:accounts` | Seed sample test accounts |

---

## Security & Architecture Notes
- **Row-Level Security & Triggers**: Critical invariants (role escalation prevention, queue state transitions, completed prescription immutability, payment state transitions, and chamber/assistant subscription caps) are enforced at the PostgreSQL layer via [`blueprint.sql`](./blueprint.sql).
- **Private Document Storage**: Uploaded BMDC certificates and NID scans are stored outside `public/` and served strictly through authenticated file routes (`/api/files/[filename]`).
- **Session & Route Isolation**: `src/middleware.ts` enforces role-specific route prefixes (`/admin`, `/staff`, `/dashboard`, `/portal`) with JWT verification.
