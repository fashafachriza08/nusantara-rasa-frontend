import type {
  Activity,
  Actor,
  CartLine,
  Category,
  CategoryKind,
  Database,
  DiningTable,
  MenuItem,
  Order,
  OrderStatus,
  PaymentMethod,
  PublicUser,
  Reservation,
  ReservationDraft,
  ReservationStatus,
  Settings,
  TableStatus,
  User,
} from "./types";
import { STORAGE_KEYS, StorageError, clearPrefixed, loadDatabase, readValue, removeKey, writeJSON } from "./storage";
import {
  buildOrderLines,
  canCustomerCancel,
  endTimeFor,
  isUpcomingActive,
  orderTotals,
  summarizeErrors,
  tableAvailability,
  validateDraft,
  type TableSlot,
} from "./rules";
import { formatDate, hashPassword, isValidEmail, isValidPhone, normalizeEmail, nowISO, toMinutes, uid } from "./utils";

/**
 * Lapisan layanan (service layer).
 *
 * UI hanya berkomunikasi dengan objek `api` ini. Saat ini implementasinya membaca dan menulis
 * localStorage sebagai penyimpanan SEMENTARA. Setiap metode diberi catatan endpoint PHP yang
 * direncanakan, sehingga integrasi PHP Native + MySQL cukup mengganti isi metode dengan fetch()
 * tanpa mengubah komponen UI. Semua validasi diulang di sini seperti yang nanti dilakukan server.
 */

export type Result<T> = { ok: true; data: T } | { ok: false; error: string; fieldErrors?: Record<string, string> };

export interface AppData {
  users: PublicUser[];
  categories: Category[];
  menu: MenuItem[];
  tables: DiningTable[];
  reservations: Reservation[];
  orders: Order[];
  settings: Settings;
  activities: Activity[];
}

export interface RegisterInput { name: string; email: string; phone: string; password: string; confirmPassword: string }
export interface ProfileInput { name: string; email: string; phone: string }
export interface PasswordInput { current: string; next: string; confirm: string }
export interface MenuInput { name: string; categoryId: string; description: string; price: number; image: string; available: boolean; featured: boolean }
export interface CategoryInput { name: string; description: string; kind: CategoryKind }
export interface TableInput { number: string; capacity: number; area: string; status: TableStatus }

const ok = <T>(data: T): Result<T> => ({ ok: true, data });
const fail = (error: string, fieldErrors?: Record<string, string>): Result<never> => ({ ok: false, error, fieldErrors });
const NO_ACCESS = "Anda tidak memiliki akses untuk melakukan tindakan ini.";
type Errors = Record<string, string | undefined>;
const hasErrors = (e: Errors) => Object.values(e).some(Boolean);
const clean = (e: Errors) => Object.fromEntries(Object.entries(e).filter(([, v]) => !!v)) as Record<string, string>;

async function run<T>(fn: () => Result<T>): Promise<Result<T>> {
  try {
    return fn();
  } catch (error) {
    if (error instanceof StorageError) return fail(error.message);
    console.error(error);
    return fail("Terjadi kesalahan tak terduga. Silakan coba lagi.");
  }
}

const toPublic = (u: User): PublicUser => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, createdAt: u.createdAt });

function save(db: Database, ...keys: (keyof Database)[]) {
  for (const key of keys) writeJSON(STORAGE_KEYS[key], db[key]);
}

function log(db: Database, message: string, actor: Actor) {
  db.activities = [{ id: uid("act"), message, actor, at: nowISO() }, ...db.activities].slice(0, 100);
}

function currentUser(db: Database): User | null {
  const session = readValue(STORAGE_KEYS.session) as { userId?: unknown } | null | undefined;
  if (!session || typeof session.userId !== "string") return null;
  return db.users.find((u) => u.id === session.userId) ?? null;
}

const isAdmin = (db: Database) => currentUser(db)?.role === "admin";

