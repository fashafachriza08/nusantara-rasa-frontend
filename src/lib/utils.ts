import type { OrderStatus, ReservationStatus, TableSlotState } from "./types";

export const money = (value: number) => `Rp ${Math.round(value).toLocaleString("id-ID")}`;

export function uid(prefix: string) {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 14)
      : Math.random().toString(36).slice(2, 16);
  return `${prefix}_${random}`;
}

export const nowISO = () => new Date().toISOString();

/** Tanggal lokal (bukan UTC) dalam format YYYY-MM-DD. */
export function localDateISO(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseDate(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function isValidISODate(iso: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) && localDateISO(parseDate(iso)) === iso;
}

export function addDays(iso: string, days: number) {
  const date = parseDate(iso);
  date.setDate(date.getDate() + days);
  return localDateISO(date);
}

export const toMinutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

export const fromMinutes = (total: number) =>
  `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;

export const nowMinutes = (date = new Date()) => date.getHours() * 60 + date.getMinutes();

export function formatDate(iso: string, style: "long" | "short" = "long") {
  if (!isValidISODate(iso)) return iso || "-";
  const options: Intl.DateTimeFormatOptions =
    style === "long"
      ? { weekday: "long", day: "numeric", month: "long", year: "numeric" }
      : { day: "numeric", month: "short", year: "numeric" };
  return new Intl.DateTimeFormat("id-ID", options).format(parseDate(iso));
}

export function formatDateTime(timestamp: string) {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(date);
}

export function monthLabel(key: string, style: "short" | "long" = "short") {
  const [y, m] = key.split("-").map(Number);
  return new Intl.DateTimeFormat("id-ID", style === "short" ? { month: "short" } : { month: "long", year: "numeric" }).format(new Date(y, m - 1, 1));
}

export const normalizePhone = (phone: string) => phone.replace(/[\s\-().]/g, "");
export const isValidPhone = (phone: string) => /^(\+62|62|0)[1-9]\d{7,12}$/.test(normalizePhone(phone));
export const normalizeEmail = (email: string) => email.trim().toLowerCase();
export const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());

/**
 * Hash sederhana khusus prototipe frontend (BUKAN pengamanan nyata).
 * Saat terhubung ke PHP, verifikasi kata sandi dilakukan di server dengan password_hash().
 */
export function hashPassword(password: string) {
  const input = `nusantara-rasa::${password}`;
  let a = 0x811c9dc5;
  let b = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x85ebca6b) ^ (b >>> 13);
  }
  return (a >>> 0).toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0");
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "NR";

export function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 11) return "Selamat pagi";
  if (h < 15) return "Selamat siang";
  if (h < 18) return "Selamat sore";
  return "Selamat malam";
}

export const reservationStatusClass: Record<ReservationStatus, string> = {
  "Menunggu Konfirmasi": "pending",
  Dikonfirmasi: "accepted",
  Ditolak: "rejected",
  Dibatalkan: "cancelled",
  Selesai: "completed",
};

export const orderStatusClass: Record<OrderStatus, string> = {
  Menunggu: "pending",
  Diproses: "accepted",
  Selesai: "completed",
  Dibatalkan: "cancelled",
};

export const tableStateClass: Record<TableSlotState, string> = {
  Tersedia: "accepted",
  "Sudah Dipesan": "pending",
  "Tidak Tersedia": "cancelled",
};

/** Mengecilkan gambar unggahan agar muat di localStorage. */
export function compressImage(file: File, maxSize = 720, quality = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Gagal membaca file gambar."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("File gambar tidak dapat dibuka."));
      img.onload = () => {
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(String(reader.result));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function downloadCSV(filename: string, rows: (string | number)[][]) {
  const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\r\n");
  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
