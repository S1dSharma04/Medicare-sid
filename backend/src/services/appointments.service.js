import prisma from '../lib/prisma.js';
import { ApiError } from '../middleware/error.js';
import { paginate, pageResult } from '../utils/schemas.js';
import { worksOn, isValidSlot } from '../utils/slots.js';
import { todayStr, nowTimeStr, addDays, toDbDate, fromDbDate, toDbTime, fromDbTime } from '../utils/dates.js';

const BOOKING_WINDOW_DAYS = 60;

const include = {
  doctor: { select: { id: true, specialization: true, consultationFee: true, user: { select: { name: true } } } },
  patient: { select: { id: true, age: true, gender: true, bloodGroup: true, allergies: true, user: { select: { name: true, phone: true } } } },
  prescription: { select: { id: true } },
};

function toDto(a) {
  return {
    id: a.id,
    date: fromDbDate(a.appointmentDate),
    time: fromDbTime(a.slotTime),
    status: a.status,
    reason: a.reason,
    createdAt: a.createdAt,
    doctor: { id: a.doctor.id, name: a.doctor.user.name, specialization: a.doctor.specialization, consultationFee: a.doctor.consultationFee },
    patient: {
      id: a.patient.id, name: a.patient.user.name, phone: a.patient.user.phone, age: a.patient.age,
      gender: a.patient.gender, bloodGroup: a.patient.bloodGroup, allergies: a.patient.allergies,
    },
    prescriptionId: a.prescription?.id ?? null,
  };
}

// R6: every read goes through this, so nobody sees appointments that are not theirs
function scopeFor(user) {
  if (user.role === 'PATIENT') return { patientId: user.patientId };
  if (user.role === 'DOCTOR') return { doctorId: user.doctorId };
  if (user.role === 'ADMIN') return {};
  throw new ApiError(403, 'You do not have permission to do this');
}

async function findScoped(user, id) {
  const appt = await prisma.appointment.findFirst({ where: { id, ...scopeFor(user) }, include });
  // 404 rather than 403 so ids belonging to other patients are not confirmed to exist
  if (!appt) throw new ApiError(404, 'Appointment not found');
  return appt;
}

async function assertBookable(doctorId, date, time) {
  const doctor = await prisma.doctor.findFirst({
    where: { id: doctorId, isAvailable: true, user: { isActive: true } },
    select: { timings: true },
  });
  if (!doctor) throw new ApiError(404, 'Doctor not found or not taking appointments');

  const today = todayStr();
  if (date < today || (date === today && time <= nowTimeStr())) {
    throw new ApiError(400, 'Invalid date/slot: that time has already passed');
  }
  if (date > addDays(today, BOOKING_WINDOW_DAYS)) {
    throw new ApiError(400, `Invalid date/slot: bookings open ${BOOKING_WINDOW_DAYS} days in advance`);
  }
  if (!worksOn(doctor.timings, date)) {
    throw new ApiError(400, 'Invalid date/slot: the doctor does not consult on this day');
  }
  if (!isValidSlot(doctor.timings, time)) {
    throw new ApiError(400, "Invalid date/slot: outside the doctor's consultation hours");
  }
}

async function assertPatientFree(tx, patientId, date, time, ignoreId) {
  const clash = await tx.appointment.findFirst({
    where: {
      patientId,
      appointmentDate: toDbDate(date),
      slotTime: toDbTime(time),
      status: { not: 'CANCELLED' },
      ...(ignoreId && { id: { not: ignoreId } }),
    },
    include: { doctor: { select: { user: { select: { name: true } } } } },
  });
  if (clash) {
    throw new ApiError(409, `You already have an appointment with ${clash.doctor.user.name} at this time`);
  }
}

// The partial unique indexes are the real guard against double booking: two requests can both
// pass the checks above, but only one insert can win. Translate the loser into a 409.
function slotConflict(err) {
  const index = err.meta?.driverAdapterError?.cause?.constraint?.index;
  if (err.code !== 'P2002') return err;
  if (index === 'appointments_patient_slot_active_key') {
    return new ApiError(409, 'You already have an appointment at this time');
  }
  return new ApiError(409, 'Slot already booked, please pick another');
}

export async function book(user, { doctorId, date, time, reason, patientId }) {
  const forPatient = user.role === 'PATIENT' ? user.patientId : patientId;
  if (!forPatient) throw new ApiError(400, 'patientId is required');

  await assertBookable(doctorId, date, time);

  try {
    const appt = await prisma.$transaction(async (tx) => {
      await assertPatientFree(tx, forPatient, date, time);
      return tx.appointment.create({
        data: { patientId: forPatient, doctorId, appointmentDate: toDbDate(date), slotTime: toDbTime(time), reason },
        include,
      });
    });
    return toDto(appt);
  } catch (err) {
    throw slotConflict(err);
  }
}