function accountErrors(db: Database, input: ProfileInput, excludeId?: string): Errors {
  const e: Errors = {};
  const name = input.name.trim();
  const email = normalizeEmail(input.email);
  if (!name) e.name = "Nama lengkap wajib diisi.";
  else if (name.length < 3) e.name = "Nama lengkap minimal 3 karakter.";
  if (!email) e.email = "Email wajib diisi.";
  else if (!isValidEmail(email)) e.email = "Format email tidak valid.";
  else if (db.users.some((u) => u.email === email && u.id !== excludeId)) e.email = "Email sudah terdaftar. Silakan gunakan email lain.";
  if (!input.phone.trim()) e.phone = "Nomor telepon wajib diisi.";
  else if (!isValidPhone(input.phone)) e.phone = "Nomor telepon tidak valid. Contoh: 0812 3456 7890.";
  return e;
}

function passwordErrors(password: string, confirm: string, field = "password", confirmField = "confirmPassword"): Errors {
  const e: Errors = {};
  if (!password) e[field] = "Kata sandi wajib diisi.";
  else if (password.length < 6) e[field] = "Kata sandi minimal 6 karakter.";
  if (!confirm) e[confirmField] = "Konfirmasi kata sandi wajib diisi.";
  else if (password && password !== confirm) e[confirmField] = "Konfirmasi kata sandi tidak sama.";
  return e;
}

function makeCode(db: Database, date: string) {
  const base = `NR-${date.slice(2).replace(/-/g, "")}`;
  let code = "";
  do code = `${base}-${Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, "X")}`;
  while (db.reservations.some((r) => r.code === code));
  return code;
}

const ORDER_STATUS: Record<ReservationStatus, OrderStatus> = {
  "Menunggu Konfirmasi": "Menunggu",
  Dikonfirmasi: "Diproses",
  Ditolak: "Dibatalkan",
  Dibatalkan: "Dibatalkan",
  Selesai: "Selesai",
};

const TRANSITIONS: Record<ReservationStatus, ReservationStatus[]> = {
  "Menunggu Konfirmasi": ["Dikonfirmasi", "Ditolak", "Dibatalkan"],
  Dikonfirmasi: ["Selesai", "Dibatalkan"],
  Ditolak: [],
  Dibatalkan: [],
  Selesai: [],
};

const STATUS_VERB: Record<ReservationStatus, string> = {
  "Menunggu Konfirmasi": "menunggu konfirmasi",
  Dikonfirmasi: "dikonfirmasi",
  Ditolak: "ditolak",
  Dibatalkan: "dibatalkan",
  Selesai: "ditandai selesai",
};

function applyStatus(db: Database, reservation: Reservation, next: ReservationStatus, by: Actor) {
  const at = nowISO();
  reservation.status = next;
  reservation.updatedAt = at;
  reservation.statusHistory = [...reservation.statusHistory, { status: next, at, by }];
  const order = db.orders.find((o) => o.reservationId === reservation.id);
  if (order) {
    order.status = ORDER_STATUS[next];
    order.updatedAt = at;
  }
}

function customerOrError(db: Database): User | string {
  const user = currentUser(db);
  if (!user) return "Silakan masuk terlebih dahulu untuk melakukan reservasi.";
  if (user.role !== "customer") return "Akun admin tidak dapat membuat reservasi pelanggan.";
  return user;
}

