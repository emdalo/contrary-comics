/** Text for a listing on a sales site. Pure functions, tested with `node --test`. */
import { htmlToText } from "./export.ts";
import { WEIGHTS } from "./model.ts";

/** Marktplaats and 2dehands cut titles off here; eBay and Vinted allow more. */
export const TITLE_MAX = 60;

/** The title, cut at a word so that it fits. */
export function shortTitle(title: string, max = TITLE_MAX): string {
  const text = title.trim().replace(/\s+/g, " ");
  if (text.length <= max) return text;
  const cut = text.slice(0, max + 1);
  const space = cut.lastIndexOf(" ");
  return (space > 0 ? cut.slice(0, space) : text.slice(0, max)).replace(/[\s\-–—:,;(&]+$/, "");
}

/** The description as plain text, with an empty line between paragraphs. */
export function listingDescription(html: string): string {
  return htmlToText(html.replace(/<\/(p|ul|ol)>/gi, "$&\u0000"))
    .split("\u0000")
    .map((part) => part.trim())
    .filter(Boolean)
    .join("\n\n");
}

export const SHIPPING_ZONES = [
  { id: "be", label: "Belgium" },
  { id: "nl", label: "Netherlands" },
  { id: "eu", label: "Rest of EU" },
] as const;
type Zone = (typeof SHIPPING_ZONES)[number]["id"];
export type Rate = Record<Zone, number | null>;
export type Rates = Record<string, Rate>;

/**
 * bpost, parcel with track & trace, label made online, in cents.
 * Belgium and the Netherlands to a pickup point, the rest of the EU to an address.
 * Read from bpost.be on 27 December 2026; change them on the listing screen.
 */
export const DEFAULT_RATES: Rates = {
  "0-1 kg": { be: 560, nl: 1175, eu: 3460 },
  "1-2 kg": { be: 560, nl: 1175, eu: 3460 },
  "2-5 kg": { be: 580, nl: 1650, eu: 3460 },
  "5-10 kg": { be: 620, nl: 1650, eu: 5270 },
};

/** Saved rates (JSON) over the built-in ones. Anything unreadable is ignored. */
export function mergeRates(saved: string | null | undefined): Rates {
  let own: Partial<Rates> = {};
  try {
    own = (JSON.parse(saved || "{}") ?? {}) as Partial<Rates>;
  } catch {
    // A damaged setting must not break the listing screen.
  }
  return Object.fromEntries(WEIGHTS.map((w) => [w, { ...DEFAULT_RATES[w], ...own[w] }]));
}

/** 1175 becomes "11,75" and 3900 becomes "39", as typed on a Dutch-language site. */
export function amount(cents: number | null): string {
  if (cents == null) return "";
  return cents % 100 ? (cents / 100).toFixed(2).replace(".", ",") : String(cents / 100);
}

/** "11,75" or "11.75" to cents; null when empty, undefined when not an amount. */
export function parseAmount(text: string): number | null | undefined {
  const clean = text.replace(/[€\s]/g, "");
  if (!clean) return null;
  if (!/^\d{1,4}([.,]\d{1,2})?$/.test(clean)) return undefined;
  return Math.round(Number(clean.replace(",", ".")) * 100);
}
