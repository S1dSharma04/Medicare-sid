import prisma from '../lib/prisma.js';
import { LOW_STOCK, alertCounts } from './medicines.service.js';
import { todayStr, nowTimeStr, addDays, toDbDate, fromDbDate, fromDbTime, istStart, istDateOf, lastDays } from '../utils/dates.js';

const money = (v) => Number(v ?? 0);
const monthStart = (today) => `${today.slice(0, 7)}-01`;
const nameOf = { select: { user: { select: { name: true } } } };

const stockSelect = { id: true, name: true, category: true, stock: true, expiryDate: true };
const stockDto = (m) => ({ ...m, expiryDate: fromDbDate(m.expiryDate) });

export async function patient(user) {
  const today = todayStr();
  const patientId = user.patientId;
  const upcoming = { patientId, status: 'CONFIRMED', appointmentDate: { gte: toDbDate(today) } };

  const [upcomingCount, next, rxCount, recentRx, reportsReady, labs, pendingOrders, spend] = await Promise.all([
    prisma.appointment.count({ where: upcoming }),
    prisma.appointment.findMany({
      where: upcoming,
      orderBy: [{ appointmentDate: 'asc' }, { slotTime: 'asc' }],
      take: 3,
      select: { id: true, appointmentDate: true, slotTime: true, reason: true, doctor: { select: { id: true, specialization: true, user: { select: { name: true } } } } },
    }),
    prisma.prescription.count({ where: { patientId, createdAt: { gte: istStart(addDays(today, -30)) } } }),
    prisma.prescription.findMany({
      where: { patientId },
      orderBy: { createdAt: 'desc' },
      take: 3,
      select: { id: true, createdAt: true, doctor: nameOf, _count: { select: { items: true } } },
    }),
    prisma.labBooking.count({ where: { patientId, status: 'REPORT_READY' } }),
    prisma.labBooking.findMany({
      where: { patientId, status: { not: 'CANCELLED' } },
      orderBy: [{ bookingDate: 'desc' }, { id: 'desc' }],
      take: 3,
      select: { id: true, status: true, bookingDate: true, labTest: { select: { name: true } } },
    }),
    prisma.order.count({ where: { patientId, status: 'PENDING' } }),
    prisma.order.aggregate({
      where: { patientId, status: { not: 'CANCELLED' }, createdAt: { gte: istStart(monthStart(today)) } },
      _sum: { totalAmount: true },
    }),
  ]);

  return {
    stats: {
      upcomingAppointments: upcomingCount,
      prescriptionsLast30Days: rxCount,
      reportsReady,
      pendingOrders,
      spendThisMonth: money(spend._sum.totalAmount),
    },
    nextAppointments: next.map((a) => ({
      id: a.id, date: fromDbDate(a.appointmentDate), time: fromDbTime(a.slotTime), reason: a.reason,
      doctor: { id: a.doctor.id, name: a.doctor.user.name, specialization: a.doctor.specialization },
    })),
    recentPrescriptions: recentRx.map((rx) => ({ id: rx.id, createdAt: rx.createdAt, doctorName: rx.doctor.user.name, itemCount: rx._count.items })),
    labTests: labs.map((b) => ({ id: b.id, name: b.labTest.name, status: b.status, date: fromDbDate(b.bookingDate) })),
  };
}

