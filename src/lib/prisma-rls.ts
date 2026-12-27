import { prisma } from './prisma';
import { user_role } from '@prisma/client';

export interface RlsContext {
  userId: string;
  role: user_role | string;
  doctorId?: string;
}

/**
 * Creates an extended Prisma client that applies Row-Level Security (RLS) contexts
 * using PostgreSQL's `set_config` function.
 * 
 * It forces each operation to execute within a transaction where the connection
 * configuration is set prior to the query, ensuring RLS policies are applied correctly.
 */
export function getPrismaWithRls(context: RlsContext) {
  const docId = context.doctorId || '';
  return prisma.$extends({
    query: {
      $allModels: {
        async $allOperations({ args, query }) {
          const [, result] = await prisma.$transaction([
            prisma.$executeRaw`
              SELECT 
                set_config('app.current_user_id', ${context.userId}, true),
                set_config('app.current_user_role', ${context.role}, true),
                set_config('app.current_doctor_id', ${docId}, true)
            `,
            query(args) as any,
          ]);
          return result;
        },
      },
    },
  });
}
