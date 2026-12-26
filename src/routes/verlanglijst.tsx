import { createFileRoute, Link } from "@tanstack/react-router";
import { ComicGrid } from "@/components/comic-card";
import { SiteShell } from "@/components/site-shell";
import { Button } from "@/components/ui/button";
import { listCatalog } from "@/lib/comics/catalog-api";
import { useWishlist } from "@/lib/wishlist";

export const Route = createFileRoute("/verlanglijst")({
  loader: () => listCatalog(),
  component: WishlistPage,
});

function WishlistPage() {
  const comics = Route.useLoaderData();
  const wishlist = useWishlist((s) => s.wishlist);
  const hydrated = useWishlist((s) => s.hydrated);
  const items = hydrated ? comics.filter((c) => wishlist.includes(c.id)) : [];

  return (
    <SiteShell>
      <main className="mx-auto max-w-6xl px-4 py-10 md:px-6 md:py-16">
        <p className="text-xs font-bold uppercase tracking-widest text-teal">Saved</p>
        <h1 className="mt-2 font-display text-4xl md:text-5xl">Wishlist</h1>
        {!hydrated ? null : items.length === 0 ? (
          <div className="mt-10 max-w-md">
            <p className="text-muted">
              Nothing saved yet. Tap the heart on a title to keep it here.
            </p>
            <Button className="mt-6" asChild>
              <Link to="/winkel">Discover the collection</Link>
            </Button>
          </div>
        ) : (
          <div className="mt-10">
            <ComicGrid comics={items} />
          </div>
        )}
      </main>
    </SiteShell>
  );
}
