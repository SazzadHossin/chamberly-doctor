
const memoryStore = new Map<string, { count: number; expiresAt: number }>();

export async function isRateLimited(
  ip: string,
  endpoint: string,
  limit: number,
  windowSeconds: number
): Promise<boolean> {
  const key = `rl_${ip}_${endpoint}`;
  const now = Date.now();

  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL;
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (upstashUrl && upstashToken) {
    try {
      const res = await fetch(`${upstashUrl}/pipeline`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${upstashToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify([
          ['INCR', key],
          ['EXPIRE', key, windowSeconds],
        ]),
        cache: 'no-store',
      });

      if (res.ok) {
        const data = await res.json();
        const currentCount = Number(data[0]?.result || 0);
        return currentCount > limit;
      }
    } catch {
      // Graceful fallback to in-memory on network issue
    }
  }

  // Occasional garbage collection (1% chance)
  if (Math.random() < 0.01) {
    for (const [k, v] of memoryStore.entries()) {
      if (now > v.expiresAt) {
        memoryStore.delete(k);
      }
    }
  }

  const record = memoryStore.get(key);

  if (!record || now > record.expiresAt) {
    // First request or expired window
    memoryStore.set(key, { count: 1, expiresAt: now + windowSeconds * 1000 });
    return false;
  }

  if (record.count >= limit) {
    return true; // Rate limited
  }

  // Increment hit count
  record.count += 1;
  return false;
}

/**
 * Helper to extract client IP address from request headers
 */
export function getClientIp(request: Request): string {
  const headers = request.headers;
  const forwardedFor = headers.get('x-forwarded-for');
  if (forwardedFor) {
    return forwardedFor.split(',')[0].trim();
  }
  const realIp = headers.get('x-real-ip');
  if (realIp) {
    return realIp.trim();
  }
  return '127.0.0.1'; // Fallback
}
