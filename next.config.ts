import type { NextConfig } from "next";
import { buildCsp } from "./lib/csp";

// Basic hardening sent on every route (references/security/checklist.md).
const securityHeaders = [
  // SPEC 20: static policy built in lib/csp.ts (no nonce: see that file).
  {
    key: "Content-Security-Policy",
    value: buildCsp({
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
      isDev: process.env.NODE_ENV === "development",
    }),
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The games only use keyboard, pointer and canvas: deny the sensitive APIs.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  // Production only (browsers ignore it over plain HTTP, and pinning localhost
  // to HTTPS would break other local projects). No includeSubDomains/preload:
  // the production domain is not decided yet.
  ...(process.env.NODE_ENV === "production"
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000" }]
    : []),
];

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.0.245"],
  headers: async () => [{ source: "/(.*)", headers: securityHeaders }],
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
