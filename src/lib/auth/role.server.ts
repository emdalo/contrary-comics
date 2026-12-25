import { getSql } from "@/lib/db";

export type Role = "customer" | "admin";

/** The role as stored in the database right now (never from a cookie or the browser). */
export async function getRole(userId: string): Promise<Role> {
  const sql = await getSql();
  const rows = await sql<{ role: Role }>`select "role" from "user" where "id" = ${userId}`;
  return rows[0]?.role === "admin" ? "admin" : "customer";
}
