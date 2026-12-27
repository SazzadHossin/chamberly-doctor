import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
  pgPool: Pool | undefined;
};

let prismaInstance: PrismaClient;
let poolInstance: Pool;

if (process.env.NODE_ENV === 'production') {
  const connectionString = process.env.DATABASE_URL;
  poolInstance = new Pool({ connectionString });
  const adapter = new PrismaPg(poolInstance);
  prismaInstance = new PrismaClient({ adapter });
} else {
  const connectionString = process.env.DATABASE_URL;
  if (!globalForPrisma.pgPool) {
    globalForPrisma.pgPool = new Pool({ connectionString });
  }
  poolInstance = globalForPrisma.pgPool;
  const adapter = new PrismaPg(poolInstance);
  // Always create a new PrismaClient in dev mode when files reload so schema updates take effect
  globalForPrisma.prisma = new PrismaClient({
    adapter,
    log: ['error', 'warn'],
  });
  prismaInstance = globalForPrisma.prisma;
}

export const prisma = prismaInstance;
export const pgPool = poolInstance;