export async function doctor(user) {
  const today = todayStr();
  const doctorId = user.doctorId;
  const week = lastDays(7, addDays(today, 6));

  const [todays, upcoming, profile, reviews, needRx, reportsReady] = await Promise.all([
    prisma.appointment.findMany({
      where: { doctorId, appointmentDate: toDbDate(today) },
      orderBy: { slotTime: 'asc' },
      select: { id: true, slotTime: true, status: true, reason: true, patient: { select: { id: true, user: { select: { name: true } } } } },
    }),
    prisma.appointment.groupBy({
      by: ['appointmentDate'],
      where: { doctorId, status: 'CONFIRMED', appointmentDate: { gte: toDbDate(week[0]), lte: toDbDate(week[6]) } },
      _count: { _all: true },
    }),
    prisma.doctor.findUnique({ where: { id: doctorId }, select: { rating: true, _count: { select: { reviews: true } } } }),
    prisma.review.findMany({
      where: { doctorId },
      orderBy: { createdAt: 'desc' },
      take: 3,
      select: { id: true, rating: true, comment: true, createdAt: true, patient: nameOf },
    }),
    // visits from the last week that were completed but still have no prescription
    prisma.appointment.findMany({
      where: { doctorId, status: 'COMPLETED', prescription: { is: null }, appointmentDate: { gte: toDbDate(addDays(today, -7)) } },
      orderBy: [{ appointmentDate: 'desc' }, { slotTime: 'desc' }],
      take: 5,
      select: { id: true, appointmentDate: true, slotTime: true, patient: nameOf },
    }),
    prisma.labBooking.count({ where: { doctorId, status: 'REPORT_READY', updatedAt: { gte: istStart(addDays(today, -7)) } } }),
  ]);

  const count = (status) => todays.filter((a) => a.status === status).length;
  const now = nowTimeStr();
  const waiting = todays.filter((a) => a.status === 'CONFIRMED');
  const next = waiting.find((a) => fromDbTime(a.slotTime) >= now) ?? waiting[0];
  const perDay = new Map(upcoming.map((g) => [fromDbDate(g.appointmentDate), g._count._all]));

  return {
    today: {
      total: todays.length,
      waiting: waiting.length,
      completed: count('COMPLETED'),
      noShow: count('NO_SHOW'),
      cancelled: count('CANCELLED'),
    },
    nextPatient: next ? { appointmentId: next.id, time: fromDbTime(next.slotTime), name: next.patient.user.name, reason: next.reason } : null,
    upcomingWeek: week.map((date) => ({ date, appointments: perDay.get(date) ?? 0 })),
    rating: { average: Number(profile.rating), count: profile._count.reviews },
    recentReviews: reviews.map((r) => ({ id: r.id, rating: r.rating, comment: r.comment, createdAt: r.createdAt, patientName: r.patient.user.name })),
    awaitingPrescription: needRx.map((a) => ({ appointmentId: a.id, date: fromDbDate(a.appointmentDate), time: fromDbTime(a.slotTime), patientName: a.patient.user.name })),
    labReportsReadyThisWeek: reportsReady,
  };
}

export async function pharmacy() {
  const today = todayStr();
  const days = lastDays(7);

  const [alerts, pendingCount, oldestPending, delivered, lowStock, expiring, placed] = await Promise.all([
    alertCounts(),
    prisma.order.count({ where: { status: 'PENDING' } }),
    prisma.order.findMany({
      where: { status: 'PENDING' },
      orderBy: { createdAt: 'asc' },
      take: 5,
      select: { id: true, createdAt: true, totalAmount: true, patient: nameOf, _count: { select: { items: true } } },
    }),
    // an order's updatedAt is its delivery time: DELIVERED is final, nothing touches it afterwards
    prisma.order.aggregate({
      where: { status: 'DELIVERED', updatedAt: { gte: istStart(today) } },
      _count: { _all: true },
      _sum: { totalAmount: true },
    }),
    prisma.medicine.findMany({ where: { isActive: true, stock: { lt: LOW_STOCK } }, orderBy: [{ stock: 'asc' }, { name: 'asc' }], take: 5, select: stockSelect }),
    prisma.medicine.findMany({
      where: { isActive: true, expiryDate: { lte: toDbDate(addDays(today, 30)) } },
      orderBy: { expiryDate: 'asc' },
      take: 5,
      select: stockSelect,
    }),
    prisma.order.findMany({ where: { createdAt: { gte: istStart(days[0]) } }, select: { createdAt: true, status: true } }),
  ]);

  const perDay = new Map(days.map((d) => [d, 0]));
  for (const o of placed) {
    const d = istDateOf(o.createdAt);
    if (perDay.has(d)) perDay.set(d, perDay.get(d) + 1);
  }

  return {
    stats: {
      pendingOrders: pendingCount,
      deliveredToday: delivered._count._all,
      salesToday: money(delivered._sum.totalAmount),
      ...alerts,
    },
    oldestPending: oldestPending.map((o) => ({ id: o.id, createdAt: o.createdAt, totalAmount: o.totalAmount, patientName: o.patient.user.name, itemCount: o._count.items })),
    lowStock: lowStock.map(stockDto),
    expiring: expiring.map(stockDto),
    ordersLast7Days: days.map((date) => ({ date, orders: perDay.get(date) })),
  };
}

