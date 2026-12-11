/**
 * Simple zero-cost in-memory sliding-window rate limiter for public comment posts.
 * Protects against basic spam bursts per IP address on Vercel / Node.js without
 * requiring an external paid Redis service.
 */

const SHORT_WINDOW_MS = 60 * 1000; // 1 minute
const SHORT_WINDOW_MAX = 5; // Max 5 comments per minute per IP

const LONG_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const LONG_WINDOW_MAX = 20; // Max 20 comments per hour per IP

const MAX_TRACKED_IPS = 2000;

// Map of IP -> array of comment timestamps (ms)
const requestLog = new Map<string, number[]>();

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

/**
 * Extracts the visitor's IP address from standard proxy headers (Vercel / Cloudflare / local).
 */
export function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim();
    if (firstIp) return firstIp;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  return "unknown";
}

/**
 * Checks whether an IP is allowed to post a comment right now.
 * Records the request timestamp if allowed.
 */
export function checkCommentRateLimit(ip: string): RateLimitResult {
  const now = Date.now();
  const existing = requestLog.get(ip) ?? [];

  // Keep only timestamps within the last hour
  const recentHour = existing.filter((ts) => now - ts < LONG_WINDOW_MS);
  const recentMinute = recentHour.filter((ts) => now - ts < SHORT_WINDOW_MS);

  if (recentMinute.length >= SHORT_WINDOW_MAX) {
    const oldestInMinute = recentMinute[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((SHORT_WINDOW_MS - (now - oldestInMinute)) / 1000)
    );
    requestLog.set(ip, recentHour);
    return { allowed: false, retryAfterSeconds };
  }

  if (recentHour.length >= LONG_WINDOW_MAX) {
    const oldestInHour = recentHour[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((LONG_WINDOW_MS - (now - oldestInHour)) / 1000)
    );
    requestLog.set(ip, recentHour);
    return { allowed: false, retryAfterSeconds };
  }

  // Prevent unbounded memory growth if many unique IPs hit the endpoint
  if (requestLog.size >= MAX_TRACKED_IPS && !requestLog.has(ip)) {
    const firstKey = requestLog.keys().next().value;
    if (firstKey) requestLog.delete(firstKey);
  }

  recentHour.push(now);
  requestLog.set(ip, recentHour);

  return { allowed: true, retryAfterSeconds: 0 };
}
