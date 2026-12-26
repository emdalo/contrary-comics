import { createFileRoute } from "@tanstack/react-router";
import { ComicGrid } from "@/components/comic-card";
import { SiteShell } from "@/components/site-shell";
import {
  BROWSE,
  LETTERS,
  SORTS,
  browse,
  entries,
  letterOf,
  sortComics,
  titleKey,
  type Browse,
  type Sort,
} from "@/lib/comics/catalog";
import { listCatalog } from "@/lib/comics/catalog-api";
import { cn } from "@/lib/utils";

type ShopSearch = { by?: Browse; letter?: string; value?: string; sort?: Sort };

const text = (v: unknown) => (typeof v === "string" && v ? v : undefined);

export const Route = createFileRoute("/winkel")({
  validateSearch: (search: Record<string, unknown>): ShopSearch => ({
    by: BROWSE.find((b) => b === search.by),
    letter: LETTERS.find((l) => l === search.letter),
    value: text(search.value),
    sort: typeof search.sort === "string" && search.sort in SORTS ? (search.sort as Sort) : undefined,
  }),
  loader: () => listCatalog(),
  staleTime: 30_000,
  component: ShopPage,
});

const LABELS: Record<Browse, string> = {
  format: "Format",
  publisher: "Publisher",
  title: "Title",
  writer: "Writer",
  artist: "Artist",
};

function ShopPage() {
  const comics = Route.useLoaderData();
  const { by, letter, value, sort = "new" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const go = (next: ShopSearch) => {
    const s = next.sort ?? sort;
    navigate({
      search: { ...next, sort: s === "new" ? undefined : s },
      replace: true,
      resetScroll: false,
    });
  };

  const listed = sortComics(browse(comics, { by, letter, value }), sort);
  const all = by && by !== "title" ? entries(comics, by) : [];
  const az = by === "title" || by === "writer" || by === "artist";
  const used = new Set(
    by === "title" ? comics.map((c) => letterOf(titleKey(c.title))) : all.map((e) => e.letter),
  );
  const names = az && letter ? all.filter((e) => e.letter === letter) : all;

  return (
    <SiteShell>
      <main className="mx-auto max-w-6xl px-4 py-10 md:px-6 md:py-16">
        <p className="text-xs font-bold uppercase tracking-widest text-teal">Shop</p>
        <h1 className="mt-2 font-display text-4xl font-extrabold md:text-5xl">The Collection</h1>

        <nav aria-label="Browse by" className="mt-8 flex flex-wrap gap-2">
          <Chip active={!by} onClick={() => go({})}>
            All
          </Chip>
          {BROWSE.map((b) => (
            <Chip key={b} active={by === b} onClick={() => go({ by: b })}>
              {LABELS[b]}
            </Chip>
          ))}
        </nav>

        {az && (
          <nav aria-label="Letters" className="mt-4 flex flex-wrap gap-1">
            {LETTERS.map((l) => (
              <button
                key={l}
                type="button"
                disabled={!used.has(l)}
                aria-pressed={letter === l}
                onClick={() => go({ by, letter: letter === l ? undefined : l })}
                className={cn(
                  "h-9 w-8 rounded-sm text-sm font-bold disabled:text-subtle disabled:opacity-40",
                  letter === l ? "bg-forest text-forest-fg" : "text-teal enabled:hover:bg-surface",
                )}
              >
                {l}
              </button>
            ))}
          </nav>
        )}

        {by && by !== "title" && (
          <div className="mt-3 flex max-h-40 flex-wrap gap-2 overflow-y-auto">
            {names.map((e) => {
              const active = value?.toLowerCase() === e.name.toLowerCase();
              return (
                <Chip
                  key={e.name}
                  active={active}
                  onClick={() => go({ by, letter, value: active ? undefined : e.name })}
                >
                  {`${e.name} (${e.count})`}
                </Chip>
              );
            })}
          </div>
        )}

        <div className="mt-6 flex items-center justify-between gap-4">
          <p className="text-sm text-muted">{listed.length} {listed.length === 1 ? "title" : "titles"}</p>
          <label className="flex items-center gap-2 text-sm text-muted">
            Sort
            <select
              value={sort}
              onChange={(e) => go({ by, letter, value, sort: e.target.value as Sort })}
              className="h-11 rounded-md border border-line bg-surface px-3 text-sm text-ink"
            >
              {Object.entries(SORTS).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-6">
          {listed.length ? (
            <ComicGrid comics={listed} />
          ) : (
            <p className="text-muted">
              {comics.length ? "Nothing here." : "New titles are on their way."}
            </p>
          )}
        </div>
      </main>
    </SiteShell>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "min-h-10 rounded-sm px-4 text-sm font-bold transition-colors duration-150",
        active ? "bg-forest text-forest-fg" : "bg-surface text-teal",
      )}
    >
      {children}
    </button>
  );
}
