import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { adminMiddleware } from "@/lib/auth/admin-middleware";
import {
  STATUSES,
  publicLink,
  type Comic,
  type ComicInput,
  type OptionKind,
  type Options,
} from "./model";

/** Every function here is admin-only: the check runs on the server, for each call. */

const name = z.string().trim().max(200);
const names = z.array(name.min(1)).max(50);
const whole = z.number().int().min(0).max(100_000_000).nullable();

const saleUrl = z
  .url({ protocol: /^https?$/ })
  .max(2000)
  .transform(publicLink)
  .optional();

const comicSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(300),
  titleHtml: z.string().max(3000),
  series: name,
  issue: name,
  year: name,
  format: name,
  publisher: name,
  writers: names,
  artists: names,
  condition: name,
  status: z.enum(STATUSES),
  priceCents: whole,
  pages: whole,
  weight: name,
  tags: names,
  descriptionHtml: z.string().max(50_000),
  media: z
    .array(
      z.object({ url: z.url({ protocol: /^https?$/ }), kind: z.enum(["image", "video", "link"]) }),
    )
    .max(500),
  saleLinks: z.object({
    vinted: saleUrl,
    "2dehands": saleUrl,
    marktplaats: saleUrl,
    ebay: saleUrl,
  }),
});

const idSchema = z.object({ id: z.string().min(1).max(64) });

async function db() {
  const { getSql } = await import("@/lib/db");
  return getSql();
}

const columns = `"id", "title", "titleHtml", "series", "issue", "year", "format", "publisher",
  "writers", "artists", "condition", "status", "priceCents", "pages", "weight", "tags",
  "descriptionHtml", "media", "saleLinks", "createdAt"::text as "createdAt"`;

async function readOptions(): Promise<Options> {
  const sql = await db();
  const rows = await sql<{ kind: OptionKind; value: string }>`
    select "kind", "value" from "comic_option" order by "sort", lower("value")`;
  const options: Options = { format: [], publisher: [], condition: [], writer: [], artist: [] };
  for (const row of rows) options[row.kind].push(row.value);
  return options;
}

/** Remember new values and reuse the existing spelling ("marvel" becomes "Marvel"). */
async function prepare(comics: ComicInput[]): Promise<(ComicInput & { id: string })[]> {
  const { cleanDescription, cleanTitle } = await import("./sanitize.server");
  const sql = await db();
  const wanted = comics.flatMap((c) => [
    { kind: "format", value: c.format },
    { kind: "publisher", value: c.publisher },
    { kind: "condition", value: c.condition },
    ...c.writers.map((value) => ({ kind: "writer", value })),
    ...c.artists.map((value) => ({ kind: "artist", value })),
  ]);
  await sql.query(
    `insert into "comic_option" ("kind", "value")
     select "kind", "value" from jsonb_to_recordset($1::jsonb) as x("kind" text, "value" text)
     where "value" <> ''
     on conflict do nothing`,
    [JSON.stringify(wanted)],
  );
  const options = await readOptions();
  const known = (kind: OptionKind, value: string) =>
    options[kind].find((o) => o.toLowerCase() === value.toLowerCase()) ?? value;
  return comics.map((c) => ({
    ...c,
    id: crypto.randomUUID(),
    titleHtml: cleanTitle(c.titleHtml),
    descriptionHtml: cleanDescription(c.descriptionHtml),
    format: known("format", c.format),
    publisher: known("publisher", c.publisher),
    condition: known("condition", c.condition),
    writers: c.writers.map((v) => known("writer", v)),
    artists: c.artists.map((v) => known("artist", v)),
  }));
}

