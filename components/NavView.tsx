"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { signOut } from "@/app/auth/actions";

type Section = "inicio" | "biblioteca" | "salon" | "about" | "donar" | "auth";

function sectionOf(pathname: string | null): Section | null {
  if (pathname === null) return null;
  if (pathname === "/") return "inicio";
  if (pathname === "/games" || pathname.startsWith("/games/"))
    return "biblioteca";
  if (pathname.startsWith("/hall-of-fame")) return "salon";
  if (pathname.startsWith("/about")) return "about";
  if (pathname === "/donar" || pathname.startsWith("/donar/")) return "donar";
  if (pathname.startsWith("/auth")) return "auth";
  return null;
}

/** `/auth?next=<current path>` so the player comes back here after signing in (SPEC 18). */
function authHref(pathname: string | null): string {
  if (pathname === null || pathname.startsWith("/auth")) return "/auth";
  return `/auth?next=${encodeURIComponent(pathname)}`;
}

/** Alias with the "player connected" LED + the sign-out form. */
function Session({
  alias,
  pathname,
  onAction,
}: {
  alias: string;
  pathname: string | null;
  onAction?: () => void;
}) {
  return (
    <>
      <span className="nav-player" title={alias}>
        <span className="nav-player-led" aria-hidden="true"></span>
        <span className="nav-player-alias">{alias}</span>
      </span>
      <form action={signOut} className="nav-signout">
        <input type="hidden" name="next" value={pathname ?? "/"} />
        <button type="submit" className="btn ghost" onClick={onAction}>
          SALIR
        </button>
      </form>
    </>
  );
}

/**
 * Presentational navbar. `pathname` is null when rendered as the Suspense
 * fallback (no active link); `alias` is null without a session (and in the
 * fallback, which is rendered before the session is read).
 */
export function NavView({
  pathname,
  alias,
}: {
  pathname: string | null;
  alias: string | null;
}) {
  const [open, setOpen] = useState(false);
  const section = sectionOf(pathname);
  const cls = (name: Section) => (section === name ? "active" : "");
  const close = () => setOpen(false);

  return (
    <>
      <nav className="av-nav">
        <Link href="/" className="logo" onClick={close}>
          <div className="logo-mark"></div>
          <div className="logo-text neon-cyan">
            ARCADE <span className="neon-magenta">VAULT</span>
          </div>
        </Link>
        <div className="links">
          <Link href="/" className={cls("inicio")} onClick={close}>
            Inicio
          </Link>
          <Link href="/games" className={cls("biblioteca")} onClick={close}>
            Biblioteca
          </Link>
          <Link href="/hall-of-fame" className={cls("salon")} onClick={close}>
            Salón de la Fama
          </Link>
          <Link href="/about" className={cls("about")} onClick={close}>
            Acerca de
          </Link>
        </div>
        <div className="spacer"></div>
        {/* SPEC 21: donations (Mercado Pago Checkout Pro). */}
        <Link
          href="/donar"
          className={"btn yellow nav-donate " + cls("donar")}
          aria-current={section === "donar" ? "page" : undefined}
          onClick={close}
        >
          DONAR
        </Link>
        <div className="coin-counter">
          <span className="coin"></span>
          <span>CRÉDITOS · 03</span>
        </div>
        {alias ? (
          <div className="nav-session">
            <Session alias={alias} pathname={pathname} />
          </div>
        ) : (
          <Link
            href={authHref(pathname)}
            className="btn auth-btn"
            onClick={close}
          >
            Iniciar Sesión
          </Link>
        )}
        <button
          className="btn ghost hamburger"
          onClick={() => setOpen(true)}
          aria-label="Menú"
        >
          ≡
        </button>
      </nav>

      <div
        className={"av-mobile-backdrop" + (open ? " open" : "")}
        onClick={close}
      ></div>
      <aside className={"av-mobile-panel" + (open ? " open" : "")}>
        <div
          className="pixel neon-cyan"
          style={{ fontSize: 11, marginBottom: 16 }}
        >
          MENÚ
        </div>
        <Link href="/" className={cls("inicio")} onClick={close}>
          Inicio
        </Link>
        <Link href="/games" className={cls("biblioteca")} onClick={close}>
          Biblioteca
        </Link>
        <Link href="/hall-of-fame" className={cls("salon")} onClick={close}>
          Salón de la Fama
        </Link>
        <Link href="/about" className={cls("about")} onClick={close}>
          Acerca de
        </Link>
        <Link
          href="/donar"
          className={"nav-donate-mobile " + cls("donar")}
          onClick={close}
        >
          Donar
        </Link>
        {alias ? (
          <div className="nav-session-mobile">
            <Session alias={alias} pathname={pathname} onAction={close} />
          </div>
        ) : (
          <Link
            href={authHref(pathname)}
            className={cls("auth")}
            onClick={close}
          >
            Iniciar Sesión
          </Link>
        )}
        <div style={{ flex: 1 }}></div>
        <div
          className="pixel"
          style={{
            fontSize: 9,
            color: "var(--ink-faint)",
            letterSpacing: "0.16em",
          }}
        >
          CRÉDITOS · 03
        </div>
      </aside>
    </>
  );
}

/** Client part of the Nav: reads the pathname; the alias comes from the server. */
export function NavClient({ alias }: { alias: string | null }) {
  const pathname = usePathname();
  return <NavView pathname={pathname} alias={alias} />;
}
