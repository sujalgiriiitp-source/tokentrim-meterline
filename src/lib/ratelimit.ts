/**
 * In-memory per-IP rate limiting + a hard daily LLM spend cap.
 *
 * Honest limits: in-memory state resets on cold start and is per-instance,
 * so on serverless this is a speed bump, not a guarantee. The real backstop
 * is the provider-side budget alert on the LLM key plus the small max-token
 * and input-length caps in the intake route. ARCHITECTURE.md describes the
 * Redis/Supabase-backed version needed at 10k reports/day.
 */

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (bucket.count >= limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000),
    };
  }
  bucket.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

// ---- daily LLM spend cap ----
let spendDay = "";
let spendUsd = 0;

export function dailyBudgetUsd(): number {
  const raw = Number(process.env.LLM_DAILY_BUDGET_USD ?? "4");
  // Hard ceiling: a visitor must never be able to cause > $5/day of spend.
  return Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 4.5) : 4;
}

/** Reserve estimated spend; returns false when today's cap is reached. */
export function reserveLlmSpend(estimatedUsd: number): boolean {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== spendDay) {
    spendDay = today;
    spendUsd = 0;
  }
  if (spendUsd + estimatedUsd > dailyBudgetUsd()) return false;
  spendUsd += estimatedUsd;
  return true;
}
