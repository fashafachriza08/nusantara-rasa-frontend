import type { CartLine, Category, DiningTable, MenuItem, OrderLine, Reservation, ReservationDraft, ReservationStatus, Settings, TableSlotState } from "./types";
import { addDays, fromMinutes, isValidEmail, isValidISODate, isValidPhone, localDateISO, nowMinutes, toMinutes } from "./utils";

/** Aturan bisnis reservasi. Dipakai bersama oleh UI (validasi cepat) dan lapisan layanan (validasi final). */

export const ALL_STATUSES: ReservationStatus[] = ["Menunggu Konfirmasi", "Dikonfirmasi", "Ditolak", "Dibatalkan", "Selesai"];
/** Hanya status ini yang memblokir meja. Ditolak/Dibatalkan/Selesai tidak memblokir. */
export const ACTIVE_STATUSES: ReservationStatus[] = ["Menunggu Konfirmasi", "Dikonfirmasi"];
export const MAX_ITEM_QTY = 50;
/** Jarak minimal (menit) antara waktu pemesanan dan jam kedatangan pada hari yang sama. */
export const MIN_LEAD_MINUTES = 30;

export const isActive = (status: ReservationStatus) => ACTIVE_STATUSES.includes(status);

export const endTimeFor = (time: string, settings: Settings) => fromMinutes(toMinutes(time) + settings.reservationDuration);

export function timeSlots(settings: Settings) {
  const slots: string[] = [];
  const last = toMinutes(settings.closeTime) - settings.reservationDuration;
  for (let t = toMinutes(settings.openTime); t <= last; t += settings.slotInterval) slots.push(fromMinutes(t));
  return slots;
}

/** Jam kedatangan yang masih bisa dipilih untuk tanggal tertentu. */
export function availableTimes(settings: Settings, date: string, now = new Date()) {
  const slots = timeSlots(settings);
  if (date !== localDateISO(now)) return slots;
  return slots.filter((t) => toMinutes(t) >= nowMinutes(now) + MIN_LEAD_MINUTES);
}

export const reservationStart = (r: { date: string; time: string }) => new Date(`${r.date}T${r.time}:00`);
export const reservationEnd = (r: { date: string; endTime: string }) => new Date(`${r.date}T${r.endTime}:00`);

export const canCustomerCancel = (r: Reservation, now = new Date()) => isActive(r.status) && reservationStart(r).getTime() > now.getTime();

/** Reservasi aktif yang belum berakhir (dipakai untuk mencegah hapus/ubah meja yang masih dipakai). */
export const isUpcomingActive = (r: Reservation, now = new Date()) => isActive(r.status) && reservationEnd(r).getTime() > now.getTime();

export interface TableSlot {
  table: DiningTable;
  state: TableSlotState;
  fits: boolean;
}

type AvailabilitySource = { tables: DiningTable[]; reservations: Reservation[]; settings: Settings };

export function findConflict(src: AvailabilitySource, tableId: string, date: string, time: string, excludeId?: string) {
  const start = toMinutes(time);
  const end = start + src.settings.reservationDuration;
  return src.reservations.find(
    (r) => r.tableId === tableId && r.date === date && r.id !== excludeId && isActive(r.status) && start < toMinutes(r.endTime) && toMinutes(r.time) < end,
  );
}

export function tableAvailability(src: AvailabilitySource, date: string, time: string, guests: number): TableSlot[] {
  const hasSlot = isValidISODate(date) && /^\d{2}:\d{2}$/.test(time);
  return [...src.tables]
    .sort((a, b) => a.number.localeCompare(b.number, "id", { numeric: true }))
    .map((table) => {
      const fits = guests <= table.capacity;
      if (table.status === "Tidak Tersedia") return { table, state: "Tidak Tersedia" as const, fits };
      const booked = hasSlot && !!findConflict(src, table.id, date, time);
      return { table, state: booked ? ("Sudah Dipesan" as const) : ("Tersedia" as const), fits };
    });
}

export type DraftField = "customerName" | "phone" | "email" | "date" | "time" | "guests" | "tableId" | "items" | "notes";
export type DraftErrors = Partial<Record<DraftField, string>>;

