import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AdminPage } from "@/components/admin/admin-page";
import { selectClass } from "@/components/admin/fields";
import { Input } from "@/components/ui/input";
import { listComics, setStatus } from "@/lib/comics/api";
import { STATUSES, STATUS_LABELS, formatPrice, type Comic, type Status } from "@/lib/comics/model";

export const Route = createFileRoute("/admin_/comics/")({ component: ComicsPage });

function ComicsPage() {
  return (
    <AdminPage title="Comics">
      <ComicList />
    </AdminPage>
  );
}

function ComicList() {
  const [comics, setComics] = useState<Comic[] | null>(null);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    listComics()
      .then(setComics)
      .catch(() => setError("Could not load the comics."));
  }, []);

  if (error && !comics) return <p className="mt-6 text-danger">{error}</p>;
  if (!comics) return <p className="mt-6 text-muted">Loading…</p>;

  const needle = search.trim().toLowerCase();
  const shown = comics.filter(
    (c) =>
      (!filter || c.status === filter) &&
      [c.title, c.series, c.publisher, ...c.writers, ...c.artists, ...c.tags]
        .join(" ")
        .toLowerCase()
        .includes(needle),
  );

  async function change(id: string, status: Status) {
    setError("");
    try {
      await setStatus({ data: { id, status } });
      setComics((all) => all!.map((c) => (c.id === id ? { ...c, status } : c)));
    } catch {
      setError("Could not change the status.");
    }
  }

  return (
    <>
      <p className="mt-3 text-sm text-muted">
        These are stored in the database. The public shop still shows the demo titles.
      </p>
      <div className="mt-4 flex gap-3">
        <Input
          aria-label="Search comics"
          placeholder="Search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          aria-label="Filter by status"
          className={`${selectClass} max-w-40`}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">All</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </select>
      </div>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}
      <p className="mt-4 text-xs text-subtle">
        {shown.length} of {comics.length}
      </p>
      <ul className="mt-2 divide-y divide-line rounded-md border border-line">
        {shown.map((c) => {
          const cover = c.media.find((m) => m.kind === "image");
          return (
            <li key={c.id} className="flex items-center gap-3 p-3">
              <div className="h-16 w-12 shrink-0 overflow-hidden rounded-sm bg-surface">
                {cover && <img src={cover.url} alt="" className="size-full object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <Link
                  to="/admin/comics/$id"
                  params={{ id: c.id }}
                  className="font-bold text-teal hover:text-forest"
                >
                  {c.title}
                </Link>
                <p className="truncate text-xs text-muted">
                  {[c.format, c.publisher, c.condition, c.issue && `#${c.issue}`]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <span className="text-sm tabular-nums">{formatPrice(c.priceCents)}</span>
              <select
                aria-label={`Status of ${c.title}`}
                className={`${selectClass} h-9 w-32`}
                value={c.status}
                onChange={(e) => change(c.id, e.target.value as Status)}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </option>
                ))}
              </select>
            </li>
          );
        })}
        {!shown.length && <li className="p-4 text-sm text-muted">No comics here yet.</li>}
      </ul>
    </>
  );
}
