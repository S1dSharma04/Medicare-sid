import bcrypt from 'bcryptjs';
import prisma from '../lib/prisma.js';
import { ApiError } from '../middleware/error.js';
import { paginate, pageResult } from '../utils/schemas.js';
import { profileSelect } from './auth.service.js';

export async function listUsers({ q, role, active, ...page }) {
  const where = {
    ...(role && { role }),
    ...(active !== undefined && { isActive: active }),
    ...(q && {
      OR: [
        { name: { contains: q, mode: 'insensitive' } },
        { email: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q } },
      ],
    }),
  };

  const [items, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      ...paginate(page),
      select: {
        id: true, name: true, email: true, phone: true, role: true, isActive: true, createdAt: true,
        doctor: { select: { id: true, specialization: true } },
        patient: { select: { id: true } },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return pageResult(items, total, page);
}

export async function setActive(adminId, userId, isActive) {
  if (adminId === userId) throw new ApiError(400, 'You cannot deactivate your own account');

  const user = await prisma.user.findUnique({ where: { id: userId }, include: { doctor: true } });
  if (!user) throw new ApiError(404, 'User not found');

  const data = { isActive };
  // a deactivated doctor also drops out of search and booking (R9)
  if (user.doctor) data.doctor = { update: { isAvailable: isActive } };

  return prisma.user.update({
    where: { id: userId },
    data,
    select: { id: true, name: true, role: true, isActive: true },
  });
}

export async function getUser(id) {
  const user = await prisma.user.findUnique({ where: { id }, select: profileSelect });
  if (!user) throw new ApiError(404, 'User not found');
  return user;
}

async function assertEmailFree(email, exceptId) {
  const clash = await prisma.user.findFirst({ where: { email, ...(exceptId && { NOT: { id: exceptId } }) }, select: { id: true } });
  if (clash) throw new ApiError(409, 'Email is already registered');
}

// Staff accounts are only made here; patients can also sign up themselves.
export async function createUser({ role, name, email, phone, password, doctor, patient }) {
  await assertEmailFree(email);
  return prisma.user.create({
    data: {
      role,
      name,
      email,
      phone,
      passwordHash: await bcrypt.hash(password, 10),
      ...(role === 'DOCTOR' && { doctor: { create: doctor } }),
      ...(role === 'PATIENT' && { patient: { create: patient ?? {} } }),
    },
    select: profileSelect,
  });
}

// role is fixed once the account exists; the doctor/patient profile is edited along with the user
export async function updateUser(id, { name, email, phone, doctor, patient }) {
  const user = await prisma.user.findUnique({ where: { id }, select: { doctor: { select: { id: true } }, patient: { select: { id: true } } } });
  if (!user) throw new ApiError(404, 'User not found');
  if (doctor && !user.doctor) throw new ApiError(400, 'This user is not a doctor');
  if (patient && !user.patient) throw new ApiError(400, 'This user is not a patient');
  await assertEmailFree(email, id);

  return prisma.user.update({
    where: { id },
    data: {
      name,
      email,
      phone,
      ...(doctor && { doctor: { update: doctor } }),
      ...(patient && { patient: { update: patient } }),
    },
    select: profileSelect,
  });
}
