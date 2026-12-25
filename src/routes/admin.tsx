import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { SiteShell } from "@/components/site-shell";
import { listUsers, type UserRow } from "@/lib/admin";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";

export const Route = createFileRoute("/admin")({ component: AdminPage });

type State = { status: "loading" } | { status: "denied" } | { status: "ok"; users: UserRow[] };

function AdminPage() {
  const { user, isPending } = useCurrentUserState();
  const userId = user?.id;
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setState({ status: "loading" });
    listUsers()
      .then((users) => {
        if (!cancelled) setState({ status: "ok", users });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "denied" });
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (!isPending && !user) return <RedirectToSignIn />;

  return (
    <SiteShell>
      <main className="mx-auto max-w-4xl px-4 py-16 md:px-6">
        <h1 className="font-display text-3xl font-extrabold">Admin</h1>

        {state.status === "loading" && <p className="mt-6 text-muted">Loading…</p>}
        {state.status === "denied" && (
          <p className="mt-6 text-muted">You do not have access to this page.</p>
        )}
        {state.status === "ok" && (
          <section className="mt-8">
            <h2 className="font-display text-xl font-bold">Accounts ({state.users.length})</h2>
            <div className="mt-4 overflow-x-auto rounded-md border border-line">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface text-muted">
                  <tr>
                    <th className="px-3 py-2">Name</th>
                    <th className="px-3 py-2">Email</th>
                    <th className="px-3 py-2">Role</th>
                    <th className="px-3 py-2">Since</th>
                  </tr>
                </thead>
                <tbody>
                  {state.users.map((u) => (
                    <tr key={u.id} className="border-t border-line">
                      <td className="px-3 py-2">{u.name}</td>
                      <td className="px-3 py-2">{u.email}</td>
                      <td className="px-3 py-2">{u.role}</td>
                      <td className="px-3 py-2 tabular-nums">{u.createdAt.slice(0, 10)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </SiteShell>
  );
}
