// Which pages depend on having a session, applied by the proxy (lib/supabase/proxy.ts).
// Framework-free so the rules can be read and tested on their own.
//
// These are optimistic, cookie-based redirects (UX). They are not the security
// boundary: data is still protected by RLS and every Server Action re-checks the
// session itself.
//
// Patterns: "/path" matches that exact path; "/path/*" matches the path and
// everything below it.

import { DEFAULT_NEXT, safeNext } from "@/lib/auth";

/** Only for visitors without a session: with one, go to `?next=` or /games. */
export const GUEST_ONLY_ROUTES: readonly string[] = [
  // Login / sign-up / forgot. Exact on purpose: /auth/reset needs the recovery
  // session, and /auth/confirm and /auth/callback are the ones that create it.
  "/auth",
];

/** Require a session: without one, go to /auth?next=<this page>. None yet. */
export const PROTECTED_ROUTES: readonly string[] = [];

const LOGIN_PATH = "/auth";

export function matchesRoute(pathname: string, pattern: string): boolean {
  if (pattern.endsWith("/*")) {
    const base = pattern.slice(0, -2);
    return pathname === base || pathname.startsWith(`${base}/`);
  }
  return pathname === pattern;
}

function matchesAny(pathname: string, patterns: readonly string[]): boolean {
  return patterns.some((pattern) => matchesRoute(pathname, pattern));
}

/**
 * Where to send this request instead, or null to let it through.
 * Returns an internal path with its query string (e.g. "/auth?next=%2Fprofile").
 */
export function routeAccessRedirect(
  pathname: string,
  search: string,
  hasSession: boolean,
): string | null {
  if (hasSession && matchesAny(pathname, GUEST_ONLY_ROUTES)) {
    const next = safeNext(new URLSearchParams(search).get("next"));
    // `?next=/auth` would bounce once more: go straight to the default.
    const nextPath = new URL(next, "http://x").pathname;
    return matchesAny(nextPath, GUEST_ONLY_ROUTES) ? DEFAULT_NEXT : next;
  }
  if (!hasSession && matchesAny(pathname, PROTECTED_ROUTES)) {
    return `${LOGIN_PATH}?next=${encodeURIComponent(pathname + search)}`;
  }
  return null;
}
