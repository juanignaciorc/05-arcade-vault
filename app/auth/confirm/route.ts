import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth";
import { siteHref } from "@/lib/site-url";

// Types sent by our email templates (references/supabase-auth-setup.md).
// "signup" is accepted too: it is what the default Supabase template sends.
const ACCEPTED: readonly EmailOtpType[] = ["email", "signup", "recovery"];

/**
 * Landing of the email links (SPEC 18): confirmation of a new account and
 * password recovery.
 *
 * It does NOT use the one-time token: mail scanners, link previews and browser
 * prefetch issue a GET before the player clicks, which used the token up (the
 * account got confirmed, but the player then saw "EL ENLACE NO ES VÁLIDO"). It
 * only forwards the token to a page whose button uses it (a POST: scanners
 * don't submit forms):
 * - email/signup → /auth/activate (ACTIVAR CUENTA → activateAccount)
 * - recovery → /auth/reset (CONTINUAR → verifyRecoveryLink → new password)
 * Links without a token or with an unknown type → /auth?error=link.
 */
export function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  // SITE_URL, not the Host header (lib/site-url.ts).
  const to = (path: string) =>
    NextResponse.redirect(
      siteHref(path, request.nextUrl.origin, "auth/confirm"),
    );

  if (!tokenHash || !type || !ACCEPTED.includes(type)) {
    return to("/auth?error=link");
  }

  if (type === "recovery") {
    const params = new URLSearchParams({ token_hash: tokenHash, type });
    return to(`/auth/reset?${params}`);
  }

  const next = safeNext(searchParams.get("next"));
  const params = new URLSearchParams({ token_hash: tokenHash, type, next });
  return to(`/auth/activate?${params}`);
}
