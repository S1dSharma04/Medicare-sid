import prisma from '../lib/prisma.js';
import { ApiError } from '../middleware/error.js';
import { paginate, pageResult } from '../utils/schemas.js';
import { todayStr, addDays, toDbDate, fromDbDate } from '../utils/dates.js';

export const BOOKING_WINDOW_DAYS = 30;

const statusLabel = { BOOKED: 'booked', SAMPLE_COLLECTED: 'sample collected', REPORT_READY: 'report ready', CANCELLED: 'cancelled' };

export async function listTests() {
  return prisma.labTest.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
}

const include = {
  labTest: { select: { id: true, name: true, price: true, turnaroundHours: true } },
  patient: { select: { id: true, user: { select: { name: true, phone: true } } } },
  doctor: { select: { id: true, specialization: true, user: { select: { name: true } } } },
};

function toDto(b) {
  return {
    id: b.id,
    status: b.status,
    bookingDate: fromDbDate(b.bookingDate),
    createdAt: b.createdAt,
    updatedAt: b.updatedAt,
    reportUrl: b.reportUrl,
    prescriptionId: b.prescriptionId,
    test: b.labTest,
    patient: { id: b.patient.id, name: b.patient.user.name, phone: b.patient.user.phone },
    orderedBy: b.doctor && { id: b.doctor.id, name: b.doctor.user.name, specialization: b.doctor.specialization },
  };
}

// patients see their own bookings, doctors the tests they ordered, admin everything
function scopeFor(user) {
  if (user.role === 'PATIENT') return { patientId: user.patientId };
  if (user.role === 'DOCTOR') return { doctorId: user.doctorId };
  return {};
}

async function findScoped(user, id) {
  const booking = await prisma.labBooking.findFirst({ where: { id, ...scopeFor(user) }, include });
  if (!booking) throw new ApiError(404, 'Lab booking not found');
  return booking;
}

// A doctor orders a test against one of their prescriptions; a patient books for themselves.
export async function book(user, { labTestId, date, prescriptionId }) {
  const today = todayStr();
  if (date < today || date > addDays(today, BOOKING_WINDOW_DAYS)) {
    throw new ApiError(400, `Pick a date between today and ${BOOKING_WINDOW_DAYS} days from now`);
  }

  const test = await prisma.labTest.findFirst({ where: { id: labTestId, isActive: true } });
  if (!test) throw new ApiError(404, 'Lab test not found');

  const data = { labTestId, bookingDate: toDbDate(date) };
  if (user.role === 'DOCTOR') {
    if (!prescriptionId) throw new ApiError(400, 'prescriptionId is required');
    const rx = await prisma.prescription.findFirst({ where: { id: prescriptionId, doctorId: user.doctorId }, select: { id: true, patientId: true } });
    if (!rx) throw new ApiError(404, 'Prescription not found');
    Object.assign(data, { patientId: rx.patientId, doctorId: user.doctorId, prescriptionId: rx.id });
  } else {
    data.patientId = user.patientId;
  }

  try {
    return toDto(await prisma.labBooking.create({ data, include }));
  } catch (err) {
    // lab_bookings_patient_test_day_active_key: one active booking per patient, test and day
    if (err.code === 'P2002') throw new ApiError(409, `${test.name} is already booked for that day`);
    throw err;
  }
}

export async function list(user, { status, date, q, ...page }) {
  const where = {
    ...scopeFor(user),
    ...(status && { status }),
    ...(date && { bookingDate: toDbDate(date) }),
    ...(q && {
      OR: [
        { labTest: { name: { contains: q, mode: 'insensitive' } } },
        { patient: { user: { name: { contains: q, mode: 'insensitive' } } } },
      ],
    }),
  };
  const [rows, total] = await prisma.$transaction([
    prisma.labBooking.findMany({ where, include, orderBy: [{ bookingDate: 'desc' }, { id: 'desc' }], ...paginate(page) }),
    prisma.labBooking.count({ where }),
  ]);
  return pageResult(rows.map(toDto), total, page);
}

export async function getOne(user, id) {
  return toDto(await findScoped(user, id));
}

// Status only moves forward. Each change is a conditional update on the current status,
// so two people clicking at once can't skip or repeat a step.
async function advance(id, from, data) {
  const { count } = await prisma.labBooking.updateMany({ where: { id, status: { in: from } }, data });
  if (count === 0) throw new ApiError(409, 'This booking was just updated, refresh and try again');
  return toDto(await prisma.labBooking.findUnique({ where: { id }, include }));
}

export async function collectSample(user, id) {
  const b = await findScoped(user, id);
  if (b.status !== 'BOOKED') throw new ApiError(400, `Sample is already past this step (${statusLabel[b.status]})`);
  if (fromDbDate(b.bookingDate) > todayStr()) throw new ApiError(400, 'The sample cannot be collected before the booking date');
  return advance(id, ['BOOKED'], { status: 'SAMPLE_COLLECTED' });
}

export async function attachReport(user, id, file) {
  if (!Buffer.isBuffer(file) || file.subarray(0, 5).toString() !== '%PDF-') {
    throw new ApiError(400, 'Upload the report as a PDF file');
  }
  const b = await findScoped(user, id);
  if (!['SAMPLE_COLLECTED', 'REPORT_READY'].includes(b.status)) {
    throw new ApiError(400, `A report can only be added after the sample is collected (this test is ${statusLabel[b.status]})`);
  }
  return advance(id, ['SAMPLE_COLLECTED', 'REPORT_READY'], {
    status: 'REPORT_READY',
    reportFile: file,
    reportUrl: `/api/lab-bookings/${id}/report`,
  });
}

export async function cancel(user, id) {
  const b = await findScoped(user, id);
  if (b.status !== 'BOOKED') throw new ApiError(400, `Only tests that are still booked can be cancelled (this one is ${statusLabel[b.status]})`);
  return advance(id, ['BOOKED'], { status: 'CANCELLED' });
}

export async function getReport(user, id) {
  const b = await prisma.labBooking.findFirst({
    where: { id, ...scopeFor(user) },
    select: { id: true, reportFile: true, labTest: { select: { name: true } } },
  });
  if (!b) throw new ApiError(404, 'Lab booking not found');
  if (!b.reportFile) throw new ApiError(404, 'The report is not ready yet');
  const slug = b.labTest.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return { file: Buffer.from(b.reportFile), filename: `LAB-${String(b.id).padStart(5, '0')}-${slug}.pdf` };
}
