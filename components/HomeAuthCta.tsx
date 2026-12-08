import Link from "next/link";
import type { CSSProperties } from "react";
import { getCurrentProfile } from "@/lib/session";

type CtaLink = { href: string; label: string };

type Variant = {
  className: string;
  style?: CSSProperties;
  guest: CtaLink;
  player: CtaLink;
};

/**
 * Home calls to action that depend on the session: a guest is invited to sign
 * up, a signed-in player gets somewhere useful instead.
 */
const VARIANTS = {
  hero: {
    className: "btn xl magenta",
    guest: { href: "/auth", label: "✦ CREAR CUENTA" },
    player: { href: "/hall-of-fame", label: "★ SALÓN DE LA FAMA" },
  },
  pricing: {
    className: "btn xl pulse",
    style: { width: "100%" },
    guest: { href: "/auth", label: "EMPEZAR GRATIS →" },
    player: { href: "/games", label: "▶ JUGAR AHORA →" },
  },
} satisfies Record<string, Variant>;

export type HomeAuthCtaVariant = keyof typeof VARIANTS;

/**
 * Reads the session, so it renders per request: wrap it in <Suspense> with
 * <HomeAuthCtaFallback /> to keep the rest of the home in the static shell.
 */
export default async function HomeAuthCta({
  variant,
}: {
  variant: HomeAuthCtaVariant;
}) {
  const v: Variant = VARIANTS[variant];
  const profile = await getCurrentProfile();
  const cta = profile ? v.player : v.guest;
  return (
    <Link href={cta.href} className={v.className} style={v.style}>
      {cta.label}
    </Link>
  );
}

/**
 * Invisible placeholder with the guest button's size, so the layout does not
 * shift and no wrong label flashes while the session resolves.
 */
export function HomeAuthCtaFallback({
  variant,
}: {
  variant: HomeAuthCtaVariant;
}) {
  const v: Variant = VARIANTS[variant];
  return (
    <span
      className={v.className}
      style={{ ...v.style, visibility: "hidden" }}
      aria-hidden="true"
    >
      {v.guest.label}
    </span>
  );
}
