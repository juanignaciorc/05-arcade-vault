// SPEC 21 — donation amounts, validation and player-facing messages.
// Framework-free: shared by the /donar form (client) and createDonation (server).
// The DB repeats the amount range in a CHECK on public.donations.amount_ars.

/** Preset amounts, in whole ARS. */
export const DONATION_PRESETS_ARS = [2000, 5000, 10000] as const;

/** Free-amount range, in whole ARS (inclusive). */
export const DONATION_MIN_ARS = 1000;
export const DONATION_MAX_ARS = 1_000_000;

/** Fixed Spanish messages: never show raw Mercado Pago or Supabase errors. */
export const DONATION_ERRORS = {
  amount: `ELIGE UN MONTO ENTERO ENTRE $${formatArs(DONATION_MIN_ARS)} Y $${formatArs(DONATION_MAX_ARS)}`,
  rateLimit: "DEMASIADOS INTENTOS. INTÉNTALO MÁS TARDE",
  unavailable: "LAS DONACIONES NO ESTÁN DISPONIBLES AHORA. INTÉNTALO MÁS TARDE",
} as const;

export type DonationError = keyof typeof DONATION_ERRORS;

export type DonationState =
  { status: "idle" } | { status: "error"; reason: DonationError };

export const INITIAL_DONATION_STATE: DonationState = { status: "idle" };

/**
 * Parses an amount typed or sent by the form: digits only (no decimals, signs,
 * separators or exponents), within [DONATION_MIN_ARS, DONATION_MAX_ARS].
 * Returns the amount, or null when invalid.
 */
export function validateDonationAmount(raw: unknown): number | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!/^\d{1,7}$/.test(value)) return null;
  const amount = Number(value);
  if (amount < DONATION_MIN_ARS || amount > DONATION_MAX_ARS) return null;
  return amount;
}

/**
 * `5000` → `"5.000"` (es-AR grouping, no decimals). Grouped by hand instead of
 * toLocaleString, so server and browser always render the same text.
 */
export function formatArs(amount: number): string {
  return String(Math.trunc(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}
