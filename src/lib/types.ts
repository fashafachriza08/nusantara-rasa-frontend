/**
 * Struktur data inti Nusantara Rasa.
 * Setiap interface di sini dirancang agar dapat dipetakan 1:1 ke tabel MySQL
 * (users, categories, menu_items, dining_tables, reservations, orders, order_items,
 * settings, activities) saat backend PHP Native tersedia.
 */

export type Role = "customer" | "admin";

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  /** Hash prototipe saja. Backend PHP wajib memakai password_hash()/password_verify(). */
  passwordHash: string;
  role: Role;
  createdAt: string;
}

/** Data pengguna yang aman ditampilkan di UI (tanpa hash kata sandi). */
export type PublicUser = Omit<User, "passwordHash">;

export type CategoryKind = "makanan" | "minuman";

export interface Category {
  id: string;
  name: string;
  description: string;
  kind: CategoryKind;
  createdAt: string;
}

export interface MenuItem {
  id: string;
  name: string;
  categoryId: string;
  description: string;
  price: number;
  image: string;
  available: boolean;
  featured: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Status meja yang diatur admin. */
export type TableStatus = "Tersedia" | "Tidak Tersedia";
/** Status meja pada tanggal & jam tertentu. */
export type TableSlotState = "Tersedia" | "Sudah Dipesan" | "Tidak Tersedia";

export interface DiningTable {
  id: string;
  number: string;
  capacity: number;
  area: string;
  status: TableStatus;
  createdAt: string;
}

export type ReservationStatus = "Menunggu Konfirmasi" | "Dikonfirmasi" | "Ditolak" | "Dibatalkan" | "Selesai";
export type ReservationMode = "meja" | "meja_menu";
export type PaymentMethod = "Transfer Bank" | "QRIS" | "Dompet Digital";
export type PaymentStatus = "Belum Dibayar" | "Dibayar" | "Tidak Diperlukan";
export type Actor = "pelanggan" | "admin" | "sistem";

export interface StatusLog {
  status: ReservationStatus;
  at: string;
  by: Actor;
}

export interface Reservation {
  id: string;
  code: string;
  /** Kunci idempoten agar satu formulir tidak tersimpan dua kali. */
  draftId: string;
  userId: string;
  customerName: string;
  phone: string;
  email: string;
  date: string;
  time: string;
  endTime: string;
  guests: number;
  tableId: string;
  tableNumber: string;
  tableArea: string;
  mode: ReservationMode;
  notes: string;
  status: ReservationStatus;
  orderId: string | null;
  orderTotal: number;
  /** Status dan bukti transaksi simulasi pembayaran. Tidak mewakili transaksi uang sungguhan. */
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethod;
  paymentReference?: string;
  paidAt?: string;
  createdAt: string;
  updatedAt: string;
  statusHistory: StatusLog[];
}

export type OrderStatus = "Menunggu" | "Diproses" | "Selesai" | "Dibatalkan";

export interface OrderLine {
  menuId: string;
  name: string;
  categoryId: string;
  kind: CategoryKind;
  price: number;
  quantity: number;
  subtotal: number;
}

export interface Order {
  id: string;
  reservationId: string;
  reservationCode: string;
  userId: string;
  customerName: string;
  items: OrderLine[];
  itemCount: number;
  subtotal: number;
  /** Field kompatibilitas data lama; selalu bernilai 0 karena tidak ada biaya tambahan. */
  serviceCharge: number;
  total: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Settings {
  /** Durasi satu reservasi (menit), dipakai untuk mengecek bentrok jadwal meja. */
  reservationDuration: number;
  slotInterval: number;
  openTime: string;
  closeTime: string;
  /** Field kompatibilitas pengaturan lama; selalu dipaksa menjadi 0. */
  serviceChargePercent: number;
  maxGuests: number;
  maxAdvanceDays: number;
  restaurantName: string;
  address: string;
  phone: string;
  email: string;
}

export interface Activity {
  id: string;
  message: string;
  actor: Actor;
  at: string;
}

export interface Session {
  userId: string;
  at: string;
}

export interface CartLine {
  menuId: string;
  quantity: number;
}

export interface ReservationDraft {
  draftId: string;
  customerName: string;
  phone: string;
  email: string;
  date: string;
  time: string;
  guests: number;
  tableId: string;
  mode: ReservationMode;
  notes: string;
}

export interface Database {
  users: User[];
  categories: Category[];
  menu: MenuItem[];
  tables: DiningTable[];
  reservations: Reservation[];
  orders: Order[];
  settings: Settings;
  activities: Activity[];
}
