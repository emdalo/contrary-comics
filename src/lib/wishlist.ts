import { create } from "zustand";
import { persist } from "zustand/middleware";

/** Saved comics live in the visitor's own browser. */
type State = {
  wishlist: string[];
  searchOpen: boolean;
  hydrated: boolean;
  setHydrated: () => void;
  setSearchOpen: (open: boolean) => void;
  toggleWish: (id: string) => void;
};

export const useWishlist = create<State>()(
  persist(
    (set, get) => ({
      wishlist: [],
      searchOpen: false,
      hydrated: false,
      setHydrated: () => set({ hydrated: true }),
      setSearchOpen: (searchOpen) => set({ searchOpen }),
      toggleWish: (id) => {
        const list = get().wishlist;
        set({ wishlist: list.includes(id) ? list.filter((x) => x !== id) : [...list, id] });
      },
    }),
    { name: "contrary-wishlist", partialize: (s) => ({ wishlist: s.wishlist }) },
  ),
);