export async function admin() {
  const today = todayStr();
  const from = monthStart(today);
  const days = lastDays(7);

  const [
    patients, doctors, appointmentsToday, pendingOrders, alerts,
    [consults], pharmacySales, [labSales],
    byDay, departments, latest, lowStock, registrations, labStatus,
  ] = await Promise.all([
    prisma.patient.count({ where: { user: { isActive: true } } }),
    prisma.doctor.count({ where: { isAvailable: true, user: { isActive: true } } }),
    prisma.appointment.count({ where: { appointmentDate: toDbDate(today), status: { not: 'CANCELLED' } } }),
    prisma.order.count({ where: { status: 'PENDING' } }),
    alertCounts(),
    // fees are read from the doctor's current fee; appointments do not snapshot it
    prisma.$queryRaw`
      SELECT COALESCE(SUM(d.consultation_fee), 0)::float8 AS amount, COUNT(*)::int AS visits
      FROM appointments a JOIN doctors d ON d.id = a.doctor_id
      WHERE a.status = 'COMPLETED' AND a.appointment_date >= ${from}::date AND a.appointment_date <= ${today}::date`,
    prisma.order.aggregate({ where: { status: 'DELIVERED', updatedAt: { gte: istStart(from) } }, _sum: { totalAmount: true }, _count: { _all: true } }),
    prisma.$queryRaw`
      SELECT COALESCE(SUM(t.price), 0)::float8 AS amount, COUNT(*)::int AS tests
      FROM lab_bookings b JOIN lab_tests t ON t.id = b.lab_test_id
      WHERE b.status = 'REPORT_READY' AND b.booking_date >= ${from}::date`,
    prisma.appointment.groupBy({
      by: ['appointmentDate', 'status'],
      where: { appointmentDate: { gte: toDbDate(days[0]), lte: toDbDate(today) } },
      _count: { _all: true },
    }),
    prisma.$queryRaw`
      SELECT d.specialization, COUNT(DISTINCT a.patient_id)::int AS patients
      FROM appointments a JOIN doctors d ON d.id = a.doctor_id
      WHERE a.status <> 'CANCELLED'
      GROUP BY d.specialization
      ORDER BY patients DESC, d.specialization`,
    prisma.appointment.findMany({
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: {
        id: true, appointmentDate: true, slotTime: true, status: true, createdAt: true,
        patient: nameOf, doctor: { select: { specialization: true, user: { select: { name: true } } } },
      },
    }),
    prisma.medicine.findMany({ where: { isActive: true, stock: { lt: LOW_STOCK } }, orderBy: [{ stock: 'asc' }, { name: 'asc' }], take: 5, select: stockSelect }),
    prisma.user.findMany({
      where: { role: 'PATIENT' },
      orderBy: { createdAt: 'desc' },
      take: 5,
      select: { id: true, name: true, email: true, createdAt: true },
    }),
    prisma.labBooking.groupBy({ by: ['status'], _count: { _all: true } }),
  ]);

  const series = new Map(days.map((d) => [d, { date: d, total: 0, CONFIRMED: 0, COMPLETED: 0, CANCELLED: 0, NO_SHOW: 0 }]));
  for (const g of byDay) {
    const day = series.get(fromDbDate(g.appointmentDate));
    day[g.status] = g._count._all;
    day.total += g._count._all;
  }

  const pharmacy = money(pharmacySales._sum.totalAmount);
  return {
    kpis: {
      patients,
      activeDoctors: doctors,
      appointmentsToday,
      pendingOrders,
      lowStock: alerts.lowStock + alerts.outOfStock,
    },
    revenueThisMonth: {
      from,
      consultations: consults.amount,
      pharmacy,
      lab: labSales.amount,
      total: consults.amount + pharmacy + labSales.amount,
      counts: { visits: consults.visits, orders: pharmacySales._count._all, labTests: labSales.tests },
    },
    appointmentsLast7Days: [...series.values()].map(({ date, total, CONFIRMED, COMPLETED, CANCELLED, NO_SHOW }) => ({
      date, total, confirmed: CONFIRMED, completed: COMPLETED, cancelled: CANCELLED, noShow: NO_SHOW,
    })),
    patientsByDepartment: departments,
    latestAppointments: latest.map((a) => ({
      id: a.id, date: fromDbDate(a.appointmentDate), time: fromDbTime(a.slotTime), status: a.status, createdAt: a.createdAt,
      patientName: a.patient.user.name, doctorName: a.doctor.user.name, specialization: a.doctor.specialization,
    })),
    lowStock: lowStock.map(stockDto),
    recentRegistrations: registrations,
    labTestsByStatus: Object.fromEntries(['BOOKED', 'SAMPLE_COLLECTED', 'REPORT_READY', 'CANCELLED'].map((s) => [s, labStatus.find((g) => g.status === s)?._count._all ?? 0])),
  };
}
