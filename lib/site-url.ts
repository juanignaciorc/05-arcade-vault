// The site's public origin, from SITE_URL (server-only env var, no
// NEXT_PUBLIC_ prefix). Auth links and redirects are built from it instead of
// the request's Host header, which the client controls when the proxy in front
// of Next does not normalize it (host header injection → redirect to another
// domain, cache poisoning).

/** SITE_URL without a trailing slash, or null (logged) when it is missing. */
export function siteUrl(context: string): string | null {
  const url = process.env.SITE_URL?.replace(/\/+$/, "");
  if (!url) console.error(`${context}: missing env var SITE_URL`);
  return url || null;
}

/**
 * Absolute URL for an internal path on the site's origin. Falls back to
 * `requestOrigin` only when SITE_URL is missing (already logged by siteUrl),
 * so a misconfigured environment degrades instead of breaking sign-in.
 */
export function siteHref(
  path: string,
  requestOrigin: string,
  context: string,
): URL {
  return new URL(path, siteUrl(context) ?? requestOrigin);
}
