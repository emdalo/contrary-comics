import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { adminMiddleware } from "@/lib/auth/admin-middleware";
import { mergeRates, type Rates } from "./listing";
import {
  STATUSES,
  publicLink,
  type Comic,
  type ComicInput,
  type OptionKind,
  type Options,
} from "./model";
import { countUse, OPTION_KINDS } from "./lists";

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
  isbn: name,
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

const columns = `"id", "title", "titleHtml", "series", "issue", "year", "isbn", "format", "publisher",
  "writers", "artists", "condition", "status", "priceCents", "pages", "weight", "tags",
  "descriptionHtml", "media", "saleLinks", "createdAt"::text as "createdAt"`;

async function readOptions(): Promise<Options> {
  const sql = await db();
  const rows = await sql<{ kind: OptionKind; value: string }>`
    select "kind", "value" from "comic_option" order by "sort", lower("value")`;
  const options: Options = {
    format: [],
    publisher: [],
    condition: [],
    writer: [],
    artist: [],
    weight: [],
  };
  for (const row of rows) options[row.kind].push(row.value);
  options.weight.sort((a, b) => parseFloat(a) - parseFloat(b));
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
    { kind: "weight", value: c.weight },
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
    weight: known("weight", c.weight),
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
  "isbn",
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
  "year" text, "isbn" text, "format" text, "publisher" text, "writers" jsonb, "artists" jsonb,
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

export const setWeight = createServerFn({ method: "POST" })
  .middleware([adminMiddleware])
  .validator(idSchema.extend({ weight: name.min(1) }))
  .handler(async ({ data }) => {
    const sql = await db();
    await sql`update "comic" set "weight" = ${data.weight}, "updatedAt" = now() where "id" = ${data.id}`;
  });

const RATES_KEY = "shipping-rates";
const cents = z.number().int().min(0).max(999_999).nullable();

async function savedRates() {
  const sql = await db();
  const rows = await sql<{ value: string }>`
    select "value" from "app_setting" where "key" = ${RATES_KEY}`;
  return rows[0]?.value;
}

async function writeRates(rates: Rates) {
  const sql = await db();
  const value = JSON.stringify(rates);
  await sql`
    insert into "app_setting" ("key", "value") values (${RATES_KEY}, ${value})
    on conflict ("key") do update set "value" = excluded."value", "updatedAt" = now()`;
}

async function readRates() {
  const { weight } = await readOptions();
  return mergeRates(await savedRates(), weight);
}

export const getShippingRates = createServerFn({ method: "GET" })
  .middleware([adminMiddleware])
  .handler(() => readRates());

/** Saves the three rates of one weight class. */
export const saveShippingRate = createServerFn({ method: "POST" })
  .middleware([adminMiddleware])
  .validator(z.object({ weight: name.min(1), rate: z.object({ be: cents, nl: cents, eu: cents }) }))
  .handler(async ({ data }) => {
    await writeRates({ ...(await readRates()), [data.weight]: data.rate });
  });

/** Every list value with the number of comics that use it. */
export const getLists = createServerFn({ method: "GET" })
  .middleware([adminMiddleware])
  .handler(async () => {
    const sql = await db();
    const options = await readOptions();
    const comics = await sql.query<Comic>(`select ${columns} from "comic"`);
    return {
      lists: countUse(options, comics),
      rates: mergeRates(await savedRates(), options.weight),
    };
  });

const optionSchema = z.object({
  kind: z.enum(OPTION_KINDS),
  value: name.min(1),
});

const checkWeight = (kind: OptionKind, value: string) => {
  if (kind === "weight" && !/^\d{1,3}([.,]\d+)?-\d{1,3}([.,]\d+)? kg$/.test(value)) {
    throw new Error('Write a weight class like "10-20 kg".');
  }
};

export const addOption = createServerFn({ method: "POST" })
  .middleware([adminMiddleware])
  .validator(optionSchema)
  .handler(async ({ data }) => {
    checkWeight(data.kind, data.value);
    const sql = await db();
    await sql`insert into "comic_option" ("kind", "value") values (${data.kind}, ${data.value})
      on conflict do nothing`;
  });

/** Renames a value on every comic. Renaming to an existing value merges the two. */
export const renameOption = createServerFn({ method: "POST" })
  .middleware([adminMiddleware])
  .validator(optionSchema.extend({ to: name.min(1) }))
  .handler(async ({ data }) => {
    const { kind, value: from } = data;
    checkWeight(kind, data.to);
    const sql = await db();
    const same = from.toLowerCase() === data.to.toLowerCase();
    const existing = same
      ? undefined
      : (await readOptions())[kind].find((o) => o.toLowerCase() === data.to.toLowerCase());
    const to = existing ?? data.to;
    // The column name comes from a fixed list, never from the visitor.
    if (kind === "writer" || kind === "artist") {
      const column = kind === "writer" ? '"writers"' : '"artists"';
      await sql.query(
        `update "comic" set ${column} = (
           select coalesce(jsonb_agg(v order by ord), '[]') from (
             select case when lower(e.value) = lower($1) then $2::text else e.value end as v,
                    min(e.ord) as ord
             from jsonb_array_elements_text(${column}) with ordinality as e(value, ord)
             group by 1) x
         ), "updatedAt" = now()
         where exists (select 1 from jsonb_array_elements_text(${column}) w(value)
                       where lower(w.value) = lower($1))`,
        [from, to],
      );
    } else {
      await sql.query(
        `update "comic" set "${kind}" = $2, "updatedAt" = now() where lower("${kind}") = lower($1)`,
        [from, to],
      );
    }
    const rates = kind === "weight" ? await readRates() : undefined;
    if (existing) {
      await sql`delete from "comic_option" where "kind" = ${kind} and lower("value") = lower(${from})`;
    } else {
      await sql`update "comic_option" set "value" = ${to}
        where "kind" = ${kind} and lower("value") = lower(${from})`;
    }
    if (rates) {
      if (!existing) rates[to] = rates[from];
      if (from !== to) delete rates[from];
      await writeRates(rates);
    }
  });

/** Only values that no comic uses can be removed. */
export const deleteOption = createServerFn({ method: "POST" })
  .middleware([adminMiddleware])
  .validator(optionSchema)
  .handler(async ({ data }) => {
    const sql = await db();
    const comics = await sql.query<Comic>(`select ${columns} from "comic"`);
    const used = countUse(await readOptions(), comics)[data.kind].find(
      (o) => o.value === data.value,
    )?.used;
    if (used) throw new Error(`Still used by ${used} comic(s). Rename or change those first.`);
    await sql`delete from "comic_option" where "kind" = ${data.kind} and "value" = ${data.value}`;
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
