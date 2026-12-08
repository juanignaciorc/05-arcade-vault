"use client";

import {
  useActionState,
  useLayoutEffect,
  useState,
  type FormEvent,
} from "react";
import { sendContactMessage } from "@/app/about/actions";
import { INITIAL_CONTACT_STATE, type ContactState } from "@/lib/contact";

const SHAKE_MS = 400; // matches the `shake` animation in globals.css

const ERROR_TEXT = {
  validation: "▸ ERROR: REVISA LOS DATOS E INTÉNTALO DE NUEVO.",
  send: "▸ ERROR: NO SE PUDO ENVIAR EL MENSAJE. INTÉNTALO DE NUEVO.",
  rate: "▸ ERROR: DEMASIADOS MENSAJES. INTÉNTALO MÁS TARDE.",
} as const;

/**
 * Owns only the key of the inner form, which holds all the form state.
 * Changing the key discards fields, errors, results and in-flight responses.
 */
export default function ContactForm() {
  const [formKey, setFormKey] = useState(0);
  const reset = () => setFormKey((k) => k + 1);

  // cacheComponents keeps visited routes alive with <Activity>, which runs this
  // cleanup when it hides /about. Coming back then shows a fresh form.
  useLayoutEffect(() => {
    return () => setFormKey((k) => k + 1);
  }, []);

  return <ContactFormInner key={formKey} onReset={reset} />;
}

function ContactFormInner({ onReset }: { onReset: () => void }) {
  // Controlled fields: React resets uncontrolled ones when the action ends.
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [shake, setShake] = useState(false);

  const triggerShake = () => {
    setShake(true);
    setTimeout(() => setShake(false), SHAKE_MS);
  };

  const [state, formAction, pending] = useActionState(
    async (
      prevState: ContactState,
      formData: FormData,
    ): Promise<ContactState> => {
      let result: ContactState;
      try {
        result = await sendContactMessage(prevState, formData);
      } catch {
        // The call itself failed, e.g. the network is down.
        result = { status: "error", reason: "send" };
      }
      if (result.status === "error") triggerShake();
      return result;
    },
    INITIAL_CONTACT_STATE,
  );

  // Preventing the submit event also keeps React from running the action.
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    if (!name.trim() || !email.trim() || !message.trim()) {
      e.preventDefault();
      triggerShake();
    }
  };

  return (
    <form
      className={"contact-form" + (shake ? " shake" : "")}
      action={formAction}
      onSubmit={onSubmit}
    >
      {state.status !== "success" ? (
        <>
          <div className="field">
            <label htmlFor="contact-name">NOMBRE</label>
            <input
              id="contact-name"
              name="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="px_kai"
            />
          </div>
          <div className="field">
            <label htmlFor="contact-email">CORREO ELECTRÓNICO</label>
            <input
              id="contact-email"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="jugador@vault.gg"
            />
          </div>
          <div className="field">
            <label htmlFor="contact-message">MENSAJE</label>
            <textarea
              id="contact-message"
              name="message"
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Cuéntanos qué tienes en mente…"
            />
          </div>
          {/* Honeypot: hidden from people, tempting for bots. */}
          <div className="contact-honeypot" aria-hidden="true">
            <input name="website" tabIndex={-1} autoComplete="off" />
          </div>
          {state.status === "error" && !pending && (
            <div className="contact-error" role="alert">
              {ERROR_TEXT[state.reason]}
            </div>
          )}
          <button
            className="btn xl press"
            type="submit"
            disabled={pending}
            style={{ width: "100%" }}
          >
            {pending ? "▶  ENVIANDO…" : "▶  ENVIAR MENSAJE"}
          </button>
        </>
      ) : (
        <div className="terminal-success">
          <div className="term-bar">
            <span className="dot r"></span>
            <span className="dot y"></span>
            <span className="dot g"></span>
            <span className="term-title">{"VAULT-OS // TERMINAL"}</span>
          </div>
          <div className="term-body">
            <div className="line">
              <span className="prompt">vault@arcade:~$</span> ./send_message
              --to=team
            </div>
            <div className="line dim">[OK] Conectando con servidor…</div>
            <div className="line dim">[OK] Validando contenido…</div>
            <div className="line dim">[OK] Transmitiendo paquete…</div>
            <div className="line success">
              &gt; MENSAJE RECIBIDO. TE RESPONDEREMOS PRONTO. GRACIAS,{" "}
              {state.name.toUpperCase()}.<span className="caret">_</span>
            </div>
            <div style={{ marginTop: 18 }}>
              <button className="btn ghost" type="button" onClick={onReset}>
                ENVIAR OTRO MENSAJE
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}
