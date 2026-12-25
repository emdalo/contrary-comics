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

  return Boolean(userId) && adminId === userId;
}
