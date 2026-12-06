import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../lib/prisma.js';
import { ApiError } from '../middleware/error.js';

export const profileSelect = {
  id: true, name: true, email: true, phone: true, role: true, isActive: true, createdAt: true,
  doctor: {
    select: {
      id: true, specialization: true, qualifications: true, experienceYears: true,
      consultationFee: true, rating: true, bio: true, timings: true, isAvailable: true,
    },
  },
  patient: {
    select: {
      id: true, age: true, gender: true, bloodGroup: true, address: true, allergies: true, emergencyContact: true,
    },
  },
};

function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '1d' },
  );
}

export async function register({ name, email, password, phone }) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new ApiError(409, 'Email is already registered');

  const user = await prisma.user.create({
    data: {
      name,
      email,
      phone,
      passwordHash: await bcrypt.hash(password, 10),
      role: 'PATIENT',
      patient: { create: {} },
    },
    select: profileSelect,
  });

  return { token: signToken(user), user };
}

export async function login({ email, password, role }) {
  const found = await prisma.user.findUnique({ where: { email } });
  const ok = found && (await bcrypt.compare(password, found.passwordHash));
  if (!ok) throw new ApiError(401, 'Invalid email or password');
  if (!found.isActive) throw new ApiError(403, 'This account has been deactivated. Contact the hospital admin.');
  if (role && role !== found.role) {
    throw new ApiError(403, `This account is not registered as ${role.toLowerCase()}`);
  }

  const user = await getProfile(found.id);
  return { token: signToken(user), user };
}

export function getProfile(userId) {
  return prisma.user.findUnique({ where: { id: userId }, select: profileSelect });
}

export async function updateProfile(user, { name, phone, doctor, patient }) {
  if (doctor && user.role !== 'DOCTOR') throw new ApiError(400, 'Only doctors have a practice profile');
  if (patient && user.role !== 'PATIENT') throw new ApiError(400, 'Only patients have health details');
  return prisma.user.update({
    where: { id: user.id },
    data: {
      name,
      phone,
      ...(doctor && { doctor: { update: doctor } }),
      ...(patient && { patient: { update: patient } }),
    },
    select: profileSelect,
  });
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
    throw new ApiError(400, 'Current password is incorrect');
  }
  if (currentPassword === newPassword) {
    throw new ApiError(400, 'New password must be different from the current one');
  }
  await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await bcrypt.hash(newPassword, 10) },
  });
}
