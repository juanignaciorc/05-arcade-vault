"use client";

import Link from "next/link";
import { useActionState } from "react";
import { activateAccount } from "@/app/auth/actions";
import { AUTH_ERRORS, AUTH_NOTICES, type AuthResult } from "@/lib/auth";

type ActivateAccountFormProps = {
  tokenHash: string | null;
  type: string | null;
  /**
   * Set by /auth/confirm when Supabase already verified the email (default
   * templates, `?code=`): "active" = session opened, "confirmed" = account
   * active but signed out (link opened in another browser).
   */
  status: string | null;
  /** Validated internal path to continue to once the account is active. */
  next: string;
};

/**
 * Last step of the email sign-up (SPEC 18): the token from the confirmation
 * link is only used when the player presses ACTIVAR CUENTA, so mail scanners
 * and prefetch (which only GET the link) can no longer use it up.
 */
export default function ActivateAccountForm({
  tokenHash,
  type,
  status,
  next,
}: ActivateAccountFormProps) {
  const [state, action, pending] = useActionState(
    activateAccount,
    null as AuthResult | null,
  );

  if (status === "confirmed") {
    return (
      <div className="auth-sent slide-in">
        <p className="auth-notice" role="status">
          {AUTH_NOTICES.activatedSignIn}
        </p>
        <Link
          href={`/auth?next=${encodeURIComponent(next)}`}
          className="btn lg"
          style={{ width: "100%" }}
        >
          INICIAR SESIÓN
        </Link>
      </div>
    );
  }

  if (state?.ok || status === "active") {
    return (
      <div className="auth-sent slide-in">
        <p className="auth-notice" role="status">
          {state?.ok ? state.notice : AUTH_NOTICES.activated}
        </p>
        <Link href={next} className="btn lg" style={{ width: "100%" }}>
          EMPEZAR A JUGAR
        </Link>
      </div>
    );
  }

  const error = !tokenHash
    ? AUTH_ERRORS.activationLink
    : state && !state.ok
      ? state.error
      : null;

  if (error) {
    return (
      <div className="auth-sent slide-in">
        <p className="auth-error" role="alert">
          {error}
        </p>
        <Link
          href={`/auth?next=${encodeURIComponent(next)}`}
          className="btn lg"
          style={{ width: "100%" }}
        >
          INICIAR SESIÓN
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="auth-sent">
      <input type="hidden" name="token_hash" value={tokenHash ?? ""} />
      <input type="hidden" name="type" value={type ?? ""} />
      <p className="auth-notice">
        ÚLTIMO PASO: CONFIRMA QUE ESTE EMAIL ES TUYO PARA ACTIVAR LA CUENTA
      </p>
      <button
        className="btn lg"
        type="submit"
        style={{ width: "100%" }}
        disabled={pending}
      >
        {pending ? "CONECTANDO…" : "ACTIVAR CUENTA"}
      </button>
    </form>
  );
}
