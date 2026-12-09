"use server";

import { redirect } from "next/navigation";
import { validateDonationAmount, type DonationState } from "@/lib/donations";
import { createDonationPreference } from "@/lib/mercadopago";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { siteUrl } from "@/lib/site-url";
import { createClient } from "@/lib/supabase/server";

/**
 * SPEC 21 — creates the Checkout Pro preference of a donation and redirects
 * the donor to Mercado Pago. Anyone can donate; with a session, the user id
 * travels in the preference metadata. Returns only fixed Spanish messages
 * (DONATION_ERRORS keys), never Mercado Pago or Supabase errors.
 */
export async function createDonation(
  _prev: DonationState,
  formData: FormData,
): Promise<DonationState> {
  const amountArs = validateDonationAmount(formData.get("amount"));
  if (amountArs === null) return { status: "error", reason: "amount" };

  // SPEC 19: per-IP limit, checked before calling Mercado Pago.
  if (!(await rateLimit("donation_ip", await clientIp()))) {
    return { status: "error", reason: "rateLimit" };
  }

  const base = siteUrl("createDonation");
  if (!base) return { status: "error", reason: "unavailable" };

  let checkoutUrl: string;
  try {
    // getClaims() validates the JWT; the user id never comes from the browser.
    const supabase = await createClient();
    const { data: auth } = await supabase.auth.getClaims();
    const userId = auth?.claims?.sub ?? null;

    checkoutUrl = await createDonationPreference({
      amountArs,
      userId,
      siteUrl: base,
    });
  } catch (e) {
    // Only the error name: SDK messages may carry request details.
    console.error(
      `createDonation: preference failed (${e instanceof Error ? e.name : "unknown"})`,
    );
    return { status: "error", reason: "unavailable" };
  }

  // Outside the try: redirect() throws to navigate.
  redirect(checkoutUrl);
}
