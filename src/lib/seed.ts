import type { Category, DiningTable, MenuItem, Settings, TableStatus, User } from "./types";
import { hashPassword } from "./utils";

/** Data awal prototipe. Hanya dipakai bila data di localStorage belum ada atau rusak. */
const SEED_AT = "2025-01-01T08:00:00.000Z";

export const DEFAULT_SETTINGS: Settings = {
  reservationDuration: 120,
  slotInterval: 30,
  openTime: "10:00",
  closeTime: "22:00",
  serviceChargePercent: 0,
  maxGuests: 10,
  maxAdvanceDays: 60,
  restaurantName: "Nusantara Rasa",
  address: "Jl. Poris Gaga No. 99, Jakarta Barat",
  phone: "+62 21 555 0188",
  email: "halo@nusantararasa.id",
};

export const ADMIN_DEMO = { email: "admin@nusantararasa.id", password: "admin123" };

export const seedAdmin = (): User => ({
  id: "usr-admin",
  name: "Admin Nusantara Rasa",
  email: ADMIN_DEMO.email,
  phone: "+62 21 555 0188",
  passwordHash: hashPassword(ADMIN_DEMO.password),
  role: "admin",
  createdAt: SEED_AT,
});

export const seedCategories = (): Category[] => [
  { id: "cat-makanan-utama", name: "Makanan Utama", description: "Hidangan utama khas berbagai daerah di Indonesia.", kind: "makanan", createdAt: SEED_AT },
  { id: "cat-camilan", name: "Camilan Tradisional", description: "Kudapan tradisional untuk teman bersantai.", kind: "makanan", createdAt: SEED_AT },
  { id: "cat-lauk", name: "Lauk dan Pendamping", description: "Lauk dan hidangan pendamping untuk melengkapi santapan.", kind: "makanan", createdAt: SEED_AT },
  { id: "cat-minuman-tradisional", name: "Minuman Tradisional", description: "Minuman dingin khas Nusantara yang menyegarkan.", kind: "minuman", createdAt: SEED_AT },
  { id: "cat-minuman-hangat", name: "Minuman Hangat", description: "Minuman rempah hangat yang menenangkan.", kind: "minuman", createdAt: SEED_AT },
];

