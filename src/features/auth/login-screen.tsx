"use client";

import { FormEvent, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, LockKeyhole, Mail } from "lucide-react";
import { useAuthSession } from "@/src/features/auth/auth-session-context";

type AuthMode = "sign-in" | "sign-up" | "reset-request" | "new-password";

function subscribeToAuthRoute(listener: () => void): () => void {
  window.addEventListener("popstate", listener);
  window.addEventListener("hashchange", listener);
  return () => {
    window.removeEventListener("popstate", listener);
    window.removeEventListener("hashchange", listener);
  };
}

function getAuthRouteState(): string {
  const params = new URLSearchParams(window.location.search);
  const hashParams = new URLSearchParams(window.location.hash.slice(1));
  if (params.get("mode") === "reset" || hashParams.get("type") === "recovery") return "new-password";
  return params.has("confirmed") ? "confirmed" : "sign-in";
}

const getServerAuthRouteState = () => "sign-in";

export function LoginScreen() {
  const router = useRouter();
  const { auth, configured, user, loading } = useAuthSession();
  const routeState = useSyncExternalStore(subscribeToAuthRoute, getAuthRouteState, getServerAuthRouteState);
  const [modeOverride, setModeOverride] = useState<AuthMode | null>(null);
  const mode = modeOverride ?? (routeState === "new-password" ? "new-password" : "sign-in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const emailConfirmed = routeState === "confirmed";

  useEffect(() => {
    if (emailConfirmed && user && !loading) router.replace("/?tab=You");
  }, [emailConfirmed, loading, router, user]);

  const changeMode = (next: AuthMode) => {
    setError("");
    setNotice("");
    setPassword("");
    setModeOverride(next);
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");

    if (mode === "sign-in") {
      const result = await auth.signIn(email.trim(), password);
      if (!result.ok) setError(result.error.message);
      else router.replace("/?tab=You");
    } else if (mode === "sign-up") {
      const result = await auth.signUp(email.trim(), password, `${window.location.origin}/login?confirmed=1`);
      if (!result.ok) setError(result.error.message);
      else if (result.value.confirmationRequired) {
        setPassword("");
        setNotice("Check your inbox for the confirmation link, then come back here to sign in.");
        setModeOverride("sign-in");
      } else if (result.value.user) router.replace("/?tab=You");
      else setError("ShelfCare could not confirm the new account. Please try signing in.");
    } else if (mode === "reset-request") {
      const result = await auth.sendPasswordReset(email.trim(), `${window.location.origin}/login?mode=reset`);
      if (!result.ok) setError(result.error.message);
      else setNotice("If an account exists for that address, a password reset link is on its way.");
    } else {
      const result = await auth.updatePassword(password);
      if (!result.ok) setError(result.error.message);
      else {
        setNotice("Your password has been updated.");
        router.replace("/?tab=You");
      }
    }
    setBusy(false);
  };

  const title = mode === "sign-in" ? "Welcome back" : mode === "sign-up" ? "Create your account" : mode === "reset-request" ? "Reset your password" : "Choose a new password";
  const submitLabel = mode === "sign-in" ? "Sign in" : mode === "sign-up" ? "Create account" : mode === "reset-request" ? "Send reset link" : "Update password";

  return <main className="auth-page">
    <section className="auth-card">
      <Link className="auth-back-link" href="/"><ArrowLeft aria-hidden="true" />Back to ShelfCare</Link>
      <div className="auth-brand"><span className="auth-brand-mark" aria-hidden="true">S</span><span>ShelfCare</span></div>
      <span className="card-kicker">YOUR SHELF, YOUR SPACE</span>
      <h1>{title}</h1>
      <p className="auth-intro">{mode === "sign-in" ? "Sign in to manage your optional account." : mode === "sign-up" ? "Create an account to manage your sign-in details." : mode === "reset-request" ? "Enter your email and we’ll send a password reset link if an account matches." : "Set a new password for your ShelfCare account."}</p>

      {!configured ? <div className="auth-unconfigured" role="status"><strong>Account sign-in isn’t connected yet.</strong><p>ShelfCare is still available without an account. Add the Supabase project settings described in the README to enable sign-in.</p><Link className="auth-submit" href="/?tab=You">Continue to ShelfCare <ArrowRight aria-hidden="true" /></Link></div> : <>
        <form className="auth-form" onSubmit={(event) => void onSubmit(event)}>
          {mode !== "new-password" && <label><span>Email address</span><span className="auth-input"><Mail aria-hidden="true" /><input type="email" name="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></span></label>}
          {mode !== "reset-request" && <label><span>{mode === "new-password" ? "New password" : "Password"}</span><span className="auth-input"><LockKeyhole aria-hidden="true" /><input type="password" name="password" autoComplete={mode === "sign-in" ? "current-password" : "new-password"} minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} /></span>{mode !== "sign-in" && <small>Use at least 8 characters.</small>}</label>}
          {error && <p className="auth-message error" role="alert">{error}</p>}
          {(emailConfirmed ? "Your email is confirmed. Sign in to continue." : notice) && <p className="auth-message notice" role="status">{emailConfirmed ? "Your email is confirmed. Sign in to continue." : notice}</p>}
          <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Please wait…" : submitLabel}<ArrowRight aria-hidden="true" /></button>
        </form>
        <div className="auth-mode-links">
          {mode === "sign-in" && <><button type="button" onClick={() => changeMode("reset-request")}>Forgot password?</button><p>New to ShelfCare? <button type="button" onClick={() => changeMode("sign-up")}>Create an account</button></p></>}
          {mode === "sign-up" && <p>Already have an account? <button type="button" onClick={() => changeMode("sign-in")}>Sign in</button></p>}
          {mode === "reset-request" && <p>Remembered it? <button type="button" onClick={() => changeMode("sign-in")}>Back to sign in</button></p>}
          {mode === "new-password" && <p>Need another link? <button type="button" onClick={() => changeMode("reset-request")}>Request a new one</button></p>}
        </div>
      </>}
      <div className="auth-privacy"><LockKeyhole aria-hidden="true" /><p>Your email and account credentials are handled by Supabase. Your products, photos, routines, diary, and profile stay in this browser and aren’t uploaded.</p></div>
    </section>
  </main>;
}