export const api = {
  /** GET /api/bootstrap.php — data yang boleh dilihat pengguna saat ini sesuai perannya. */
  async loadAll(): Promise<{ data: AppData; user: PublicUser | null }> {
    const db = loadDatabase();
    const user = currentUser(db);
    if (!user && readValue(STORAGE_KEYS.session) !== undefined) removeKey(STORAGE_KEYS.session);
    const admin = user?.role === "admin";
    const own = <T extends { userId: string }>(rows: T[]) => (admin ? rows : user ? rows.filter((r) => r.userId === user.id) : []);
    return {
      user: user ? toPublic(user) : null,
      data: {
        categories: db.categories,
        menu: db.menu,
        tables: db.tables,
        settings: db.settings,
        reservations: own(db.reservations),
        orders: own(db.orders),
        users: admin ? db.users.map(toPublic) : user ? [toPublic(user)] : [],
        activities: admin ? db.activities : [],
      },
    };
  },

  /** POST /api/auth/register.php */
  async register(input: RegisterInput): Promise<Result<PublicUser>> {
    return run<PublicUser>(() => {
      const db = loadDatabase();
      const e = { ...accountErrors(db, input), ...passwordErrors(input.password, input.confirmPassword) };
      if (hasErrors(e)) return fail(summarizeErrors(e), clean(e));
      const user: User = {
        id: uid("usr"),
        name: input.name.trim(),
        email: normalizeEmail(input.email),
        phone: input.phone.trim(),
        passwordHash: hashPassword(input.password),
        role: "customer",
        createdAt: nowISO(),
      };
      db.users.push(user);
      log(db, `Pelanggan baru terdaftar: ${user.name}.`, "sistem");
      save(db, "users", "activities");
      return ok(toPublic(user));
    });
  },

  /** POST /api/auth/login.php */
  async login(email: string, password: string): Promise<Result<PublicUser>> {
    return run<PublicUser>(() => {
      if (!email.trim() || !password) return fail("Silakan lengkapi semua data terlebih dahulu.");
      const db = loadDatabase();
      const user = db.users.find((u) => u.email === normalizeEmail(email));
      if (!user || user.passwordHash !== hashPassword(password)) return fail("Email atau kata sandi tidak sesuai.");
      writeJSON(STORAGE_KEYS.session, { userId: user.id, at: nowISO() });
      return ok(toPublic(user));
    });
  },

  /** POST /api/auth/logout.php */
  async logout(): Promise<void> {
    removeKey(STORAGE_KEYS.session);
  },

  /** PUT /api/profile.php */
  async updateProfile(input: ProfileInput): Promise<Result<PublicUser>> {
    return run<PublicUser>(() => {
      const db = loadDatabase();
      const user = currentUser(db);
      if (!user) return fail("Sesi Anda telah berakhir. Silakan masuk kembali.");
      const e = accountErrors(db, input, user.id);
      if (hasErrors(e)) return fail(summarizeErrors(e), clean(e));
      user.name = input.name.trim();
      user.email = normalizeEmail(input.email);
      user.phone = input.phone.trim();
      save(db, "users");
      return ok(toPublic(user));
    });
  },

  /** PUT /api/profile/password.php */
  async changePassword(input: PasswordInput): Promise<Result<true>> {
    return run<true>(() => {
      const db = loadDatabase();
      const user = currentUser(db);
      if (!user) return fail("Sesi Anda telah berakhir. Silakan masuk kembali.");
      const e: Errors = { ...passwordErrors(input.next, input.confirm, "next", "confirm") };
      if (!input.current) e.current = "Kata sandi saat ini wajib diisi.";
      else if (user.passwordHash !== hashPassword(input.current)) e.current = "Kata sandi saat ini tidak sesuai.";
      if (hasErrors(e)) return fail(summarizeErrors(e), clean(e));
      user.passwordHash = hashPassword(input.next);
      save(db, "users");
      return ok(true);
    });
  },

  /** GET /api/tables/availability.php?date=&time=&guests= — tanpa membuka data pelanggan lain. */
  async getAvailability(date: string, time: string, guests: number): Promise<TableSlot[]> {
    return tableAvailability(loadDatabase(), date, time, guests);
  },

  /** POST /api/reservations/validate.php */
  async checkReservation(draft: ReservationDraft, lines: CartLine[]): Promise<Result<true>> {
    return run<true>(() => {
      const db = loadDatabase();
      const user = customerOrError(db);
      if (typeof user === "string") return fail(user);
      const e = validateDraft(db, draft, lines);
      if (hasErrors(e)) return fail(summarizeErrors(e), clean(e));
      return ok(true);
    });
  },

  /** POST /api/reservations.php — validasi ulang, cek ketersediaan, simpan reservasi + pesanan. */
  async createReservation(draft: ReservationDraft, lines: CartLine[]): Promise<Result<Reservation>> {
    return run<Reservation>(() => {
      const db = loadDatabase();
      const user = customerOrError(db);
      if (typeof user === "string") return fail(user);

      const existing = db.reservations.find((r) => r.draftId === draft.draftId && r.userId === user.id);
      if (existing) return ok(existing);

      const e = validateDraft(db, draft, lines);
      if (hasErrors(e)) return fail(summarizeErrors(e), clean(e));

      const table = db.tables.find((t) => t.id === draft.tableId);
      if (!table) return fail("Meja yang dipilih tidak ditemukan.");
      const now = nowISO();
      const id = uid("rsv");
      const code = makeCode(db, draft.date);
      const customerName = draft.customerName.trim();

      let order: Order | null = null;
      if (draft.mode === "meja_menu") {
        const items = buildOrderLines(lines, db.menu, db.categories);
        order = {
          id: uid("ord"),
          reservationId: id,
          reservationCode: code,
          userId: user.id,
          customerName,
          items,
          itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
          ...orderTotals(items),
          status: "Menunggu",
          createdAt: now,
          updatedAt: now,
        };
      }

      const reservation: Reservation = {
        id,
        code,
        draftId: draft.draftId,
        userId: user.id,
        customerName,
        phone: draft.phone.trim(),
        email: normalizeEmail(draft.email),
        date: draft.date,
        time: draft.time,
        endTime: endTimeFor(draft.time, db.settings),
        guests: draft.guests,
        tableId: table.id,
        tableNumber: table.number,
        tableArea: table.area,
        mode: draft.mode,
        notes: draft.notes.trim(),
        status: "Menunggu Konfirmasi",
        orderId: order?.id ?? null,
        orderTotal: order?.total ?? 0,
        paymentStatus: order && order.total > 0 ? "Belum Dibayar" : "Tidak Diperlukan",
        createdAt: now,
        updatedAt: now,
        statusHistory: [{ status: "Menunggu Konfirmasi", at: now, by: "pelanggan" }],
      };

      db.reservations = [reservation, ...db.reservations];
      if (order) db.orders = [order, ...db.orders];
      log(db, `Reservasi baru ${code} dari ${customerName} untuk ${formatDate(draft.date, "short")} pukul ${draft.time}.`, "pelanggan");
      save(db, "reservations", "orders", "activities");
      return ok(reservation);
    });
  },

  /** POST /api/payments/simulate.php — simulasi pembayaran lokal, tanpa payment gateway. */
  async simulatePayment(id: string, method: PaymentMethod): Promise<Result<Reservation>> {
    return run<Reservation>(() => {
      const db = loadDatabase();
      const user = customerOrError(db);
      if (typeof user === "string") return fail(user);
      const reservation = db.reservations.find((r) => r.id === id && r.userId === user.id);
      if (!reservation) return fail("Reservasi tidak ditemukan.");
      if (reservation.orderTotal <= 0) return fail("Tidak ada tagihan yang perlu dibayar untuk reservasi tempat saja.");
      if (["Ditolak", "Dibatalkan", "Selesai"].includes(reservation.status)) return fail("Pembayaran tidak dapat dilakukan untuk reservasi dengan status tersebut.");
      if (reservation.paymentStatus === "Dibayar") return ok(reservation);
      if (!["Transfer Bank", "QRIS", "Dompet Digital"].includes(method)) return fail("Metode pembayaran tidak valid.");

      const paidAt = nowISO();
      reservation.paymentStatus = "Dibayar";
      reservation.paymentMethod = method;
      reservation.paymentReference = `NRPAY-${paidAt.replace(/\D/g, "").slice(0, 14)}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      reservation.paidAt = paidAt;
      reservation.updatedAt = paidAt;
      log(db, `Pembayaran reservasi ${reservation.code} berhasil dicatat melalui ${method}.`, "pelanggan");
      save(db, "reservations", "activities");
      return ok(reservation);
    });
  },

  /** POST /api/reservations/cancel.php — pembatalan oleh pelanggan pemilik reservasi. */
  async cancelReservation(id: string): Promise<Result<Reservation>> {
    return run<Reservation>(() => {
      const db = loadDatabase();
      const user = currentUser(db);
      const reservation = db.reservations.find((r) => r.id === id && r.userId === user?.id);
      if (!user || !reservation) return fail("Reservasi tidak ditemukan.");
      if (!canCustomerCancel(reservation)) return fail("Reservasi ini tidak dapat dibatalkan.");
      applyStatus(db, reservation, "Dibatalkan", "pelanggan");
      log(db, `Reservasi ${reservation.code} dibatalkan oleh pelanggan.`, "pelanggan");
      save(db, "reservations", "orders", "activities");
      return ok(reservation);
    });
  },

  /** PATCH /api/admin/reservations/status.php */
  async updateReservationStatus(id: string, next: ReservationStatus): Promise<Result<Reservation>> {
    return run<Reservation>(() => {
      const db = loadDatabase();
      if (!isAdmin(db)) return fail(NO_ACCESS);
      const reservation = db.reservations.find((r) => r.id === id);
      if (!reservation) return fail("Reservasi tidak ditemukan.");
      if (!TRANSITIONS[reservation.status].includes(next)) return fail(`Status "${reservation.status}" tidak dapat diubah menjadi "${next}".`);
      applyStatus(db, reservation, next, "admin");
      log(db, `Reservasi ${reservation.code} ${STATUS_VERB[next]} oleh admin.`, "admin");
      save(db, "reservations", "orders", "activities");
      return ok(reservation);
    });
  },

  /** POST|PUT /api/admin/menu.php */
  async saveMenuItem(input: MenuInput, id?: string): Promise<Result<MenuItem>> {
    return run<MenuItem>(() => {
      const db = loadDatabase();
      if (!isAdmin(db)) return fail(NO_ACCESS);
      const name = input.name.trim();
      const description = input.description.trim();
      const image = input.image.trim();
      const e: Errors = {};
      if (!name) e.name = "Nama menu wajib diisi.";
      else if (db.menu.some((m) => m.id !== id && m.name.toLowerCase() === name.toLowerCase())) e.name = "Nama menu sudah digunakan.";
      if (!db.categories.some((c) => c.id === input.categoryId)) e.categoryId = "Kategori menu wajib dipilih.";
      if (!Number.isFinite(input.price) || input.price <= 0) e.price = "Harga menu wajib diisi.";
      else if (!Number.isInteger(input.price) || input.price < 1000 || input.price > 10_000_000) e.price = "Harga harus berupa bilangan bulat antara Rp 1.000 dan Rp 10.000.000.";
      if (!description) e.description = "Deskripsi menu wajib diisi.";
      else if (description.length < 10) e.description = "Deskripsi minimal 10 karakter.";
      if (!image) e.image = "Foto menu wajib diunggah.";
      if (hasErrors(e)) return fail(summarizeErrors(e), clean(e));

      const now = nowISO();
      const values = { name, description, image, categoryId: input.categoryId, price: input.price, available: input.available, featured: input.featured };
      if (id) {
        const item = db.menu.find((m) => m.id === id);
        if (!item) return fail("Menu tidak ditemukan.");
        Object.assign(item, values, { updatedAt: now });
        log(db, `Menu "${name}" diperbarui.`, "admin");
        save(db, "menu", "activities");
        return ok(item);
      }
      const next = Math.max(0, ...db.menu.map((m) => Number(m.id.replace(/\D/g, "")) || 0)) + 1;
      const item: MenuItem = { id: `MN-${String(next).padStart(3, "0")}`, ...values, createdAt: now, updatedAt: now };
      db.menu.push(item);
      log(db, `Menu baru "${name}" ditambahkan.`, "admin");
      save(db, "menu", "activities");
      return ok(item);
    });
  },

  /** DELETE /api/admin/menu.php?id= — pesanan lama tetap menyimpan salinan nama & harga. */
  async deleteMenuItem(id: string): Promise<Result<true>> {
    return run<true>(() => {
      const db = loadDatabase();
      if (!isAdmin(db)) return fail(NO_ACCESS);
      const item = db.menu.find((m) => m.id === id);
      if (!item) return fail("Menu tidak ditemukan.");
      db.menu = db.menu.filter((m) => m.id !== id);
      log(db, `Menu "${item.name}" dihapus.`, "admin");
      save(db, "menu", "activities");
      return ok(true);
    });
  },

  /** PATCH /api/admin/menu/availability.php */
  async setMenuAvailability(id: string, available: boolean): Promise<Result<MenuItem>> {
    return run<MenuItem>(() => {
      const db = loadDatabase();
      if (!isAdmin(db)) return fail(NO_ACCESS);
      const item = db.menu.find((m) => m.id === id);
      if (!item) return fail("Menu tidak ditemukan.");
      item.available = available;
      item.updatedAt = nowISO();
      log(db, `Menu "${item.name}" diubah menjadi ${available ? "tersedia" : "tidak tersedia"}.`, "admin");
      save(db, "menu", "activities");
      return ok(item);
    });
  },

  /** POST|PUT /api/admin/categories.php */
  async saveCategory(input: CategoryInput, id?: string): Promise<Result<Category>> {
    return run<Category>(() => {
      const db = loadDatabase();
      if (!isAdmin(db)) return fail(NO_ACCESS);
      const name = input.name.trim();
      const e: Errors = {};
      if (!name) e.name = "Nama kategori wajib diisi.";
      else if (db.categories.some((c) => c.id !== id && c.name.toLowerCase() === name.toLowerCase())) e.name = "Nama kategori sudah digunakan.";
      if (input.kind !== "makanan" && input.kind !== "minuman") e.kind = "Jenis kategori wajib dipilih.";
      if (hasErrors(e)) return fail(summarizeErrors(e), clean(e));
      if (id) {
        const category = db.categories.find((c) => c.id === id);
        if (!category) return fail("Kategori tidak ditemukan.");
        Object.assign(category, { name, description: input.description.trim(), kind: input.kind });
        log(db, `Kategori "${name}" diperbarui.`, "admin");
        save(db, "categories", "activities");
        return ok(category);
      }
      const category: Category = { id: uid("cat"), name, description: input.description.trim(), kind: input.kind, createdAt: nowISO() };
      db.categories.push(category);
      log(db, `Kategori baru "${name}" ditambahkan.`, "admin");
      save(db, "categories", "activities");
      return ok(category);
    });
  },

  /** DELETE /api/admin/categories.php?id= */
  async deleteCategory(id: string): Promise<Result<true>> {
    return run<true>(() => {
      const db = loadDatabase();
      if (!isAdmin(db)) return fail(NO_ACCESS);
      const category = db.categories.find((c) => c.id === id);
      if (!category) return fail("Kategori tidak ditemukan.");
      const used = db.menu.filter((m) => m.categoryId === id).length;
      if (used) return fail(`Kategori masih digunakan oleh ${used} menu. Pindahkan atau hapus menu tersebut terlebih dahulu.`);
      db.categories = db.categories.filter((c) => c.id !== id);
      log(db, `Kategori "${category.name}" dihapus.`, "admin");
      save(db, "categories", "activities");
      return ok(true);
    });
  },

  /** POST|PUT /api/admin/tables.php */
  async saveTable(input: TableInput, id?: string): Promise<Result<DiningTable>> {
    return run<DiningTable>(() => {
      const db = loadDatabase();
      if (!isAdmin(db)) return fail(NO_ACCESS);
      const number = input.number.trim();
      const area = input.area.trim();
      const e: Errors = {};
      if (!number) e.number = "Nomor meja wajib diisi.";
      else if (db.tables.some((t) => t.id !== id && t.number.toLowerCase() === number.toLowerCase())) e.number = "Nomor meja sudah digunakan.";
      if (!Number.isInteger(input.capacity) || input.capacity < 1 || input.capacity > 20) e.capacity = "Kapasitas meja harus antara 1 dan 20 orang.";
      if (!area) e.area = "Area meja wajib diisi.";
      if (input.status !== "Tersedia" && input.status !== "Tidak Tersedia") e.status = "Status meja wajib dipilih.";
      if (id && !e.capacity) {
        const biggest = Math.max(0, ...db.reservations.filter((r) => r.tableId === id && isUpcomingActive(r)).map((r) => r.guests));
        if (biggest > input.capacity) e.capacity = `Kapasitas tidak cukup untuk reservasi aktif yang sudah ada (${biggest} orang).`;
      }
      if (hasErrors(e)) return fail(summarizeErrors(e), clean(e));
      if (id) {
        const table = db.tables.find((t) => t.id === id);
        if (!table) return fail("Meja tidak ditemukan.");
        Object.assign(table, { number, area, capacity: input.capacity, status: input.status });
        db.reservations.forEach((r) => {
          if (r.tableId === id) Object.assign(r, { tableNumber: number, tableArea: area });
        });
        log(db, `Meja ${number} diperbarui.`, "admin");
        save(db, "tables", "reservations", "activities");
        return ok(table);
      }
      const table: DiningTable = { id: uid("tbl"), number, area, capacity: input.capacity, status: input.status, createdAt: nowISO() };
      db.tables.push(table);
      log(db, `Meja baru ${number} ditambahkan.`, "admin");
      save(db, "tables", "activities");
      return ok(table);
    });
  },

  /** DELETE /api/admin/tables.php?id= */
  async deleteTable(id: string): Promise<Result<true>> {
    return run<true>(() => {
      const db = loadDatabase();
      if (!isAdmin(db)) return fail(NO_ACCESS);
      const table = db.tables.find((t) => t.id === id);
      if (!table) return fail("Meja tidak ditemukan.");
      if (db.reservations.some((r) => r.tableId === id && isUpcomingActive(r)))
        return fail("Meja masih memiliki reservasi aktif. Selesaikan atau batalkan reservasi tersebut terlebih dahulu.");
      db.tables = db.tables.filter((t) => t.id !== id);
      log(db, `Meja ${table.number} dihapus.`, "admin");
      save(db, "tables", "activities");
      return ok(true);
    });
  },

  /** PUT /api/admin/settings.php */
  async saveSettings(input: Settings): Promise<Result<Settings>> {
    return run<Settings>(() => {
      const db = loadDatabase();
      if (!isAdmin(db)) return fail(NO_ACCESS);
      const e: Errors = {};
      const timeOk = (t: string) => /^\d{2}:\d{2}$/.test(t);
      if (!Number.isInteger(input.reservationDuration) || input.reservationDuration < 30 || input.reservationDuration > 300)
        e.reservationDuration = "Durasi reservasi harus antara 30 dan 300 menit.";
      if (![15, 30, 60].includes(input.slotInterval)) e.slotInterval = "Interval jam kedatangan harus 15, 30, atau 60 menit.";
      if (!timeOk(input.openTime)) e.openTime = "Jam buka wajib diisi.";
      if (!timeOk(input.closeTime)) e.closeTime = "Jam tutup wajib diisi.";
      else if (timeOk(input.openTime) && toMinutes(input.closeTime) - toMinutes(input.openTime) < input.reservationDuration)
        e.closeTime = "Jam operasional harus lebih panjang dari durasi reservasi.";
      if (!Number.isInteger(input.maxGuests) || input.maxGuests < 1 || input.maxGuests > 50) e.maxGuests = "Maksimal pengunjung harus antara 1 dan 50 orang.";
      if (!Number.isInteger(input.maxAdvanceDays) || input.maxAdvanceDays < 1 || input.maxAdvanceDays > 365)
        e.maxAdvanceDays = "Batas hari reservasi harus antara 1 dan 365 hari.";
      if (!input.restaurantName.trim()) e.restaurantName = "Nama restoran wajib diisi.";
      if (!input.address.trim()) e.address = "Alamat restoran wajib diisi.";
      if (!isValidPhone(input.phone)) e.phone = "Nomor telepon tidak valid.";
      if (!isValidEmail(input.email)) e.email = "Format email tidak valid.";
      if (hasErrors(e)) return fail(summarizeErrors(e), clean(e));
      db.settings = { ...input, serviceChargePercent: 0, restaurantName: input.restaurantName.trim(), address: input.address.trim(), phone: input.phone.trim(), email: input.email.trim() };
      log(db, "Pengaturan restoran diperbarui.", "admin");
      save(db, "settings", "activities");
      return ok(db.settings);
    });
  },

  /** Khusus prototipe: menghapus seluruh data localStorage dan memulihkan data awal. */
  async resetPrototypeData(): Promise<Result<true>> {
    return run<true>(() => {
      const db = loadDatabase();
      if (!isAdmin(db)) return fail(NO_ACCESS);
      clearPrefixed();
      return ok(true);
    });
  },
};
