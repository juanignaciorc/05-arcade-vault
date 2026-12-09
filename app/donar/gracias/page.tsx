import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import DonationReadout from "@/components/DonationReadout";
import { getDonationPayment, type DonationPayment } from "@/lib/mercadopago";

export const metadata: Metadata = {
  title: "Donación · Arcade Vault",
};

const PAYMENT_ID_RE = /^\d{1,20}$/;

type Outcome = "approved" | "pending" | "failed" | "unknown";

const COPY: Record<
  Outcome,
  { title: string; text: string; cta: { href: string; label: string } }
> = {
  approved: {
    title: "¡GRACIAS!",
    text: "Tu donación se acreditó. Gracias por mantener encendido el Vault.",
    cta: { href: "/games", label: "VOLVER A JUGAR" },
  },
  pending: {
    title: "PAGO PENDIENTE",
    text: "Mercado Pago todavía está procesando el pago. Cuando se acredite, la donación queda registrada sola: no hace falta que vuelvas a donar.",
    cta: { href: "/games", label: "VOLVER A JUGAR" },
  },
  failed: {
    title: "EL PAGO NO SE COMPLETÓ",
    text: "Mercado Pago no acreditó el pago y no se cobró nada. Puedes intentarlo de nuevo con otro medio de pago.",
    cta: { href: "/donar", label: "INTENTAR DE NUEVO" },
  },
  unknown: {
    title: "NO ENCONTRAMOS EL PAGO",
    text: "No hay un pago de donación para confirmar. Si cerraste Mercado Pago antes de pagar, no se cobró nada.",
    cta: { href: "/donar", label: "IR A DONAR" },
  },
};

function outcomeOf(payment: DonationPayment | null): Outcome {
  if (!payment) return "unknown";
  if (payment.status === "approved") return "approved";
  if (payment.status === "pending" || payment.status === "in_process") {
    return "pending";
  }
  return "failed";
}

/**
 * The state comes from the Mercado Pago API, never from the query's `status`
 * (the donor can edit it). Works for anonymous donors and before the webhook.
 */
async function DonationResult({
  searchParams,
}: {
  searchParams: PageProps<"/donar/gracias">["searchParams"];
}) {
  const { payment_id: rawId } = await searchParams;

  let payment: DonationPayment | null = null;
  if (typeof rawId === "string" && PAYMENT_ID_RE.test(rawId)) {
    try {
      payment = await getDonationPayment(rawId);
    } catch (e) {
      // Unknown id, missing token or API down: same generic message.
      console.error(
        `donationResult: payment fetch failed (${e instanceof Error ? e.name : "unknown"})`,
      );
    }
  }

  const outcome = outcomeOf(payment);
  const copy = COPY[outcome];

  return (
    <div className={"donate-panel donate-result " + outcome}>
      <DonationReadout
        amount={outcome === "approved" ? (payment?.amountArs ?? null) : null}
      />
      <h1 className="donate-result-title">{copy.title}</h1>
      <p className="donate-result-text">{copy.text}</p>
      <Link href={copy.cta.href} className="btn lg donate-submit">
        {copy.cta.label}
      </Link>
    </div>
  );
}

/** SPEC 21 — back_urls of the Checkout Pro preference. */
export default function DonationThanksPage({
  searchParams,
}: PageProps<"/donar/gracias">) {
  return (
    <div className="donate fade-in">
      {/* Reads the query and calls Mercado Pago: rendered per request (cacheComponents). */}
      <Suspense
        fallback={<p className="donate-result-text">CONSULTANDO EL PAGO…</p>}
      >
        <DonationResult searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
