/** Turns saved comics back into spreadsheet rows. Pure functions, tested with `node --test`. */
import { COLUMNS } from "./import.ts";
import { SALE_SITES, type Comic } from "./model.ts";

/** Readable text for one cell; bold, italic and colours are lost. */
export function htmlToText(html: string): string {
  return html
    .replace(/<li>/gi, "- ")
    .replace(/<br\s*\/?>|<\/(p|li|ul|ol)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

/**
 * The same columns as the bulk import, so the file can be chosen there again.
 * The first row is the header. Everything is text, except numbers: Excel would
 * otherwise read an issue such as "1-7" as a date.
 */
export function exportTable(comics: Comic[]): (string | number | null)[][] {
  const rows = comics.map((c) => [
    c.title,
    c.series,
    c.issue,
    c.year,
    c.isbn,
    c.format,
    c.publisher,
    c.writers.join("; "),
    c.artists.join("; "),
    c.condition,
    c.priceCents === null ? null : c.priceCents / 100,
    c.status,
    c.pages,
    c.weight,
    c.tags.join("; "),
    htmlToText(c.descriptionHtml),
    c.media.map((m) => m.url).join("; "),
    ...SALE_SITES.map((site) => c.saleLinks[site.id] ?? ""),
  ]);
  return [[...COLUMNS], ...rows];
}
