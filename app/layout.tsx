import type { Metadata } from "next";
import { Suspense } from "react";
import Footer from "@/components/Footer";
import Nav from "@/components/Nav";
import { NavView } from "@/components/NavView";
import "./globals.css";

// Fonts are loaded exactly like the reference template (same Google Fonts CSS
// URL) instead of next/font: next/font served a different Press Start 2P build
// and its metric-adjusted Arial fallbacks drew glyphs outside the latin subset
// (▲ ⌕ ≡ ♥ ★) differently, so the UI was not pixel-identical to the template.
const GOOGLE_FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Press+Start+2P&family=Courier+Prime:wght@400;700&family=JetBrains+Mono:wght@400;500;700&display=swap";

const DESCRIPTION = "Juega online y compite por la puntuación más alta.";

// metadataBase makes the og:image URL (app/opengraph-image.tsx) absolute, which
// link previews require. SITE_URL is read at build time; without it Next falls
// back to the Vercel production URL / localhost.
const SITE_URL = process.env.SITE_URL?.replace(/\/+$/, "");

export const metadata: Metadata = {
  ...(SITE_URL ? { metadataBase: new URL(SITE_URL) } : {}),
  title: "Arcade Vault",
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: "Arcade Vault",
    title: "Arcade Vault",
    description: DESCRIPTION,
    locale: "es_AR",
  },
  twitter: {
    card: "summary_large_image",
    title: "Arcade Vault",
    description: DESCRIPTION,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link rel="stylesheet" href={GOOGLE_FONTS_HREF} />
      </head>
      <body>
        {/* background layers from the reference template */}
        <div className="av-bg" aria-hidden="true" />
        <div className="av-noise" aria-hidden="true" />
        <div id="root">
          {/* The Nav reads the session cookies and usePathname suspends on
              routes with params unknown at build time (cacheComponents), so it
              needs a Suspense boundary. The fallback is the same Nav without an
              active link and without a session. */}
          <Suspense fallback={<NavView pathname={null} alias={null} />}>
            <Nav />
          </Suspense>
          <main className="av-main">{children}</main>
          <Footer />
        </div>
      </body>
    </html>
  );
}
