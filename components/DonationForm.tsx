"use client";

import {
  useActionState,
  useLayoutEffect,
  useState,
  type FormEvent,
} from "react";
import { unstable_rethrow } from "next/navigation";
import { createDonation } from "@/app/donar/actions";
import DonationReadout from "@/components/DonationReadout";
import {
  DONATION_ERRORS,
  DONATION_MAX_ARS,
  DONATION_MIN_ARS,
  DONATION_PRESETS_ARS,
  INITIAL_DONATION_STATE,
  formatArs,
  validateDonationAmount,
  type DonationState,
} from "@/lib/donations";

const SHAKE_MS = 400; // matches the `shake` animation in globals.css
const DEFAULT_AMOUNT = String(DONATION_PRESETS_ARS[1]);

/**
 * SPEC 21 — amount picker for /donar. Owns only the key of the inner form:
 * cacheComponents keeps visited routes alive with <Activity>, which runs the
 * cleanup below when it hides /donar, so coming back shows a fresh form.
 */
export default function DonationForm() {
  const [formKey, setFormKey] = useState(0);
  useLayoutEffect(() => {
    return () => setFormKey((k) => k + 1);
  }, []);
  return <DonationFormInner key={formKey} />;
}

function DonationFormInner() {
  // One source of truth: presets and the free field both write `amount`.
  const [amount, setAmount] = useState(DEFAULT_AMOUNT);
  const [localError, setLocalError] = useState(false);
  const [shake, setShake] = useState(false);

  const triggerShake = () => {
    setShake(true);
    setTimeout(() => setShake(false), SHAKE_MS);
  };

  const [state, formAction, pending] = useActionState(
    async (prev: DonationState, formData: FormData): Promise<DonationState> => {
      let result: DonationState;
      try {
        // On success the action redirects to Mercado Pago and never returns.
        result = await createDonation(prev, formData);
      } catch (e) {
        // Let Next handle the redirect; anything else is a network failure.
        unstable_rethrow(e);
        result = { status: "error", reason: "unavailable" };
      }
      if (result.status === "error") triggerShake();
      return result;
    },
    INITIAL_DONATION_STATE,
  );

  const valid = validateDonationAmount(amount);
  const isPreset = DONATION_PRESETS_ARS.some((p) => String(p) === amount);

  // Preventing the submit event also keeps React from running the action.
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    if (valid === null) {
      e.preventDefault();
      setLocalError(true);
      triggerShake();
    }
  };

  const pick = (value: string) => {
    setAmount(value);
    setLocalError(false);
  };

  const errorText = localError
    ? DONATION_ERRORS.amount
    : state.status === "error" && !pending
      ? DONATION_ERRORS[state.reason]
      : null;

  return (
    <form
      className={"donate-panel" + (shake ? " shake" : "")}
      action={formAction}
      onSubmit={onSubmit}
      noValidate
    >
      <input type="hidden" name="amount" value={amount} />

      <DonationReadout amount={valid} live />

      <fieldset className="donate-presets">
        <legend className="donate-legend">Elige un monto</legend>
        {DONATION_PRESETS_ARS.map((preset) => {
          const selected = String(preset) === amount;
          return (
            <button
              key={preset}
              type="button"
              className={"btn donate-preset" + (selected ? " yellow on" : "")}
              aria-pressed={selected}
              onClick={() => pick(String(preset))}
            >
              ${formatArs(preset)}
            </button>
          );
        })}
      </fieldset>

      <div className="field donate-custom">
        <label htmlFor="donate-custom">Otro monto</label>
        <input
          id="donate-custom"
          inputMode="numeric"
          autoComplete="off"
          placeholder={`Entre ${formatArs(DONATION_MIN_ARS)} y ${formatArs(DONATION_MAX_ARS)}`}
          value={isPreset ? "" : amount}
          aria-invalid={localError || undefined}
          aria-describedby={errorText ? "donate-error" : undefined}
          onChange={(e) => pick(e.target.value.replace(/[^\d]/g, ""))}
          onFocus={() => {
            if (isPreset) pick("");
          }}
        />
      </div>

      {errorText && (
        <div id="donate-error" className="auth-error" role="alert">
          ▸ {errorText}
        </div>
      )}

      <button
        className="btn xl press donate-submit"
        type="submit"
        disabled={pending}
      >
        {pending ? "▶  CONECTANDO…" : "▶  DONAR CON MERCADO PAGO"}
      </button>

      <p className="donate-note">
        El pago se hace en Mercado Pago: Arcade Vault nunca ve los datos de tu
        tarjeta. Si iniciaste sesión, la donación queda asociada a tu cuenta.
      </p>
    </form>
  );
}
