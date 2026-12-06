# ER diagram

GitHub renders the mermaid block below. `backend/prisma/schema.prisma` is the source of truth; `database/schema.sql` is the same thing as plain SQL.

```mermaid
erDiagram
    users ||--o| doctors : "has profile"
    users ||--o| patients : "has profile"
    doctors ||--o{ appointments : sees
    patients ||--o{ appointments : books
    appointments ||--o| prescriptions : "results in"
    appointments ||--o| reviews : "rated by"
    doctors ||--o{ prescriptions : writes
    patients ||--o{ prescriptions : receives
    prescriptions ||--|{ prescription_items : lists
    medicines ||--o{ prescription_items : "prescribed as"
    patients ||--o{ orders : places
    prescriptions |o--o{ orders : "filled by"
    orders ||--|{ order_items : contains
    medicines ||--o{ order_items : "sold as"
    lab_tests ||--o{ lab_bookings : "booked as"
    patients ||--o{ lab_bookings : takes
    doctors |o--o{ lab_bookings : orders
    prescriptions |o--o{ lab_bookings : "ordered on"
    doctors ||--o{ reviews : receives
    patients ||--o{ reviews : writes

    users {
        int id PK
        varchar name
        varchar email UK
        text password_hash
        varchar phone
        enum role "ADMIN | DOCTOR | PATIENT | PHARMACIST"
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }
    doctors {
        int id PK
        int user_id FK,UK
        varchar specialization "indexed"
        varchar qualifications
        int experience_years
        decimal consultation_fee "CHECK >= 0"
        decimal rating "CHECK 0-5"
        text bio
        jsonb timings "days, start, end, slotMinutes"
        boolean is_available
    }
    patients {
        int id PK
        int user_id FK,UK
        int age
        varchar gender
        varchar blood_group
        varchar address
        varchar allergies
        varchar emergency_contact
    }
    appointments {
        int id PK
        int patient_id FK
        int doctor_id FK
        date appointment_date
        time slot_time
        text reason
        enum status "CONFIRMED | COMPLETED | CANCELLED | NO_SHOW"
        timestamp created_at
        timestamp updated_at
    }
    prescriptions {
        int id PK
        int appointment_id FK,UK
        int doctor_id FK
        int patient_id FK
        text notes
        timestamp created_at
    }
    prescription_items {
        int id PK
        int prescription_id FK
        int medicine_id FK
        varchar dose
        varchar frequency
        varchar duration
        int quantity "CHECK >= 1"
    }
    medicines {
        int id PK
        varchar name "indexed"
        varchar category
        text description
        decimal price "CHECK >= 0"
        int stock "CHECK >= 0"
        date expiry_date
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }
    orders {
        int id PK
        int patient_id FK
        int prescription_id FK "nullable"
        decimal total_amount
        enum status "PENDING | DELIVERED | CANCELLED"
        timestamp created_at
        timestamp updated_at
    }
    order_items {
        int id PK
        int order_id FK
        int medicine_id FK
        int quantity "CHECK >= 1"
        decimal price "copied at order time"
    }
    lab_tests {
        int id PK
        varchar name UK
        text description
        decimal price
        int turnaround_hours
        boolean is_active
    }
    lab_bookings {
        int id PK
        int patient_id FK
        int lab_test_id FK
        int doctor_id FK "nullable"
        int prescription_id FK "nullable"
        date booking_date
        enum status "BOOKED | SAMPLE_COLLECTED | REPORT_READY | CANCELLED"
        text report_url
        bytea report_file "the PDF"
        timestamp created_at
        timestamp updated_at
    }
    reviews {
        int id PK
        int doctor_id FK
        int patient_id FK
        int appointment_id FK,UK
        int rating "CHECK 1-5"
        text comment
        timestamp created_at
    }
```

## Rules a diagram can't show

Some rules are written as raw SQL in the migrations, because Prisma can't express them:

| Index | Columns | Condition | What it stops |
| --- | --- | --- | --- |
| `appointments_slot_active_key` | `(doctor_id, appointment_date, slot_time)` | `WHERE status <> 'CANCELLED'` | Two bookings for one slot |
| `appointments_patient_slot_active_key` | `(patient_id, appointment_date, slot_time)` | `WHERE status <> 'CANCELLED'` | One patient in two places at once |
| `lab_bookings_patient_test_day_active_key` | `(patient_id, lab_test_id, booking_date)` | `WHERE status <> 'CANCELLED'` | The same test booked twice in a day |

Because the indexes skip cancelled rows, a cancelled slot can be booked again.

Other indexes: `appointments (doctor_id, appointment_date)` and `(patient_id, appointment_date)` for the queue and history screens, and `orders (status)` and `lab_bookings (status)` for the staff lists.

Deleting rows:
- Users, doctors, patients and medicines are never hard-deleted. Accounts are deactivated (`is_active`), and medicines are soft-deleted the same way.
- Prescription items and order items cascade with their parent row.
- Every other foreign key restricts deletes, so history can't lose the rows it points to.
