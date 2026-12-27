import { useEffect, useState } from "react";
import { getMyRole } from "@/lib/admin";
import { useCurrentUser } from "@/lib/auth/use-current-user";

export function useIsAdmin(): boolean {
  const userId = useCurrentUser()?.id;
  const [adminId, setAdminId] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    getMyRole()
      .then((role) => {
        if (!cancelled) setAdminId(role === "admin" ? userId : null);
      })
      .catch(() => {
        if (!cancelled) setAdminId(null);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const isAdmin = Boolean(userId) && adminId === userId;

  // A device that has been signed in as admin no longer counts in the statistics.
  useEffect(() => {
    if (!isAdmin) return;
    try {
      localStorage.setItem("umami.disabled", "1");
    } catch {
      // Storage blocked: this visit is simply counted.
    }
  }, [isAdmin]);

  return isAdmin;
}
