import "server-only";

import MercadoPagoConfig, { Payment, Preference } from "mercadopago";
import { DONATION_MAX_ARS, DONATION_MIN_ARS } from "@/lib/donations";

/**
 * SPEC 21 — Mercado Pago Checkout Pro for donations.
 *
 * The client reads MP_ACCESS_TOKEN inside each call (never at module level),
 * so `npm run build` works without Mercado Pago variables. Errors are thrown
 * to the caller, which logs only a fixed context and shows fixed Spanish
 * messages: never the SDK's error, the token or payer data.
 */

/** Statuses stored in public.donations (same list as its CHECK). */
export type DonationStatus =
  | "pending"
  | "in_process"
  | "approved"
  | "rejected"
  | "cancelled"
  | "refunded"
  | "charged_back";

/** A Mercado Pago payment that belongs to a donation, already validated. */
export interface DonationPayment {
  paymentId: number;
  externalRef: string;
  /** From the preference metadata; null for anonymous donations. */
  userId: string | null;
  amountArs: number;
  status: DonationStatus;
  /** ISO timestamp, only for approved payments. */
  approvedAt: string | null;
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Mercado Pago payment status → donation status (null = unknown, ignored). */
const STATUS_MAP: Record<string, DonationStatus> = {
  pending: "pending",
  authorized: "pending",
  in_process: "in_process",
  in_mediation: "in_process",
  approved: "approved",
  rejected: "rejected",
  cancelled: "cancelled",
  refunded: "refunded",
  charged_back: "charged_back",
};

function mpClient(): MercadoPagoConfig {
  const accessToken = process.env.MP_ACCESS_TOKEN;
  if (!accessToken) throw new Error("missing env var MP_ACCESS_TOKEN");
  return new MercadoPagoConfig({ accessToken, options: { timeout: 5000 } });
}

/**
 * Creates the Checkout Pro preference of a donation and returns the URL to
 * redirect the donor to (`init_point`). `userId` comes from the server session
 * (getClaims), never from the browser.
 */
export async function createDonationPreference({
  amountArs,
  userId,
  siteUrl,
}: {
  amountArs: number;
  userId: string | null;
  siteUrl: string;
}): Promise<string> {
  const returnUrl = `${siteUrl}/donar/gracias`;
  const preference = await new Preference(mpClient()).create({
    body: {
      items: [
        {
          id: "donation",
          title: "Donación a Arcade Vault",
          quantity: 1,
          unit_price: amountArs,
          currency_id: "ARS",
        },
      ],
      external_reference: crypto.randomUUID(),
      metadata: { kind: "donation", user_id: userId },
      back_urls: { success: returnUrl, pending: returnUrl, failure: returnUrl },
      // Mercado Pago rejects auto_return when back_urls are http://localhost
      // ("auto_return invalid", SPEC 21 risks): in plain-http dev the donor
      // returns with Mercado Pago's own "Volver al sitio" button instead.
      ...(siteUrl.startsWith("https://")
        ? { auto_return: "approved" as const }
        : {}),
      notification_url: `${siteUrl}/api/mercadopago/webhook`,
    },
  });
  if (!preference.init_point) throw new Error("preference without init_point");
  return preference.init_point;
}

/**
 * Fetches a payment from the Mercado Pago API and returns it only if it is a
 * donation created by this site (`metadata.kind === "donation"`, ARS, integer
 * amount in range, UUID external_reference). Anything else → null.
 * Throws if the API call fails (network, auth, unknown id), so the webhook can
 * answer 500 and let Mercado Pago retry.
 */
export async function getDonationPayment(
  id: string | number,
): Promise<DonationPayment | null> {
  const payment = await new Payment(mpClient()).get({ id });

  const metadata = (payment.metadata ?? {}) as Record<string, unknown>;
  if (metadata.kind !== "donation") return null;

  const paymentId = payment.id;
  const externalRef = payment.external_reference;
  const amount = payment.transaction_amount;
  const status = payment.status ? STATUS_MAP[payment.status] : undefined;

  if (typeof paymentId !== "number" || paymentId <= 0) return null;
  if (typeof externalRef !== "string" || !UUID_RE.test(externalRef))
    return null;
  if (payment.currency_id !== "ARS") return null;
  if (
    typeof amount !== "number" ||
    !Number.isInteger(amount) ||
    amount < DONATION_MIN_ARS ||
    amount > DONATION_MAX_ARS
  ) {
    return null;
  }
  if (!status) return null;

  const rawUserId = metadata.user_id;
  const userId =
    typeof rawUserId === "string" && UUID_RE.test(rawUserId) ? rawUserId : null;

  return {
    paymentId,
    externalRef,
    userId,
    amountArs: amount,
    status,
    approvedAt:
      status === "approved" && payment.date_approved
        ? payment.date_approved
        : null,
  };
}
