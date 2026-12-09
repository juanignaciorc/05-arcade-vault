"use server";

import type { EmailOtpType } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  AUTH_ERRORS,
  AUTH_NOTICES,
  authErrorMessage,
  safeNext,
  validateAlias,
  validateEmail,
  validatePassword,
  isOAuthProvider,
  type AuthResult,
} from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { siteUrl } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";

// All actions return fixed Spanish messages (lib/auth.ts) and log only error
// codes: raw Supabase errors never reach the player.

/**
 * SPEC 19: true when every check passes. All of them are counted (in parallel),
 * so an attacker cannot skip one bucket by tripping another first.
 */
async function withinLimits(...checks: Promise<boolean>[]): Promise<boolean> {
  return (await Promise.all(checks)).every(Boolean);
}

function field(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

/** Signs in with email + password, then goes to `next` (validated). */
export async function signIn(
  _prev: AuthResult | null,
  formData: FormData,
): Promise<AuthResult> {
  const email = field(formData, "email").trim().toLowerCase();
  const password = field(formData, "password");
  const next = safeNext(formData.get("next"));

  const invalidEmail = validateEmail(email);
  if (invalidEmail) return invalidEmail;
  if (!password) {
    return { ok: false, error: AUTH_ERRORS.invalidCredentials };
  }

  const ip = await clientIp();
  const allowed = await withinLimits(
    rateLimit("sign_in_ip", ip),
    rateLimit("sign_in_ip_email", `${ip}|${email}`),
    // Per account, whatever the IP: a spoofed or rotated IP cannot brute-force
    // one email past this bucket.
    rateLimit("sign_in_email", email),
  );
  if (!allowed) return { ok: false, error: AUTH_ERRORS.rateLimit };

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (error) {
      console.error(`signIn: failed (${error.code ?? error.status})`);
      return { ok: false, ...authErrorMessage(error.code) };
    }
  } catch (e) {
    console.error(
      "signIn: unexpected error",
      e instanceof Error ? e.message : e,
    );
    return { ok: false, error: AUTH_ERRORS.generic };
  }

  // The Nav of every cached route must show the new session.
  revalidatePath("/", "layout");
  redirect(next);
}

/**
 * Registers with alias + email + password. Email confirmation is required: the
 * link goes to /auth/confirm, which creates the session and goes to `next`.
 * An already registered email gets the same answer as a new one (Supabase
 * returns an obfuscated user), so accounts cannot be enumerated.
 */
export async function signUp(
  _prev: AuthResult | null,
  formData: FormData,
): Promise<AuthResult> {
  const alias = field(formData, "alias").trim().toLowerCase();
  const email = field(formData, "email").trim().toLowerCase();
  const password = field(formData, "password");
  const next = safeNext(formData.get("next"));

  const invalid =
    validateAlias(alias) ?? validateEmail(email) ?? validatePassword(password);
  if (invalid) return invalid;

  if (!(await rateLimit("sign_up_ip", await clientIp()))) {
    return { ok: false, error: AUTH_ERRORS.rateLimit };
  }

  const base = siteUrl("signUp");
  if (!base) return { ok: false, error: AUTH_ERRORS.generic };

  let sessionCreated = false;
  try {
    const supabase = await createClient();

    const { data: available, error: rpcError } = await supabase.rpc(
      "is_alias_available",
      { p_alias: alias },
    );
    if (rpcError) {
      console.error(`signUp: alias check failed (${rpcError.code})`);
      return { ok: false, error: AUTH_ERRORS.generic };
    }
    if (!available) {
      return { ok: false, error: AUTH_ERRORS.aliasTaken, field: "alias" };
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { alias },
        emailRedirectTo: `${base}/auth/confirm?next=${encodeURIComponent(next)}`,
      },
    });
    if (error) {
      console.error(`signUp: failed (${error.code ?? error.status})`);
      if (
        error.code === "user_already_exists" ||
        error.code === "email_exists"
      ) {
        return { ok: true, notice: AUTH_NOTICES.signUp };
      }
      return { ok: false, ...authErrorMessage(error.code) };
    }
    // Only when "Confirm email" is off in the dashboard (it must be on, see
    // references/supabase-auth-setup.md): the player is already signed in.
    sessionCreated = data.session !== null;
  } catch (e) {
    console.error(
      "signUp: unexpected error",
      e instanceof Error ? e.message : e,
    );
    return { ok: false, error: AUTH_ERRORS.generic };
  }

  if (sessionCreated) {
    revalidatePath("/", "layout");
    redirect(next);
  }
  return { ok: true, notice: AUTH_NOTICES.signUp };
}

/**
 * Starts the OAuth (PKCE) flow with Google or GitHub: Supabase stores the code
 * verifier in a cookie and returns the provider URL, where the player is sent.
 * The provider comes back through /auth/callback?next=…
 * Form fields: `provider` (the clicked button) and `next`.
 */
export async function signInWithOAuth(
  _prev: AuthResult | null,
  formData: FormData,
): Promise<AuthResult> {
  const provider = formData.get("provider");
  const next = safeNext(formData.get("next"));
  if (!isOAuthProvider(provider))
    return { ok: false, error: AUTH_ERRORS.oauth };

  const base = siteUrl("signInWithOAuth");
  if (!base) return { ok: false, error: AUTH_ERRORS.oauth };

  let url: string | null = null;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${base}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    if (error) {
      console.error(`signInWithOAuth: failed (${error.code ?? error.status})`);
      return { ok: false, error: AUTH_ERRORS.oauth };
    }
    url = data.url;
  } catch (e) {
    console.error(
      "signInWithOAuth: unexpected error",
      e instanceof Error ? e.message : e,
    );
  }

  if (!url) return { ok: false, error: AUTH_ERRORS.oauth };
  redirect(url);
}

