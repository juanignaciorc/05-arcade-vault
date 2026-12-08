"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import {
  requestPasswordReset,
  signIn,
  signInWithOAuth,
  signUp,
} from "@/app/auth/actions";
import {
  errorFromParam,
  PASSWORD_HINT,
  type AuthField,
  type AuthResult,
} from "@/lib/auth";

/**
 * in / up: the two tabs. forgot: ask for the recovery link.
 * sent: "check your email" after an action that sends one.
 */
type View = "in" | "up" | "forgot" | "sent";

export type AuthFormProps = {
  /** Validated post-login destination (safeNext). */
  next: string;
  /** `?error=` from the route handlers (link | oauth), if any. */
  errorParam: string | null;
  /** `?mode=forgot` opens the recovery view (link from /auth/reset). */
  mode: string | null;
};

function ErrorLine({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p className="auth-error" role="alert">
      {message}
    </p>
  );
}

function errorOf(state: AuthResult | null): string | null {
  return state && !state.ok ? state.error : null;
}

function invalid(state: AuthResult | null, name: AuthField): true | undefined {
  return state && !state.ok && state.field === name ? true : undefined;
}

export default function AuthForm({ next, errorParam, mode }: AuthFormProps) {
  const router = useRouter();
  const [view, setView] = useState<View>(mode === "forgot" ? "forgot" : "in");
  const [notice, setNotice] = useState("");
  // Controlled so they survive a failed attempt. Passwords stay uncontrolled:
  // React resets them after each submit, so they never stay on screen.
  const [email, setEmail] = useState("");
  const [alias, setAlias] = useState("");

  const [signInState, signInAction, signingIn] = useActionState(signIn, null);
  const [signUpState, signUpAction, signingUp] = useActionState(
    async (prev: AuthResult | null, formData: FormData) => {
      const result = await signUp(prev, formData);
      if (result.ok && result.notice) {
        setNotice(result.notice);
        setView("sent");
      }
      return result;
    },
    null,
  );
  const [resetState, resetAction, resetting] = useActionState(
    async (prev: AuthResult | null, formData: FormData) => {
      const result = await requestPasswordReset(prev, formData);
      if (result.ok && result.notice) {
        setNotice(result.notice);
        setView("sent");
      }
      return result;
    },
    null,
  );
  // Stays pending while the browser leaves for the provider.
  const [oauthState, oauthAction, oauthPending] = useActionState(
    signInWithOAuth,
    null,
  );
  const pending = signingIn || signingUp || resetting || oauthPending;

  // An error from a route handler shows until the player submits something.
  const inError =
    errorOf(signInState) ??
    (signInState === null ? errorFromParam(errorParam) : null);

  return (
    <div className="av-auth-wrap fade-in">
      <div className="auth-card">
        <div className="auth-header">
          <div className="mark"></div>
          <h2 className="neon-cyan">ARCADE VAULT</h2>
          <div
            className="mono"
            style={{
              fontSize: 11,
              color: "var(--ink-faint)",
              letterSpacing: "0.16em",
              marginTop: 6,
            }}
          >
            ACCESO AL SISTEMA · v2.6
          </div>
        </div>

        {view === "sent" ? (
          <div className="auth-sent slide-in">
            <p className="auth-notice" role="status">
              {notice}
            </p>
            <button
              className="btn lg"
              type="button"
              style={{ width: "100%" }}
              onClick={() => setView("in")}
            >
              VOLVER A INICIAR SESIÓN
            </button>
          </div>
        ) : view === "forgot" ? (
          <form
            key="forgot"
            action={resetAction}
            className="slide-in"
            noValidate
          >
            <p className="auth-forgot-intro">
              Escribe el correo de tu cuenta y te enviamos un enlace para elegir
              una nueva contraseña.
            </p>
            <div className="field">
              <label htmlFor="auth-email-forgot">Correo electrónico</label>
              <input
                id="auth-email-forgot"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="jugador@vault.gg"
                aria-invalid={invalid(resetState, "email")}
                required
              />
            </div>
            <ErrorLine message={errorOf(resetState)} />
            <button
              className="btn lg"
              type="submit"
              style={{ width: "100%", marginTop: 8 }}
              disabled={pending}
            >
              {resetting ? "CONECTANDO…" : "ENVIAR ENLACE"}
            </button>
            <button
              className="btn ghost"
              type="button"
              style={{ width: "100%", marginTop: 10 }}
              onClick={() => setView("in")}
              disabled={pending}
            >
              VOLVER
            </button>
          </form>
        ) : (
          <>
            <div className="auth-tabs">
              <button
                type="button"
                className={view === "in" ? "on" : ""}
                onClick={() => setView("in")}
                disabled={pending}
              >
                INICIAR SESIÓN
              </button>
              <button
                type="button"
                className={view === "up" ? "on" : ""}
                onClick={() => setView("up")}
                disabled={pending}
              >
                CREAR CUENTA
              </button>
            </div>

            {view === "in" ? (
              <form key="in" action={signInAction} noValidate>
                <input type="hidden" name="next" value={next} />
                <div className="field">
                  <label htmlFor="auth-email">Correo electrónico</label>
                  <input
                    id="auth-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="jugador@vault.gg"
                    aria-invalid={invalid(signInState, "email")}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="auth-pass">Contraseña</label>
                  <input
                    id="auth-pass"
                    name="password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    aria-invalid={invalid(signInState, "password")}
                    required
                  />
                </div>
                <button
                  type="button"
                  className="auth-link"
                  onClick={() => setView("forgot")}
                  disabled={pending}
                >
                  ¿OLVIDASTE TU CONTRASEÑA?
                </button>

                <ErrorLine message={inError} />
                <button
                  className="btn lg"
                  type="submit"
                  style={{ width: "100%", marginTop: 8 }}
                  disabled={pending}
                >
                  {signingIn ? "CONECTANDO…" : "ENTRAR AL VAULT"}
                </button>
              </form>
            ) : (
              <form key="up" action={signUpAction} noValidate>
                <input type="hidden" name="next" value={next} />
                <div className="field">
                  <label htmlFor="auth-user">Usuario</label>
                  <input
                    id="auth-user"
                    name="alias"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={16}
                    value={alias}
                    onChange={(e) => setAlias(e.target.value)}
                    placeholder="px_kai"
                    aria-invalid={invalid(signUpState, "alias")}
                    required
                  />
                </div>
                <div className="field slide-in">
                  <label htmlFor="auth-email-up">Correo electrónico</label>
                  <input
                    id="auth-email-up"
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="jugador@vault.gg"
                    aria-invalid={invalid(signUpState, "email")}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="auth-pass-up">Contraseña</label>
                  <input
                    id="auth-pass-up"
                    name="password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="••••••••"
                    aria-invalid={invalid(signUpState, "password")}
                    aria-describedby="auth-pass-up-hint"
                    required
                  />
                  <p id="auth-pass-up-hint" className="field-hint">
                    {PASSWORD_HINT}
                  </p>
                </div>

                <ErrorLine message={errorOf(signUpState)} />
                <button
                  className="btn lg"
                  type="submit"
                  style={{ width: "100%", marginTop: 8 }}
                  disabled={pending}
                >
                  {signingUp ? "CONECTANDO…" : "CREAR Y JUGAR"}
                </button>
              </form>
            )}
          </>
        )}

        <button
          type="button"
          className="btn ghost"
          style={{ width: "100%", marginTop: 10 }}
          onClick={() => router.push(next)}
          disabled={pending}
        >
          JUGAR COMO INVITADO
        </button>

        {(view === "in" || view === "up") && (
          <>
            <div className="auth-divider">O CONTINÚA CON</div>
            {/* The clicked button sends `provider`; the action redirects to it. */}
            <form action={oauthAction} className="social">
              <input type="hidden" name="next" value={next} />
              <button
                className="btn ghost"
                type="submit"
                name="provider"
                value="google"
                disabled={pending}
              >
                {oauthPending ? "…" : "◆ GOOGLE"}
              </button>
              <button
                className="btn ghost"
                type="submit"
                name="provider"
                value="github"
                disabled={pending}
              >
                {oauthPending ? "…" : "▣ GITHUB"}
              </button>
            </form>
            <ErrorLine message={errorOf(oauthState)} />
          </>
        )}

        <div
          style={{
            marginTop: 18,
            textAlign: "center",
            fontSize: 11,
            color: "var(--ink-faint)",
            letterSpacing: "0.1em",
          }}
        >
          AL ENTRAR ACEPTAS LOS TÉRMINOS DEL SALÓN ARCADE
        </div>
      </div>
    </div>
  );
}
