# MediCare

Live on Render (free plan, so the first visit after 15 quiet minutes takes about a minute to wake up):

- Website (React + Vite build): https://medicare-sid.onrender.com
- Backend API: https://medicare-sid.onrender.com/api (health check: https://medicare-sid.onrender.com/health)

Sign in with any of the [demo logins](#demo-logins).

A hospital and pharmacy management system with four roles:
- **Patients** find a doctor, book a slot, read their prescriptions, order medicines and book lab tests.
- **Doctors** run their daily queue and write prescriptions.
- **Pharmacists** manage stock and fulfil orders.
- **Admins** see the whole hospital on a live dashboard.

Every screen reads from a real REST API backed by PostgreSQL.

![Admin overview](docs/screenshots/09-admin-dashboard.png)

## Tech choices

| Layer | Choice | Version |
| --- | --- | --- |
| Frontend | React with Vite, plain JavaScript | React 19.3, Vite 8.4 |
| Styling | Tailwind CSS | 4.3 |
| Forms and validation | react-hook-form with Zod | 7.93, Zod 4.6 |
| Charts | Recharts | 3.11 |
| Backend | Node.js with Express | Node 24 (22.12+ works), Express 5.3 |
| ORM | Prisma with the `pg` driver adapter | 7.10 |
| Database | PostgreSQL, run in Docker | 16 |
| Auth | JWT (`jsonwebtoken`), bcrypt password hashes (`bcryptjs`) | 9.0, 3.0 |

The backend is deliberately flat: `routes` validate input with Zod and check the role, `services` hold the business rules, and Prisma talks to the database. There are no repository or DTO layers.

## Screenshots

| | |
| --- | --- |
| ![Login](docs/screenshots/01-login.png) Login with role selection | ![Patient dashboard](docs/screenshots/02-patient-dashboard.png) Patient dashboard |
| ![Find doctors](docs/screenshots/03-find-doctors.png) Doctor search with next free slot | ![Booking](docs/screenshots/04-booking.png) Booking with live slots |
| ![Doctor dashboard](docs/screenshots/05-doctor-dashboard.png) Doctor dashboard | ![Prescription](docs/screenshots/06-prescription.png) Prescription, printable as PDF |
| ![Pharmacy](docs/screenshots/07-pharmacy.png) Pharmacy catalogue with stock badges | ![Pharmacist dashboard](docs/screenshots/08-pharmacy-dashboard.png) Pharmacist dashboard |
| ![Lab tests](docs/screenshots/10-lab-tests.png) Lab tests: sample, then PDF report | ![Admin on mobile](docs/screenshots/11-admin-mobile.png) Admin overview on a phone |

## Setup (about 10 minutes)

You need Node.js 22.12 or newer, and Docker Desktop for PostgreSQL. The commands below are for Git Bash or any POSIX shell. On Windows PowerShell, use `Copy-Item` instead of `cp`.

Ports:

| Service | Address |
| --- | --- |
| PostgreSQL | `localhost:5433` (not 5432, so it doesn't clash with a local Postgres) |
| API | `http://localhost:4000` |
| Web app | `http://localhost:5173` |

### 1. Start the database

```bash
git clone https://github.com/S1dSharma04/Medicare-sid.git
cd Medicare-sid
docker compose up -d
```

This creates the container `medicare-db` with an empty `medicare` database.

### 2. Load the data

Choose one of these.

**Option A: restore the dump.** This is the deliverable:

```bash
docker cp database/medicare_dump.sql medicare-db:/tmp/medicare_dump.sql
docker exec medicare-db psql -U postgres -d medicare -f /tmp/medicare_dump.sql
```

The dump contains the schema and all data, including the two sample lab report PDFs. Restore it into an empty database. To start over, drop and recreate the database first:

```bash
docker exec medicare-db psql -U postgres -c "DROP DATABASE medicare WITH (FORCE)" -c "CREATE DATABASE medicare"
```

**Option B: migrate and seed.** Use this for a demo, because the dates are built around today:

```bash
cd backend
cp .env.example .env
npm install
npx prisma migrate deploy
npm run db:seed
```

The dump was taken on 7 Dec 2026, so its "today" queue and "last 7 days" charts are fixed to that week. `npm run db:seed` rebuilds the same data relative to the current date, and you can run it again at any time to reset the demo.

### 3. Run the API

```bash
cd backend
cp .env.example .env      # skip if you did option B
npm install               # also runs prisma generate
npm run dev
```

The API listens on port 4000. `GET http://localhost:4000/health` returns `{"status":"ok"}`.

### 4. Run the web app

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open http://localhost:5173 and sign in with one of the demo accounts below.

### Environment variables

**`backend/.env`**

| Variable | Default in `.env.example` | Meaning |
| --- | --- | --- |
| `PORT` | `4000` | API port |
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5433/medicare?schema=public` | Matches `docker-compose.yml` |
| `JWT_SECRET` | `change-me` | Change it for anything beyond local use |
| `JWT_EXPIRES_IN` | `1d` | Token lifetime |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin |

**`frontend/.env`**

| Variable | Default | Meaning |
| --- | --- | --- |
| `VITE_API_URL` | `http://localhost:4000` | Where the web app sends API calls |

If you change `schema.prisma`, run `npx prisma migrate dev` and then `npx prisma generate`. Prisma 7 no longer regenerates the client during a migration.

## Demo logins

| Role | Email | Password | What to try |
| --- | --- | --- | --- |
| Admin | admin@medicare.in | admin123 | Overview dashboard, users, appointments with CSV export, lab reports |
| Doctor | dr.rao@medicare.in | doctor123 | Today's queue, complete a visit, write a prescription, order a lab test |
| Patient | priya@medicare.in | patient123 | Book an appointment, order medicines from a prescription, book a lab test |
| Pharmacist | pharma@medicare.in | pharma123 | Pending orders, stock alerts, restock, add medicines |

There are five more doctors (dr.khan, dr.iyer, dr.nair, dr.shah and dr.das, all @medicare.in, password `doctor123`). The other patients (for example aarav.sharma@example.com) use `patient123`.

Only patients can sign up. Doctors, pharmacists and admins are created by an admin under **Users**, or by the seed. The register API ignores any role it is sent.

## Folder structure

```
.
├── docker-compose.yml          PostgreSQL 16 on port 5433
├── render.yaml                 one-click deploy to Render (see "Deploying")
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma       12 tables, enums, indexes
│   │   ├── migrations/         includes the hand-written partial unique indexes and CHECK constraints
│   │   ├── seed.js             demo data, with dates relative to today
│   │   └── sample-reports/     the two lab report PDFs the seed attaches
│   └── src/
│       ├── app.js, server.js
│       ├── lib/prisma.js
│       ├── middleware/         auth (JWT), requireRole, validate (Zod), error
│       ├── routes/             one file per resource; input validation and role checks
│       ├── services/           business rules and queries
│       └── utils/              dates (IST), slots, CSV, shared schemas
├── frontend/
│   └── src/
│       ├── api/client.js       axios instance, token header, logout on 401, file downloads
│       ├── context/            auth and cart
│       ├── components/         ui/ (Button, Card, Badge, Field, Modal), dashboard/, pharmacy/, labs/, ...
│       ├── layouts/            sidebar on desktop, drawer on mobile
│       ├── pages/              patient/, doctor/, pharmacy/, admin/, shared/, auth/
│       └── routes/             ProtectedRoute
├── database/
│   ├── medicare_dump.sql       full dump: schema and data
│   ├── schema.sql              DDL only
│   ├── seed.sql                data only, as INSERTs
│   └── dump.sh                 regenerates all three from the running container
└── docs/
    ├── api.md                  every route, with roles, parameters and errors
    ├── er-diagram.md           Mermaid ER diagram, plus the rules a diagram can't show
    └── screenshots/
```

## Features

**Patient**
- Search doctors by name, specialization or symptom ("fever" finds a General Physician).
- Filter by fee, rating, experience and availability today or tomorrow, then sort and page through results.
- Book in three steps: pick a date (past days and the doctor's off days are disabled), pick a live slot, and give a reason.
- Upcoming and past appointments, with cancel and reschedule.
- Prescriptions, printable or saved as PDF.
- Pharmacy cart: order straight from a prescription, track the order, and cancel while it's pending.
- Book lab tests and download the PDF report once it's ready.
- Profile with health details (age, blood group, allergies, emergency contact).

**Doctor**
- Today's queue in slot order. Mark visits completed or no-show.
- Prescription editor that searches the medicine master list, shows stock levels and warns about the patient's allergies.
- Order lab tests against a prescription.
- Edit own fee, timings and bio.
- Dashboard with today's counts, the next patient, bookings for the week, visits still waiting for a prescription, and reviews.

**Pharmacist**
- Medicine CRUD with soft delete and restore.
- Restock.
- Low-stock, out-of-stock, expired and expiring-soon tabs.
- Order fulfilment (mark delivered).
- Read-only access to prescriptions.

**Admin**
- Overview with KPIs, appointments over the last 7 days, revenue this month by source, patients by department, latest bookings, low stock and new patients.
- Users: create, edit, activate and deactivate.
- All appointments with filters and **CSV export**.
- Lab workflow: mark sample collected, then upload the PDF report.

**Everywhere**
- JWT auth with role-based routing.
- Loading, empty and error states.
- Toast feedback.
- Responsive layout: sidebar on desktop, drawer on mobile.
- 404 page.
- Each page is loaded the first time it's opened.

The full API is in [docs/api.md](docs/api.md) and the schema in [docs/er-diagram.md](docs/er-diagram.md).

## How the business rules are enforced

| Rule | How |
| --- | --- |
| No double booking | Partial unique index on `appointments (doctor_id, appointment_date, slot_time) WHERE status <> 'CANCELLED'`. The insert relies on it instead of a read-then-write check, so two simultaneous requests can't both succeed; the second gets 409. |
| A patient can't be in two places at once | A second partial unique index on `(patient_id, appointment_date, slot_time)`. |
| Valid date and slot | The date must be today to 60 days ahead, on one of the doctor's working days, inside their hours, aligned to their slot length, and not already past. Otherwise 400 "Invalid date/slot". |
| Stock never goes negative | Each order line runs `UPDATE medicines SET stock = stock - qty WHERE id = ? AND stock >= qty AND is_active AND expiry_date >= today` inside one transaction, plus a `CHECK (stock >= 0)`. If any line fails, the whole order rolls back with a reason ("Only 4 left", "out of stock", "has expired"). |
| Prices are fixed at order time | Each order item stores the unit price, so changing a price doesn't rewrite old orders. |
| Prescriptions only after a visit | The appointment must belong to the doctor and be COMPLETED. One prescription per visit (unique key; a second attempt gets 409). |
| Patients see only their own data | Every query is scoped by the user in the JWT. Someone else's record returns 404, not 403, so its existence isn't revealed. |
| Wrong role | 403, enforced by `requireRole` on the route. A missing or invalid token gets 401. |
| Status only moves forward | Order and lab status changes use a conditional update (`WHERE status IN (...)`), so two staff clicking at once can't both apply. The loser gets 409 and is asked to refresh. |
| Lab reports survive a dump and restore | PDFs are stored in the database (`bytea`), not on disk, so the restored dump still serves every report. |

## Edge cases

Two patients book the same slot at the same moment: the partial unique index accepts one insert. The other request gets 409 "Slot already booked, please pick another", and the booking page reloads the slots so the taken one shows as Booked.

A doctor is deactivated after patients have booked: deactivation sets `is_active` on the account and `is_available` on the profile. The doctor drops out of search, new bookings and reschedules to them return 404, and their own next request is rejected because the auth middleware re-reads the user every time. Existing appointments are kept rather than silently cancelled. Patients still see them, and an admin can cancel them from Appointments.

Deleting a medicine that appears on prescriptions: delete is a soft delete (`is_active = false`). Old prescriptions and orders still show the medicine, but it leaves the catalogue, can't be prescribed or ordered, and a pharmacist can restore it.

Account deletion versus history: users are never hard-deleted, only deactivated. Appointments, prescriptions and orders point at users through `ON DELETE RESTRICT` foreign keys, so history can't lose its rows. An admin also can't deactivate their own account.

Smaller ones that are handled too:
- booking a past time, or on the doctor's off day
- ordering from a stale cart after someone else bought the stock
- ordering an expired medicine, or cancelling a delivered order
- collecting a lab sample before its booking date
- uploading a report that isn't a PDF or is over 5 MB
- CSV cells starting with `=`, `+`, `-` or `@` (escaped so Excel doesn't run them as formulas)

## Decisions worth explaining

- I let the database stop double booking instead of checking first in code. A "SELECT, then INSERT" check has a gap between the two steps where another request can slip in; a partial unique index has no gap. Cancelled rows are left out of the index so a cancelled slot can be booked again.
- Stock is taken with one conditional `UPDATE` per line for the same reason. Reading the stock, then writing it back, would let two orders sell the same last strip.
- Lab report PDFs live in the database. It makes the rows bigger, but the dump the reviewers restore then contains working reports, and there's no upload folder to back up.
- The seed builds its data around today's date. A fixed date would leave "today's queue" and the 7-day charts empty a week after the dump was taken.
- In production one Render service runs the API and serves the built frontend. One URL means no CORS setup and nothing to keep in sync between two deployments.

## Deploying

`render.yaml` describes a free deployment on [Render](https://render.com): one web service and one PostgreSQL 16 database. In production the API also serves the built frontend, so the site and its API share one URL and need no CORS setup.

1. Push this repo to GitHub.
2. In Render, choose **New**, then **Blueprint**, pick the repo, and click **Apply**. The first build takes a few minutes.
3. Seed the database once from your machine:
   1. In Render, open `medicare-db`, then **Connect**, and copy the **External Database URL**.
   2. Run, from `backend/`:

      ```bash
      DATABASE_URL="<external url>?sslmode=require" npm run db:seed
      ```

      In PowerShell: `$env:DATABASE_URL = "<external url>?sslmode=require"; npm run db:seed; Remove-Item Env:DATABASE_URL`
4. Open the service URL shown in Render. For this repo it is https://medicare-sid.onrender.com; a fork gets its own name.

Things to know about the free plan:
- The service sleeps after 15 minutes without traffic, so the first request after that takes about a minute.
- Render's free databases expire after a fixed period.
- Run step 3 again whenever you want the demo dates to be current.

## Limitations

- An appointment doesn't store the fee at booking time, so consultation revenue uses each doctor's current fee. Change a fee and past revenue changes with it. Snapshotting the fee on the appointment would fix this.
- No payments, SMS or email; they were out of scope. Orders are paid at the pharmacy counter.
- No "forgot password" flow. Users can change their password from Profile.
- The login token sits in `localStorage` and lasts a day, with no refresh token.
- One hospital, one time zone (IST).
- There's no lab technician role, so the admin collects samples and uploads reports.
- Reports are capped at 5 MB each, since they're stored in the database.
- No automated test suite is committed to the repo.