// [nama, kategori, deskripsi, harga, file foto, menu pilihan, tersedia]
const MENU_ROWS: Array<[string, string, string, number, string, boolean, boolean]> = [
  ["Nasi Goreng Kampung", "cat-makanan-utama", "Nasi goreng bumbu kecap dan terasi, disajikan dengan telur mata sapi, kerupuk, dan acar segar.", 45000, "nasi-goreng", true, true],
  ["Rendang Minang", "cat-makanan-utama", "Daging sapi dimasak perlahan selama delapan jam dengan santan dan rempah khas Sumatra Barat.", 68000, "rendang", true, true],
  ["Sate Ayam Madura", "cat-makanan-utama", "Sepuluh tusuk sate ayam bakar arang dengan saus kacang, kecap manis, bawang merah, dan lontong.", 48000, "sate-ayam", true, true],
  ["Soto Ayam Lamongan", "cat-makanan-utama", "Kuah kuning kunyit dengan suwiran ayam, soun, kol, telur rebus, dan taburan koya gurih.", 38000, "soto-ayam", false, true],
  ["Ayam Penyet Sambal Bawang", "cat-makanan-utama", "Ayam goreng bumbu kuning yang dipenyet bersama sambal bawang, lalapan, tahu, dan tempe.", 42000, "ayam-penyet", false, true],
  ["Nasi Uduk Betawi", "cat-makanan-utama", "Nasi gurih santan dengan telur balado, orek tempe, bihun goreng, sambal kacang, dan emping.", 40000, "nasi-uduk", false, true],
  ["Rawon Surabaya", "cat-makanan-utama", "Sup daging berkuah hitam kluwek dengan tauge pendek, telur asin, dan sambal terasi.", 52000, "rawon", true, true],
  ["Klepon Pandan", "cat-camilan", "Bola ketan pandan berisi gula aren cair, dibalut kelapa parut segar.", 22000, "klepon", true, true],
  ["Pastel Sayur", "cat-camilan", "Kulit renyah berisi sayuran, bihun, dan telur, disajikan dengan cabai rawit.", 18000, "pastel", false, true],
  ["Risoles Ragout", "cat-camilan", "Risoles berlapis tepung roti dengan isian ragout ayam dan sayuran yang lembut.", 20000, "risoles", false, true],
  ["Pisang Goreng Madu", "cat-camilan", "Pisang kepok goreng tepung renyah dengan siraman madu hutan dan wijen.", 24000, "pisang-goreng", false, true],
  ["Lumpia Semarang", "cat-camilan", "Lumpia goreng berisi rebung, udang, dan telur dengan saus tauco manis.", 28000, "lumpia", false, true],
  ["Gado-Gado Jakarta", "cat-lauk", "Sayuran rebus, lontong, tahu, tempe, dan telur dengan saus kacang hangat serta kerupuk.", 35000, "gado-gado", false, true],
  ["Tempe Goreng Garit", "cat-lauk", "Tempe goreng bumbu ketumbar dan bawang putih yang renyah di luar, lembut di dalam.", 15000, "tempe-goreng", false, true],
  ["Tahu Isi Sayur", "cat-lauk", "Tahu goreng berisi tauge, wortel, dan kol, disajikan dengan cabai rawit.", 18000, "tahu-isi", false, true],
  ["Perkedel Kentang", "cat-lauk", "Perkedel kentang dengan daging cincang, seledri, dan bawang goreng.", 16000, "perkedel", false, true],
  ["Es Cendol", "cat-minuman-tradisional", "Cendol pandan, santan segar, dan gula aren cair dengan es serut.", 22000, "es-cendol", true, true],
  ["Es Teler", "cat-minuman-tradisional", "Alpukat, kelapa muda, nangka, dan susu kental manis dengan es serut.", 28000, "es-teler", false, true],
  ["Es Dawet Ayu", "cat-minuman-tradisional", "Dawet tepung beras dengan santan, gula merah, dan aroma daun pandan.", 20000, "es-dawet", false, true],
  ["Es Teh Manis", "cat-minuman-tradisional", "Teh melati seduh segar dengan gula dan irisan lemon.", 10000, "es-teh-manis", false, true],
  ["Es Jeruk Peras", "cat-minuman-tradisional", "Perasan jeruk segar dengan sedikit gula dan es batu.", 15000, "es-jeruk", false, true],
  ["Wedang Jahe", "cat-minuman-hangat", "Seduhan jahe bakar, serai, cengkih, dan gula aren yang menghangatkan.", 18000, "wedang-jahe", false, true],
  ["Bandrek", "cat-minuman-hangat", "Minuman hangat khas Sunda dari jahe, kayu manis, dan rempah dengan santan.", 20000, "bandrek", false, true],
  ["Bajigur", "cat-minuman-hangat", "Minuman santan dan gula aren dengan aroma pandan dan sedikit jahe.", 20000, "bajigur", false, false],
  ["Teh Jahe", "cat-minuman-hangat", "Teh hitam hangat dengan jahe segar dan madu.", 15000, "teh-jahe", false, true],
];

export const seedMenu = (): MenuItem[] =>
  MENU_ROWS.map(([name, categoryId, description, price, image, featured, available], index) => ({
    id: `MN-${String(index + 1).padStart(3, "0")}`,
    name,
    categoryId,
    description,
    price,
    image: `/assets/menu/${image}.jpg`,
    featured,
    available,
    createdAt: SEED_AT,
    updatedAt: SEED_AT,
  }));

const TABLE_ROWS: Array<[string, number, string, TableStatus]> = [
  ["01", 2, "Dekat Jendela", "Tersedia"],
  ["02", 2, "Dekat Jendela", "Tersedia"],
  ["03", 2, "Dekat Jendela", "Tersedia"],
  ["04", 4, "Ruang Utama", "Tersedia"],
  ["05", 4, "Ruang Utama", "Tersedia"],
  ["06", 4, "Ruang Utama", "Tersedia"],
  ["07", 4, "Area Taman", "Tersedia"],
  ["08", 6, "Area Taman", "Tersedia"],
  ["09", 6, "Ruang Keluarga", "Tersedia"],
  ["10", 8, "Ruang Keluarga", "Tersedia"],
  ["11", 10, "Ruang Privat", "Tersedia"],
  ["12", 4, "Area Taman", "Tidak Tersedia"],
];

export const seedTables = (): DiningTable[] =>
  TABLE_ROWS.map(([number, capacity, area, status]) => ({ id: `tbl-${number}`, number, capacity, area, status, createdAt: SEED_AT }));
