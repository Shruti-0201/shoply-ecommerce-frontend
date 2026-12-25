"use client";

import {
  createContext,
  useContext,
  useSyncExternalStore,
  ReactNode,
} from "react";

type WishlistItem = {
  id: number;
  title: string;
  price: number;
  thumbnail: string;
};

type WishlistContextType = {
  wishlistItems: WishlistItem[];
  addToWishlist: (product: WishlistItem) => void;
  removeFromWishlist: (id: number) => void;
  isInWishlist: (id: number) => boolean;
  wishlistCount: number;
};

const WISHLIST_STORAGE_KEY = "shoply-wishlist";
const EMPTY_WISHLIST: WishlistItem[] = [];
const wishlistListeners = new Set<() => void>();
let cachedRawWishlist: string | null = null;
let cachedWishlistSnapshot: WishlistItem[] = EMPTY_WISHLIST;

function readWishlistSnapshot(): WishlistItem[] {
  if (typeof window === "undefined") {
    return EMPTY_WISHLIST;
  }

  const raw = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
  if (raw === cachedRawWishlist) {
    return cachedWishlistSnapshot;
  }

  cachedRawWishlist = raw;
  if (!raw) {
    cachedWishlistSnapshot = EMPTY_WISHLIST;
    return cachedWishlistSnapshot;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    cachedWishlistSnapshot = Array.isArray(parsed)
      ? (parsed as WishlistItem[])
      : EMPTY_WISHLIST;
  } catch {
    cachedWishlistSnapshot = EMPTY_WISHLIST;
  }

  return cachedWishlistSnapshot;
}

function getServerWishlistSnapshot(): WishlistItem[] {
  return EMPTY_WISHLIST;
}

function subscribeWishlist(listener: () => void): () => void {
  wishlistListeners.add(listener);

  const handleStorage = (event: StorageEvent) => {
    if (event.key === WISHLIST_STORAGE_KEY) {
      listener();
    }
  };

  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }

  return () => {
    wishlistListeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

function writeWishlistSnapshot(nextItems: WishlistItem[]) {
  if (typeof window === "undefined") {
    return;
  }

  const raw = JSON.stringify(nextItems);
  cachedRawWishlist = raw;
  cachedWishlistSnapshot = nextItems;
  window.localStorage.setItem(WISHLIST_STORAGE_KEY, raw);

  wishlistListeners.forEach((listener) => listener());
}

const WishlistContext = createContext<
  WishlistContextType | undefined
>(undefined);

export function WishlistProvider({
  children,
}: {
  children: ReactNode;
}) {
  const wishlistItems = useSyncExternalStore(
    subscribeWishlist,
    readWishlistSnapshot,
    getServerWishlistSnapshot
  );

  function addToWishlist(product: WishlistItem) {
    const currentItems = readWishlistSnapshot();
    const alreadyExists = currentItems.some((item) => item.id === product.id);
    if (alreadyExists) {
      return;
    }

    writeWishlistSnapshot([...currentItems, product]);
  }

  function removeFromWishlist(id: number) {
    const currentItems = readWishlistSnapshot();
    writeWishlistSnapshot(currentItems.filter((item) => item.id !== id));
  }

  function isInWishlist(id: number) {
    return wishlistItems.some((item) => item.id === id);
  }

  const wishlistCount = wishlistItems.length;

  return (
    <WishlistContext.Provider
      value={{
        wishlistItems,
        addToWishlist,
        removeFromWishlist,
        isInWishlist,
        wishlistCount,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const context = useContext(WishlistContext);

  if (!context) {
    throw new Error(
      "useWishlist must be used inside WishlistProvider"
    );
  }

  return context;
}
