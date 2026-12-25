import type { Activity, Category, Database, DiningTable, MenuItem, Order, Reservation, Settings, User } from "./types";
import { DEFAULT_SETTINGS, seedAdmin, seedCategories, seedMenu, seedTables } from "./seed";

/**
 * Penyimpanan sementara berbasis localStorage (khusus prototipe frontend).
 * Lapisan ini nantinya digantikan oleh panggilan REST API ke backend PHP + MySQL.
 */
export const STORAGE_PREFIX = "nr_v1_";

export const STORAGE_KEYS = {
  users: `${STORAGE_PREFIX}users`,
  categories: `${STORAGE_PREFIX}categories`,
  menu: `${STORAGE_PREFIX}menu`,
  tables: `${STORAGE_PREFIX}tables`,
  reservations: `${STORAGE_PREFIX}reservations`,
  orders: `${STORAGE_PREFIX}orders`,
  settings: `${STORAGE_PREFIX}settings`,
  activities: `${STORAGE_PREFIX}activities`,
  session: `${STORAGE_PREFIX}session`,
  cart: `${STORAGE_PREFIX}cart`,
  draft: `${STORAGE_PREFIX}draft`,
} as const;

export class StorageError extends Error {}

type Raw = { found: false } | { found: true; corrupt: true } | { found: true; corrupt: false; value: unknown };

function readRaw(key: string): Raw {
  let text: string | null;
  try {
    text = localStorage.getItem(key);
  } catch {
    return { found: false };
  }
  if (text === null) return { found: false };
  try {
    return { found: true, corrupt: false, value: JSON.parse(text) };
  } catch {
    return { found: true, corrupt: true };
  }
}

/** Mengembalikan nilai tersimpan, atau undefined bila tidak ada/rusak. */
export function readValue(key: string): unknown {
  const raw = readRaw(key);
  return raw.found && !raw.corrupt ? raw.value : undefined;
}

export function writeJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    throw new StorageError("Penyimpanan browser penuh atau tidak dapat diakses. Gunakan gambar yang lebih kecil atau hapus beberapa data, lalu coba lagi.");
  }
}

function writeQuiet(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* diabaikan: data tetap dipakai dari memori */
  }
}

export function removeKey(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* diabaikan */
  }
}

export function clearPrefixed() {
  try {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith(STORAGE_PREFIX)) keys.push(key);
    }
    keys.forEach((key) => localStorage.removeItem(key));
  } catch {
    /* diabaikan */
  }
}

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
const strs = (o: Rec, keys: string[]) => keys.every((k) => typeof o[k] === "string");
const nums = (o: Rec, keys: string[]) => keys.every((k) => typeof o[k] === "number" && Number.isFinite(o[k]));
const RESERVATION_STATUSES = ["Menunggu Konfirmasi", "Dikonfirmasi", "Ditolak", "Dibatalkan", "Selesai"];

const isUser = (v: unknown): v is User =>
  isRec(v) && strs(v, ["id", "name", "email", "phone", "passwordHash", "createdAt"]) && (v.role === "admin" || v.role === "customer");
const isCategory = (v: unknown): v is Category =>
  isRec(v) && strs(v, ["id", "name", "description", "createdAt"]) && (v.kind === "makanan" || v.kind === "minuman");
const isMenu = (v: unknown): v is MenuItem =>
  isRec(v) &&
  strs(v, ["id", "name", "categoryId", "description", "image", "createdAt", "updatedAt"]) &&
  nums(v, ["price"]) &&
  typeof v.available === "boolean" &&
  typeof v.featured === "boolean";
const isTable = (v: unknown): v is DiningTable =>
  isRec(v) && strs(v, ["id", "number", "area", "createdAt"]) && nums(v, ["capacity"]) && (v.status === "Tersedia" || v.status === "Tidak Tersedia");
const isReservation = (v: unknown): v is Reservation =>
  isRec(v) &&
  strs(v, ["id", "code", "draftId", "userId", "customerName", "phone", "email", "date", "time", "endTime", "tableId", "tableNumber", "tableArea", "notes", "createdAt", "updatedAt"]) &&
  nums(v, ["guests", "orderTotal"]) &&
  RESERVATION_STATUSES.includes(v.status as string) &&
  (v.mode === "meja" || v.mode === "meja_menu") &&
  Array.isArray(v.statusHistory);
