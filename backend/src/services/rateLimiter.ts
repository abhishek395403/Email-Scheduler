import { Redis } from 'ioredis';

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');

interface RateLimitResult {
  allowed: boolean;
  current: number;
  limit: number;
  resetAt: Date;
}

/**
 * Check and increment rate limit for a sender in the current hour window
 * Uses Redis for atomic operations to prevent race conditions
 */
export const checkAndIncrementRateLimit = async (
  senderId: string,
  limit: number
): Promise<RateLimitResult> => {
  const now = new Date();
  const hourKey = `rate:${senderId}:${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${now.getHours()}`;
  
  // Get current hour's end time
  const resetAt = new Date(now);
  resetAt.setHours(resetAt.getHours() + 1, 0, 0, 0);
  
  // Calculate TTL in seconds (time until next hour)
  const ttl = Math.ceil((resetAt.getTime() - now.getTime()) / 1000);

  // Use Redis transaction for atomic check and increment
  const multi = redis.multi();
  multi.incr(hourKey);
  multi.expire(hourKey, ttl);
  
  const results = await multi.exec();
  
  if (!results || results.length === 0) {
    throw new Error('Redis transaction failed');
  }

  const incrementResult = results[0];
  if (!incrementResult) {
    throw new Error('Redis increment operation failed');
  }
  
  const current = incrementResult[1] as number;
  
  return {
    allowed: current <= limit,
    current,
    limit,
    resetAt
  };
};

/**
 * Get current rate limit status without incrementing
 */
export const getRateLimitStatus = async (
  senderId: string
): Promise<{ current: number; resetAt: Date }> => {
  const now = new Date();
  const hourKey = `rate:${senderId}:${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${now.getHours()}`;
  
  const current = await redis.get(hourKey);
  
  const resetAt = new Date(now);
  resetAt.setHours(resetAt.getHours() + 1, 0, 0, 0);
  
  return {
    current: current ? parseInt(current) : 0,
    resetAt
  };
};

/**
 * Reset rate limit for a sender (useful for testing)
 */
export const resetRateLimit = async (senderId: string): Promise<void> => {
  const now = new Date();
  const hourKey = `rate:${senderId}:${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${now.getHours()}`;
  await redis.del(hourKey);
};

/**
 * Decrement rate limit (rollback if email fails before sending)
 */
export const decrementRateLimit = async (senderId: string): Promise<void> => {
  const now = new Date();
  const hourKey = `rate:${senderId}:${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${now.getHours()}`;
  await redis.decr(hourKey);
};