const fields = [
  "title",
  "titleHtml",
  "series",
  "issue",
  "year",
  "format",
  "publisher",
  "writers",
  "artists",
  "condition",
  "status",
  "priceCents",
  "pages",
  "weight",
  "tags",
  "descriptionHtml",
  "media",
  "saleLinks",
];
const list = fields.map((f) => `"${f}"`).join(", ");
const types = `"id" text, "title" text, "titleHtml" text, "series" text, "issue" text,
  "year" text, "format" text, "publisher" text, "writers" jsonb, "artists" jsonb,
  "condition" text, "status" text, "priceCents" int, "pages" int, "weight" text,
  "tags" jsonb, "descriptionHtml" text, "media" jsonb, "saleLinks" jsonb`;

/** One statement, so a bulk import is all or nothing. */
async function insert(comics: (ComicInput & { id: string })[]) {
  const sql = await db();
  await sql.query(
    `insert into "comic" ("id", ${list})
     select "id", ${list} from jsonb_to_recordset($1::jsonb) as x(${types})`,
    [JSON.stringify(comics)],
  );
}

export const getOptions = createServerFn({ method: "GET" })
  .middleware([adminMiddleware])
  .handler(() => readOptions());

export const listComics = createServerFn({ method: "GET" })
  .middleware([adminMiddleware])
  .handler(async () => {
    const sql = await db();
    return sql.query<Comic>(
      `select ${columns} from "comic" order by "createdAt" desc, lower("title")`,
    );
  });

export const getComic = createServerFn({ method: "GET" })
  .middleware([adminMiddleware])
  .validator(idSchema)
  .handler(async ({ data }) => {
    const sql = await db();
    const rows = await sql.query<Comic>(`select ${columns} from "comic" where "id" = $1`, [
      data.id,
    ]);
    return rows[0] ?? null;
  });

export const saveComic = createServerFn({ method: "POST" })
  .middleware([adminMiddleware])
  .validator(z.object({ id: z.string().max(64).optional(), comic: comicSchema }))
  .handler(async ({ data }) => {
    const [comic] = await prepare([data.comic]);
    if (!data.id) {
      await insert([comic]);
      return { id: comic.id };
    }
    const sql = await db();
    const set = fields.map((f) => `"${f}" = x."${f}"`).join(", ");
    const rows = await sql.query(
      `update "comic" set ${set}, "updatedAt" = now()
       from jsonb_to_recordset($1::jsonb) as x(${types})
       where "comic"."id" = x."id" returning "comic"."id"`,
      [JSON.stringify([{ ...comic, id: data.id }])],
    );
    if (!rows.length) throw new Error("This comic no longer exists");
    return { id: data.id };
  });

export const importComics = createServerFn({ method: "POST" })
  .middleware([adminMiddleware])
  .validator(z.object({ comics: z.array(comicSchema).min(1).max(1000) }))
  .handler(async ({ data }) => {
    await insert(await prepare(data.comics));
    return { count: data.comics.length };
  });

/**
 * Add to comics that are already saved. Photos only land on a comic that has none;
 * a new sales link replaces the old one for that site, other links stay.
 */
export const updateComics = createServerFn({ method: "POST" })
  .middleware([adminMiddleware])
  .validator(
    z.object({
      comics: z
        .array(
          idSchema.extend({
            media: comicSchema.shape.media,
            saleLinks: comicSchema.shape.saleLinks,
          }),
        )
        .min(1)
        .max(1000),
    }),
  )
  .handler(async ({ data }) => {
    const sql = await db();
    const rows = await sql.query(
      `update "comic" set
         "media" = case when jsonb_array_length("comic"."media") = 0
                        then x."media" else "comic"."media" end,
         "saleLinks" = "comic"."saleLinks" || x."saleLinks",
         "updatedAt" = now()
       from jsonb_to_recordset($1::jsonb) as x("id" text, "media" jsonb, "saleLinks" jsonb)
       where "comic"."id" = x."id"
       returning "comic"."id"`,
      [JSON.stringify(data.comics)],
    );
    return { count: rows.length };
  });

