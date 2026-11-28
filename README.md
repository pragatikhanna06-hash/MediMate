# MediMate — Smart Family Healthcare & Medication Management Platform

> **Tagline:** *Smarter Medication. Healthier Families.*

MediMate is a full-stack MERN healthcare SaaS application engineered to help families manage prescriptions, track daily medication schedules, prevent missed doses, automate refill predictions, monitor weekly adherence analytics, and share strict read-only care access with caregivers.

---

## Key Features

- **Animated Brand Splash Screen**: Custom Framer Motion medical cross & ECG pulse animation on fresh page load or refresh.
- **JWT + Rotating Refresh Token Authentication**: Short-lived in-memory access tokens (`15m`), HTTP-only `SameSite=None; Partitioned; Secure` rotating refresh cookies (`7d`) with reuse detection, `bcryptjs` password hashing (12 rounds), and one-time administrator initialization.
- **Role-Based Access Control (RBAC)**:
  - **Patient**: Full household management (family member profiles, prescriptions, atomic dose logging, stock deductions, restocking, caregiver invitations & revocation, and PDF adherence reports).
  - **Caregiver**: Strict backend-enforced read-only visibility into linked patient schedules, refill alerts, medicine history, and adherence analytics; all write endpoints return `403`.
  - **Admin**: Platform overview KPIs, user activation/deactivation (with self-deactivation guard), and system-wide audit logs.
- **Today's Medication Schedule**: Timeline grouped by **Morning**, **Afternoon**, **Evening**, and **Night** with atomic `Mark as Taken` and `Skip` actions, duplicate-dose prevention (`409 Conflict`), active/slot validation, and automatic unit stock deduction.
- **Smart Stock & Refill Forecasting**: Calculates average daily consumption (`quantityPerDose × dailyDoseTimes`) and estimated remaining days (`Green` Sufficient, `Yellow` Refill Approaching, `Red` Critical/Out of Stock) with atomic restocking and `RefillHistory` logs.
- **Adherence Analytics & PDF Export**: Weekly, 30-day, and custom date-range adherence analytics excluding future unelapsed slots, Recharts visualizations, and downloadable `jsPDF` clinical reports.
- **Family Health Calendar, History, Search & Notifications**: Monthly schedule calendar, global `/` keyboard shortcut search across family & medicines, in-app & browser reminders, and Light/Dark themes.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, React Router DOM 7, Tailwind CSS v4, Framer Motion, Recharts, Lucide React, React Hot Toast, jsPDF
- **Backend**: Node.js, Express.js, Mongoose / MongoDB (with automatic persistent local JSON store fallback when `MONGODB_URI` is unset), JWT (`jsonwebtoken`), `bcryptjs`, `express-validator`, `helmet`, `cors`, `express-rate-limit`, `cookie-parser`

---

## Project Structure

```text
├── server/
│   ├── config/          # Environment loading, MongoDB connector, local store engine
│   ├── controllers/     # Auth, Family, Medicine, Schedule, Analytics, Caregiver, Notification, Admin
│   ├── middleware/      # JWT authentication, origin checks, NoSQL sanitization, RBAC, rate limiting
│   ├── models/          # Mongoose schemas (User, FamilyMember, Medicine, DoseLog, Caregiver, SystemLogs)
│   ├── routes/          # Modular /api/* router definitions
│   ├── scripts/         # Seed runner and sample family dataset
│   ├── services/        # Unified store layer, token rotation, schedule builder, stock & adherence engines
│   └── validators/      # express-validator schemas
├── src/
│   ├── assets/images/   # Local branding & avatar assets
│   ├── components/      # AppShell layout, modals, charts, and shared UI primitives
│   ├── context/         # AuthContext (in-memory token + silent refresh) & ThemeContext
│   ├── pages/           # Login, Register, Dashboard, Schedule, Medicines, Family, Analytics, Admin, etc.
│   ├── routes/          # ProtectedRoute & RoleRoute guards
│   ├── services/        # Fetch API wrapper with automatic 401 token refresh
│   └── utils/           # Date formatting, PDF export, browser notifications
├── API_DOCS.md          # Detailed endpoint reference
└── server.ts            # Unified Express + Vite dev/prod entry point (port 3000)
```

---

## Installation Instructions

1. **Clone and install dependencies**:
   ```bash
   npm install
   ```

