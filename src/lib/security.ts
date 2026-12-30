import { NextRequest, NextResponse } from "next/server";

interface RateBucket {
  count: number;
  resetAt: number;
}

const MAX_BUCKETS = 2000;
const buckets = new Map<string, RateBucket>();

export function getClientIp(req: NextRequest): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first && first.length <= 64) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp && realIp.length <= 64) return realIp;
  return "unknown";
}

function pruneBuckets(now: number): void {
  if (buckets.size <= MAX_BUCKETS) return;
  for (const [k, v] of buckets.entries()) {
    if (v.resetAt <= now) buckets.delete(k);
  }
  if (buckets.size > MAX_BUCKETS) {
    const oldest = Array.from(buckets.keys()).slice(0, Math.floor(MAX_BUCKETS / 4));
    for (const k of oldest) buckets.delete(k);
  }
}

export function checkRateLimit(
  req: NextRequest,
  scope: string,
  limit: number,
  windowMs: number
): NextResponse | null {
  const now = Date.now();
  pruneBuckets(now);

  const key = `${scope}:${getClientIp(req)}`;
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }

  if (existing.count >= limit) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return NextResponse.json(
      { error: "Too many requests. Please wait a moment and try again." },
      {
        status: 429,
        headers: {
          "Retry-After": String(retryAfterSec),
          "Cache-Control": "no-store",
        },
      }
    );
  }

  existing.count += 1;
  return null;
}

export function checkContentLength(
  req: NextRequest,
  maxBytes: number
): NextResponse | null {
  const raw = req.headers.get("content-length");
  if (!raw) return null;
  const parsed = Number(raw);
  if (Number.isFinite(parsed) && parsed > maxBytes) {
    return NextResponse.json(
      { error: "Request payload is too large." },
      { status: 413 }
    );
  }
  return null;
}

export function redactSecrets(input: string): string {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  let safe = input;
  if (geminiKey && geminiKey.length > 6) {
    safe = safe.split(geminiKey).join("[REDACTED]");
  }
  return safe
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, "[REDACTED_KEY]")
    .replace(/key=[^&\s"']+/gi, "key=[REDACTED]")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]");
}

/**
 * Logs internal details strictly server-side (redacted) and returns a safe,
 * generic message to clients so schema details, tokens, or stack traces never leak.
 */
export function sanitizePublicError(
  context: string,
  err: unknown,
  fallback = "A server error occurred. Please try again."
): string {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === "object" && err !== null && "message" in err
        ? String((err as { message?: unknown }).message ?? "")
        : String(err);

  console.error(`[BriefReady:${context}]`, redactSecrets(raw).slice(0, 400));
  return fallback;
}
