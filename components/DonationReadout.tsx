import { DONATION_MAX_ARS, formatArs } from "@/lib/donations";

/** Unlit segments: enough "8"s for DONATION_MAX_ARS with separators. */
const READOUT_GHOST = formatArs(DONATION_MAX_ARS).replace(/\d/g, "8");

/**
 * SPEC 21 — coin-op credit display used by /donar and /donar/gracias.
 * `amount` null → display off (only the unlit segments).
 */
export default function DonationReadout({
  amount,
  live = false,
}: {
  amount: number | null;
  /** Announce changes to screen readers (the form's live picker). */
  live?: boolean;
}) {
  return (
    <div className="donate-readout" aria-live={live ? "polite" : undefined}>
      <span className="donate-readout-label pixel">CRÉDITOS</span>
      <span className="donate-readout-digits">
        <span className="ghost" aria-hidden="true">
          {READOUT_GHOST}
        </span>
        {/* Invalid amount: display off, only the unlit segments remain. */}
        <span className="value">
          {amount === null ? "" : formatArs(amount)}
        </span>
      </span>
      <span className="donate-readout-unit pixel">ARS</span>
    </div>
  );
}
