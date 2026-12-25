import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, type AppData } from "./lib/api";
import { DEFAULT_SETTINGS } from "./lib/seed";
import { MAX_ITEM_QTY } from "./lib/rules";
import { STORAGE_KEYS, STORAGE_PREFIX, readValue, removeKey, writeJSON } from "./lib/storage";
import type { CartLine, MenuItem, PublicUser, ReservationDraft } from "./lib/types";
import { ConfirmDialog, Toaster, type ToastItem, type ToastTone } from "./components/ui";

export interface Route {
  path: string;
  segments: string[];
  query: URLSearchParams;
  key: string;
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
}

export interface CartView {
  item: MenuItem;
  quantity: number;
  subtotal: number;
}

interface AppContextValue {
  data: AppData;
  user: PublicUser | null;
  ready: boolean;
  route: Route;
  navigate: (to: string, opts?: { scrollTo?: string }) => void;
  refresh: () => Promise<void>;
  cart: CartLine[];
  cartItems: CartView[];
  cartCount: number;
  cartSubtotal: number;
  addToCart: (menuId: string, qty?: number) => boolean;
  setCartQty: (menuId: string, qty: number) => void;
  removeFromCart: (menuId: string) => void;
  clearCart: () => void;
  draft: ReservationDraft | null;
  saveDraft: (draft: ReservationDraft) => void;
  clearDraft: () => void;
  notify: (message: string, tone?: ToastTone) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  logout: () => Promise<void>;
  resetAll: () => Promise<void>;
  categoryName: (id: string) => string;
}

const AppContext = createContext<AppContextValue | null>(null);

const EMPTY_DATA: AppData = { users: [], categories: [], menu: [], tables: [], reservations: [], orders: [], settings: DEFAULT_SETTINGS, activities: [] };

