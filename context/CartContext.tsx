"use client";

import {
  createContext,
  useContext,
  useSyncExternalStore,
  ReactNode,
} from "react";
import {
  parseStoredCartItems,
  validateAddToCartQuantity,
  validateBuyNowSelection,
  type StockAwareCartItem,
} from "@/services/cartStockHelpers";

export type CartItem = StockAwareCartItem;

type CartMutationResult = {
  added: boolean;
  error: string | null;
};

type CartContextType = {
  cartItems: CartItem[];
  addToCart: (
    product: Omit<CartItem, "quantity">,
    requestedQuantity?: number
  ) => CartMutationResult;
  buyNow: (
    product: Omit<CartItem, "quantity">,
    requestedQuantity?: number
  ) => { ok: boolean; error: string | null };
  removeFromCart: (id: number) => void;
  increaseQuantity: (id: number, maxStock?: number) => CartMutationResult;
  decreaseQuantity: (id: number) => void;
  setItemQuantity: (
    id: number,
    quantity: number,
    maxStock?: number
  ) => CartMutationResult;
  clearCart: () => void;
  cartCount: number;
};

const CART_STORAGE_KEY = "shoply-cart";
const CART_CHANGE_EVENT = "shoply-cart-change";
const EMPTY_CART: CartItem[] = [];

let cachedRawCart: string | null = null;
let cachedParsedCart: CartItem[] = EMPTY_CART;

function getCartSnapshot(): CartItem[] {
  if (typeof window === "undefined") {
    return EMPTY_CART;
  }
  const raw = window.localStorage.getItem(CART_STORAGE_KEY);
  if (raw === cachedRawCart) {
    return cachedParsedCart;
  }
  cachedRawCart = raw;
  cachedParsedCart = parseStoredCartItems(raw);
  return cachedParsedCart;
}

function getServerCartSnapshot(): CartItem[] {
  return EMPTY_CART;
}

function subscribeToCart(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === CART_STORAGE_KEY) {
      onStoreChange();
    }
  };
  const handleLocalChange = () => onStoreChange();

  window.addEventListener("storage", handleStorage);
  window.addEventListener(CART_CHANGE_EVENT, handleLocalChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(CART_CHANGE_EVENT, handleLocalChange);
  };
}

function writeCartSnapshot(nextCart: CartItem[]): void {
  if (typeof window === "undefined") {
    return;
  }
  const serialized = JSON.stringify(nextCart);
  cachedRawCart = serialized;
  cachedParsedCart = nextCart;
  window.localStorage.setItem(CART_STORAGE_KEY, serialized);
  window.dispatchEvent(new Event(CART_CHANGE_EVENT));
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const cartItems = useSyncExternalStore(
    subscribeToCart,
    getCartSnapshot,
    getServerCartSnapshot
  );

  function addToCart(
    product: Omit<CartItem, "quantity">,
    requestedQuantity = 1
  ): CartMutationResult {
    const currentItems = getCartSnapshot();
    const existingItem = currentItems.find((item) => item.id === product.id);
    const currentQty = existingItem ? existingItem.quantity : 0;
    const effectiveStock =
      typeof product.stock === "number" ? product.stock : existingItem?.stock;

    const validation = validateAddToCartQuantity(
      currentQty,
      requestedQuantity,
      effectiveStock
    );
    if (!validation.allowed) {
      return { added: false, error: validation.error };
    }

    const nextCart = existingItem
      ? currentItems.map((item) =>
          item.id === product.id
            ? {
                ...item,
                price: product.price,
                title: product.title,
                thumbnail: product.thumbnail,
                stock: effectiveStock,
                quantity: validation.nextQuantity,
              }
            : item
        )
      : [
          ...currentItems,
          {
            ...product,
            stock: effectiveStock,
            quantity: validation.nextQuantity,
          },
        ];

    writeCartSnapshot(nextCart);
    return { added: true, error: null };
  }

  function buyNow(
    product: Omit<CartItem, "quantity">,
    requestedQuantity = 1
  ): { ok: boolean; error: string | null } {
    const validation = validateBuyNowSelection(
      requestedQuantity,
      product.stock
    );
    if (!validation.allowed) {
      return { ok: false, error: validation.error };
    }

    const nextCart: CartItem[] = [
      {
        ...product,
        quantity: requestedQuantity,
      },
    ];

    writeCartSnapshot(nextCart);
    return { ok: true, error: null };
  }

  function removeFromCart(id: number) {
    const nextCart = getCartSnapshot().filter((item) => item.id !== id);
    writeCartSnapshot(nextCart);
  }

  function increaseQuantity(id: number, maxStock?: number): CartMutationResult {
    const currentItems = getCartSnapshot();
    const existingItem = currentItems.find((item) => item.id === id);
    if (!existingItem) {
      return { added: false, error: "Item not found in cart." };
    }

    const effectiveStock =
      typeof maxStock === "number" ? maxStock : existingItem.stock;
    const validation = validateAddToCartQuantity(
      existingItem.quantity,
      1,
      effectiveStock
    );
    if (!validation.allowed) {
      return { added: false, error: validation.error };
    }

    const nextCart = currentItems.map((item) =>
      item.id === id
        ? {
            ...item,
            stock: effectiveStock,
            quantity: validation.nextQuantity,
          }
        : item
    );
    writeCartSnapshot(nextCart);
    return { added: true, error: null };
  }

  function decreaseQuantity(id: number) {
    const nextCart = getCartSnapshot()
      .map((item) =>
        item.id === id
          ? {
              ...item,
              quantity: item.quantity - 1,
            }
          : item
      )
      .filter((item) => item.quantity > 0);
    writeCartSnapshot(nextCart);
  }

  function setItemQuantity(
    id: number,
    quantity: number,
    maxStock?: number
  ): CartMutationResult {
    if (quantity <= 0) {
      removeFromCart(id);
      return { added: true, error: null };
    }

    const currentItems = getCartSnapshot();
    const existingItem = currentItems.find((item) => item.id === id);
    if (!existingItem) {
      return { added: false, error: "Item not found in cart." };
    }

    const cap = typeof maxStock === "number" ? maxStock : existingItem.stock;
    const validation = validateBuyNowSelection(quantity, cap);
    if (!validation.allowed) {
      return { added: false, error: validation.error };
    }

    const nextCart = currentItems.map((item) =>
      item.id === id
        ? {
            ...item,
            stock: cap,
            quantity,
          }
        : item
    );
    writeCartSnapshot(nextCart);
    return { added: true, error: null };
  }

  function clearCart() {
    writeCartSnapshot(EMPTY_CART);
  }

  const cartCount = cartItems.reduce(
    (total, item) => total + item.quantity,
    0
  );

  return (
    <CartContext.Provider
      value={{
        cartItems,
        addToCart,
        buyNow,
        removeFromCart,
        increaseQuantity,
        decreaseQuantity,
        setItemQuantity,
        clearCart,
        cartCount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart must be used inside CartProvider");
  }

  return context;
}
