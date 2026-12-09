"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { verifyRecoveryLink } from "@/app/auth/actions";
import type { AuthResult } from "@/lib/auth";

/**
 * First step of /auth/reset when it is opened from the recovery email: the
 * link's token is only used when the player presses CONTINUAR, so mail
 * scanners and prefetch (which only GET the link) can no longer use it up.
 * Once the recovery session exists, the page reloads without the token and
 * shows the new-password form.
 */
export default function RecoveryLinkForm({ tokenHash }: { tokenHash: string }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(
    verifyRecoveryLink,
    null as AuthResult | null,
  );
  const done = state?.ok === true;

  useEffect(() => {
    if (done) router.replace("/auth/reset");
  }, [done, router]);

  if (state && !state.ok) {
    return (
      <div className="auth-sent slide-in">
        <p className="auth-error" role="alert">
          {state.error}
        </p>
        <Link
          href="/auth?mode=forgot"
          className="btn lg"
          style={{ width: "100%" }}
        >
          PEDIR OTRO ENLACE
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="auth-sent">
      <input type="hidden" name="token_hash" value={tokenHash} />
      <input type="hidden" name="type" value="recovery" />
      <p className="auth-notice">
        PULSA CONTINUAR PARA ELEGIR UNA NUEVA CONTRASEÑA
      </p>
      <button
        className="btn lg"
        type="submit"
        style={{ width: "100%" }}
        disabled={pending || done}
      >
        {pending || done ? "CONECTANDO…" : "CONTINUAR"}
      </button>
    </form>
  );
}
