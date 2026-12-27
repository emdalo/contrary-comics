/**
 * Sign-in for Contrary Comics (server only).
 *
 * Better Auth runs inside this app at /api/auth/* and stores accounts in our own
 * database. The only way in is e-mail + password. No third parties.
 *
 * Never import this file from browser code.
 */
import { betterAuth } from "better-auth";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { createHash, randomBytes } from "node:crypto";
import { Pool } from "pg";
import { ensureDbReady, getPglite } from "../db";
import { pgliteDialect } from "./pglite-dialect";

// Without DATABASE_URL (local development) an in-memory database is used.
void ensureDbReady();

/** Read an env var, treating empty/whitespace as unset. */
const env = (key: string): string | undefined => {
  const value = process.env[key]?.trim();
  return value ? value : undefined;
};

/** Filled in by vite.config.ts when Netlify builds the site. */
declare const __NETLIFY__: { context: string; hosts: string[] } | null;

const onVercel = Boolean(env("VERCEL"));
const isHosted = onVercel || __NETLIFY__ !== null;
const isPreview =
  env("VERCEL_ENV") === "preview" ||
  (__NETLIFY__ !== null && __NETLIFY__.context !== "production");
const databaseUrl = env("DATABASE_URL");

// A preview deployment has its own address and, with the Neon integration, its
// own copy of the database. Trust exactly that address, and only on previews.
const previewHosts: string[] =
  env("VERCEL_ENV") === "preview"
    ? [env("VERCEL_URL"), env("VERCEL_BRANCH_URL")].filter((h): h is string => Boolean(h))
    : // Also the *.netlify.app address of production, to test before the domain moves.
      (__NETLIFY__?.hosts ?? []);
const productionHosts = ["www.contrarycomics.com", "contrarycomics.com"];
const localHosts = isHosted
  ? []
  : ["localhost:8080", "127.0.0.1:8080", "[::1]:8080", "localhost:5173", "127.0.0.1:5173"];

const baseURL = env("BETTER_AUTH_URL") ?? {
  allowedHosts: [...productionHosts, ...previewHosts, ...localHosts],
  protocol: "auto" as const,
  fallback: "http://localhost:8080",
};

// Origins that may send sign-up / sign-in requests. Anything else: "Invalid origin".
const trustedOrigins = [
  ...[...productionHosts, ...previewHosts].map((host) => `https://${host}`),
  ...localHosts.map((host) => `http://${host}`),
];

// The key that signs session cookies.
function authSecret(): string {
  const configured = env("BETTER_AUTH_SECRET");
  if (configured) return configured;
  // Previews have no secret of their own: derive one from the preview's database
  // address (itself a secret), so every server instance signs with the same key.
  if (isPreview && databaseUrl) {
    return createHash("sha256").update(`preview-auth:${databaseUrl}`).digest("hex");
  }
  if (isHosted) throw new Error("BETTER_AUTH_SECRET is missing");
  // Local development: stable for as long as the process runs.
  const ref = globalThis as typeof globalThis & { __devAuthSecret__?: string };
  ref.__devAuthSecret__ ??= randomBytes(32).toString("hex");
  return ref.__devAuthSecret__;
}

export const auth = betterAuth({
  baseURL,
  secret: authSecret(),
  trustedOrigins,
  database: databaseUrl
    ? new Pool({ connectionString: databaseUrl })
    : { dialect: pgliteDialect(() => getPglite()), type: "postgres" as const },

  emailAndPassword: { enabled: true },

  // Cache the session in a short-lived signed cookie to avoid a database read on
  // every page. Admin rights are NOT cached: see role.server.ts.
  session: { cookieCache: { enabled: true, maxAge: 300 } },

  // `__Host-` cookies are only accepted over HTTPS and cannot be set by a
  // subdomain.
  advanced: {
    useSecureCookies: false,
    defaultCookieAttributes: { secure: true, sameSite: "lax", path: "/" },
    cookies: {
      session_token: { name: "__Host-cc.session_token" },
      session_data: { name: "__Host-cc.session_data" },
      account_data: { name: "__Host-cc.account_data" },
      dont_remember: { name: "__Host-cc.dont_remember" },
    },
  },

  // Must stay last: passes Better Auth's cookies on to the browser.
  plugins: [tanstackStartCookies()],
});
