-- The same test cannot be booked twice for one patient on one day, unless the first booking was cancelled
CREATE UNIQUE INDEX "lab_bookings_patient_test_day_active_key"
  ON "lab_bookings" ("patient_id", "lab_test_id", "booking_date")
  WHERE "status" <> 'CANCELLED';
