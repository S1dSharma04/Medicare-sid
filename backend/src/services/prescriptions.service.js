import prisma from '../lib/prisma.js';
import { ApiError } from '../middleware/error.js';
import { paginate, pageResult } from '../utils/schemas.js';
import { fromDbDate, fromDbTime } from '../utils/dates.js';
import { withFlags } from './medicines.service.js';

const include = {
  doctor: { select: { id: true, specialization: true, qualifications: true, user: { select: { name: true, phone: true } } } },
  patient: {
    select: {
      id: true, age: true, gender: true, bloodGroup: true, allergies: true,
      user: { select: { name: true, phone: true } },
    },
  },
  appointment: { select: { id: true, appointmentDate: true, slotTime: true, reason: true } },
  items: { include: { medicine: true }, orderBy: { id: 'asc' } },
  labBookings: {
    where: { status: { not: 'CANCELLED' } },
    select: { id: true, status: true, bookingDate: true, labTest: { select: { name: true } } },
    orderBy: { id: 'asc' },
  },
};

const pickMedicine = ({ id, name, category, price, stock, expiryDate, isActive }) => ({
  id, name, category, price, stock, expiryDate, isActive,
});

function toDto(rx) {
  return {
    id: rx.id,
    notes: rx.notes,
    createdAt: rx.createdAt,
    doctor: {
      id: rx.doctor.id, name: rx.doctor.user.name, specialization: rx.doctor.specialization,
      qualifications: rx.doctor.qualifications, phone: rx.doctor.user.phone,
    },
    patient: {
      id: rx.patient.id, name: rx.patient.user.name, age: rx.patient.age, gender: rx.patient.gender,
      bloodGroup: rx.patient.bloodGroup, allergies: rx.patient.allergies,
    },
    appointment: {
      id: rx.appointment.id, date: fromDbDate(rx.appointment.appointmentDate),
      time: fromDbTime(rx.appointment.slotTime), reason: rx.appointment.reason,
    },
    items: rx.items.map((i) => ({
      id: i.id, dose: i.dose, frequency: i.frequency, duration: i.duration, quantity: i.quantity,
      medicine: withFlags(pickMedicine(i.medicine)),
    })),
    labTests: rx.labBookings.map((b) => ({ id: b.id, name: b.labTest.name, status: b.status, date: fromDbDate(b.bookingDate) })),
  };
}

// R6: patients see their own, doctors what they wrote, pharmacy/admin can view all
function scopeFor(user) {
  if (user.role === 'PATIENT') return { patientId: user.patientId };
  if (user.role === 'DOCTOR') return { doctorId: user.doctorId };
  return {};
}

async function findScoped(user, id) {
  const rx = await prisma.prescription.findFirst({ where: { id, ...scopeFor(user) }, include });
  if (!rx) throw new ApiError(404, 'Prescription not found');
  return rx;
}

async function assertMedicines(items) {
  const ids = items.map((i) => i.medicineId);
  if (new Set(ids).size !== ids.length) throw new ApiError(400, 'The same medicine is listed twice');

  // deleted (inactive) medicines cannot be prescribed; low stock is fine, the pharmacy can reorder
  const found = await prisma.medicine.findMany({ where: { id: { in: ids }, isActive: true }, select: { id: true } });
  if (found.length !== ids.length) {
    const missing = ids.filter((id) => !found.some((m) => m.id === id));
    throw new ApiError(400, `Medicine not available in the master list (id ${missing.join(', ')})`);
  }
}

export async function create(user, { appointmentId, notes, items }) {
  // R5: the appointment must exist and belong to this doctor (admin can write for any visit)
  const appt = await prisma.appointment.findFirst({
    where: { id: appointmentId, ...(user.role === 'DOCTOR' && { doctorId: user.doctorId }) },
    include: { prescription: { select: { id: true } } },
  });
  if (!appt) throw new ApiError(404, 'Appointment not found');
  if (appt.status !== 'COMPLETED') {
    throw new ApiError(400, 'Mark the visit as completed before writing a prescription');
  }
  if (appt.prescription) throw new ApiError(409, 'A prescription already exists for this visit; edit it instead');

  await assertMedicines(items);

  try {
    const rx = await prisma.prescription.create({
      data: {
        appointmentId: appt.id,
        doctorId: appt.doctorId,
        patientId: appt.patientId,
        notes,
        items: { create: items },
      },
      include,
    });
    return toDto(rx);
  } catch (err) {
    if (err.code === 'P2002') throw new ApiError(409, 'A prescription already exists for this visit; edit it instead');
    throw err;
  }
}

export async function update(user, id, { notes, items }) {
  if (!['DOCTOR', 'ADMIN'].includes(user.role)) throw new ApiError(403, 'You do not have permission to do this');
  await findScoped(user, id);
  await assertMedicines(items);

  const rx = await prisma.$transaction(async (tx) => {
    await tx.prescriptionItem.deleteMany({ where: { prescriptionId: id } });
    return tx.prescription.update({
      where: { id },
      data: { notes, items: { create: items } },
      include,
    });
  });
  return toDto(rx);
}

export async function getOne(user, id) {
  return toDto(await findScoped(user, id));
}

export async function list(user, { q, ...page }) {
  const where = { AND: [scopeFor(user)] };
  if (q) {
    where.AND.push({
      OR: [
        { patient: { user: { name: { contains: q, mode: 'insensitive' } } } },
        { doctor: { user: { name: { contains: q, mode: 'insensitive' } } } },
        { items: { some: { medicine: { name: { contains: q, mode: 'insensitive' } } } } },
        { notes: { contains: q, mode: 'insensitive' } },
      ],
    });
  }

  const [rows, total] = await prisma.$transaction([
    prisma.prescription.findMany({ where, include, orderBy: { createdAt: 'desc' }, ...paginate(page) }),
    prisma.prescription.count({ where }),
  ]);
  return pageResult(rows.map(toDto), total, page);
}
