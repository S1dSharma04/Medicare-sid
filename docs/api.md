# API reference

Base URL: `http://localhost:4000/api`. Bodies are JSON unless noted.

Every route except register, login and `/health` needs `Authorization: Bearer <token>`. The token comes from login and lasts as long as `JWT_EXPIRES_IN` in `backend/.env`.

## Conventions

**Errors** always look like this:

```json
{ "message": "Slot already booked, please pick another", "status": 409, "timestamp": "2026-12-07T09:12:44.120Z" }
```

A validation failure (400) also carries `errors`, keyed by field path, e.g. `{ "phone": "Phone must be a 10-digit Indian mobile number", "doctor.timings.end": "..." }`.

| Status | Meaning |
| --- | --- |
| 400 | Bad input, or the action isn't allowed from the record's current state |
| 401 | Missing, invalid or expired token |
| 403 | Signed in, but the role can't use this route |
| 404 | Not found, or it belongs to someone else (other people's records are reported as missing, not forbidden) |
| 409 | Clashes with existing data: a booked slot, a duplicate email, a second prescription for one visit |
| 413 | Upload over 5 MB |

**Lists** take `page` (default 1) and `limit` (default 10, max 50) and return:

```json
{ "items": [], "page": 1, "limit": 10, "total": 0, "totalPages": 1 }
```

**Dates** are `YYYY-MM-DD` and times are `HH:MM` (24-hour), both in IST.

## Auth `/auth`

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| POST | `/register` | public | `{ name, email, password, phone }`. Creates a patient account. Returns `{ token, user }`. 409 if the email is taken |
| POST | `/login` | public | `{ email, password, role? }`. If `role` is sent and doesn't match the account, the response is 403. Deactivated accounts also get 403 |
| GET | `/me` | any | The current user, with `doctor` or `patient` details attached |
| PUT | `/me` | any | `{ name, phone, doctor?, patient? }`. Doctors can edit their practice details except specialization; patients can edit their health details. Email and role are admin-only |
| PUT | `/password` | any | `{ currentPassword, newPassword }` |

`doctor` details: `qualifications`, `experienceYears`, `consultationFee`, `bio`, `isAvailable`, plus `timings: { days: [0-6], start, end, slotMinutes }`. In `days`, 0 is Sunday. `slotMinutes` is one of 10, 15, 20, 30, 45 or 60.

`patient` details: `age`, `gender` (Male, Female or Other), `bloodGroup`, `address`, `allergies`, `emergencyContact`.

## Users `/users` (admin only)

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/` | `q` (name, email, phone), `role`, `active=true\|false` |
| POST | `/` | `{ role, name, email, phone, password, doctor?, patient? }`. `doctor` (including `specialization`) is required when `role` is DOCTOR |
| GET | `/:id` | |
| PUT | `/:id` | `{ name, email, phone, doctor?, patient? }`. The role can't be changed |
| PATCH | `/:id/status` | `{ isActive }`. Admins can't deactivate themselves |

## Doctors `/doctors` (patient, admin)

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/` | Returns only available doctors with active accounts. Each item includes `nextSlot` |
| GET | `/specializations` | |
| GET | `/:id` | Profile with recent reviews |
| GET | `/:id/slots?date=` | Free slots for that day. Booked and already-past times are left out |

Search parameters for `GET /`:
- `q`: matches name or specialization. A few symptoms also work, e.g. "fever" or "rash".
- Filters: `specialization`, `minFee`, `maxFee`, `minRating`, `minExp`, `available=today|tomorrow`.
- `sort`: `rating` (default), `fee`, `fee_desc` or `experience`.

## Appointments `/appointments` (patient, doctor, admin)

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| POST | `/` | patient, admin | `{ doctorId, date, time, reason, patientId? }` (admin passes `patientId`) |
| GET | `/` | all three | `when=upcoming\|past`, `status`, `date`, `q`, `doctorId` (admin) |
| GET | `/export.csv` | admin | Same filters as the list, without paging. Downloads `appointments-YYYY-MM-DD.csv` |
| GET | `/queue` | doctor, admin | `date` (default today), `doctorId` (admin). One doctor's day, in slot order |
| GET | `/:id` | all three | |
| PATCH | `/:id/cancel` | patient, admin | Only upcoming confirmed appointments |
| PATCH | `/:id/reschedule` | patient, admin | `{ date, time }`. Same checks as booking |
| PATCH | `/:id/status` | doctor, admin | `{ status: COMPLETED \| NO_SHOW }`. Only once the slot time has passed |

Patients see only their own appointments and doctors only theirs.

Booking returns 400 "Invalid date/slot" when the time is in the past, more than 60 days ahead, on the doctor's day off, outside their hours, or not on a slot boundary.

It returns 409 when the slot is taken or the patient already has another appointment at that time. Partial unique indexes in Postgres enforce both, so two requests racing for the same slot can't both win.

## Prescriptions `/prescriptions`

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| POST | `/` | doctor, admin | `{ appointmentId, notes?, items: [{ medicineId, dose, frequency, duration, quantity }] }` |
| GET | `/` | any | `q` |
| GET | `/:id` | any | |
| PUT | `/:id` | doctor, admin | `{ notes?, items }`. Replaces the item list |

Creating a prescription:
- The appointment must be the doctor's own and already COMPLETED.
- A second prescription for the same visit gets 409.
- Each item must reference a medicine in the medicine table.

Who sees what: patients see their own prescriptions, doctors see the ones they wrote, and pharmacists and admins see all of them. Each prescription also lists the lab tests ordered against it (`labTests`).

## Medicines `/medicines`

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| GET | `/` | any | `q`, `category`, `alert=low\|out\|expired\|expiring`, `inactive=true` (staff) |
| GET | `/categories` | any | |
| GET | `/alerts` | pharmacist, admin | Counts for low, out-of-stock, expired and expiring-soon medicines |
| POST | `/` | pharmacist, admin | `{ name, category, description?, price, stock, expiryDate }` |
| PUT | `/:id` | pharmacist, admin | Same fields as POST, except `stock` |
| PATCH | `/:id/restock` | pharmacist, admin | `{ quantity }`. Adds to the current stock |
| DELETE | `/:id` | pharmacist, admin | Soft delete: sets `isActive` to false |
| PATCH | `/:id/restore` | pharmacist, admin | |

Each medicine carries the flags `lowStock` (1 to 9 left), `outOfStock` and `expired`.

## Orders `/orders` (patient, pharmacist, admin)

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| POST | `/` | patient, admin | `{ items: [{ medicineId, quantity }], prescriptionId?, patientId? }` |
| GET | `/` | all three | `status`, `q` |
| GET | `/:id` | all three | |
| PATCH | `/:id/deliver` | pharmacist, admin | Only from PENDING |
| PATCH | `/:id/cancel` | all three | Only from PENDING. Puts the stock back |

Placing an order runs in one transaction. Each item is a conditional `UPDATE ... WHERE stock >= qty` on a medicine that is active and not expired.

If any item fails, nothing is saved and the response is 400 with the reason, e.g. "Only 4 left in stock for Azithromycin 500mg (you asked for 6)", "out of stock" or "has expired".

The price on each order item is copied from the medicine at order time.

## Lab tests `/lab-tests`, `/lab-bookings`

| Method | Path | Who | Notes |
| --- | --- | --- | --- |
| GET | `/lab-tests` | any | The test catalogue |
| POST | `/lab-bookings` | patient, doctor | `{ labTestId, date, prescriptionId? }`. Doctors must pass one of their own prescriptions. The date must be within 30 days |
| GET | `/lab-bookings` | patient, doctor, admin | `status`, `date`, `q` |
| GET | `/lab-bookings/:id` | patient, doctor, admin | |
| GET | `/lab-bookings/:id/report` | patient, doctor, admin | The PDF. 404 until the report is ready |
| PATCH | `/lab-bookings/:id/collect` | admin | BOOKED to SAMPLE_COLLECTED. Not before the booking date |
| PUT | `/lab-bookings/:id/report` | admin | Body is the raw PDF with `Content-Type: application/pdf`, max 5 MB. Moves the booking to REPORT_READY, or replaces an existing report |
| PATCH | `/lab-bookings/:id/cancel` | patient, doctor, admin | Only while BOOKED |

Status only moves forward: BOOKED, SAMPLE_COLLECTED, REPORT_READY. CANCELLED is possible only from BOOKED.

Booking the same test for the same patient on the same day twice gets 409.

Patients see their own bookings, doctors see the ones they ordered, and admins see all.

## Dashboard `/dashboard`

| Method | Path | Who | Returns |
| --- | --- | --- | --- |
| GET | `/patient` | patient | See below |
| GET | `/doctor` | doctor | See below |
| GET | `/pharmacy` | pharmacist | See below |
| GET | `/admin` | admin | See below |

**`/patient`**
- `stats`: `upcomingAppointments`, `prescriptionsLast30Days`, `reportsReady`, `pendingOrders`, `spendThisMonth`
- `nextAppointments`, `recentPrescriptions`, `labTests`

**`/doctor`**
- `today`: `total`, `waiting`, `completed`, `noShow`, `cancelled`
- `nextPatient`, `upcomingWeek`, `rating`, `recentReviews`, `awaitingPrescription`, `labReportsReadyThisWeek`

**`/pharmacy`**
- `stats`: `pendingOrders`, `deliveredToday`, `salesToday`, plus the alert counts
- `oldestPending`, `lowStock`, `expiring`, `ordersLast7Days`

**`/admin`**
- `kpis`: `patients`, `activeDoctors`, `appointmentsToday`, `pendingOrders`, `lowStock`
- `revenueThisMonth`: consultation fees from completed visits, delivered orders and lab reports
- `appointmentsLast7Days`: one entry per day, with zeros filled in
- `patientsByDepartment`, `latestAppointments`, `lowStock`, `recentRegistrations`, `labTestsByStatus`
