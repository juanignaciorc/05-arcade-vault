import type { Metadata } from "next";
import { Suspense } from "react";
import AuthForm from "@/components/AuthForm";
import AuthFormWithParams from "@/components/AuthFormWithParams";
import { DEFAULT_NEXT } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Iniciar sesión · Arcade Vault",
};

// useSearchParams (?next, ?error) suspends while prerendering (cacheComponents):
// the static shell renders the same form with the defaults.
export default function AuthPage() {
  return (
    <Suspense fallback={<AuthForm next={DEFAULT_NEXT} errorParam={null} mode={null} />}>
      <AuthFormWithParams />
    </Suspense>
  );
}
