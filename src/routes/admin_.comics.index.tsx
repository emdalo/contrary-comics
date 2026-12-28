import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AdminPage } from "@/components/admin/admin-page";
import { selectClass } from "@/components/admin/fields";
import { ListingDialog } from "@/components/admin/listing-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { listComics, setStatus } from "@/lib/comics/api";
import { exportTable } from "@/lib/comics/export";
import { STATUSES, STATUS_LABELS, formatPrice, type Comic, type Status } from "@/lib/comics/model";
import { cn } from "@/lib/utils";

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
  const [listing, setListing] = useState<Comic | null>(null);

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

  async function download() {
    setError("");
    try {
      const { default: writeXlsxFile } = await import("write-excel-file/browser");
      // Always the latest saved data, and every comic, whatever the search shows.
      const [header, ...rows] = exportTable(await listComics());
      const bold = header.map((value) => ({
        value: String(value),
        type: String,
        fontWeight: "bold" as const,
      }));
      const data = [bold, ...rows.map((row) => row.map((value) => value ?? undefined))];
      await writeXlsxFile(data, {
        columns: header.map((name) => ({ width: String(name) === "Description" ? 60 : 18 })),
        stickyRowsCount: 1,
      }).toFile(`contrary-comics-export-${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch (e) {
      console.error(e);
      setError("Could not make the export.");
    }
  }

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
        These are stored in the database. Visitors see them in the Collection.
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
      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-xs text-subtle">
          {shown.length} of {comics.length}
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={download}
          disabled={!comics.length}
        >
          Export to Excel
        </Button>
      </div>
      <ul className="mt-2 divide-y divide-line rounded-md border border-line">
        {shown.map((c) => {
          const cover = c.media.find((m) => m.kind === "image");
          return (
            <li key={c.id} className="flex items-start gap-3 p-3 sm:items-center">
              <div className="h-20 w-14 shrink-0 overflow-hidden rounded-sm bg-surface">
                {cover && <img src={cover.url} alt="" className="size-full object-cover" />}
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
                <div className="min-w-0 flex-1">
                  <Link
                    to="/admin/comics/$id"
                    params={{ id: c.id }}
                    className="font-bold text-teal hover:text-forest"
                  >
                    {c.title}
                  </Link>
                  <p className="text-xs text-muted">
                    {[
                      c.format,
                      c.publisher,
                      c.condition,
                      c.issue && (/^\d/.test(c.issue) ? `#${c.issue}` : c.issue),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div className="flex shrink-0 items-center justify-between gap-4">
                  <span className="text-sm tabular-nums sm:w-20 sm:text-right">
                    {formatPrice(c.priceCents)}
                  </span>
                  <select
                    aria-label={`Status of ${c.title}`}
                    className={cn(selectClass, "h-9 w-32")}
                    value={c.status}
                    onChange={(e) => change(c.id, e.target.value as Status)}
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                  <Button asChild variant="outline" size="sm">
                    <Link
                      to="/admin/comics/$id"
                      params={{ id: c.id }}
                      aria-label={`Edit ${c.title}`}
                    >
                      Edit
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label={`Listing for ${c.title}`}
                    onClick={() => setListing(c)}
                  >
                    Listing
                  </Button>
                </div>
              </div>
            </li>
          );
        })}
        {!shown.length && <li className="p-4 text-sm text-muted">No comics here yet.</li>}
      </ul>
      {listing && (
        <ListingDialog
          comic={listing}
          onClose={() => setListing(null)}
          onWeight={(weight) => {
            setListing({ ...listing, weight });
            setComics((all) => all!.map((c) => (c.id === listing.id ? { ...c, weight } : c)));
          }}
        />
      )}
    </>
  );
}
