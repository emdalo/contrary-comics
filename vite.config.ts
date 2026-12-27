import { readdirSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";
import { defineConfig } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { nitro } from "nitro/vite";
import { isMigrationFile } from "./scripts/migration-plan.mjs";

/** The files `src/lib/db.ts` loads: same directory, not recursive. */
function hasMigrations(root: string): boolean {
  try {
    return readdirSync(join(root, "migrations")).some(isMigrationFile);
  } catch {
    return false;
  }
}

/** Local development: set up the in-memory database before the first request. */
function pgliteBootstrapPlugin(): Plugin {
  return {
    name: "pglite-bootstrap",
    apply: "serve",
    async configureServer(server) {
      if (!hasMigrations(server.config.root)) return;
      const mod = (await server.ssrLoadModule("/src/lib/db.ts")) as {
        ensureDbReady?: () => Promise<void>;
      };
      await mod.ensureDbReady?.();
    },
  };
}

// Netlify's addresses and deploy kind are only known while building, so they are
// written into the server code then. `null` everywhere else.
const netlify =
  process.env.NETLIFY === "true"
    ? {
        context: process.env.CONTEXT ?? "production",
        hosts: [process.env.URL, process.env.DEPLOY_PRIME_URL, process.env.DEPLOY_URL]
          .filter((url): url is string => Boolean(url))
          .map((url) => new URL(url).host),
      }
    : null;

export default defineConfig(({ command, isPreview }) => ({
  // Windows often reserves port 8080.
  server: { port: process.platform === "win32" ? 5173 : 8080 },
  resolve: { tsconfigPaths: true },
  define: { __NETLIFY__: JSON.stringify(netlify) },
  plugins: [
    pgliteBootstrapPlugin(),
    tailwindcss(),
    tanstackStart(),
    ...(command === "build" || isPreview
      ? [nitro({ preset: netlify ? "netlify" : "vercel" })]
      : []),
    viteReact(),
  ],
}));
