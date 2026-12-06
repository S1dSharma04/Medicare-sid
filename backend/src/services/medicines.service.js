import prisma from '../lib/prisma.js';
import { ApiError } from '../middleware/error.js';
import { paginate, pageResult } from '../utils/schemas.js';
import { todayStr, addDays, toDbDate, fromDbDate } from '../utils/dates.js';

export const LOW_STOCK = 10;

export function withFlags(m) {
  const expiry = fromDbDate(m.expiryDate);
  return {
    ...m,
    expiryDate: expiry,
    lowStock: m.stock > 0 && m.stock < LOW_STOCK,
    outOfStock: m.stock === 0,
    expired: expiry < todayStr(),
  };
}

const alertFilters = () => {
  const today = toDbDate(todayStr());
  return {
    low: { stock: { gt: 0, lt: LOW_STOCK } },
    out: { stock: 0 },
    expired: { expiryDate: { lt: today } },
    expiring: { expiryDate: { gte: today, lte: toDbDate(addDays(todayStr(), 30)) } },
  };
};

// patients and doctors only ever see active medicines; staff can also look at deleted ones
export async function listMedicines(user, { q, category, alert, inactive, ...page }) {
  const staff = ['PHARMACIST', 'ADMIN'].includes(user.role);
  const where = {
    isActive: staff && inactive ? false : true,
    ...(alert && alertFilters()[alert]),
    ...(category && { category: { equals: category, mode: 'insensitive' } }),
    ...(q && {
      OR: [
        { name: { contains: q, mode: 'insensitive' } },
        { category: { contains: q, mode: 'insensitive' } },
      ],
    }),
  };

  const [rows, total] = await prisma.$transaction([
    prisma.medicine.findMany({ where, orderBy: { name: 'asc' }, ...paginate(page) }),
    prisma.medicine.count({ where }),
  ]);
  return pageResult(rows.map(withFlags), total, page);
}

export async function listCategories() {
  const rows = await prisma.medicine.findMany({
    where: { isActive: true },
    distinct: ['category'],
    select: { category: true },
    orderBy: { category: 'asc' },
  });
  return rows.map((r) => r.category);
}

export async function alertCounts() {
  const f = alertFilters();
  const [low, out, expired, expiring] = await prisma.$transaction(
    ['low', 'out', 'expired', 'expiring'].map((k) => prisma.medicine.count({ where: { isActive: true, ...f[k] } })),
  );
  return { lowStock: low, outOfStock: out, expired, expiringSoon: expiring };
}

async function findMedicine(id) {
  const m = await prisma.medicine.findUnique({ where: { id } });
  if (!m) throw new ApiError(404, 'Medicine not found');
  return m;
}

const toData = ({ expiryDate, ...rest }) => ({ ...rest, ...(expiryDate && { expiryDate: toDbDate(expiryDate) }) });

export async function createMedicine(data) {
  return withFlags(await prisma.medicine.create({ data: toData(data) }));
}

export async function updateMedicine(id, data) {
  await findMedicine(id);
  return withFlags(await prisma.medicine.update({ where: { id }, data: toData(data) }));
}

export async function restock(id, quantity) {
  await findMedicine(id);
  // increment in SQL so a restock never overwrites a sale happening at the same moment
  return withFlags(await prisma.medicine.update({ where: { id }, data: { stock: { increment: quantity } } }));
}

// soft delete: prescriptions and past orders still point at this row
export async function setActive(id, isActive) {
  await findMedicine(id);
  return withFlags(await prisma.medicine.update({ where: { id }, data: { isActive } }));
}
