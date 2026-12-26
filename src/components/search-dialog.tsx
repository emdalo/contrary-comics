import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { search } from "@/lib/comics/catalog";
import { listCatalog } from "@/lib/comics/catalog-api";
import { formatPrice, type Comic } from "@/lib/comics/model";
import { useWishlist } from "@/lib/wishlist";
import { cn } from "@/lib/utils";

export function SearchDialog() {
  const open = useWishlist((s) => s.searchOpen);
  const setOpen = useWishlist((s) => s.setSearchOpen);
  const [q, setQ] = useState("");
  const [comics, setComics] = useState<Comic[] | null>(null);

  useEffect(() => {
    if (!open) return;
    listCatalog()
      .then(setComics)
      .catch(() => setComics([]));
  }, [open]);

  if (!open) return null;
  const results = search(comics ?? [], q);

  return (
    <div className="fixed inset-0 z-50">
      <button
        type="button"
        aria-label="Close search"
        className="absolute inset-0 bg-overlay/70"
        onClick={() => setOpen(false)}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Search"
        className="absolute inset-x-4 top-8 mx-auto max-w-xl rounded-md bg-surface p-4 shadow-[var(--shadow-border-hover)] md:p-5"
      >
        <div className="flex items-center gap-2">
          <Search className="size-5 text-muted" />
          <Input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Title, writer, artist…"
            className="border-0 bg-transparent shadow-none focus-visible:shadow-none"
          />
          <button
            type="button"
            aria-label="Close"
            onClick={() => setOpen(false)}
            className="flex size-11 items-center justify-center rounded-sm hover:bg-ink/5"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className={cn("mt-2 max-h-96 overflow-y-auto", q && "border-t border-line pt-2")}>
          {q && comics && results.length === 0 ? (
            <p className="px-2 py-6 text-sm text-muted">Nothing found for “{q}”.</p>
          ) : null}
          {results.map((c) => {
            const cover = c.media.find((m) => m.kind === "image");
            return (
              <Link
                key={c.id}
                to="/comic/$id"
                params={{ id: c.id }}
                onClick={() => setOpen(false)}
                className="flex items-center gap-3 rounded-sm px-2 py-2 hover:bg-ink/5"
              >
                <div className="size-14 shrink-0 overflow-hidden rounded-sm bg-paper">
                  {cover && <img src={cover.url} alt="" className="size-full object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{c.title}</p>
                  <p className="truncate text-sm text-muted">{c.writers.join(", ")}</p>
                </div>
                <p className="text-sm tabular-nums">{formatPrice(c.priceCents)}</p>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
