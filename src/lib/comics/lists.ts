/** How often each list value is used. Pure, tested with `node --test`. */
import type { Comic, OptionKind, Options } from "./model.ts";

export const OPTION_KINDS = [
  "weight",
  "format",
  "publisher",
  "condition",
  "writer",
  "artist",
] as const satisfies readonly OptionKind[];

export type Lists = Record<OptionKind, { value: string; used: number }[]>;

type Used = Pick<Comic, "format" | "publisher" | "condition" | "weight" | "writers" | "artists">;

export function countUse(options: Options, comics: Used[]): Lists {
  const of = (kind: OptionKind, c: Used): string[] => {
    if (kind === "writer") return c.writers;
    if (kind === "artist") return c.artists;
    return [c[kind]];
  };
  return Object.fromEntries(
    OPTION_KINDS.map((kind) => [
      kind,
      options[kind].map((value) => {
        const wanted = value.toLowerCase();
        const used = comics.filter((c) => of(kind, c).some((v) => v.toLowerCase() === wanted));
        return { value, used: used.length };
      }),
    ]),
  ) as Lists;
}
