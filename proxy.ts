import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

// SPEC 18: refreshes the Supabase session on every page request and applies the
// guest-only / protected route table (lib/route-access.ts). Logic lives in
// lib/supabase/proxy.ts.
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Everything except static files, image optimization, the favicon and images.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