export function validateDraftFields(draft: ReservationDraft, settings: Settings, now = new Date()): DraftErrors {
  const e: DraftErrors = {};
  const name = draft.customerName.trim();
  if (!name) e.customerName = "Nama lengkap wajib diisi.";
  else if (name.length < 3) e.customerName = "Nama lengkap minimal 3 karakter.";

  if (!draft.phone.trim()) e.phone = "Nomor telepon wajib diisi.";
  else if (!isValidPhone(draft.phone)) e.phone = "Nomor telepon tidak valid. Contoh: 0812 3456 7890.";

  if (!draft.email.trim()) e.email = "Email wajib diisi.";
  else if (!isValidEmail(draft.email)) e.email = "Format email tidak valid.";

  const today = localDateISO(now);
  if (!draft.date) e.date = "Tanggal reservasi wajib dipilih.";
  else if (!isValidISODate(draft.date) || draft.date < today) e.date = "Tanggal reservasi tidak valid. Pilih hari ini atau tanggal berikutnya.";
  else if (draft.date > addDays(today, settings.maxAdvanceDays)) e.date = `Reservasi hanya dapat dilakukan maksimal ${settings.maxAdvanceDays} hari ke depan.`;

  if (!draft.time) e.time = "Jam kedatangan wajib dipilih.";
  else if (!timeSlots(settings).includes(draft.time)) e.time = "Jam kedatangan berada di luar jam operasional.";
  else if (!e.date && !availableTimes(settings, draft.date, now).includes(draft.time))
    e.time = `Jam kedatangan sudah lewat. Pilih jam minimal ${MIN_LEAD_MINUTES} menit dari sekarang.`;

  if (!Number.isInteger(draft.guests) || draft.guests < 1) e.guests = "Jumlah pengunjung minimal 1 orang.";
  else if (draft.guests > settings.maxGuests) e.guests = `Jumlah pengunjung maksimal ${settings.maxGuests} orang. Hubungi kami untuk rombongan besar.`;

  if (!draft.tableId) e.tableId = "Silakan pilih meja yang tersedia.";
  if (draft.notes.length > 300) e.notes = "Catatan tambahan maksimal 300 karakter.";
  return e;
}

export function validateOrderLines(lines: CartLine[], menu: MenuItem[]): string | null {
  if (!lines.length) return "Pilih minimal satu menu untuk dipesan, atau ubah pilihan menjadi Reservasi Tempat Saja.";
  for (const line of lines) {
    const item = menu.find((m) => m.id === line.menuId);
    if (!item) return "Salah satu menu di pesanan Anda sudah tidak ada di daftar menu.";
    if (!item.available) return `Menu yang dipilih sedang tidak tersedia: ${item.name}.`;
    if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > MAX_ITEM_QTY) return `Jumlah pesanan ${item.name} tidak valid.`;
  }
  return null;
}

/** Validasi lengkap termasuk kapasitas & bentrok jadwal meja (butuh semua reservasi). */
export function validateDraft(src: AvailabilitySource & { menu: MenuItem[] }, draft: ReservationDraft, lines: CartLine[], now = new Date()): DraftErrors {
  const e = validateDraftFields(draft, src.settings, now);
  if (draft.tableId && !e.tableId) {
    const table = src.tables.find((t) => t.id === draft.tableId);
    if (!table) e.tableId = "Meja yang dipilih tidak ditemukan.";
    else if (table.status === "Tidak Tersedia") e.tableId = "Meja yang dipilih sedang tidak tersedia.";
    else if (!e.guests && draft.guests > table.capacity) e.tableId = "Jumlah pengunjung melebihi kapasitas meja.";
    else if (!e.date && !e.time && findConflict(src, table.id, draft.date, draft.time)) e.tableId = "Meja sudah dipesan pada waktu tersebut.";
  }
  if (draft.mode === "meja_menu") {
    const error = validateOrderLines(lines, src.menu);
    if (error) e.items = error;
  }
  return e;
}

export function summarizeErrors(errors: Record<string, string | undefined>) {
  const values = Object.values(errors).filter((v): v is string => !!v);
  if (values.some((v) => v.includes("wajib"))) return "Silakan lengkapi semua data terlebih dahulu.";
  return values[0] ?? "Silakan periksa kembali data Anda.";
}

/** Harga selalu diambil dari data menu terkini, bukan dari input pengguna. */
export function buildOrderLines(lines: CartLine[], menu: MenuItem[], categories: Category[]): OrderLine[] {
  return lines.flatMap((line) => {
    const item = menu.find((m) => m.id === line.menuId);
    if (!item || line.quantity < 1) return [];
    const kind = categories.find((c) => c.id === item.categoryId)?.kind ?? "makanan";
    return [{ menuId: item.id, name: item.name, categoryId: item.categoryId, kind, price: item.price, quantity: line.quantity, subtotal: item.price * line.quantity }];
  });
}

export function orderTotals(items: { subtotal: number }[]) {
  const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);
  // Kebijakan Nusantara Rasa: tidak ada pajak maupun biaya layanan tambahan.
  return { subtotal, serviceCharge: 0, total: subtotal };
}