/**
 * Sends the password recovery link. The link goes through /auth/confirm
 * (type=recovery) to /auth/reset, whose button (verifyRecoveryLink) creates
 * the recovery session.
 * Answers the same whether the email exists or not (no account enumeration);
 * only a rate limit or a real failure is reported.
 */
export async function requestPasswordReset(
  _prev: AuthResult | null,
  formData: FormData,
): Promise<AuthResult> {
  const email = field(formData, "email").trim().toLowerCase();
  const invalidEmail = validateEmail(email);
  if (invalidEmail) return invalidEmail;

  const allowed = await withinLimits(
    rateLimit("reset_ip", await clientIp()),
    rateLimit("reset_email", email),
  );
  if (!allowed) return { ok: false, error: AUTH_ERRORS.rateLimit };

  const base = siteUrl("requestPasswordReset");
  if (!base) return { ok: false, error: AUTH_ERRORS.generic };

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${base}/auth/confirm?next=${encodeURIComponent("/auth/reset")}`,
    });
    if (error) {
      console.error(
        `requestPasswordReset: failed (${error.code ?? error.status})`,
      );
      return { ok: false, ...authErrorMessage(error.code) };
    }
  } catch (e) {
    console.error(
      "requestPasswordReset: unexpected error",
      e instanceof Error ? e.message : e,
    );
    return { ok: false, error: AUTH_ERRORS.generic };
  }

  return { ok: true, notice: AUTH_NOTICES.resetSent };
}

/**
 * Sets a new password for the current session (the recovery session created
 * by verifyRecoveryLink). Fields: `password` and `confirm`.
 */
export async function updatePassword(
  _prev: AuthResult | null,
  formData: FormData,
): Promise<AuthResult> {
  const password = field(formData, "password");
  const confirm = field(formData, "confirm");

  const invalidPassword = validatePassword(password);
  if (invalidPassword) return invalidPassword;
  if (password !== confirm) {
    return {
      ok: false,
      error: AUTH_ERRORS.passwordMismatch,
      field: "password",
    };
  }

  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims?.sub) return { ok: false, error: AUTH_ERRORS.link };

    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      console.error(`updatePassword: failed (${error.code ?? error.status})`);
      return { ok: false, ...authErrorMessage(error.code) };
    }
  } catch (e) {
    console.error(
      "updatePassword: unexpected error",
      e instanceof Error ? e.message : e,
    );
    return { ok: false, error: AUTH_ERRORS.generic };
  }

  revalidatePath("/", "layout");
  return { ok: true, notice: AUTH_NOTICES.passwordUpdated };
}

/**
 * Signs out and reloads the page the player was on, now without a session.
 * Used as a <form action> from the Nav (`next` = current path).
 */
export async function signOut(formData: FormData): Promise<void> {
  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signOut();
    if (error) console.error(`signOut: failed (${error.code ?? error.status})`);
  } catch (e) {
    console.error(
      "signOut: unexpected error",
      e instanceof Error ? e.message : e,
    );
  }

  // Drop every cached RSC payload in the client router: other routes rendered
  // with the session must not show the alias after signing out.
  revalidatePath("/", "layout");
  redirect(safeNext(formData.get("next")));
}

/**
 * Uses the one-time token of an email link (SPEC 18) and creates the session
 * (cookies). Called from a button's Server Action, never on the GET of the
 * link: mail scanners and prefetch open links first and would use it up.
 * A used or expired token → `expiredError`; anything else → generic.
 */
async function verifyEmailLink(
  context: string,
  formData: FormData,
  types: readonly EmailOtpType[],
  expiredError: string,
): Promise<AuthResult> {
  const tokenHash = field(formData, "token_hash");
  const type = field(formData, "type") as EmailOtpType;
  if (!tokenHash || !types.includes(type)) {
    return { ok: false, error: expiredError };
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({
      type,
      token_hash: tokenHash,
    });
    if (error) {
      console.error(
        `${context}: verifyOtp failed (${error.code ?? error.status})`,
      );
      const expired = authErrorMessage(error.code).error === AUTH_ERRORS.link;
      return { ok: false, error: expired ? expiredError : AUTH_ERRORS.generic };
    }
  } catch (e) {
    console.error(
      `${context}: unexpected error`,
      e instanceof Error ? e.message : e,
    );
    return { ok: false, error: AUTH_ERRORS.generic };
  }

  revalidatePath("/", "layout");
  return { ok: true };
}

/**
 * Activates a new account from the confirmation link (/auth/activate). The
 * message for a used token also covers "already activated": a scanner may
 * have confirmed the account before the player clicked.
 */
export async function activateAccount(
  _prev: AuthResult | null,
  formData: FormData,
): Promise<AuthResult> {
  const result = await verifyEmailLink(
    "activateAccount",
    formData,
    ["email", "signup"],
    AUTH_ERRORS.activationLink,
  );
  return result.ok ? { ok: true, notice: AUTH_NOTICES.activated } : result;
}

/**
 * Opens the recovery session from the password reset link (/auth/reset), so
 * the page can show the new-password form.
 */
export async function verifyRecoveryLink(
  _prev: AuthResult | null,
  formData: FormData,
): Promise<AuthResult> {
  return verifyEmailLink(
    "verifyRecoveryLink",
    formData,
    ["recovery"],
    AUTH_ERRORS.link,
  );
}
