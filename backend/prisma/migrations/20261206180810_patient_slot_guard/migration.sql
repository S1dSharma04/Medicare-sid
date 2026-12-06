-- A patient cannot hold two active appointments at the same date and time (R3)
CREATE UNIQUE INDEX "appointments_patient_slot_active_key"
  ON "appointments" ("patient_id", "appointment_date", "slot_time")
  WHERE "status" <> 'CANCELLED';
