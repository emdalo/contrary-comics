/** Public, read-only: what every visitor may see. Changing anything lives in api.ts (admin only). */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Comic } from "./model";

const columns = `"id", "title", "titleHtml", "series", "issue", "year", "isbn", "format", "publisher",
  "writers", "artists", "condition", "status", "priceCents", "pages", "weight", "tags",
  "media", "saleLinks", "createdAt"::text as "createdAt"`;

async function db() {
  const { getSql } = await import("@/lib/db");
  return getSql();
}

export const listCatalog = createServerFn({ method: "GET" }).handler(async () => {
  const sql = await db();
  // The long description is only needed on the page of one comic.
  return sql.query<Comic>(
    `select ${columns}, '' as "descriptionHtml" from "comic"
     order by "createdAt" desc, lower("title")`,
  );
});

export const getCatalogComic = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.string().min(1).max(64) }))
  .handler(async ({ data }) => {
    const sql = await db();
    const rows = await sql.query<Comic>(
      `select ${columns}, "descriptionHtml" from "comic" where "id" = $1`,
      [data.id],
    );
    return rows[0] ?? null;
  });
