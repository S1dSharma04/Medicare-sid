import prisma from '../lib/prisma.js';
import { ApiError } from '../middleware/error.js';
import { paginate, pageResult } from '../utils/schemas.js';
import { todayStr, toDbDate } from '../utils/dates.js';

const include = {
  patient: { select: { id: true, address: true, user: { select: { name: true, phone: true } } } },
  prescription: { select: { id: true, doctor: { select: { user: { select: { name: true } } } } } },
  items: { include: { medicine: { select: { id: true, name: true, category: true } } }, orderBy: { id: 'asc' } },
};

function toDto(o) {
  return {
    id: o.id,
    status: o.status,
    totalAmount: o.totalAmount,
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
    patient: { id: o.patient.id, name: o.patient.user.name, phone: o.patient.user.phone, address: o.patient.address },
    prescription: o.prescription ? { id: o.prescription.id, doctorName: o.prescription.doctor.user.name } : null,
    items: o.items.map((i) => ({
      id: i.id, quantity: i.quantity, price: i.price, lineTotal: Number(i.price) * i.quantity, medicine: i.medicine,
    })),
  };
}

function scopeFor(user) {
  if (user.role === 'PATIENT') return { patientId: user.patientId };
  if (['PHARMACIST', 'ADMIN'].includes(user.role)) return {};
  throw new ApiError(403, 'You do not have permission to do this');
}

async function findScoped(user, id) {
  const order = await prisma.order.findFirst({ where: { id, ...scopeFor(user) }, include });
  if (!order) throw new ApiError(404, 'Order not found');
  return order;
}

// Explain why the conditional decrement matched no row
async function stockError(tx, medicineId, wanted) {
  const m = await tx.medicine.findUnique({ where: { id: medicineId } });
  if (!m) return new ApiError(400, `Medicine #${medicineId} does not exist`);
  if (!m.isActive) return new ApiError(400, `${m.name} is no longer sold by the pharmacy`);
  if (m.expiryDate < toDbDate(todayStr())) return new ApiError(400, `${m.name} has expired and cannot be ordered`);
  if (m.stock === 0) return new ApiError(400, `${m.name} is out of stock`);
  return new ApiError(400, `Only ${m.stock} left in stock for ${m.name} (you asked for ${wanted})`);
}

export async function placeOrder(user, { items, prescriptionId, patientId }) {
  const forPatient = user.role === 'PATIENT' ? user.patientId : patientId;
  if (!forPatient) throw new ApiError(400, 'patientId is required');

  const ids = items.map((i) => i.medicineId);
  if (new Set(ids).size !== ids.length) throw new ApiError(400, 'The same medicine is in the cart twice');

  if (prescriptionId) {
    const rx = await prisma.prescription.findFirst({ where: { id: prescriptionId, patientId: forPatient } });
    if (!rx) throw new ApiError(404, 'Prescription not found');
  }

  const order = await prisma.$transaction(async (tx) => {
    const lines = [];
    // always lock rows in id order so two overlapping carts can't deadlock each other
    const sorted = [...items].sort((a, b) => a.medicineId - b.medicineId);
    for (const { medicineId, quantity } of sorted) {
      // R4/R8: decrement only if enough stock, active and not expired. The row lock taken by this
      // UPDATE means two orders racing for the last units cannot both succeed.
      const { count } = await tx.medicine.updateMany({
        where: { id: medicineId, isActive: true, stock: { gte: quantity }, expiryDate: { gte: toDbDate(todayStr()) } },
        data: { stock: { decrement: quantity } },
      });
      if (count === 0) throw await stockError(tx, medicineId, quantity);

      const { price } = await tx.medicine.findUnique({ where: { id: medicineId }, select: { price: true } });
      lines.push({ medicineId, quantity, price });
    }

    const total = lines.reduce((sum, l) => sum + Number(l.price) * l.quantity, 0);
    return tx.order.create({
      data: {
        patientId: forPatient,
        prescriptionId: prescriptionId ?? null,
        totalAmount: total,
        items: { create: lines },
      },
      include,
    });
  });

  return toDto(order);
}

export async function list(user, { status, q, ...page }) {
  const where = { AND: [scopeFor(user)] };
  if (status) where.AND.push({ status });
  if (q) {
    const asId = Number(q.replace(/^ord-?/i, ''));
    where.AND.push({
      OR: [
        { patient: { user: { name: { contains: q, mode: 'insensitive' } } } },
        { items: { some: { medicine: { name: { contains: q, mode: 'insensitive' } } } } },
        ...(Number.isInteger(asId) && asId > 0 ? [{ id: asId }] : []),
      ],
    });
  }

  const [rows, total] = await prisma.$transaction([
    prisma.order.findMany({ where, include, orderBy: { createdAt: 'desc' }, ...paginate(page) }),
    prisma.order.count({ where }),
  ]);
  return pageResult(rows.map(toDto), total, page);
}

export async function getOne(user, id) {
  return toDto(await findScoped(user, id));
}

export async function markDelivered(user, id) {
  const order = await findScoped(user, id);
  if (order.status !== 'PENDING') throw new ApiError(400, `Order is already ${order.status.toLowerCase()}`);
  return toDto(await prisma.order.update({ where: { id }, data: { status: 'DELIVERED' }, include }));
}

export async function cancel(user, id) {
  const order = await findScoped(user, id);
  if (order.status !== 'PENDING') {
    throw new ApiError(400, order.status === 'DELIVERED' ? 'Delivered orders cannot be cancelled' : 'Order is already cancelled');
  }

  const updated = await prisma.$transaction(async (tx) => {
    // guard against a double cancel: only flip PENDING -> CANCELLED once
    const { count } = await tx.order.updateMany({ where: { id, status: 'PENDING' }, data: { status: 'CANCELLED' } });
    if (count === 0) throw new ApiError(409, 'Order status changed, please refresh');
    for (const item of order.items) {
      await tx.medicine.update({ where: { id: item.medicine.id }, data: { stock: { increment: item.quantity } } });
    }
    return tx.order.findUnique({ where: { id }, include });
  });
  return toDto(updated);
}
