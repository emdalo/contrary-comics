/** Turns spreadsheet rows into comics. Pure functions, tested with `node --test`. */
import {
  EMPTY_COMIC,
  SALE_SITES,
  STATUSES,
  WEIGHTS,
  isWebUrl,
  mediaKind,
  publicLink,
  textToHtml,
  escapeHtml,
  type ComicInput,
  type SaleLinks,
  type Status,
} from "./model.ts";

export const COLUMNS = [
  "Title",
  "Series",
  "Issue",
  "Year",
  "ISBN",
  "Format",
  "Publisher",
  "Writer",
  "Artist",
  "Condition",
  "Price EUR",
  "Status",
  "Pages",
  "Weight",
  "Tags",
  "Description",
  "Photo/Video links",
  "Vinted",
  "2dehands",
  "Marktplaats",
  "eBay",
] as const;
type Column = (typeof COLUMNS)[number];

export type ImportRow = {
  line: number;
  comic: ComicInput;
  errors: string[];
  /** Photo file names (or shared name starts) still to be matched with chosen files. */
  photos: string[];
};
export type ImportResult = { rows: ImportRow[]; missingTitle: boolean; unknownColumns: string[] };

/** "12,50", "€ 1.250,00", "12.5" or 12.5 to cents. */
export function parsePrice(value: unknown): number | null | undefined {
  if (typeof value === "number") return value >= 0 ? Math.round(value * 100) : undefined;
  let text = String(value ?? "").replace(/€|EUR|\s/gi, "");
  if (!text) return null;
  if (text.includes(",")) text = text.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(\.\d{3})+$/.test(text)) text = text.replace(/\./g, "");
  return /^\d+(\.\d+)?$/.test(text) ? Math.round(Number(text) * 100) : undefined;
}

/** "1989" or a range such as "1988-1990". */
export function parseYear(value: unknown): string | undefined {
  const text = String(value ?? "")
    .trim()
    .replace(/\s*[-–—]\s*/g, "-");
  return !text || /^\d{4}(-\d{4})?$/.test(text) ? text : undefined;
}

function parseWhole(value: unknown): number | null | undefined {
  const text = String(value ?? "").trim();
  if (!text) return null;
  return /^\d{1,5}$/.test(text) ? Number(text) : undefined;
}

/**
 * A known weight class, a plain number of kilos that falls in one, or a new
 * class written as a range ("10-20 kg"), which is then added to the list.
 */
export function parseWeight(
  value: unknown,
  weights: readonly string[] = WEIGHTS,
): string | undefined {
  const bare = (w: string) =>
    w.toLowerCase().replace(/[–—]/g, "-").replace(/kg|\s/g, "").replace(/,/g, ".");
  const text = bare(String(value ?? ""));
  if (!text) return "";
  const match = weights.find((w) => bare(w) === text);
  if (match) return match;
  if (/^\d{1,3}(\.\d+)?-\d{1,3}(\.\d+)?$/.test(text)) return `${text} kg`;
  const kilos = Number(text);
  if (!(kilos > 0)) return undefined;
  const upper = (w: string) => Number(bare(w).split("-")[1]);
  return [...weights].sort((a, b) => upper(a) - upper(b)).find((w) => kilos <= upper(w));
}

/** Several names, tags or links in one cell are separated by ";" or a line break. */
export function splitList(value: unknown): string[] {
  return String(value ?? "")
    .split(/[;\n]/)
    .map((part) => part.trim())
    .filter(Boolean);
}

/** `table[0]` is the header row. */
export function parseTable(table: unknown[][], weights?: readonly string[]): ImportResult {
  const header = (table[0] ?? []).map((h) => String(h ?? "").trim());
  const index = new Map<Column, number>();
  const unknownColumns: string[] = [];
  header.forEach((name, i) => {
    const column = COLUMNS.find((c) => c.toLowerCase() === name.toLowerCase());
    if (column) index.set(column, i);
    else if (name) unknownColumns.push(name);
  });

  const rows: ImportRow[] = [];
  if (!index.has("Title")) return { rows, missingTitle: true, unknownColumns };

  table.slice(1).forEach((cells, i) => {
    if (!cells.some((c) => String(c ?? "").trim())) return;
    const get = (column: Column) => {
      const at = index.get(column);
      return at === undefined ? "" : (cells[at] ?? "");
    };
    const text = (column: Column) => String(get(column)).trim();
    const errors: string[] = [];
    const check = <T>(result: T | undefined, column: Column, fallback: T): T => {
      if (result !== undefined) return result;
      errors.push(`${column}: cannot read "${text(column)}"`);
      return fallback;
    };

    const title = text("Title");
    if (!title) errors.push("Title is empty");

    const statusText = text("Status").toLowerCase() || "available";
    const status = STATUSES.find((s) => s === statusText);

    // Each entry is a web link, or the name of a photo file chosen with the spreadsheet.
    const links: string[] = [];
    const photos: string[] = [];
    for (const entry of splitList(get("Photo/Video links"))) {
      if (isWebUrl(entry)) links.push(entry);
      // "javascript:" and friends. A single letter before ":" is a Windows drive.
      else if (/^[a-z][a-z0-9+.-]+:/i.test(entry)) errors.push(`Not a web link: "${entry}"`);
      else photos.push(entry.replace(/^.*[\\/]/, "").replace(/^"|"$/g, ""));
    }

    const saleLinks: SaleLinks = {};
    for (const site of SALE_SITES) {
      const url = publicLink(text(site.label));
      if (!url) continue;
      if (isWebUrl(url)) saleLinks[site.id] = url;
      else errors.push(`${site.label}: not a web link "${url}"`);
    }

    rows.push({
      line: i + 2,
      errors,
      photos,
      comic: {
        ...EMPTY_COMIC,
        title,
        titleHtml: escapeHtml(title),
        series: text("Series"),
        issue: text("Issue"),
        year: check(parseYear(get("Year")), "Year", ""),
        isbn: text("ISBN"),
        format: text("Format"),
        publisher: text("Publisher"),
        writers: splitList(get("Writer")),
        artists: splitList(get("Artist")),
        condition: text("Condition"),
        status: check<Status>(status, "Status", "available"),
        priceCents: check(parsePrice(get("Price EUR")), "Price EUR", null),
        pages: check(parseWhole(get("Pages")), "Pages", null),
        weight: check(parseWeight(get("Weight"), weights), "Weight", ""),
        tags: splitList(get("Tags")),
        descriptionHtml: textToHtml(text("Description")),
        media: links.map((url) => ({ url, kind: mediaKind(url) })),
        saleLinks,
      },
    });
  });
  return { rows, missingTitle: false, unknownColumns };
}

/** Belgian Excel writes CSV with ";" and often not in UTF-8. */
export function decodeCsv(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

export function guessDelimiter(csv: string): string {
  const firstLine = csv.split(/\r?\n/, 1)[0];
  const count = (d: string) => firstLine.split(d).length - 1;
  return [";", ",", "\t"].sort((a, b) => count(b) - count(a))[0];
}

/** What a row can still add to a comic that is already saved. */
export function additionsFor(
  row: ImportRow,
  saved: Pick<ComicInput, "media" | "saleLinks">,
): { photos: boolean; links: string[] } {
  return {
    // Photos only go to a comic that has none, so a second import cannot double them.
    photos: !saved.media.length && (row.photos.length > 0 || row.comic.media.length > 0),
    links: SALE_SITES.filter((site) => {
      const url = row.comic.saleLinks[site.id];
      return url && url !== saved.saleLinks[site.id];
    }).map((site) => site.label),
  };
}
