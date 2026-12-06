-- AlterEnum
ALTER TYPE "LabBookingStatus" ADD VALUE 'CANCELLED';

-- AlterTable
ALTER TABLE "lab_bookings" ADD COLUMN     "report_file" BYTEA;

-- CreateIndex
CREATE INDEX "lab_bookings_doctor_id_idx" ON "lab_bookings"("doctor_id");
