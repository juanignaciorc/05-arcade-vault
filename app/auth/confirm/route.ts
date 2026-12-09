import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth";
import { siteHref } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";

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
 *
 * Supabase's DEFAULT templates (`{{ .ConfirmationURL }}`, e.g. a project whose
 * templates were not customized yet) verify the token on Supabase itself and
 * come back here with `?code=` (PKCE) instead of `token_hash`. A code means the
 * email was already verified, so it is never "an invalid link":
 * - same browser as the sign-up (PKCE verifier cookie) → session opened →
 *   /auth/activate?status=active (or `next` for a recovery → /auth/reset)
 * - another browser/device → the account is confirmed but there is no session
 *   → /auth/activate?status=confirmed (asks to sign in)
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");

  // SITE_URL, not the Host header (lib/site-url.ts).
  const to = (path: string) =>
    NextResponse.redirect(
      siteHref(path, request.nextUrl.origin, "auth/confirm"),
    );

  if (!tokenHash && code) {
    return fromCode(code, safeNext(searchParams.get("next")), to);
  }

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

/** Handles the `?code=` that Supabase's default email templates send back. */
async function fromCode(
  code: string,
  next: string,
  to: (path: string) => NextResponse,
): Promise<NextResponse> {
  // Recovery links are sent with next=/auth/reset (requestPasswordReset).
  const recovery = next === "/auth/reset";
  let opened = false;
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      console.error(
        `auth/confirm: code exchange failed (${error.code ?? error.status})`,
      );
    } else {
      opened = true;
    }
  } catch (e) {
    console.error(
      "auth/confirm: unexpected error",
      e instanceof Error ? e.message : e,
    );
  }

  if (recovery) {
    // Without the session the reset form can't be used: ask for a new link.
    return opened ? to(next) : to("/auth?error=link");
  }
  const params = new URLSearchParams({
    status: opened ? "active" : "confirmed",
    next,
  });
  return to(`/auth/activate?${params}`);
}
