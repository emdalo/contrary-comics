import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { SiteShell } from "@/components/site-shell";
import { ComicGrid } from "@/components/comic-card";
import { Button } from "@/components/ui/button";
import { BROWSE } from "@/lib/comics/catalog";
import { listCatalog } from "@/lib/comics/catalog-api";

export const Route = createFileRoute("/")({ loader: () => listCatalog(), component: Home });

function Home() {
  const newest = Route.useLoaderData()
    .filter((c) => c.status === "available")
    .slice(0, 4);

  return (
    <SiteShell>
      <section className="relative min-h-[78vh] overflow-hidden bg-overlay md:min-h-[88vh]">
        <img
          src="/images/hero.jpg"
          alt="Contrary Comics shop at night, neon magenta and teal."
          className="absolute inset-x-0 top-10 bottom-0 w-full object-cover object-top md:top-14"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-overlay/80 via-overlay/40 to-overlay/20" />
        <div className="relative mx-auto flex min-h-[78vh] max-w-6xl flex-col justify-end px-4 pb-16 pt-32 md:min-h-[88vh] md:px-6 md:pb-24">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-teal">Flip the page</p>
          <h1 className="mt-3 max-w-xl font-display text-5xl font-extrabold leading-tight text-forest md:text-7xl">
            Find the unexpected
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-ink/90 md:text-lg">
            Unique collector pieces for enthusiasts who crave for Contrary Curiosities.
            Hand-picked in Antwerpen, Belgium.
          </p>
          <div className="mt-8">
            <Button size="lg" asChild>
              <Link to="/winkel">
                Discover the collection
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 md:px-6 md:py-24">
        <p className="text-xs font-bold uppercase tracking-widest text-teal">Browse by</p>
        <h2 className="mt-2 font-display text-3xl font-extrabold md:text-4xl">The Collection</h2>
        <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-5 md:gap-4">
          {BROWSE.map((by) => (
            <Link
              key={by}
              to="/winkel"
              search={{ by }}
              className="rounded-md bg-surface p-5 font-display text-xl font-bold capitalize text-teal hover:text-forest"
            >
              {by}
            </Link>
          ))}
        </div>
        {newest.length > 0 && (
          <>
            <div className="mt-16 flex items-end justify-between gap-4">
              <h2 className="font-display text-3xl font-extrabold md:text-4xl">Hot off the rack</h2>
              <Link to="/winkel" className="text-sm font-bold text-teal hover:text-forest">
                All titles
              </Link>
            </div>
            <div className="mt-8">
              <ComicGrid comics={newest} />
            </div>
          </>
        )}
      </section>

      <section className="border-y border-line bg-panel">
        <div className="mx-auto grid max-w-6xl md:grid-cols-2">
          <img
            src="/images/shop.jpg"
            alt="Unique collector pieces for enthusiasts at Contrary Comics."
            className="h-full min-h-96 w-full object-cover"
          />
          <div className="flex flex-col justify-center px-6 py-12 md:px-16 md:py-20">
            <p className="text-xs font-bold uppercase tracking-widest text-teal">The Shop</p>
            <h2 className="mt-2 font-display text-3xl font-extrabold md:text-4xl">
              The other side of the story
            </h2>
            <p className="mt-4 max-w-md text-base leading-relaxed text-muted">
              Contrary Comics is a private collection where every page dares to think the
              opposite way. Reserved and curated for the misfit lovers of the comic-verse.
            </p>
            <div className="mt-8">
              <Button variant="outline" asChild>
                <Link to="/over">
                  About Contrary Comics
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </SiteShell>
  );
}
