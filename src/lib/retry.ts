/**
 * Transaction Retry Helper
 * Catches transient PostgreSQL/Prisma serialization failures (P2034)
 * and retries the transaction to ensure concurrency safety.
 */

export async function executeWithRetry<T>(
  fn: () => Promise<T>,
  retries = 3,
  delay = 50
): Promise<T> {
  let attempt = 0;
  while (attempt < retries) {
    try {
      return await fn();
    } catch (error) {
      attempt++;
      
      const isRetryableConflict = 
        error instanceof Error && 
        (error.message.includes('P2034') || 
         error.message.includes('P2028') || 
         error.message.includes('could not serialize') || 
         error.message.includes('deadlock') || 
         error.message.includes('lock timeout') || 
         error.message.includes('expired transaction') || 
         (error as any).code === 'P2034' ||
         (error as any).code === 'P2028');
      
      if (isRetryableConflict && attempt < retries) {
        console.warn(`[Prisma Retry] Concurrency conflict or lock timeout on attempt ${attempt}. Retrying in ${delay * attempt}ms...`);
        await new Promise((resolve) => setTimeout(resolve, delay * attempt));
        continue;
      }
      throw error;
    }
  }
  throw new Error('Database transaction failed after maximum serialization retries');
}
