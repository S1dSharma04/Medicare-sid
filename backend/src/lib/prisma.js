import { PrismaClient, Prisma } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

// Decimal columns (fees, prices) would otherwise serialise as strings in JSON
Prisma.Decimal.prototype.toJSON = function () {
  return this.toNumber();
};

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });

// report PDFs are only read by the download route, which selects the column explicitly
const prisma = new PrismaClient({ adapter, omit: { labBooking: { reportFile: true } } });

export default prisma;