const isOrder = (v: unknown): v is Order =>
  isRec(v) &&
  strs(v, ["id", "reservationId", "reservationCode", "userId", "customerName", "status", "createdAt", "updatedAt"]) &&
  nums(v, ["itemCount", "subtotal", "serviceCharge", "total"]) &&
  Array.isArray(v.items);
const isActivity = (v: unknown): v is Activity => isRec(v) && strs(v, ["id", "message", "actor", "at"]);

function loadCollection<T>(key: string, guard: (v: unknown) => v is T, seed: () => T[]): T[] {
  const raw = readRaw(key);
  if (!raw.found) {
    const rows = seed();
    writeQuiet(key, rows);
    return rows;
  }
  if (raw.corrupt || !Array.isArray(raw.value)) {
    console.warn(`[Nusantara Rasa] Data "${key}" rusak, memulihkan data awal.`);
    const rows = seed();
    writeQuiet(key, rows);
    return rows;
  }
  const valid = raw.value.filter(guard);
  if (valid.length !== raw.value.length) {
    console.warn(`[Nusantara Rasa] ${raw.value.length - valid.length} catatan rusak di "${key}" diabaikan.`);
    writeQuiet(key, valid);
  }
  return valid;
}

function loadSettings(): Settings {
  const raw = readRaw(STORAGE_KEYS.settings);
  const defaults = DEFAULT_SETTINGS as unknown as Rec;
  if (raw.found && !raw.corrupt && isRec(raw.value)) {
    const stored = raw.value;
    const merged: Rec = { ...defaults };
    for (const key of Object.keys(defaults)) if (typeof stored[key] === typeof defaults[key]) merged[key] = stored[key];
    // Migrasi data lama: Nusantara Rasa tidak mengenakan pajak atau biaya layanan tambahan.
    merged.serviceChargePercent = 0;
    // Perbarui alamat contoh lama ke alamat restoran yang diminta pengguna.
    if (typeof stored.address === "string" && /senopati|kebayoran baru/i.test(stored.address)) {
      merged.address = DEFAULT_SETTINGS.address;
    }
    writeQuiet(STORAGE_KEYS.settings, merged);
    return merged as unknown as Settings;
  }
  writeQuiet(STORAGE_KEYS.settings, DEFAULT_SETTINGS);
  return { ...DEFAULT_SETTINGS };
}

/** Membaca seluruh "tabel" dari localStorage dengan validasi & pemulihan data rusak. */
export function loadDatabase(): Database {
  const users = loadCollection(STORAGE_KEYS.users, isUser, () => [seedAdmin()]);
  if (!users.some((u) => u.role === "admin")) {
    users.push(seedAdmin());
    writeQuiet(STORAGE_KEYS.users, users);
  }
  const categories = loadCollection(STORAGE_KEYS.categories, isCategory, seedCategories);
  const menu = loadCollection(STORAGE_KEYS.menu, isMenu, seedMenu);
  const tables = loadCollection(STORAGE_KEYS.tables, isTable, seedTables);
  const reservations = loadCollection(STORAGE_KEYS.reservations, isReservation, () => []);
  const orders = loadCollection(STORAGE_KEYS.orders, isOrder, () => []);
  const settings = loadSettings();
  const activities = loadCollection(STORAGE_KEYS.activities, isActivity, () => []);

  // Migrasi transaksi lama agar tidak lagi memuat biaya layanan/pajak tambahan.
  let ordersChanged = false;
  for (const order of orders) {
    if (order.serviceCharge !== 0 || order.total !== order.subtotal) {
      order.serviceCharge = 0;
      order.total = order.subtotal;
      ordersChanged = true;
    }
  }
  if (ordersChanged) writeQuiet(STORAGE_KEYS.orders, orders);

  let reservationsChanged = false;
  for (const reservation of reservations) {
    if (reservation.orderId) {
      const order = orders.find((candidate) => candidate.id === reservation.orderId);
      if (order && reservation.orderTotal !== order.subtotal) {
        reservation.orderTotal = order.subtotal;
        reservationsChanged = true;
      }
    }
  }
  if (reservationsChanged) writeQuiet(STORAGE_KEYS.reservations, reservations);

  return { users, categories, menu, tables, reservations, orders, settings, activities };
}
