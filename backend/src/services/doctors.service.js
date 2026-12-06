import prisma from '../lib/prisma.js';
import { ApiError } from '../middleware/error.js';
import { paginate, pageResult } from '../utils/schemas.js';
import { specializationsForSymptom } from '../utils/symptoms.js';
import { slotsForDate, nextFreeSlot, worksOn } from '../utils/slots.js';
import { todayStr, addDays, toDbDate, fromDbDate, fromDbTime } from '../utils/dates.js';

// R9: only doctors marked available, whose login is active, show up for patients
const bookable = { isAvailable: true, user: { isActive: true } };

const sortOptions = {
  rating: [{ rating: 'desc' }, { experienceYears: 'desc' }],
  fee: [{ consultationFee: 'asc' }, { rating: 'desc' }],
  fee_desc: [{ consultationFee: 'desc' }, { rating: 'desc' }],
  experience: [{ experienceYears: 'desc' }, { rating: 'desc' }],
};

const cardSelect = {
  id: true, specialization: true, qualifications: true, experienceYears: true,
  consultationFee: true, rating: true, timings: true,
  user: { select: { name: true } },
  _count: { select: { reviews: true } },
};

function toCard(d, nextSlot) {
  const { user, _count, ...rest } = d;
  return { ...rest, name: user.name, reviewCount: _count.reviews, nextSlot };
}

// Map<doctorId, Map<date, Set<time>>> of active bookings between two dates
async function bookedSlots(doctorIds, from, to) {
  const rows = await prisma.appointment.findMany({
    where: {
      doctorId: { in: doctorIds },
      appointmentDate: { gte: toDbDate(from), lte: toDbDate(to) },
      status: { not: 'CANCELLED' },
    },
    select: { doctorId: true, appointmentDate: true, slotTime: true },
  });

  const byDoctor = new Map(doctorIds.map((id) => [id, new Map()]));
  for (const r of rows) {
    const dates = byDoctor.get(r.doctorId);
    const date = fromDbDate(r.appointmentDate);
    if (!dates.has(date)) dates.set(date, new Set());
    dates.get(date).add(fromDbTime(r.slotTime));
  }
  return byDoctor;
}

async function withNextSlots(doctors) {
  const today = todayStr();
  const booked = await bookedSlots(doctors.map((d) => d.id), today, addDays(today, 14));
  return doctors.map((d) => toCard(d, nextFreeSlot(d.timings, booked.get(d.id))));
}

export async function searchDoctors({ q, specialization, minFee, maxFee, minRating, minExp, available, sort, ...page }) {
  const and = [bookable];

  if (q) {
    const or = [
      { user: { name: { contains: q, mode: 'insensitive' } } },
      { specialization: { contains: q, mode: 'insensitive' } },
    ];
    const fromSymptom = specializationsForSymptom(q);
    if (fromSymptom.length) or.push({ specialization: { in: fromSymptom } });
    and.push({ OR: or });
  }
  if (specialization) and.push({ specialization: { equals: specialization, mode: 'insensitive' } });
  if (minFee !== undefined || maxFee !== undefined) and.push({ consultationFee: { gte: minFee, lte: maxFee } });
  if (minRating !== undefined) and.push({ rating: { gte: minRating } });
  if (minExp !== undefined) and.push({ experienceYears: { gte: minExp } });

  if (available) {
    // working that day AND at least one slot still open
    const date = available === 'today' ? todayStr() : addDays(todayStr(), 1);
    const candidates = await prisma.doctor.findMany({ where: { AND: and }, select: { id: true, timings: true } });
    const working = candidates.filter((d) => worksOn(d.timings, date));
    const booked = await bookedSlots(working.map((d) => d.id), date, date);
    const open = working.filter((d) =>
      slotsForDate(d.timings, date, booked.get(d.id).get(date) ?? new Set()).some((s) => s.status === 'available'),
    );
    and.push({ id: { in: open.map((d) => d.id) } });
  }

  const where = { AND: and };
  const [rows, total] = await prisma.$transaction([
    prisma.doctor.findMany({ where, orderBy: sortOptions[sort], ...paginate(page), select: cardSelect }),
    prisma.doctor.count({ where }),
  ]);

  return pageResult(await withNextSlots(rows), total, page);
}

export async function listSpecializations() {
  const rows = await prisma.doctor.groupBy({
    by: ['specialization'],
    where: bookable,
    _count: { _all: true },
    orderBy: { specialization: 'asc' },
  });
  return rows.map((r) => ({ name: r.specialization, doctors: r._count._all }));
}

export async function getDoctor(id) {
  const doctor = await prisma.doctor.findFirst({
    where: { id, ...bookable },
    select: {
      ...cardSelect,
      bio: true,
      reviews: {
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: {
          id: true, rating: true, comment: true, createdAt: true,
          patient: { select: { user: { select: { name: true } } } },
        },
      },
    },
  });
  if (!doctor) throw new ApiError(404, 'Doctor not found or not taking appointments');

  const { reviews, ...card } = doctor;
  const [withSlot] = await withNextSlots([card]);
  return {
    ...withSlot,
    reviews: reviews.map(({ patient, ...r }) => ({
      ...r,
      // first name + initial is enough, the full name is private
      patientName: patient.user.name.replace(/^(\S+)\s+(\S).*$/, '$1 $2.'),
    })),
  };
}

export async function getSlots(id, date) {
  const doctor = await prisma.doctor.findFirst({ where: { id, ...bookable }, select: { id: true, timings: true } });
  if (!doctor) throw new ApiError(404, 'Doctor not found or not taking appointments');

  const booked = await bookedSlots([id], date, date);
  const slots = slotsForDate(doctor.timings, date, booked.get(id).get(date) ?? new Set());
  return {
    date,
    working: worksOn(doctor.timings, date),
    slotMinutes: doctor.timings.slotMinutes,
    slots,
  };
}
