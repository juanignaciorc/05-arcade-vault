/**
 * SPEC 20 — Content-Security-Policy, sent from next.config.ts on every route.
 *
 * Static policy without a nonce: a per-request nonce is incompatible with the
 * prerendered static shell of cacheComponents (Next's own scripts would ship
 * without it and be blocked), so script-src keeps 'unsafe-inline'. The policy
 * still blocks scripts and connections to any other origin, plugins, framing,
 * <base> hijacking and form posts to unknown sites.
 *
 * Any new external origin (CDN, analytics, another OAuth provider…) must be
 * added here. No Next.js imports: next.config.ts loads this file.
 */

const GOOGLE_FONTS_CSS = "https://fonts.googleapis.com";
const GOOGLE_FONTS_FILES = "https://fonts.gstatic.com";
/** Fallback when NEXT_PUBLIC_SUPABASE_URL is not set at build time. */
const SUPABASE_FALLBACK = "https://*.supabase.co";
/** Where the OAuth redirect chain of the native (no-JS) form POST goes. */
const OAUTH_PROVIDERS = ["https://accounts.google.com", "https://github.com"];

function originOf(url: string | undefined): string {
  if (!url) return SUPABASE_FALLBACK;
  try {
    return new URL(url).origin;
  } catch {
    return SUPABASE_FALLBACK;
  }
}

export function buildCsp({
  supabaseUrl,
  isDev,
}: {
  supabaseUrl: string | undefined;
  isDev: boolean;
}): string {
  const supabase = originOf(supabaseUrl);
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    // React uses eval in development only (server error stacks).
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      ...(isDev ? ["'unsafe-eval'"] : []),
    ],
    "style-src": ["'self'", "'unsafe-inline'", GOOGLE_FONTS_CSS],
    "font-src": ["'self'", GOOGLE_FONTS_FILES],
    "img-src": ["'self'", "blob:", "data:"],
    "connect-src": ["'self'", supabase],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'", supabase, ...OAUTH_PROVIDERS],
    "frame-ancestors": ["'none'"],
  };
  return Object.entries(directives)
    .map(([name, sources]) => `${name} ${sources.join(" ")}`)
    .join("; ");
}
