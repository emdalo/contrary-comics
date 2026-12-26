import { useEffect, type ReactNode } from "react";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { SearchDialog } from "@/components/search-dialog";
import { useWishlist } from "@/lib/wishlist";

export function SiteShell({ children }: { children: ReactNode }) {
  const setHydrated = useWishlist((s) => s.setHydrated);
  const hydrated = useWishlist((s) => s.hydrated);

  useEffect(() => {
    if (!hydrated) setHydrated();
  }, [hydrated, setHydrated]);

  return (
    <div className="flex min-h-dvh flex-col bg-paper text-ink">
      <SiteHeader />
      <div className="flex-1">{children}</div>
      <SiteFooter />
      <SearchDialog />
    </div>
  );
}
