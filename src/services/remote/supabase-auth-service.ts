import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { AuthUser, SignUpResult } from "@/src/domain/models";
import { err, ok, Result } from "@/src/core/result";
import { AuthenticationService } from "@/src/services/contracts";

function toAuthUser(user: { id: string; email?: string }): AuthUser {
  return { id: user.id, email: user.email ?? null };
}

function authError(cause: unknown, fallback: string): Result<never> {
  const message = cause instanceof Error ? cause.message : fallback;
  const status = typeof cause === "object" && cause !== null && "status" in cause && typeof cause.status === "number" ? cause.status : null;
  const networkFailure = cause instanceof TypeError || (status !== null && status >= 500);
  return err(networkFailure ? "network" : "authentication", message, networkFailure, cause);
}

export class SupabaseAuthService implements AuthenticationService {
  readonly configured = true;

  constructor(private readonly client: SupabaseClient) {}

  subscribe(listener: (user: AuthUser | null) => void): () => void {
    const { data: { subscription } } = this.client.auth.onAuthStateChange((_event, session) => {
      listener(session?.user ? toAuthUser(session.user) : null);
    });
    return () => subscription.unsubscribe();
  }

  async signIn(email: string, password: string): Promise<Result<AuthUser>> {
    try {
      const { data, error } = await this.client.auth.signInWithPassword({ email, password });
      if (error) return authError(error, "ShelfCare could not sign you in.");
      if (!data.user) return err("unavailable", "ShelfCare did not receive an account session.");
      return ok(toAuthUser(data.user));
    } catch (cause) {
      return authError(cause, "ShelfCare could not reach the account service.");
    }
  }

  async signUp(email: string, password: string, redirectTo: string): Promise<Result<SignUpResult>> {
    try {
      const { data, error } = await this.client.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: redirectTo },
      });
      if (error) return authError(error, "ShelfCare could not create your account.");
      const user = data.user ? toAuthUser(data.user) : null;
      return ok({ user, confirmationRequired: Boolean(user && !data.session) });
    } catch (cause) {
      return authError(cause, "ShelfCare could not reach the account service.");
    }
  }

  async sendPasswordReset(email: string, redirectTo: string): Promise<Result<void>> {
    try {
      const { error } = await this.client.auth.resetPasswordForEmail(email, { redirectTo });
      return error ? authError(error, "ShelfCare could not send a password reset email.") : ok(undefined);
    } catch (cause) {
      return authError(cause, "ShelfCare could not reach the account service.");
    }
  }

  async updatePassword(password: string): Promise<Result<void>> {
    try {
      const { error } = await this.client.auth.updateUser({ password });
      return error ? authError(error, "ShelfCare could not update your password.") : ok(undefined);
    } catch (cause) {
      return authError(cause, "ShelfCare could not reach the account service.");
    }
  }

  async signOut(): Promise<Result<void>> {
    try {
      const { error } = await this.client.auth.signOut({ scope: "local" });
      return error ? authError(error, "ShelfCare could not sign you out.") : ok(undefined);
    } catch (cause) {
      return authError(cause, "ShelfCare could not reach the account service.");
    }
  }
}

class UnconfiguredAuthService implements AuthenticationService {
  readonly configured = false;

  subscribe(listener: (user: AuthUser | null) => void): () => void {
    listener(null);
    return () => undefined;
  }

  signIn(): Promise<Result<AuthUser>> { return Promise.resolve(this.unavailable()); }
  signUp(): Promise<Result<SignUpResult>> { return Promise.resolve(this.unavailable()); }
  sendPasswordReset(): Promise<Result<void>> { return Promise.resolve(this.unavailable()); }
  updatePassword(): Promise<Result<void>> { return Promise.resolve(this.unavailable()); }
  signOut(): Promise<Result<void>> { return Promise.resolve(this.unavailable()); }

  private unavailable(): Result<never> {
    return err("unavailable", "Account sign-in is not configured for this build.");
  }
}

export function createAuthenticationService(): AuthenticationService {
  const { VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY } = import.meta.env;
  if (!VITE_SUPABASE_URL || !VITE_SUPABASE_PUBLISHABLE_KEY) return new UnconfiguredAuthService();

  try {
    const url = new URL(VITE_SUPABASE_URL);
    if (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) {
      return new UnconfiguredAuthService();
    }
    const client = createClient(VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: "shelfcare-auth-session" },
    });
    return new SupabaseAuthService(client);
  } catch {
    return new UnconfiguredAuthService();
  }
}
