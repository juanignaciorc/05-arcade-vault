import { NavClient } from "@/components/NavView";
import { getCurrentProfile } from "@/lib/session";

/**
 * Navbar (SPEC 18): a Server Component that reads the session's profile and
 * hands the alias to the client part. It reads cookies, so it renders per
 * request inside the Suspense boundary of app/layout.tsx.
 */
export default async function Nav() {
  const profile = await getCurrentProfile();
  return <NavClient alias={profile?.alias ?? null} />;
}
