import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth";
import { siteHref } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";

/**
 * Return point of the OAuth flow (SPEC 18). Supabase sends back `?code=` (PKCE),
 * which is exchanged for a session (cookies), then → `next` (validated).
 * A cancelled or failed login arrives with `?error=` or without a code, and any
 * failure → /auth?error=oauth. New users get their alias from the
 * on_auth_user_created trigger (auto-generated from the provider's username).
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));

  // SITE_URL, not the Host header (lib/site-url.ts).
  const to = (path: string) =>
    NextResponse.redirect(
      siteHref(path, request.nextUrl.origin, "auth/callback"),
    );

  if (!code || searchParams.has("error")) {
    if (searchParams.has("error")) {
      console.error(
        `auth/callback: provider error (${searchParams.get("error")})`,
      );
    }
    return to("/auth?error=oauth");
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      console.error(
        `auth/callback: exchange failed (${error.code ?? error.status})`,
      );
      return to("/auth?error=oauth");
    }
  } catch (e) {
    console.error(
      "auth/callback: unexpected error",
      e instanceof Error ? e.message : e,
    );
    return to("/auth?error=oauth");
  }

  return to(next);
}
