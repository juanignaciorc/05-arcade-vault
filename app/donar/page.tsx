import type { Metadata } from "next";
import DonationForm from "@/components/DonationForm";

export const metadata: Metadata = {
  title: "Donar · Arcade Vault",
};

/** SPEC 21 — public donation page (no session required). */
export default function DonatePage() {
  return (
    <div className="donate fade-in">
      <section className="donate-hero">
        <div className="kicker pixel neon-yellow">▸ DONAR</div>
        <h1 className="donate-title">APOYA EL VAULT</h1>
        <p className="donate-sub">
          Arcade Vault es gratis. Tu donación ayuda a mantener los servidores y
          a sumar juegos nuevos.
        </p>
      </section>
      <DonationForm />
    </div>
  );
}
