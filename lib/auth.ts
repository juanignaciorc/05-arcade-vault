// Constants, validation and player-facing messages for authentication (SPEC 18).
// Shared by the auth Server Actions, the route handlers and the auth forms:
// framework-free, safe to import from client and server code.

export const ALIAS_RE = /^[a-z0-9_]{3,16}$/;
export const PASSWORD_MIN = 8;
/**
 * Composition rule mirrored from the Supabase dashboard ("Lowercase, uppercase
 * letters, digits and symbols"): one of each, using the same ASCII sets as
 * Supabase Auth so the form never accepts what the server rejects.
 */
const PASSWORD_SYMBOLS = "!@#$%^&*()_+-=[]{};'\\:\"|<>?,./`~";
const PASSWORD_CLASSES = [
  (c: string) => c >= "a" && c <= "z",
  (c: string) => c >= "A" && c <= "Z",
  (c: string) => c >= "0" && c <= "9",
  (c: string) => PASSWORD_SYMBOLS.includes(c),
] as const;
export const PASSWORD_HINT =
  "MÍNIMO 8, CON MAYÚSCULA, MINÚSCULA, NÚMERO Y SÍMBOLO";
export const DEFAULT_NEXT = "/games";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMAIL_MAX = 254;

export type OAuthProvider = "google" | "github";
export const OAUTH_PROVIDERS: readonly OAuthProvider[] = ["google", "github"];

export function isOAuthProvider(value: unknown): value is OAuthProvider {
  return (
    typeof value === "string" &&
    (OAUTH_PROVIDERS as readonly string[]).includes(value)
  );
}

export type AuthField = "alias" | "email" | "password";

export type AuthResult =
  | { ok: true; notice?: string }
  | { ok: false; error: string; field?: AuthField };

/** Fixed, player-facing error messages. Raw Supabase/Postgres errors are never shown. */
export const AUTH_ERRORS = {
  aliasFormat: "ALIAS: 3 A 16 CARACTERES, MINÚSCULAS, NÚMEROS O _",
  aliasTaken: "ESE ALIAS YA ESTÁ EN USO",
  email: "EMAIL INVÁLIDO",
  passwordShort: "LA CONTRASEÑA DEBE TENER AL MENOS 8 CARACTERES",
  passwordWeak: "LA CONTRASEÑA NECESITA MAYÚSCULA, MINÚSCULA, NÚMERO Y SÍMBOLO",
  passwordMismatch: "LAS CONTRASEÑAS NO COINCIDEN",
  invalidCredentials: "EMAIL O CONTRASEÑA INCORRECTOS",
  emailNotConfirmed: "CONFIRMA TU EMAIL ANTES DE ENTRAR",
  rateLimit: "DEMASIADOS INTENTOS. ESPERA UN MINUTO",
  link: "EL ENLACE NO ES VÁLIDO O YA VENCIÓ",
  activationLink:
    "ESTE ENLACE YA SE USÓ O VENCIÓ. SI YA ACTIVASTE TU CUENTA, INICIA SESIÓN",
  oauth: "NO SE PUDO ENTRAR CON GOOGLE/GITHUB",
  generic: "NO SE PUDO CONECTAR. INTÉNTALO DE NUEVO",
} as const;

/** Notices shown after an action that succeeded (or that must look like it did). */
export const AUTH_NOTICES = {
  signUp: "REVISA TU CORREO: TE ENVIAMOS UN ENLACE PARA ACTIVAR LA CUENTA",
  resetSent: "SI EL EMAIL ESTÁ REGISTRADO, TE ENVIAMOS UN ENLACE",
  passwordUpdated: "CONTRASEÑA ACTUALIZADA",
  activated: "¡CUENTA ACTIVADA! YA PUEDES JUGAR",
  activatedSignIn: "¡CUENTA ACTIVADA! INICIA SESIÓN PARA JUGAR",
} as const;

/** Values of the `?error=` query param that route handlers send back to /auth. */
export type AuthErrorParam = "link" | "oauth";

export function errorFromParam(
  param: string | null | undefined,
): string | null {
  if (param === "link") return AUTH_ERRORS.link;
  if (param === "oauth") return AUTH_ERRORS.oauth;
  return null;
}

/**
 * Maps a Supabase Auth error code to a fixed message. Unknown codes fall back to
 * the generic message; the raw error is never returned to the player.
 */
export function authErrorMessage(code: string | undefined): {
  error: string;
  field?: AuthField;
} {
  switch (code) {
    case "invalid_credentials":
      return { error: AUTH_ERRORS.invalidCredentials };
    case "email_not_confirmed":
      return { error: AUTH_ERRORS.emailNotConfirmed, field: "email" };
    case "weak_password":
      return { error: AUTH_ERRORS.passwordWeak, field: "password" };
    case "email_address_invalid":
      return { error: AUTH_ERRORS.email, field: "email" };
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return { error: AUTH_ERRORS.rateLimit };
    case "otp_expired":
    case "flow_state_expired":
    case "flow_state_not_found":
    case "bad_code_verifier":
      return { error: AUTH_ERRORS.link };
    default:
      return { error: AUTH_ERRORS.generic };
  }
}

/** Placeholder origin used only to check that `next` resolves to a same-origin path. */
const SAFE_NEXT_ORIGIN = "http://safe-next.invalid";
/**
 * Control characters and whitespace. URL parsers silently strip tabs and line
 * breaks, so "/\t/evil.com" would otherwise become "//evil.com".
 */
const UNSAFE_NEXT_CHARS = /[\u0000-\u001F\u007F\s]/;

/**
 * Only internal paths are accepted as a post-login destination: must start with
 * "/" but not "//" (protocol-relative) nor "/\" (some browsers treat it as "//"),
 * must not contain control characters or whitespace, and must still resolve to
 * the same origin once parsed as a URL. Anything else falls back to
 * DEFAULT_NEXT, so `next` can never be an open redirect.
 */
export function safeNext(next: unknown): string {
  if (typeof next !== "string") return DEFAULT_NEXT;
  if (
    !next.startsWith("/") ||
    next.startsWith("//") ||
    next.startsWith("/\\") ||
    UNSAFE_NEXT_CHARS.test(next)
  )
    return DEFAULT_NEXT;
  try {
    if (new URL(next, SAFE_NEXT_ORIGIN).origin !== SAFE_NEXT_ORIGIN)
      return DEFAULT_NEXT;
  } catch {
    return DEFAULT_NEXT;
  }
  return next;
}

// ─── field validation (same rules on the form and in the Server Actions) ──

export function validateAlias(alias: string): AuthResult | null {
  return ALIAS_RE.test(alias)
    ? null
    : { ok: false, error: AUTH_ERRORS.aliasFormat, field: "alias" };
}

export function validateEmail(email: string): AuthResult | null {
  return email.length <= EMAIL_MAX && EMAIL_RE.test(email)
    ? null
    : { ok: false, error: AUTH_ERRORS.email, field: "email" };
}

export function validatePassword(password: string): AuthResult | null {
  if (password.length < PASSWORD_MIN)
    return { ok: false, error: AUTH_ERRORS.passwordShort, field: "password" };
  const chars = [...password];
  return PASSWORD_CLASSES.every((matches) => chars.some(matches))
    ? null
    : { ok: false, error: AUTH_ERRORS.passwordWeak, field: "password" };
}