2. **Create environment configuration**:
   ```bash
   cp .env.example .env
   ```

3. **Start the development server** (runs Express API + Vite frontend on port `3000`):
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

4. **Type-check, build, and run in production**:
   ```bash
   npm run lint
   npm run build
   npm run start
   ```

---

## Environment Variables

Configure these variables in `.env` (or your hosting provider's secrets manager). Never commit `.env` to version control.

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `PORT` | No | `3000` | HTTP port for the Express + Vite server. |
| `NODE_ENV` | No | `development` | Set to `production` to disable automatic demo seeding and enable production bundling. |
| `APP_URL` | Recommended | `http://localhost:3000` | Public origin URL allowed by CORS and used for self-referential links. |
| `MONGODB_URI` | No | `""` | MongoDB Atlas or local `mongod` connection string. If omitted, MediMate persists data locally in `./data/medimate-store.json`. |
| `JWT_ACCESS_SECRET` | Prod Required | Ephemeral random hex (dev) | 32+ byte secret used to sign 15-minute JWT access tokens. |
| `JWT_REFRESH_SECRET` | Prod Required | Ephemeral random hex (dev) | 32+ byte secret used to sign 7-day HTTP-only refresh tokens. |
| `ADMIN_SEED_PASSWORD` | No | `""` | Optional password to pre-seed `admin@medimate.demo` during `npm run seed`. If unset, use the **Setup Initial Admin** flow on `/login`. |
| `DEMO_USER_PASSWORD` | No | `MediMate@2026` | Password assigned to seeded non-production demo accounts (`maya@medimate.demo`, `ananya@medimate.demo`, `vikram@medimate.demo`). |
| `GEMINI_API_KEY` | No | `""` | Optional Gemini API key reserved for environment compatibility. |

---

## Database Setup

MediMate supports two storage modes transparently through `server/services/store.ts`:

### Option A: MongoDB / MongoDB Atlas (Recommended for Production)
1. Provision a MongoDB database (local `mongod` or MongoDB Atlas cluster).
2. Set `MONGODB_URI` in `.env`:
   ```env
   MONGODB_URI="mongodb+srv://<username>:<password>@<cluster>.mongodb.net/medimate?retryWrites=true&w=majority"
   ```
3. Run the seed script (non-production) to populate sample household records:
   ```bash
   npm run seed
   ```
   Unique compound indexes on `DoseLog` (`medicineId + scheduledDate + scheduledTime`) and `CaregiverConnection` (`patientId + caregiverId`) are enforced automatically via Mongoose schemas.

### Option B: Embedded Persistent Local Store (Zero-Config Local Mode)
- When `MONGODB_URI` is left blank, MediMate automatically stores collections in `./data/medimate-store.json` with atomic write-through persistence and automatically seeds the sample workspace on first `npm run dev` startup.
- To reset and re-seed local data cleanly:
  ```bash
  rm -f data/medimate-store.json && npm run seed
  ```

---

## Demo Credentials (Development Only)

Auto-seeding only runs when `NODE_ENV !== 'production'`. Public registration only allows `patient` and `caregiver` accounts.

| Role | Name | Email | Password | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Patient** | Maya Sharma | `maya@medimate.demo` | `MediMate@2026` | Full household access (3 family members, 6 prescriptions, historical logs). |
| **Caregiver (Linked)** | Ananya Rao | `ananya@medimate.demo` | `MediMate@2026` | Active read-only access to Maya Sharma's household. |
| **Caregiver (Pending)** | Vikram Nair | `vikram@medimate.demo` | `MediMate@2026` | Has a pending invitation ready to Accept or Decline on `/caregivers`. |
| **Admin** | Initialized on first run | User-chosen | User-chosen | Click **Setup Initial Admin** on `/login` (one-time bootstrap; locks permanently after first admin is created), or set `ADMIN_SEED_PASSWORD` before `npm run seed`. |

---

## REST API Documentation

Base URL: `/api` (full payload and query documentation is in [`API_DOCS.md`](./API_DOCS.md)).

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Public registration (`patient` or `caregiver`; `admin` rejected with `400`).
- `POST /api/auth/login` — Authenticate credentials, issue `15m` access token + HTTP-only `medimate_rt` refresh cookie.
- `POST /api/auth/refresh` — Origin-verified refresh token rotation with reuse invalidation.
- `POST /api/auth/logout` — Revoke stored refresh token hash and clear cookie.
- `GET /api/auth/me` · `PUT /api/auth/profile` · `PUT /api/auth/password` — Authenticated profile & password management.
- `POST /api/auth/forgot-password` · `POST /api/auth/reset-password` — Rate-limited password reset flow.
- `GET /api/auth/admin-status` · `POST /api/auth/claim-admin` — One-time initial administrator setup (`403` once claimed).

### Family Members (`/api/family`)
- `GET /api/family` · `GET /api/family/:id` — Accessible household profiles enriched with adherence and today's doses (`patient` & linked `caregiver`).
- `POST /api/family` · `PUT /api/family/:id` · `DELETE /api/family/:id` — Patient-only household CRUD (delete cascades medicines & dose logs).

### Medicines & Refill Alerts (`/api/medicines`)
- `GET /api/medicines` · `GET /api/medicines/:id` — Prescriptions with next scheduled dose and stock insights.
- `POST /api/medicines` · `PUT /api/medicines/:id` · `DELETE /api/medicines/:id` — Patient-only prescription CRUD with schema validation.
- `PATCH /api/medicines/:id/restock` — Atomic stock increment and `RefillHistory` logging.
- `GET /api/medicines/refill-alerts` · `GET /api/medicines/history` — Forecasting insights (`green` / `yellow` / `red`) and clinical log timeline.

### Daily Schedule (`/api/schedule`)
- `GET /api/schedule/today` · `GET /api/schedule?startDate=&endDate=` — Grouped daily/calendar dose timelines.
- `POST /api/schedule/:id/taken` · `POST /api/schedule/:id/skip` — Atomic patient-only dose logging with duplicate prevention (`409`), active/time-slot verification (`400`), and stock deduction.

### Analytics, Caregivers, Notifications & Admin
- `GET /api/analytics/overview` · `GET /api/analytics/weekly` · `GET /api/analytics/member/:id` — Adherence metrics excluding future unelapsed slots.
- `GET /api/caregivers` · `POST /api/caregivers/invite` · `POST /api/caregivers/accept` · `DELETE /api/caregivers/:id` — Read-only caregiver invitation, acceptance, and instant revocation.
- `GET /api/notifications` · `PATCH /api/notifications/:id/read` · `PATCH /api/notifications/read-all` — In-app alert management.
- `GET /api/admin/dashboard` · `GET /api/admin/users` · `PATCH /api/admin/users/:id/status` · `GET /api/admin/activity` — Admin-only governance console.

---

## Screenshots & Interface Overview

![MediMate Brand Visual](./src/assets/images/medimate_auth_backdrop_1795860260693.jpg)

> **Environment Note:** This build container does not include Chromium or Playwright binaries, so live headless browser PNG screenshots were not captured automatically. To capture local screenshots of every screen after running `npm run dev`, open the routes below in your browser (supports both Dark Mode `#070E1A` and Light Mode):

| Screen | Route | Role Access | Highlights |
| :--- | :--- | :--- | :--- |
| **Splash & Auth** | `/login`, `/register` | Public | ECG medical cross splash animation, split-screen sign-in, password strength meter, demo quick-fill, and one-time Admin bootstrap. |
| **Household Overview** | `/dashboard` | Patient, Caregiver | 4 KPI summary cards, Recharts adherence & stock charts, upcoming dose timeline, and refill alerts. |
| **Today's Schedule** | `/schedule` | Patient, Caregiver | Morning / Afternoon / Evening / Night grouped slots with atomic `Mark as Taken` and `Skip` actions. |
| **Medicines & Refills** | `/medicines`, `/refills` | Patient, Caregiver | Grid/table switcher, Red/Yellow/Green supply predictions, and atomic `Restock` modal. |
| **Adherence Analytics** | `/analytics` | Patient, Caregiver | Weekly/30-day/custom filterable trends, member breakdown, and `jsPDF` clinical export. |
| **Caregiver Hub** | `/caregivers` | Patient, Caregiver | Invite relatives, accept/decline pending invites, and revoke read-only access immediately. |
| **Admin Console** | `/admin` | Admin | Platform user totals, role distribution bar chart, account activation toggles, and audit feed. |
