import "server-only";

import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { createPublicClient } from "@/lib/supabase/public";

/**
 * SPEC 19 — per-player rate limiting for the auth and contact Server Actions.
 *
 * Supabase Auth only sees the Next server's IP, so the app counts attempts
 * itself in `private.rate_limits` through `public.rate_limit_consume` (fixed
 * window). Keys are HMAC-SHA256 digests of the bucket + value (IP, email, …)
 * with RATE_LIMIT_SECRET: no IP or email is stored, logged or returned.
 *
 * Fails open: without the secret, or if the RPC fails, the attempt is allowed
 * and only the cause is logged, so the limiter never takes auth or contact down.
 */

/** Limits per bucket. Names must match `^[a-z0-9_:-]{1,32}$` (DB check). */
export const RATE_LIMITS = {
  sign_in_ip: { max: 10, windowSeconds: 5 * 60 },
  sign_in_ip_email: { max: 5, windowSeconds: 5 * 60 },
  // Independent of the IP (spoofable when the host does not overwrite
  // x-forwarded-for). Loose enough that a lockout attack only costs the real
  // player a short wait.
  sign_in_email: { max: 20, windowSeconds: 15 * 60 },
  sign_up_ip: { max: 5, windowSeconds: 60 * 60 },
  reset_ip: { max: 3, windowSeconds: 60 * 60 },
  reset_email: { max: 3, windowSeconds: 60 * 60 },
  contact_ip: { max: 3, windowSeconds: 60 * 60 },
  // SPEC 21: each attempt creates a Mercado Pago preference.
  donation_ip: { max: 10, windowSeconds: 60 * 60 },
} as const satisfies Record<string, { max: number; windowSeconds: number }>;

export type RateLimitBucket = keyof typeof RATE_LIMITS;

/** Shared key for requests without a usable IP header. */
const UNKNOWN_IP = "unknown";
const MAX_IP_LENGTH = 64;

/**
 * The player's IP: first value of `x-forwarded-for`, else `x-real-ip`, else
 * "unknown" (one shared bucket). Assumes a host that sets these headers
 * (Vercel or a reverse proxy): see CLAUDE.md › Environment. The proxy must
 * overwrite x-forwarded-for, not append to it: otherwise its first value is
 * whatever the client sent, and the per-IP buckets can be dodged (the
 * per-email buckets still hold).
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for")?.split(",")[0];
  const ip = (forwarded ?? h.get("x-real-ip") ?? "").trim().toLowerCase();
  if (!ip || ip.length > MAX_IP_LENGTH) return UNKNOWN_IP;
  return ip;
}

function hashKey(secret: string, bucket: RateLimitBucket, value: string) {
  return createHmac("sha256", secret)
    .update(`${bucket}\u0000${value}`)
    .digest("hex");
}

/**
 * Counts one attempt of `value` (an IP, an email, "ip|email"…) in `bucket`.
 * Returns true while the attempt is within the limit, false once exceeded.
 */
export async function rateLimit(
  bucket: RateLimitBucket,
  value: string,
): Promise<boolean> {
  const secret = process.env.RATE_LIMIT_SECRET;
  if (!secret) {
    console.error(
      "rateLimit: missing env var RATE_LIMIT_SECRET (not limiting)",
    );
    return true;
  }

  const { max, windowSeconds } = RATE_LIMITS[bucket];
  try {
    const { data, error } = await createPublicClient().rpc(
      "rate_limit_consume",
      {
        p_bucket: bucket,
        p_key: hashKey(secret, bucket, value),
        p_max: max,
        p_window_seconds: windowSeconds,
      },
    );
    if (error) {
      console.error(`rateLimit: ${bucket} check failed (${error.code})`);
      return true;
    }
    if (data === false) {
      console.error(`rateLimit: ${bucket} limit exceeded`);
      return false;
    }
    return true;
  } catch (e) {
    console.error(
      `rateLimit: ${bucket} unexpected error`,
      e instanceof Error ? e.name : "unknown",
    );
    return true;
  }
}