function parseRoute(): Route {
  const raw = window.location.hash.replace(/^#/, "") || "/";
  const [pathPart, queryPart = ""] = raw.split("?");
  const path = pathPart.startsWith("/") ? pathPart : `/${pathPart}`;
  return { path, segments: path.split("/").filter(Boolean).map(decodeURIComponent), query: new URLSearchParams(queryPart), key: raw };
}

function readCart(): CartLine[] {
  const raw = readValue(STORAGE_KEYS.cart);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((l): l is CartLine => typeof l === "object" && l !== null && typeof l.menuId === "string" && Number.isInteger(l.quantity) && l.quantity > 0)
    .map((l) => ({ menuId: l.menuId, quantity: Math.min(l.quantity, MAX_ITEM_QTY) }));
}

function readDraft(): ReservationDraft | null {
  const raw = readValue(STORAGE_KEYS.draft) as Partial<ReservationDraft> | undefined;
  if (!raw || typeof raw !== "object") return null;
  const strings = ["draftId", "customerName", "phone", "email", "date", "time", "tableId", "notes"] as const;
  if (!strings.every((k) => typeof raw[k] === "string") || typeof raw.guests !== "number" || (raw.mode !== "meja" && raw.mode !== "meja_menu")) return null;
  return raw as ReservationDraft;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(EMPTY_DATA);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [ready, setReady] = useState(false);
  const [route, setRoute] = useState<Route>(parseRoute);
  const [cart, setCart] = useState<CartLine[]>(readCart);
  const [draft, setDraft] = useState<ReservationDraft | null>(readDraft);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmState, setConfirmState] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null);
  const scrollTarget = useRef<string | null>(null);

  const refresh = useCallback(async () => {
    const result = await api.loadAll();
    setData(result.data);
    setUser(result.user);
  }, []);

  useEffect(() => {
    refresh().finally(() => setReady(true));
  }, [refresh]);

  useEffect(() => {
    const onHash = () => setRoute(parseRoute());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  // Sinkronisasi antar-tab browser.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key && !e.key.startsWith(STORAGE_PREFIX)) return;
      if (e.key === STORAGE_KEYS.cart) return setCart(readCart());
      if (e.key === STORAGE_KEYS.draft) return setDraft(readDraft());
      if (e.key === null) {
        setCart(readCart());
        setDraft(readDraft());
      }
      void refresh();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [refresh]);

  useEffect(() => {
    try {
      writeJSON(STORAGE_KEYS.cart, cart);
    } catch {
      /* keranjang tetap tersimpan di memori */
    }
  }, [cart]);

  // Hapus item keranjang yang menunya sudah dihapus admin.
  useEffect(() => {
    if (!ready) return;
    setCart((current) => {
      const next = current.filter((l) => data.menu.some((m) => m.id === l.menuId));
      return next.length === current.length ? current : next;
    });
  }, [ready, data.menu]);

  useEffect(() => {
    const target = scrollTarget.current;
    scrollTarget.current = null;
    const timer = window.setTimeout(() => {
      if (target) document.getElementById(target)?.scrollIntoView({ behavior: "smooth", block: "start" });
      else window.scrollTo({ top: 0 });
    }, 40);
    return () => window.clearTimeout(timer);
  }, [route.key]);

  const navigate = useCallback((to: string, opts?: { scrollTo?: string }) => {
    const current = window.location.hash.replace(/^#/, "") || "/";
    if (current === to) {
      if (opts?.scrollTo) document.getElementById(opts.scrollTo)?.scrollIntoView({ behavior: "smooth", block: "start" });
      else window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    scrollTarget.current = opts?.scrollTo ?? null;
    window.location.hash = to;
  }, []);

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const notify = useCallback(
    (message: string, tone: ToastTone = "success") => {
      const id = Date.now() + Math.random();
      setToasts((t) => [...t.slice(-3), { id, message, tone }]);
      window.setTimeout(() => dismiss(id), tone === "error" ? 5500 : 3800);
    },
    [dismiss],
  );

  const confirm = useCallback((options: ConfirmOptions) => new Promise<boolean>((resolve) => setConfirmState({ ...options, resolve })), []);

  const addToCart = useCallback(
    (menuId: string, qty = 1) => {
      const item = data.menu.find((m) => m.id === menuId);
      if (!item || !item.available) {
        notify("Menu yang dipilih sedang tidak tersedia.", "error");
        return false;
      }
      if (!Number.isInteger(qty) || qty < 1) {
        notify("Jumlah pesanan tidak valid.", "error");
        return false;
      }
      const current = cart.find((l) => l.menuId === menuId)?.quantity ?? 0;
      if (current + qty > MAX_ITEM_QTY) {
        notify(`Jumlah maksimal per menu adalah ${MAX_ITEM_QTY} porsi.`, "error");
        return false;
      }
      setCart((c) => (current ? c.map((l) => (l.menuId === menuId ? { ...l, quantity: l.quantity + qty } : l)) : [...c, { menuId, quantity: qty }]));
      notify(`${item.name} berhasil ditambahkan ke pesanan.`);
      return true;
    },
    [data.menu, cart, notify],
  );

  const setCartQty = useCallback((menuId: string, qty: number) => {
    if (!Number.isFinite(qty)) return;
    const quantity = Math.max(1, Math.min(MAX_ITEM_QTY, Math.floor(qty)));
    setCart((c) => c.map((l) => (l.menuId === menuId ? { ...l, quantity } : l)));
  }, []);

  const removeFromCart = useCallback((menuId: string) => setCart((c) => c.filter((l) => l.menuId !== menuId)), []);
  const clearCart = useCallback(() => setCart([]), []);

  const cartItems = useMemo(
    () =>
      cart.flatMap((line) => {
        const item = data.menu.find((m) => m.id === line.menuId);
        return item ? [{ item, quantity: line.quantity, subtotal: item.price * line.quantity }] : [];
      }),
    [cart, data.menu],
  );
  const cartCount = cartItems.reduce((sum, l) => sum + l.quantity, 0);
  const cartSubtotal = cartItems.reduce((sum, l) => sum + l.subtotal, 0);

  const saveDraft = useCallback((next: ReservationDraft) => {
    setDraft(next);
    try {
      writeJSON(STORAGE_KEYS.draft, next);
    } catch {
      /* draf tetap di memori */
    }
  }, []);

  const clearDraft = useCallback(() => {
    setDraft(null);
    removeKey(STORAGE_KEYS.draft);
  }, []);

  const logout = useCallback(async () => {
    await api.logout();
    setCart([]);
    clearDraft();
    await refresh();
    notify("Anda telah keluar dari akun.", "info");
    navigate("/");
  }, [clearDraft, refresh, notify, navigate]);

  const resetAll = useCallback(async () => {
    const result = await api.resetPrototypeData();
    if (!result.ok) return notify(result.error, "error");
    setCart([]);
    setDraft(null);
    await refresh();
    notify("Data prototipe berhasil diatur ulang ke kondisi awal.", "info");
    navigate("/");
  }, [refresh, notify, navigate]);

  const categoryName = useCallback((id: string) => data.categories.find((c) => c.id === id)?.name ?? "Tanpa Kategori", [data.categories]);

  const value: AppContextValue = {
    data,
    user,
    ready,
    route,
    navigate,
    refresh,
    cart,
    cartItems,
    cartCount,
    cartSubtotal,
    addToCart,
    setCartQty,
    removeFromCart,
    clearCart,
    draft,
    saveDraft,
    clearDraft,
    notify,
    confirm,
    logout,
    resetAll,
    categoryName,
  };

  return (
    <AppContext.Provider value={value}>
      {children}
      <Toaster toasts={toasts} onDismiss={dismiss} />
      {confirmState && (
        <ConfirmDialog
          {...confirmState}
          onResolve={(result) => {
            confirmState.resolve(result);
            setConfirmState(null);
          }}
        />
      )}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp harus dipakai di dalam AppProvider");
  return ctx;
}
