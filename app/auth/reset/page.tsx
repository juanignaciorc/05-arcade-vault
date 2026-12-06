import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import ResetPasswordForm from "@/components/ResetPasswordForm";
import { getCurrentProfile } from "@/lib/session";

export const metadata: Metadata = {
  title: "Nueva contraseña · Arcade Vault",
};

/** Needs the recovery session created by /auth/confirm; without it, explains how to get one. */
async function ResetGate() {
  const profile = await getCurrentProfile();

  if (!profile) {
    return (
      <div className="auth-sent">
        <p className="auth-error" role="alert">
          ABRE EL ENLACE DEL CORREO DE RECUPERACIÓN PARA ELEGIR UNA NUEVA
          CONTRASEÑA. SI VENCIÓ, PIDE OTRO.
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

  return <ResetPasswordForm alias={profile.alias} />;
}

export default function ResetPage() {
  return (
    <div className="av-auth-wrap fade-in">
      <div className="auth-card">
        <div className="auth-header">
          <div className="mark"></div>
          <h2 className="neon-cyan">NUEVA CONTRASEÑA</h2>
        </div>
        {/* Reads the session cookies: rendered per request (cacheComponents). */}
        <Suspense fallback={<p className="auth-notice">CONECTANDO…</p>}>
          <ResetGate />
        </Suspense>
      </div>
    </div>
  );
}
