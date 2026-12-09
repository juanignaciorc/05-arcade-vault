import type { NextRequest } from "next/server";
import {
  InvalidWebhookSignatureError,
  WebhookSignatureValidator,
} from "mercadopago";
import { getDonationPayment } from "@/lib/mercadopago";
import { createPublicClient } from "@/lib/supabase/public";

/**
 * SPEC 21 — Mercado Pago payment notifications (Webhooks, topic `payment`).
 *
 * 1. Validates `x-signature` (HMAC with MP_WEBHOOK_SECRET) → 401 if invalid.
 * 2. Ignores other topics → 200.
 * 3. Re-fetches the payment from the Mercado Pago API (never trusts the body).
 *    Not a donation of this site → 200, nothing written.
 * 4. Upserts it with `record_donation` (publishable key + shared secret).
 *
 * Any failure after the signature check answers 500 so Mercado Pago retries.
 * Logs carry only fixed contexts and error names/codes: never tokens,
 * secrets, emails or payer data.
 */

/** Max drift between the signature timestamp and now (replay protection). */
const SIGNATURE_TOLERANCE_SECONDS = 10 * 60;
const PAYMENT_ID_RE = /^\d{1,20}$/;

export async function POST(request: NextRequest) {
  const webhookSecret = process.env.MP_WEBHOOK_SECRET;
  const donationsSecret = process.env.DONATIONS_WEBHOOK_SECRET;
  if (!webhookSecret || !donationsSecret) {
    console.error(
      "mpWebhook: missing env var MP_WEBHOOK_SECRET or DONATIONS_WEBHOOK_SECRET",
    );
    return new Response(null, { status: 500 });
  }

  const params = request.nextUrl.searchParams;
  const dataId = params.get("data.id");

  try {
    WebhookSignatureValidator.validate({
      xSignature: request.headers.get("x-signature"),
      xRequestId: request.headers.get("x-request-id"),
      dataId,
      secret: webhookSecret,
      toleranceSeconds: SIGNATURE_TOLERANCE_SECONDS,
    });
  } catch (e) {
    if (e instanceof InvalidWebhookSignatureError) {
      console.error(`mpWebhook: invalid signature (${e.reason})`);
      return new Response(null, { status: 401 });
    }
    console.error("mpWebhook: signature check failed");
    return new Response(null, { status: 500 });
  }

  // The topic comes in the query (`type`) and in the JSON body.
  const topic = params.get("type") ?? (await readBodyType(request));
  if (topic !== "payment") return new Response(null, { status: 200 });

  if (!dataId || !PAYMENT_ID_RE.test(dataId)) {
    return new Response(null, { status: 200 });
  }

  try {
    const payment = await getDonationPayment(dataId);
    if (!payment) return new Response(null, { status: 200 });

    const { error } = await createPublicClient().rpc("record_donation", {
      p_secret: donationsSecret,
      p_payment_id: payment.paymentId,
      p_external_ref: payment.externalRef,
      // Both are nullable in SQL; the generated types do not say so.
      p_user_id: payment.userId as string,
      p_amount_ars: payment.amountArs,
      p_status: payment.status,
      p_approved_at: payment.approvedAt as string,
    });
    if (error) {
      console.error(`mpWebhook: record_donation failed (${error.code})`);
      return new Response(null, { status: 500 });
    }
  } catch (e) {
    console.error(
      `mpWebhook: payment fetch failed (${e instanceof Error ? e.name : "unknown"})`,
    );
    return new Response(null, { status: 500 });
  }

  return new Response(null, { status: 200 });
}

async function readBodyType(request: NextRequest): Promise<string | null> {
  try {
    const body: unknown = await request.json();
    if (typeof body === "object" && body !== null && "type" in body) {
      return typeof body.type === "string" ? body.type : null;
    }
  } catch {
    // Empty or non-JSON body.
  }
  return null;
}
