/** Shared between browser and server. No imports, so `node --test` can load it. */

export const STATUSES = ["available", "reserved", "sold"] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_LABELS: Record<Status, string> = {
  available: "Available",
  reserved: "Reserved",
  sold: "Sold",
};

/** Photos are shrunk before upload; this applies to what is actually sent. */
export const MAX_UPLOAD_MB = 50;

export const WEIGHTS = ["0-1 kg", "1-2 kg", "2-5 kg", "5-10 kg"] as const;

export type OptionKind = "format" | "publisher" | "condition" | "writer" | "artist" | "weight";
export type Options = Record<OptionKind, string[]>;

export type Media = { url: string; kind: "image" | "video" | "link" };

/** Other places where the same copy can be bought. */
export const SALE_SITES = [
  { id: "vinted", label: "Vinted" },
  { id: "2dehands", label: "2dehands" },
  { id: "marktplaats", label: "Marktplaats" },
  { id: "ebay", label: "eBay" },
] as const;
export type SaleLinks = Partial<Record<(typeof SALE_SITES)[number]["id"], string>>;

/**
 * 2dehands and Marktplaats show sellers a "seller/view" address that asks visitors
 * to log in. Turn it into the public short link of the same listing.
 */
export function publicLink(url: string): string {
  return url.replace(
    /^https?:\/\/(?:www\.)?(2dehands\.be|marktplaats\.nl)\/seller\/view\/(m\d+).*$/i,
    "https://link.$1/$2",
  );
}

export type ComicInput = {
  title: string;
  titleHtml: string;
  series: string;
  issue: string;
  /** One year, or a range for a set: "1988-1990". */
  year: string;
  /** Only books carry one; single issues usually do not. */
  isbn: string;
  format: string;
  publisher: string;
  writers: string[];
  artists: string[];
  condition: string;
  status: Status;
  priceCents: number | null;
  pages: number | null;
  weight: string;
  tags: string[];
  descriptionHtml: string;
  media: Media[];
  saleLinks: SaleLinks;
};

export type Comic = ComicInput & { id: string; createdAt: string };

export const EMPTY_COMIC: ComicInput = {
  title: "",
  titleHtml: "",
  series: "",
  issue: "",
  year: "",
  isbn: "",
  format: "",
  publisher: "",
  writers: [],
  artists: [],
  condition: "",
  status: "available",
  priceCents: null,
  pages: null,
  weight: "",
  tags: [],
  descriptionHtml: "",
  media: [],
  saleLinks: {},
};

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Plain text (from CSV/Excel) to paragraphs. */
export function textToHtml(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join("");
}

export function mediaKind(url: string): Media["kind"] {
  const path = url.split(/[?#]/)[0].toLowerCase();
  if (/\.(jpe?g|png|webp|gif|avif)$/.test(path)) return "image";
  if (/\.(mp4|webm|mov|m4v)$/.test(path)) return "video";
  return "link";
}

export function isWebUrl(url: string): boolean {
  try {
    const { protocol } = new URL(url);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

export function formatPrice(cents: number | null): string {
  if (cents == null) return "—";
  return new Intl.NumberFormat("en-BE", { style: "currency", currency: "EUR" }).format(cents / 100);
}
