"use client";

import { useState } from "react";
import Link from "next/link";
import { LogIn, LogOut, ShieldCheck } from "lucide-react";
import { AuthUser } from "@/src/domain/models";
import { AuthenticationService } from "@/src/services/contracts";

export function AccountAccessCard({ auth, user, loading, configured }: {
  auth: AuthenticationService;
  user: AuthUser | null;
  loading: boolean;
  configured: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const signOut = async () => {
    setBusy(true);
    setError("");
    const result = await auth.signOut();
    if (!result.ok) setError(result.error.message);
    setBusy(false);
  };

  return <section className="account-access-card" aria-live="polite">
    <span className="account-access-icon"><ShieldCheck aria-hidden="true" /></span>
    <div className="account-access-copy">
      {loading ? <><strong>Checking account…</strong><small>Your local ShelfCare data stays available.</small></> : !configured ? <><strong>Account sign-in is not configured</strong><small>ShelfCare remains available locally without an account.</small></> : user ? <><strong>{user.email ?? "Signed in"}</strong><small>Your account does not sync ShelfCare data.</small></> : <><strong>Optional account</strong><small>Sign in without moving your shelf data off this device.</small></>}
      {error && <small className="account-access-error" role="alert">{error}</small>}
    </div>
    {!loading && configured && (user ? <button className="account-access-action" type="button" onClick={() => void signOut()} disabled={busy}><LogOut aria-hidden="true" />{busy ? "Signing out…" : "Sign out"}</button> : <Link className="account-access-action" href="/login"><LogIn aria-hidden="true" />Sign in</Link>)}
  </section>;
}
