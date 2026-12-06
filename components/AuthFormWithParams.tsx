"use client";

import { useSearchParams } from "next/navigation";
import AuthForm from "@/components/AuthForm";
import { safeNext } from "@/lib/auth";

/** Reads `?next`, `?error` and `?mode` and hands them to the auth form. */
export default function AuthFormWithParams() {
  const params = useSearchParams();
  return (
    <AuthForm
      next={safeNext(params.get("next"))}
      errorParam={params.get("error")}
      mode={params.get("mode")}
    />
  );
}
