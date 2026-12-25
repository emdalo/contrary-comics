import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { GROK_PROVIDERS, authClient, authEnabled, signIn } from "@/lib/auth/client";
import { SiteShell } from "@/components/site-shell";

export const Route = createFileRoute("/login")({ component: LoginPage });

function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  function formatError(err: unknown): string {
    if (!err) return "Unknown error";
    if (typeof err === "string") return err;
    if (err instanceof Error) return err.message;
    // Better Auth error objects often have message / status / code
    const e = err as { message?: string; status?: number; code?: string; statusText?: string };
    const parts = [
      e.message,
      e.code && `(${e.code})`,
      e.status && `[${e.status}]`,
      e.statusText,
    ].filter(Boolean);
    return parts.length ? parts.join(" ") : JSON.stringify(err);
  }

  async function handleEmail(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (mode === "signup") {
        const result = await authClient.signUp.email({
          email,
          password,
          name: name || email.split("@")[0],
          callbackURL: "/",
        });
        if (result.error) {
          throw result.error;
        }
      } else {
        const result = await authClient.signIn.email({
          email,
          password,
          callbackURL: "/",
        });
        if (result.error) {
          throw result.error;
        }
      }
      window.location.href = "/";
    } catch (err) {
      setError(formatError(err));
    } finally {
      setLoading(false);
    }
  }

  if (!authEnabled) {
    return (
      <SiteShell>
        <main className="mx-auto max-w-md px-4 py-16 text-center">
          <p className="text-muted">Sign-in is currently disabled.</p>
        </main>
      </SiteShell>
    );
  }

  return (
    <SiteShell>
      <main className="mx-auto max-w-sm px-4 py-16">
        <h1 className="font-display text-3xl font-extrabold">Sign in</h1>
        <p className="mt-2 text-sm text-muted">
          Use Google, X, or create a local account.
        </p>

        <div className="mt-8 space-y-3">
          {GROK_PROVIDERS.map((p) => (
            <button
              key={p.providerId}
              type="button"
              onClick={() => signIn(p.providerId, { callbackURL: "/" })}
              className="w-full rounded-md border border-line bg-surface px-4 py-3 text-sm font-bold hover:bg-ink/5"
            >
              Continue with {p.label}
            </button>
          ))}
        </div>

        <div className="my-8 flex items-center gap-3 text-xs uppercase tracking-widest text-muted">
          <div className="h-px flex-1 bg-line" />
          or email
          <div className="h-px flex-1 bg-line" />
        </div>

        <form onSubmit={handleEmail} className="space-y-4">
          {mode === "signup" && (
            <label className="block text-sm">
              Name
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 h-11 w-full rounded-md border border-line bg-surface px-3"
                required
              />
            </label>
          )}
          <label className="block text-sm">
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 h-11 w-full rounded-md border border-line bg-surface px-3"
              required
            />
          </label>
          <label className="block text-sm">
            Password
            <div className="relative mt-1">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 w-full rounded-md border border-line bg-surface px-3 pr-11"
                required
                minLength={8}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-1 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-sm text-muted hover:text-ink"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
              </button>
            </div>
          </label>
          {error && (
            <p className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-300">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={loading}
            className="h-11 w-full rounded-md bg-forest text-sm font-bold text-forest-fg disabled:opacity-60"
          >
            {loading ? "…" : mode === "signup" ? "Create account" : "Sign in"}
          </button>
        </form>

        <button
          type="button"
          onClick={() => {
            setMode(mode === "signin" ? "signup" : "signin");
            setShowPassword(false);
            setError(null);
          }}
          className="mt-6 w-full text-center text-sm text-teal underline-offset-4 hover:underline"
        >
          {mode === "signin" ? "No account? Sign up" : "Already have an account? Sign in"}
        </button>
      </main>
    </SiteShell>
  );
}