function listWhere(user, { when, status, date, doctorId, q }) {
  const today = toDbDate(todayStr());
  const where = { AND: [scopeFor(user)] };

  if (when === 'upcoming') where.AND.push({ status: 'CONFIRMED', appointmentDate: { gte: today } });
  if (when === 'past') where.AND.push({ OR: [{ appointmentDate: { lt: today } }, { status: { not: 'CONFIRMED' } }] });
  if (status) where.AND.push({ status });
  if (date) where.AND.push({ appointmentDate: toDbDate(date) });
  if (doctorId && user.role === 'ADMIN') where.AND.push({ doctorId });
  if (q) {
    where.AND.push({
      OR: [
        { patient: { user: { name: { contains: q, mode: 'insensitive' } } } },
        { doctor: { user: { name: { contains: q, mode: 'insensitive' } } } },
        { doctor: { specialization: { contains: q, mode: 'insensitive' } } },
        { reason: { contains: q, mode: 'insensitive' } },
      ],
    });
  }
  return where;
}

export async function list(user, { page, limit, ...filters }) {
  const where = listWhere(user, filters);
  const direction = filters.when === 'upcoming' ? 'asc' : 'desc';
  const [rows, total] = await prisma.$transaction([
    prisma.appointment.findMany({
      where,
      include,
      orderBy: [{ appointmentDate: direction }, { slotTime: direction }],
      ...paginate({ page, limit }),
    }),
    prisma.appointment.count({ where }),
  ]);

  return pageResult(rows.map(toDto), total, { page, limit });
}

// same filters as the admin list, without paging; the route turns these rows into CSV
export async function exportRows(user, filters) {
  const rows = await prisma.appointment.findMany({
    where: listWhere(user, filters),
    include,
    orderBy: [{ appointmentDate: 'desc' }, { slotTime: 'desc' }],
  });
  return rows.map(toDto).map((a) => [
    `APT-${String(a.id).padStart(5, '0')}`, a.date, a.time, a.status, a.patient.name, a.patient.phone,
    a.doctor.name, a.doctor.specialization, a.doctor.consultationFee, a.reason, a.createdAt.toISOString(),
  ]);
}

export async function queue(user, { date, doctorId }) {
  const forDoctor = user.role === 'DOCTOR' ? user.doctorId : doctorId;
  if (!forDoctor) throw new ApiError(400, 'doctorId is required');

  const day = date || todayStr();
  const rows = await prisma.appointment.findMany({
    where: { doctorId: forDoctor, appointmentDate: toDbDate(day), status: { not: 'CANCELLED' } },
    include,
    orderBy: { slotTime: 'asc' },
  });

  const items = rows.map(toDto);
  const count = (s) => items.filter((a) => a.status === s).length;
  return {
    date: day,
    items,
    summary: { total: items.length, waiting: count('CONFIRMED'), completed: count('COMPLETED'), noShow: count('NO_SHOW') },
  };
}

export async function getOne(user, id) {
  return toDto(await findScoped(user, id));
}

function assertChangeable(appt, action) {
  if (appt.status === 'COMPLETED') throw new ApiError(400, `Completed appointments cannot be ${action}`);
  if (appt.status === 'CANCELLED') throw new ApiError(400, 'This appointment is already cancelled');
  if (appt.status === 'NO_SHOW') throw new ApiError(400, `Missed appointments cannot be ${action}`);
  if (fromDbDate(appt.appointmentDate) < todayStr()) throw new ApiError(400, `Past appointments cannot be ${action}`);
}

export async function cancel(user, id) {
  const appt = await findScoped(user, id);
  assertChangeable(appt, 'cancelled');

  const updated = await prisma.appointment.update({ where: { id }, data: { status: 'CANCELLED' }, include });
  return toDto(updated);
}

export async function reschedule(user, id, { date, time }) {
  const appt = await findScoped(user, id);
  assertChangeable(appt, 'rescheduled');
  if (fromDbDate(appt.appointmentDate) === date && fromDbTime(appt.slotTime) === time) {
    throw new ApiError(400, 'Pick a different date or time');
  }

  await assertBookable(appt.doctorId, date, time);

  try {
    const updated = await prisma.$transaction(async (tx) => {
      await assertPatientFree(tx, appt.patientId, date, time, id);
      return tx.appointment.update({
        where: { id },
        data: { appointmentDate: toDbDate(date), slotTime: toDbTime(time) },
        include,
      });
    });
    return toDto(updated);
  } catch (err) {
    throw slotConflict(err);
  }
}

export async function setOutcome(user, id, status) {
  if (user.role === 'PATIENT') throw new ApiError(403, 'You do not have permission to do this');
  const appt = await findScoped(user, id);

  if (appt.status !== 'CONFIRMED') {
    throw new ApiError(400, `Appointment is already ${appt.status.toLowerCase().replace('_', '-')}`);
  }
  if (fromDbDate(appt.appointmentDate) > todayStr()) {
    throw new ApiError(400, 'Cannot update a visit that has not happened yet');
  }

  const updated = await prisma.appointment.update({ where: { id }, data: { status }, include });
  return toDto(updated);
}
