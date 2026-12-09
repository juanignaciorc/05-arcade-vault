import type { Metadata } from "next";
import { Suspense } from "react";
import ActivateAccountForm from "@/components/ActivateAccountForm";
import { safeNext } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Activar cuenta · Arcade Vault",
  robots: { index: false },
};

function param(value: string | string[] | undefined): string | null {
  return typeof value === "string" && value ? value : null;
}

/** Reads the link's query (request-time data: needs the Suspense below). */
async function ActivateGate({
  searchParams,
}: {
  searchParams: PageProps<"/auth/activate">["searchParams"];
}) {
  const query = await searchParams;
  return (
    <ActivateAccountForm
      tokenHash={param(query.token_hash)}
      type={param(query.type)}
      status={param(query.status)}
      next={safeNext(param(query.next))}
    />
  );
}

/**
 * Where the confirmation email lands (via /auth/confirm). Rendering it uses
 * nothing: the account is activated by the button's Server Action.
 */
export default function ActivatePage({
  searchParams,
}: PageProps<"/auth/activate">) {
  return (
    <div className="av-auth-wrap fade-in">
      <div className="auth-card">
        <div className="auth-header">
          <div className="mark"></div>
          <h2 className="neon-cyan">ACTIVAR CUENTA</h2>
        </div>
        <Suspense fallback={<p className="auth-notice">CONECTANDO…</p>}>
          <ActivateGate searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
