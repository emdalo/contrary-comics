import { Link } from "@tanstack/react-router";
import { Heart } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { STATUS_LABELS, formatPrice, type Comic } from "@/lib/comics/model";
import { useWishlist } from "@/lib/wishlist";
import { cn } from "@/lib/utils";

export function ComicCard({ comic }: { comic: Comic }) {
  const wish = useWishlist((s) => s.wishlist.includes(comic.id));
  const toggleWish = useWishlist((s) => s.toggleWish);
  const cover = comic.media.find((m) => m.kind === "image");

  return (
    <article className="group relative min-w-0">
      <Link to="/comic/$id" params={{ id: comic.id }} className="block">
        <div className="relative flex aspect-portrait items-center justify-center overflow-hidden rounded-md bg-surface">
          {cover ? (
            <img
              src={cover.url}
              alt={comic.title}
              loading="lazy"
              className={cn("size-full object-contain", comic.status === "sold" && "opacity-60")}
            />
          ) : (
            <span className="text-xs text-subtle">No photo yet</span>
          )}
          {comic.status !== "available" && (
            <Badge className="absolute left-2 top-2 bg-paper text-ink">
              {STATUS_LABELS[comic.status]}
            </Badge>
          )}
        </div>
        <h3 className="mt-2 line-clamp-3 text-sm font-bold group-hover:text-teal">{comic.title}</h3>
        <p className="mt-1 text-sm tabular-nums text-forest">{formatPrice(comic.priceCents)}</p>
        <p className="text-xs text-muted">{comic.condition}</p>
      </Link>
      <button
        type="button"
        aria-label={wish ? "Remove from wishlist" : "Save to wishlist"}
        onClick={() => toggleWish(comic.id)}
        className="absolute right-2 top-2 flex size-10 items-center justify-center rounded-full bg-paper/90 text-ink"
      >
        <Heart className={cn("size-4", wish && "fill-forest text-forest")} />
      </button>
    </article>
  );
}

export function ComicGrid({ comics }: { comics: Comic[] }) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-4 md:gap-x-5">
      {comics.map((c) => (
        <ComicCard key={c.id} comic={c} />
      ))}
    </div>
  );
}
