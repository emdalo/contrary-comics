import { Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { SiteShell } from "@/components/site-shell";
import { getMyRole } from "@/lib/admin";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";

const tabs = [
  { to: "/admin", label: "Accounts" },
  { to: "/admin/comics", label: "Comics" },
  { to: "/admin/comics/new", label: "Add comic" },
  { to: "/admin/comics/import", label: "Bulk import" },
  { to: "/admin/lists", label: "Lists & shipping" },
] as const;

/**
 * Frame for every admin page. This only decides what to SHOW; the data itself is
 * protected by `adminMiddleware` on the server.
 */
export function AdminPage({ title, children }: { title: string; children: ReactNode }) {
  const { user, isPending } = useCurrentUserState();
  const userId = user?.id;
  const [role, setRole] = useState<"loading" | "admin" | "denied">("loading");

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    getMyRole()
      .then((r) => !cancelled && setRole(r === "admin" ? "admin" : "denied"))
      .catch(() => !cancelled && setRole("denied"));
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (!isPending && !user) return <RedirectToSignIn />;

  return (
    <SiteShell>
      <main className="mx-auto max-w-4xl px-4 py-10 md:px-6">
        {role === "loading" && <p className="text-muted">Loading…</p>}
        {role === "denied" && <p className="text-muted">You do not have access to this page.</p>}
        {role === "admin" && (
          <>
            <nav className="flex flex-wrap gap-4 border-b border-line pb-3 text-sm font-bold">
              {tabs.map((tab) => (
                <Link
                  key={tab.to}
                  to={tab.to}
                  className="text-muted hover:text-ink"
                  activeProps={{ className: "text-teal" }}
                  activeOptions={{ exact: true }}
                >
                  {tab.label}
                </Link>
              ))}
              <a
                href="https://cloud.umami.is"
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted hover:text-ink"
              >
                Track traffic ↗
              </a>
            </nav>
            <h1 className="mt-6 font-display text-3xl font-extrabold">{title}</h1>
            {children}
          </>
        )}
      </main>
    </SiteShell>
  );
}