export const setStatus = createServerFn({ method: "POST" })
  .middleware([adminMiddleware])
  .validator(idSchema.extend({ status: z.enum(STATUSES) }))
  .handler(async ({ data }) => {
    const sql = await db();
    await sql`update "comic" set "status" = ${data.status}, "updatedAt" = now() where "id" = ${data.id}`;
  });

export const deleteComic = createServerFn({ method: "POST" })
  .middleware([adminMiddleware])
  .validator(idSchema)
  .handler(async ({ data }) => {
    const sql = await db();
    await sql`delete from "comic" where "id" = ${data.id}`;
  });

/** Whether file uploads are set up (a Vercel Blob store is connected). */
export const getUploadStatus = createServerFn({ method: "GET" })
  .middleware([adminMiddleware])
  .handler(() => ({ enabled: Boolean(process.env.BLOB_READ_WRITE_TOKEN) }));

const PROMPT_KEY = "comic-prompt";

/** The saved AI prompt, or null while the built-in one is in use. */
export const getPrompt = createServerFn({ method: "GET" })
  .middleware([adminMiddleware])
  .handler(async () => {
    const sql = await db();
    const rows = await sql<{ value: string }>`
      select "value" from "app_setting" where "key" = ${PROMPT_KEY}`;
    return { template: rows[0]?.value ?? null };
  });

/** `null` goes back to the built-in prompt. */
export const savePrompt = createServerFn({ method: "POST" })
  .middleware([adminMiddleware])
  .validator(z.object({ template: z.string().trim().min(1).max(20_000).nullable() }))
  .handler(async ({ data }) => {
    const sql = await db();
    if (data.template === null) {
      await sql`delete from "app_setting" where "key" = ${PROMPT_KEY}`;
    } else {
      await sql`
        insert into "app_setting" ("key", "value") values (${PROMPT_KEY}, ${data.template})
        on conflict ("key") do update set "value" = excluded."value", "updatedAt" = now()`;
    }
  });

/** Addresses of photos that are still in Vercel Blob. */
const OLD_STORAGE = ".blob.vercel-storage.com/";

async function withOldPhotos() {
  const sql = await db();
  return sql.query<{ id: string; media: Comic["media"] }>(
    `select "id", "media" from "comic" where "media"::text like $1`,
    [`%${OLD_STORAGE}%`],
  );
}

/** How many photos can be moved to Cloudinary; 0 while it is not configured. */
export const countOldPhotos = createServerFn({ method: "GET" })
  .middleware([adminMiddleware])
  .handler(async () => {
    const { cloudinary } = await import("./cloudinary.server");
    if (!cloudinary()) return { count: 0 };
    const rows = await withOldPhotos();
    const old = rows.flatMap((r) => r.media.filter((m) => m.url.includes(OLD_STORAGE)));
    return { count: old.length };
  });

/**
 * Copy a few photos to Cloudinary and point the comics at the copies. The
 * originals are not deleted. Call again until `left` is 0: one call must stay
 * well within the host's time limit.
 */
export const moveOldPhotos = createServerFn({ method: "POST" })
  .middleware([adminMiddleware])
  .handler(async () => {
    const { cloudinary, copyFromUrl } = await import("./cloudinary.server");
    const config = cloudinary();
    if (!config) throw new Error("CLOUDINARY_URL is not set");
    const sql = await db();
    let budget = 8;
    for (const row of await withOldPhotos()) {
      if (!budget) break;
      const media = [...row.media];
      for (const [at, item] of media.entries()) {
        if (!budget || !item.url.includes(OLD_STORAGE)) continue;
        media[at] = { ...item, url: await copyFromUrl(config, item.url) };
        budget--;
      }
      await sql.query(`update "comic" set "media" = $1::jsonb, "updatedAt" = now() where "id" = $2`, [
        JSON.stringify(media),
        row.id,
      ]);
    }
    const rows = await withOldPhotos();
    const left = rows.flatMap((r) => r.media.filter((m) => m.url.includes(OLD_STORAGE))).length;
    return { left };
  });
