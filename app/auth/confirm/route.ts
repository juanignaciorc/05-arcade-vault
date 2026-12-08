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
 * password recovery. verifyOtp creates the session (cookies), then:
 * recovery → /auth/reset; otherwise → `next` (validated) or /games.
 * Invalid, used or expired links → /auth?error=link.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = safeNext(searchParams.get("next"));

  // SITE_URL, not the Host header (lib/site-url.ts).
  const to = (path: string) =>
    NextResponse.redirect(
      siteHref(path, request.nextUrl.origin, "auth/confirm"),
    );

  if (!tokenHash || !type || !ACCEPTED.includes(type)) {
    return to("/auth?error=link");
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (error) {
      console.error(
        `auth/confirm: verifyOtp failed (${error.code ?? error.status})`,
      );
      return to("/auth?error=link");
    }
  } catch (e) {
    console.error(
      "auth/confirm: unexpected error",
      e instanceof Error ? e.message : e,
    );
    return to("/auth?error=link");
  }

  return to(type === "recovery" ? "/auth/reset" : next);
}
