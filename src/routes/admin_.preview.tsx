import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AdminPage } from "@/components/admin/admin-page";
import { Button } from "@/components/ui/button";
import { listComics } from "@/lib/comics/api";
import { STATUS_LABELS, formatPrice, type Comic } from "@/lib/comics/model";

/** How the comics would look to a buyer. Admin only; the public shop is not touched. */
export const Route = createFileRoute("/admin_/preview")({
  validateSearch: (search: Record<string, unknown>): { id?: string } => ({
    id: typeof search.id === "string" ? search.id : undefined,
  }),
  component: () => (
    <AdminPage title="Shop preview">
      <Preview />
    </AdminPage>
  ),
});

function Preview() {
  const { id } = Route.useSearch();
  const [comics, setComics] = useState<Comic[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    listComics()
      .then(setComics)
      .catch(() => setError("Could not load the comics."));
  }, []);

  if (error) return <p className="mt-6 text-danger">{error}</p>;
  if (!comics) return <p className="mt-6 text-muted">Loading…</p>;
  const open = comics.find((c) => c.id === id);
  if (open) return <Detail key={open.id} comic={open} />;

  return (
    <>
      <p className="mt-3 text-sm text-muted">
        Only you see this. The public shop still shows the demo titles.
      </p>
      <ul className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        {comics.map((c) => {
          const cover = c.media.find((m) => m.kind === "image");
          return (
            <li key={c.id}>
              <Link to="/admin/preview" search={{ id: c.id }} className="group block">
                <div className="flex aspect-portrait items-center justify-center overflow-hidden rounded-md bg-surface">
                  {cover ? (
                    <img src={cover.url} alt="" className="size-full object-contain" />
                  ) : (
                    <span className="text-xs text-subtle">No photo yet</span>
                  )}
                </div>
                <p className="mt-2 line-clamp-3 text-sm font-bold group-hover:text-teal">{c.title}</p>
                <p className="mt-1 text-sm tabular-nums text-forest">{formatPrice(c.priceCents)}</p>
                <p className="text-xs text-muted">
                  {[c.condition, c.status !== "available" && STATUS_LABELS[c.status]]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Detail({ comic }: { comic: Comic }) {
  const [at, setAt] = useState(0);
  const current = comic.media[at];
  const facts = [
    ["Format", comic.format],
    ["Publisher", comic.publisher],
    ["Writer", comic.writers.join(", ")],
    ["Artist", comic.artists.join(", ")],
    ["Issues", comic.issue],
    ["Year", comic.year],
    ["Pages", comic.pages],
    ["Condition", comic.condition],
  ].filter(([, value]) => value);
  const subject = encodeURIComponent(`Reserve: ${comic.title}`);

  return (
    <>
      <Link to="/admin/preview" search={{}} className="mt-3 inline-block text-sm text-teal">
        ← All comics
      </Link>
      <div className="mt-4 grid gap-8 md:grid-cols-2">
        <div>
          <div className="flex aspect-portrait items-center justify-center overflow-hidden rounded-md bg-surface">
            {current?.kind === "image" && (
              <img src={current.url} alt="" className="size-full object-contain" />
            )}
            {current?.kind === "video" && <video src={current.url} controls className="w-full" />}
            {current?.kind === "link" && (
              <a href={current.url} target="_blank" rel="noreferrer" className="text-teal underline">
                Watch or view
              </a>
            )}
            {!current && <span className="text-sm text-subtle">No photo yet</span>}
          </div>
          {comic.media.length > 1 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {comic.media.map((m, i) => (
                <button
                  key={`${m.url}-${i}`}
                  type="button"
                  aria-label={`Show item ${i + 1}`}
                  onClick={() => setAt(i)}
                  className={`size-16 overflow-hidden rounded-sm border bg-surface text-xs ${
                    i === at ? "border-teal" : "border-line"
                  }`}
                >
                  {m.kind === "image" ? (
                    <img src={m.url} alt="" className="size-full object-cover" />
                  ) : (
                    m.kind
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
        <div>
          {/* titleHtml and descriptionHtml are sanitised on the server when saved. */}
          <h2
            className="rich-text font-display text-2xl font-extrabold"
            dangerouslySetInnerHTML={{ __html: comic.titleHtml || comic.title }}
          />
          <p className="mt-3 font-display text-3xl font-extrabold text-forest">
            {formatPrice(comic.priceCents)}
          </p>
          <p className="text-sm text-muted">{STATUS_LABELS[comic.status]}</p>
          <Button className="mt-4" asChild>
            <a href={`mailto:emda.sell@gmail.com?subject=${subject}`}>Reserve by email</a>
          </Button>
          <div
            className="rich-text mt-6 space-y-3 text-sm leading-relaxed text-muted"
            dangerouslySetInnerHTML={{ __html: comic.descriptionHtml }}
          />
          <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-t border-line pt-4 text-sm">
            {facts.map(([label, value]) => (
              <div key={String(label)} className="contents">
                <dt className="text-subtle">{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </>
  );
}
