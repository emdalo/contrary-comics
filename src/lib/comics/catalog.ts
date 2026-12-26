/** Browsing the collection: by format, publisher, title, writer or artist. Pure, tested. */
import type { Comic } from "./model.ts";

export const BROWSE = ["format", "publisher", "title", "writer", "artist"] as const;
export type Browse = (typeof BROWSE)[number];

export const LETTERS = ["#", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

export function letterOf(text: string): string {
  const first = text.trim().normalize("NFD").charAt(0).toUpperCase();
  return /[A-Z]/.test(first) ? first : "#";
}

/** "The Sandman" is filed under S. */
export const titleKey = (title: string) => title.replace(/^(the|a|an)\s+/i, "");

/** Writers and artists are filed by surname: "Barry Windsor-Smith" under W. */
export function surname(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => !/^(jr|sr|ii|iii|iv)\.?$/i.test(p));
  return parts.at(-1) ?? name;
}

const people = (comic: Comic, by: "writer" | "artist") =>
  (by === "writer" ? comic.writers : comic.artists).filter((n) => n.toLowerCase() !== "various");

export type Entry = { name: string; count: number; letter: string };

/** The values that can be chosen for one way of browsing, with the number of comics for each. */
export function entries(comics: Comic[], by: Exclude<Browse, "title">): Entry[] {
  const found = new Map<string, Entry>();
  const person = by === "writer" || by === "artist";
  for (const comic of comics) {
    const names = person ? people(comic, by) : [comic[by]].filter(Boolean);
    for (const name of new Set(names)) {
      const entry = found.get(name.toLowerCase()) ?? {
        name,
        count: 0,
        letter: letterOf(person ? surname(name) : name),
      };
      entry.count += 1;
      found.set(name.toLowerCase(), entry);
    }
  }
  const key = (e: Entry) => (person ? `${surname(e.name)} ${e.name}` : e.name);
  return [...found.values()].sort((a, b) => key(a).localeCompare(key(b)));
}

export type Choice = { by?: Browse; letter?: string; value?: string };

export function browse(comics: Comic[], { by, letter, value }: Choice): Comic[] {
  if (!by) return comics;
  if (by === "title") {
    return letter ? comics.filter((c) => letterOf(titleKey(c.title)) === letter) : comics;
  }
  const same = (a: string) => a.toLowerCase() === value?.toLowerCase();
  if (by === "format" || by === "publisher") {
    return value ? comics.filter((c) => same(c[by])) : comics;
  }
  if (value) return comics.filter((c) => people(c, by).some(same));
  if (letter) {
    return comics.filter((c) => people(c, by).some((n) => letterOf(surname(n)) === letter));
  }
  return comics;
}

export const SORTS = {
  new: "Newest",
  title: "Title A–Z",
  "price-asc": "Price, low–high",
  "price-desc": "Price, high–low",
} as const;
export type Sort = keyof typeof SORTS;

/** `comics` arrive newest first. Sold copies always go to the end. */
export function sortComics(comics: Comic[], sort: Sort): Comic[] {
  const sorted = [...comics].sort((a, b) => {
    if (sort === "title") return titleKey(a.title).localeCompare(titleKey(b.title));
    if (sort === "price-asc") return (a.priceCents ?? Infinity) - (b.priceCents ?? Infinity);
    if (sort === "price-desc") return (b.priceCents ?? -1) - (a.priceCents ?? -1);
    return 0;
  });
  return sorted.sort((a, b) => Number(a.status === "sold") - Number(b.status === "sold"));
}

export function search(comics: Comic[], query: string): Comic[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return comics.filter((c) => {
    const text = [c.title, c.series, c.publisher, ...c.writers, ...c.artists, ...c.tags]
      .join(" ")
      .toLowerCase();
    return words.every((w) => text.includes(w));
  });
}
