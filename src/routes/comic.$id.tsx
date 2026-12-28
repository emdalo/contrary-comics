import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Heart } from "lucide-react";
import { useState } from "react";
import { NotFound } from "@/components/not-found";
import { SiteShell } from "@/components/site-shell";
import { Button } from "@/components/ui/button";
import { getCatalogComic } from "@/lib/comics/catalog-api";
import { SALE_SITES, STATUS_LABELS, formatPrice, type Comic } from "@/lib/comics/model";
import { useWishlist } from "@/lib/wishlist";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/comic/$id")({
  loader: async ({ params }) => {
    const comic = await getCatalogComic({ data: { id: params.id } });
    if (!comic) throw notFound();
    return comic;
  },
  head: ({ loaderData }) => ({
    meta: loaderData ? [{ title: `${loaderData.title} — Contrary Comics` }] : [],
  }),
  component: ComicPage,
  notFoundComponent: NotFound,
});

function ComicPage() {
  const comic = Route.useLoaderData();
  return (
    <SiteShell>
      <main className="mx-auto max-w-6xl px-4 py-8 md:px-6 md:py-14">
        <Link to="/winkel" className="text-sm font-bold text-teal hover:text-forest">
          ← The Collection
        </Link>
        <Detail key={comic.id} comic={comic} />
      </main>
    </SiteShell>
  );
}

function Detail({ comic }: { comic: Comic }) {
  const [at, setAt] = useState(0);
  const wish = useWishlist((s) => s.wishlist.includes(comic.id));
  const toggleWish = useWishlist((s) => s.toggleWish);
  const current = comic.media[at];
  // The site cannot know whether the mail was sent, only that the button was used.
  const [mailedFor, setMailedFor] = useState<string | null>(null);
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
  const elsewhere = SALE_SITES.filter((site) => comic.saleLinks[site.id]);

  return (
    <div className="mt-4 grid gap-8 md:grid-cols-2">
      <div>
        <div className="flex aspect-portrait items-center justify-center overflow-hidden rounded-md bg-surface">
          {current?.kind === "image" && (
            <img src={current.url} alt={comic.title} className="size-full object-contain" />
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
                className={cn(
                  "size-16 overflow-hidden rounded-sm border bg-surface text-xs",
                  i === at ? "border-teal" : "border-line",
                )}
              >
                {m.kind === "image" ? (
                  <img src={m.url} alt="" loading="lazy" className="size-full object-cover" />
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
        <h1
          className="rich-text font-display text-2xl font-extrabold md:text-3xl"
          dangerouslySetInnerHTML={{ __html: comic.titleHtml || comic.title }}
        />
        <p className="mt-3 font-display text-3xl font-extrabold text-forest">
          {formatPrice(comic.priceCents)}
        </p>
        <p className="text-sm text-muted">{STATUS_LABELS[comic.status]}</p>

        {comic.status === "available" && (
          <div className="mt-4 flex flex-wrap gap-2">
            <Button asChild>
              <a
                href={`mailto:emda.sell@gmail.com?subject=${subject}`}
                data-umami-event="reserve-click"
                onClick={() => setMailedFor(comic.id)}
                data-umami-event-comic={comic.title}
              >
                Reserve by email
              </a>
            </Button>
            {elsewhere.map((site) => (
              <Button key={site.id} variant="outline" asChild>
                <a
                  href={comic.saleLinks[site.id]}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-umami-event="buy-click"
                  data-umami-event-shop={site.id}
                  data-umami-event-comic={comic.title}
                >
                  Buy on {site.label}
                </a>
              </Button>
            ))}
          </div>
        )}
        {comic.status === "available" && mailedFor === comic.id && (
          <div role="status" className="mt-3 rounded-md border border-line bg-surface p-4 text-sm">
            <p className="text-ink">
              Your mail app should open with a message to us. Send it and we will reply about
              payment and shipping.
            </p>
            <p className="mt-2 text-muted">No mail app? Write to emda.sell@gmail.com.</p>
            <Link to="/winkel" className="mt-3 inline-block font-bold text-teal hover:text-forest">
              ← Back to the collection
            </Link>
          </div>
        )}
        <button
          type="button"
          onClick={() => toggleWish(comic.id)}
          className="mt-3 inline-flex h-11 items-center gap-2 text-sm text-muted hover:text-teal"
        >
          <Heart className={cn("size-4", wish && "fill-forest text-forest")} />
          {wish ? "On your wishlist" : "Save to wishlist"}
        </button>

        <div
          className="rich-text mt-4 space-y-3 text-sm leading-relaxed text-muted"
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
  );
}
