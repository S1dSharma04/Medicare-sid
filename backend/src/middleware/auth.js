import jwt from 'jsonwebtoken';
import prisma from '../lib/prisma.js';
import { ApiError } from './error.js';

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return next(new ApiError(401, 'Authentication required'));
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return next(new ApiError(401, 'Invalid or expired token'));
  }

  // Look the user up on every request so a deactivated account loses access immediately,
  // and so handlers get the doctor/patient profile id without another query.
  const user = await prisma.user.findUnique({
    where: { id: payload.id },
    select: {
      id: true, name: true, email: true, role: true, isActive: true,
      doctor: { select: { id: true } },
      patient: { select: { id: true } },
    },
  });
  if (!user || !user.isActive) {
    return next(new ApiError(401, 'Account not found or deactivated'));
  }

  req.user = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    doctorId: user.doctor?.id ?? null,
    patientId: user.patient?.id ?? null,
  };
  next();
}

export const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return next(new ApiError(401, 'Authentication required'));
  if (!roles.includes(req.user.role)) {
    return next(new ApiError(403, 'You do not have permission to do this'));
  }
  next();
};
