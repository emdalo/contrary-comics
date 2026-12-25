import { createServerFn } from "@tanstack/react-start";
import { adminMiddleware } from "@/lib/auth/admin-middleware";
import { authMiddleware } from "@/lib/auth/middleware";

export type UserRow = {
  id: string;
  name: string;
  email: string;
  role: "customer" | "admin";
  createdAt: string;
};

/** Only used to decide whether to show the Admin link. */
export const getMyRole = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const { getRole } = await import("@/lib/auth/role.server");
    return getRole(context.userId);
  });

export const listUsers = createServerFn({ method: "GET" })
  .middleware([adminMiddleware])
  .handler(async () => {
    const { getSql } = await import("@/lib/db");
    const sql = await getSql();
    return sql<UserRow>`
      select "id", "name", "email", "role", "createdAt"::text as "createdAt"
      from "user"
      order by "createdAt" desc
    `;
  });
