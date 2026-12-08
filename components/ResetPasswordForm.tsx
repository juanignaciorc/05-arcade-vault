"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { updatePassword } from "@/app/auth/actions";
import { DEFAULT_NEXT, PASSWORD_HINT, type AuthResult } from "@/lib/auth";

/** How long "CONTRASEÑA ACTUALIZADA" stays on screen before going to the library. */
const REDIRECT_DELAY_MS = 1500;

/** New password + repeat, for the recovery session opened by the email link (SPEC 18). */
export default function ResetPasswordForm({ alias }: { alias: string }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(
    updatePassword,
    null as AuthResult | null,
  );
  const done = state?.ok === true;

  useEffect(() => {
    if (!done) return;
    const id = window.setTimeout(
      () => router.replace(DEFAULT_NEXT),
      REDIRECT_DELAY_MS,
    );
    return () => window.clearTimeout(id);
  }, [done, router]);

  if (done) {
    return (
      <div className="auth-sent slide-in">
        <p className="auth-notice" role="status">
          {state.notice}
        </p>
      </div>
    );
  }

  const error = state && !state.ok ? state.error : null;
  const flagged =
    state && !state.ok && state.field === "password" ? true : undefined;

  return (
    <form action={action} noValidate>
      <p className="auth-reset-for">
        CUENTA <span className="neon-cyan">{alias}</span>
      </p>
      <div className="field">
        <label htmlFor="reset-pass">Nueva contraseña</label>
        <input
          id="reset-pass"
          name="password"
          type="password"
          autoComplete="new-password"
          placeholder="••••••••"
          aria-invalid={flagged}
          aria-describedby="reset-pass-hint"
          required
        />
        <p id="reset-pass-hint" className="field-hint">
          {PASSWORD_HINT}
        </p>
      </div>
      <div className="field">
        <label htmlFor="reset-confirm">Repetir contraseña</label>
        <input
          id="reset-confirm"
          name="confirm"
          type="password"
          autoComplete="new-password"
          placeholder="••••••••"
          aria-invalid={flagged}
          required
        />
      </div>

      {error && (
        <p className="auth-error" role="alert">
          {error}
        </p>
      )}
      <button
        className="btn lg"
        type="submit"
        style={{ width: "100%", marginTop: 8 }}
        disabled={pending}
      >
        {pending ? "CONECTANDO…" : "GUARDAR CONTRASEÑA"}
      </button>
    </form>
  );
}
