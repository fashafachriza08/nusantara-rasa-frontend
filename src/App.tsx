import { useEffect, useMemo, useState, type FormEvent } from "react";
import { api, type CategoryInput, type MenuInput, type TableInput } from "./lib/api";
import { availableTimes, endTimeFor, type TableSlot } from "./lib/rules";
import { formatDate, formatDateTime, greeting, initials, localDateISO, addDays, money, uid } from "./lib/utils";
import type { Category, DiningTable, MenuItem, PaymentMethod, Reservation, ReservationDraft, ReservationStatus } from "./lib/types";
import { useApp } from "./store";
import { Icon, Logo, MenuImage, StatusBadge, EmptyState, QuantityStepper } from "./components/ui";

type Page = "home" | "menu" | "detail" | "cart" | "reservation" | "summary" | "payment" | "success" | "history" | "history-detail" | "auth" | "profile" | "admin";
type AdminSection = "Ringkasan" | "Kelola Reservasi" | "Kelola Menu" | "Kelola Kategori" | "Kelola Meja" | "Kelola Pesanan" | "Data Pelanggan" | "Laporan";

const DEFAULT_MENU_IMAGE = "/assets/menu/nasi-goreng.jpg";

function Header({ page, go, cartCount, user, logout }: { page: Page; go: (p: Page) => void; cartCount: number; user: ReturnType<typeof useApp>["user"]; logout: () => void }) {
  const [open, setOpen] = useState(false);
  const nav = (target: Page) => { go(target); setOpen(false); };
  return (
    <header className="site-header">
      <button className="logo-button" onClick={() => nav("home")} aria-label="Kembali ke beranda"><Logo /></button>
      <nav className={open ? "nav-open" : ""}>
        <button className={page === "home" ? "active" : ""} onClick={() => nav("home")}>Beranda</button>
        <button className={page === "menu" || page === "detail" ? "active" : ""} onClick={() => nav("menu")}>Daftar Menu</button>
        <button className={page === "reservation" || page === "summary" || page === "payment" ? "active" : ""} onClick={() => nav("reservation")}>Reservasi</button>
        <button onClick={() => { nav("home"); window.setTimeout(() => document.getElementById("story")?.scrollIntoView({ behavior: "smooth" }), 50); }}>Tentang Kami</button>
        {user && <button onClick={() => nav("history")}>Riwayat Reservasi</button>}
      </nav>
      <div className="header-actions">
        <button className="icon-button cart-button" onClick={() => nav("cart")} aria-label="Keranjang pesanan"><Icon name="cart" />{cartCount > 0 && <b>{cartCount}</b>}</button>
        {user ? <button className="btn btn-outline login-button" onClick={() => nav(user.role === "admin" ? "admin" : "profile")}>{user.name.split(" ")[0]}</button> : <button className="btn btn-outline login-button" onClick={() => nav("auth")}>Masuk</button>}
        <button className="mobile-menu" onClick={() => setOpen(!open)} aria-label="Buka menu"><Icon name={open ? "close" : "menu"} /></button>
      </div>
    </header>
  );
}

function Footer({ go }: { go: (p: Page) => void }) {
  return <footer>
    <div className="footer-grid">
      <div><Logo light /><p>Menghadirkan kekayaan kuliner Nusantara dalam suasana hangat dan nyaman di Jakarta.</p></div>
      <div><h4>Jelajahi</h4><button onClick={() => go("menu")}>Daftar Menu</button><button onClick={() => go("reservation")}>Reservasi</button><button onClick={() => go("home")}>Tentang Kami</button></div>
      <div><h4>Kunjungi</h4><p>Jl. Poris Gaga No. 99<br />Jakarta Barat</p><p>+62 21 555 0188</p></div>
      <div><h4>Jam Operasional</h4><p>Senin – Jumat<br />10.00 – 22.00</p><p>Sabtu – Minggu<br />10.00 – 22.00</p></div>
    </div>
    <div className="footer-bottom"><span>© {new Date().getFullYear()} Nusantara Rasa. Hak cipta dilindungi.</span><span>Rasa Nusantara, Cerita Indonesia.</span></div>
  </footer>;
}

function SectionTitle({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) {
  return <div className="section-title"><span>{eyebrow}</span><h2>{title}</h2>{text && <p>{text}</p>}</div>;
}

function Home({ go, menu, add, categoryName, selectMenu }: { go: (p: Page) => void; menu: MenuItem[]; add: (id: string, qty?: number) => void; categoryName: (id: string) => string; selectMenu: (id: string) => void }) {
  const featured = menu.filter((item) => item.available && item.featured).slice(0, 3);
  return <>
    <section className="hero">
      <div className="hero-copy">
        <span className="eyebrow">HIDANGAN DARI SELURUH NUSANTARA</span>
        <h1>Nikmati <em>Cita Rasa Asli</em> Indonesia</h1>
        <p>Jelajahi kekayaan resep tradisional dari berbagai daerah, disajikan dengan bahan pilihan dalam suasana yang hangat dan nyaman.</p>
        <div className="button-row"><button className="btn btn-primary" onClick={() => go("menu")}>Jelajahi Menu <Icon name="arrow" /></button><button className="btn btn-ghost" onClick={() => go("reservation")}>Reservasi Sekarang</button></div>
        <div className="hero-notes"><span><Icon name="leaf" /> Bahan pilihan</span><span><Icon name="star" /> Resep Nusantara</span></div>
      </div>
      <div className="hero-art"><img src="/assets/nusantara-hero.png" alt="Hidangan khas Indonesia" /><div className="hero-badge"><small>SEJAK</small><strong>1998</strong><span>Jakarta</span></div><div className="hero-caption"><span>01</span><p><strong>Rasa dari kekayaan Nusantara</strong>Dari Sumatra hingga Papua</p></div></div>
    </section>
    <section className="section featured">
      <SectionTitle eyebrow="PILIHAN UNTUK ANDA" title="Hidangan favorit penuh cerita" text="Nikmati pilihan resep khas Indonesia yang disiapkan dengan sepenuh hati." />
      <div className="menu-grid">{featured.map((item) => <MenuCard key={item.id} item={item} category={categoryName(item.categoryId)} go={go} add={add} selectMenu={selectMenu} />)}</div>
      <button className="text-link" onClick={() => go("menu")}>Lihat seluruh menu <Icon name="arrow" /></button>
    </section>
    <section className="story section" id="story">
      <div className="story-image"><img src="/assets/nusantara-interior.png" alt="Suasana restoran Nusantara Rasa" /><blockquote>“Setiap rempah menyimpan cerita.”</blockquote></div>
      <div className="story-copy"><SectionTitle eyebrow="FILOSOFI KAMI" title="Tradisi yang diolah dengan sepenuh hati" /><p>Dapur kami merayakan kekayaan kuliner Indonesia. Kami menjaga cita rasa resep turun-temurun dan menyajikannya dengan bahan berkualitas serta keramahan khas Nusantara.</p><div className="values"><div><span>01</span><h3>Berakar pada tradisi</h3><p>Resep khas daerah yang dijaga keasliannya.</p></div><div><span>02</span><h3>Bahan pilihan</h3><p>Bahan segar untuk menjaga kualitas hidangan.</p></div><div><span>03</span><h3>Pelayanan hangat</h3><p>Keramahan untuk setiap pelanggan.</p></div></div></div>
    </section>
    <section className="visit section"><SectionTitle eyebrow="KAMI MENUNGGU KUNJUNGAN ANDA" title="Temukan meja untuk momen istimewa" /><div className="visit-grid"><div><Icon name="pin" /><h3>Lokasi Kami</h3><p>Jl. Poris Gaga No. 99<br />Jakarta Barat</p><a href="https://maps.google.com" target="_blank" rel="noreferrer">Lihat Lokasi <Icon name="arrow" size={16} /></a></div><div><Icon name="clock" /><h3>Jam Operasional</h3><p>Setiap hari<br />10.00 – 22.00 WIB</p></div><div><Icon name="phone" /><h3>Hubungi Kami</h3><p>+62 21 555 0188<br />halo@nusantararasa.id</p></div><div className="visit-cta"><p>Merencanakan kunjungan?</p><h3>Kami siapkan meja terbaik untuk Anda.</h3><button className="btn btn-cream" onClick={() => go("reservation")}>Mulai Reservasi <Icon name="arrow" /></button></div></div></section>
  </>;
}

function MenuCard({ item, category, go, add, selectMenu }: { item: MenuItem; category: string; go: (p: Page) => void; add: (id: string, qty?: number) => void; selectMenu: (id: string) => void }) {
  return <article className="menu-card"><button className="card-image-button" onClick={() => { selectMenu(item.id); go("detail"); }}><MenuImage src={item.image} alt={item.name} label={item.available ? "TERSEDIA" : "HABIS"} dim={!item.available} /></button><div className="menu-card-copy"><span className="category-label">{category}</span><h3>{item.name}</h3><p>{item.description}</p><div><strong>{money(item.price)}</strong><button disabled={!item.available} onClick={() => add(item.id)}>Tambah <span>+</span></button></div></div></article>;
}

function MenuPage({ items, categories, go, add, selectMenu }: { items: MenuItem[]; categories: Category[]; go: (p: Page) => void; add: (id: string, qty?: number) => void; selectMenu: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("semua");
  const { cartItems, cartCount, cartSubtotal } = useApp();
  const categoryName = (id: string) => categories.find((c) => c.id === id)?.name ?? "Tanpa Kategori";
  const filtered = items.filter((item) => (category === "semua" || item.categoryId === category) && item.name.toLowerCase().includes(query.toLowerCase()) && item.available);
  return <main><div className="page-hero"><span>DARI DAPUR KAMI</span><h1>Jelajahi <em>Ragam Rasa Nusantara</em></h1><p>Pilih hidangan dan minuman khas Indonesia yang ingin Anda nikmati.</p></div><section className="menu-page section">
    <div className="filter-bar"><div className="search-box"><Icon name="search" /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari makanan atau minuman..." /></div><div className="filter-tabs"><button className={category === "semua" ? "active" : ""} onClick={() => setCategory("semua")}>Semua Menu</button>{categories.map((c) => <button key={c.id} className={category === c.id ? "active" : ""} onClick={() => setCategory(c.id)}>{c.name}</button>)}</div></div>
    <div className="results-head"><p><strong>{filtered.length}</strong> menu tersedia</p><span>Harga dalam Rupiah</span></div>
    <div className="menu-grid">{filtered.map((item) => <MenuCard key={item.id} item={item} category={categoryName(item.categoryId)} go={go} add={add} selectMenu={selectMenu} />)}</div>
    {filtered.length === 0 && <EmptyState icon="search" title="Menu tidak ditemukan" text="Coba kata kunci atau kategori lainnya." />}
    {cartCount > 0 && <aside className="menu-selection-bar" aria-live="polite"><div className="menu-selection-copy"><span className="menu-selection-icon"><Icon name="cart" /></span><div><strong>{cartCount} item dipilih dari {cartItems.length} jenis menu</strong><small>Subtotal pesanan {money(cartSubtotal)}</small></div></div><button className="btn btn-primary" onClick={() => go("reservation")}>Kembali ke Reservasi <Icon name="arrow" /></button></aside>}
  </section></main>;
}

function DetailPage({ item, category, go, add }: { item: MenuItem | undefined; category: string; go: (p: Page) => void; add: (id: string, qty?: number) => void }) {
  const [qty, setQty] = useState(1);
  if (!item) return <main className="section"><EmptyState title="Menu tidak ditemukan" action={<button className="btn btn-primary" onClick={() => go("menu")}>Kembali ke Daftar Menu</button>} /></main>;
  return <main className="detail-page section"><button className="back-link" onClick={() => go("menu")}>← Kembali ke Daftar Menu</button><div className="detail-grid"><MenuImage src={item.image} alt={item.name} className="detail-image" /><div className="detail-copy"><span className="category-label">{category}</span><h1>{item.name}</h1><p>{item.description}</p><h2>{money(item.price)}</h2><p>{item.available ? "Menu tersedia dan dapat dipesan." : "Menu sedang tidak tersedia."}</p><label>Jumlah Pesanan</label><div className="detail-actions"><QuantityStepper value={qty} onChange={setQty} max={50} label="pesanan" disabled={!item.available} /><button className="btn btn-primary grow" disabled={!item.available} onClick={() => { add(item.id, qty); go("cart"); }}><Icon name="cart" /> Tambah ke Pesanan · {money(item.price * qty)}</button></div></div></div></main>;
}

function CartPage({ go }: { go: (p: Page) => void }) {
  const { cartItems, setCartQty, removeFromCart, cartSubtotal, notify } = useApp();
  return <main className="cart-page section"><div className="page-heading"><span>KERANJANG PESANAN</span><h1>Siapkan hidangan pilihan Anda</h1><p>Periksa kembali makanan dan minuman sebelum melanjutkan reservasi.</p></div>
    {cartItems.length ? <div className="cart-layout"><div>{cartItems.map(({ item, quantity, subtotal }) => <div className="cart-row" key={item.id}><MenuImage src={item.image} alt={item.name} /><div className="cart-item-copy"><span>Menu</span><h3>{item.name}</h3><p>{money(item.price)} per porsi</p></div><QuantityStepper value={quantity} onChange={(v) => setCartQty(item.id, v)} max={50} label={item.name} /><strong>{money(subtotal)}</strong><button className="remove" onClick={() => removeFromCart(item.id)} aria-label={`Hapus ${item.name}`}><Icon name="trash" /></button></div>)}</div><aside className="today-card"><h3>Rincian Harga</h3><div className="service-row"><span>Jumlah item</span><b>{cartItems.reduce((n, item) => n + item.quantity, 0)}</b></div><div className="service-row"><span>Total menu</span><b>{money(cartSubtotal)}</b></div><hr /><div className="service-total"><strong>{money(cartSubtotal)}</strong><span>Total pesanan tanpa biaya tambahan</span></div><button className="btn btn-primary full" onClick={() => { if (cartItems.length) go("reservation"); }}>Lanjutkan ke Reservasi <Icon name="arrow" /></button><button className="text-link" onClick={() => go("menu")}>Tambah Menu Lain</button></aside></div> : <EmptyState icon="cart" title="Keranjang pesanan masih kosong" text="Pilih makanan atau minuman khas Nusantara untuk memulai." action={<button className="btn btn-primary" onClick={() => go("menu")}>Jelajahi Menu</button>} />}
  </main>;
}

const RESERVATION_STEPS = ["Data Pemesan", "Jadwal Kunjungan", "Pilih Meja", "Pilihan Pesanan", "Ringkasan & Pembayaran"];

function ReservationWizardHeader({ currentStep, go }: { currentStep: number; go: (p: Page) => void }) {
  return (
    <header className="nr-v3-topbar">
      <div className="nr-v3-topbar-brand">
        <button type="button" className="nr-v3-brand-button" onClick={() => go("home")} aria-label="Kembali ke beranda"><Logo light /></button>
        <div className="nr-v3-topbar-right"><button type="button" className="nr-v3-back-home" onClick={() => go("home")}>Kembali ke Beranda</button><span className="nr-v3-active-badge"><i /> Reservasi aktif</span></div>
      </div>
      <ol className="nr-v3-progress" aria-label="Tahapan reservasi">
        {RESERVATION_STEPS.map((label, index) => {
          const stepNumber = index + 1;
          const complete = stepNumber < currentStep;
          const active = stepNumber === currentStep;
          return <li key={label} className={`${complete ? "is-complete" : ""} ${active ? "is-active" : ""}`}>
            <div className="nr-v3-progress-label"><span>{String(stepNumber).padStart(2, "0")} {index === 0 ? "Data Tamu" : index === 1 ? "Jadwal" : index === 2 ? "Meja" : index === 3 ? "Pesanan" : "Ringkasan & Bayar"}</span>{complete && <Icon name="check" size={13} />}</div>
            <span className="nr-v3-progress-track"><i /></span>
          </li>;
        })}
      </ol>
    </header>
  );
}

function ReservationPage({ go }: { go: (p: Page) => void }) {
  const { data, user, cart, cartItems, cartCount, cartSubtotal, setCartQty, removeFromCart, draft, saveDraft, notify } = useApp();
  const [name, setName] = useState(draft?.customerName ?? user?.name ?? "");
  const [phone, setPhone] = useState(draft?.phone ?? user?.phone ?? "");
  const [email, setEmail] = useState(draft?.email ?? user?.email ?? "");
  const [date, setDate] = useState(draft?.date ?? localDateISO());
  const [time, setTime] = useState(draft?.time ?? "");
  const [guests, setGuests] = useState(draft?.guests ?? 2);
  const [tableId, setTableId] = useState(draft?.tableId ?? "");
  const [mode, setMode] = useState<"meja" | "meja_menu">(draft?.mode ?? "meja");
  const [notes, setNotes] = useState(draft?.notes ?? "");
  const [slots, setSlots] = useState<TableSlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [tableAreaFilter, setTableAreaFilter] = useState("Semua Area");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [continuing, setContinuing] = useState(false);
  const [currentStep, setCurrentStep] = useState<number>(() => draft?.tableId ? 4 : draft?.time ? 3 : draft?.customerName ? 2 : 1);
  const times = useMemo(() => availableTimes(data.settings, date), [data.settings, date]);
  const maxDate = addDays(localDateISO(), data.settings.maxAdvanceDays);
  const tableAreas = useMemo(() => ["Semua Area", ...Array.from(new Set(slots.map((slot) => slot.table.area))).sort((a, b) => a.localeCompare(b, "id"))], [slots]);
  const visibleSlots = useMemo(() => tableAreaFilter === "Semua Area" ? slots : slots.filter((slot) => slot.table.area === tableAreaFilter), [slots, tableAreaFilter]);

  useEffect(() => {
    if (time && !times.includes(time)) { setTime(""); setTableId(""); }
  }, [date, times, time]);

  useEffect(() => {
    let active = true;
    setLoadingSlots(true);
    api.getAvailability(date, time || times[0] || "10:00", guests).then((result) => {
      if (active) setSlots(result);
    }).catch(() => {
      if (active) setSlots([]);
    }).finally(() => { if (active) setLoadingSlots(false); });
    return () => { active = false; };
  }, [date, time, guests, times]);

  useEffect(() => {
    if (!tableId || !slots.length) return;
    const selected = slots.find((slot) => slot.table.id === tableId);
    if (selected && (!selected.fits || selected.state !== "Tersedia")) setTableId("");
  }, [slots, tableId]);

  useEffect(() => {
    if (tableAreaFilter !== "Semua Area" && !slots.some((slot) => slot.table.area === tableAreaFilter)) setTableAreaFilter("Semua Area");
  }, [slots, tableAreaFilter]);

  const currentDraft = (): ReservationDraft => ({
    draftId: draft?.draftId ?? uid("draft"), customerName: name.trim(), phone: phone.trim(), email: email.trim(), date, time, guests, tableId, mode, notes: notes.trim(),
  });
  const saveCurrentDraft = () => saveDraft(currentDraft());
  const selectedSlot = slots.find((slot) => slot.table.id === tableId);
  const selectedTable = selectedSlot?.table ?? data.tables.find((table) => table.id === tableId);
  const selectedTableValid = Boolean(selectedSlot && selectedSlot.fits && selectedSlot.state === "Tersedia");
  const orderTotal = mode === "meja_menu" ? cartSubtotal : 0;

  const advanceStep = async (event?: FormEvent) => {
    event?.preventDefault();
    if (continuing) return;
    const nextErrors: Record<string, string> = {};

    if (currentStep === 1) {
      if (!name.trim()) nextErrors.customerName = "Nama lengkap wajib diisi.";
      if (!phone.trim()) nextErrors.phone = "Nomor telepon wajib diisi.";
      else if (phone.replace(/\D/g, "").length < 8 || phone.replace(/\D/g, "").length > 15) nextErrors.phone = "Nomor telepon harus terdiri dari 8–15 angka.";
      if (!email.trim()) nextErrors.email = "Email wajib diisi.";
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) nextErrors.email = "Format email belum benar.";
      if (Object.keys(nextErrors).length) { setErrors(nextErrors); notify("Periksa kembali data pemesan yang belum lengkap.", "error"); return; }
      saveCurrentDraft(); setErrors({}); setCurrentStep(2); window.scrollTo({ top: 0, behavior: "smooth" }); return;
    }

    if (currentStep === 2) {
      if (!date) nextErrors.date = "Tanggal reservasi wajib dipilih.";
      else if (date < localDateISO() || date > maxDate) nextErrors.date = "Pilih tanggal dalam rentang reservasi yang tersedia.";
      if (!time) nextErrors.time = "Jam kedatangan wajib dipilih.";
      else if (!times.includes(time)) nextErrors.time = "Jam tersebut tidak tersedia. Silakan pilih jam lain.";
      if (!guests || guests < 1 || guests > data.settings.maxGuests) nextErrors.guests = "Jumlah pengunjung tidak valid.";
      if (Object.keys(nextErrors).length) { setErrors(nextErrors); notify("Lengkapi jadwal kunjungan sebelum melanjutkan.", "error"); return; }
      saveCurrentDraft(); setErrors({}); setCurrentStep(3); window.scrollTo({ top: 0, behavior: "smooth" }); return;
    }

    if (currentStep === 3) {
      if (!time) nextErrors.time = "Pilih tanggal dan jam terlebih dahulu.";
      else if (loadingSlots) { notify("Ketersediaan meja sedang diperiksa. Coba lagi sebentar.", "error"); return; }
      if (!tableId) nextErrors.tableId = "Pilih salah satu meja yang tersedia.";
      else if (!selectedTableValid) nextErrors.tableId = "Meja ini tidak tersedia atau kapasitasnya tidak mencukupi. Pilih meja lain.";
      if (Object.keys(nextErrors).length) { setErrors(nextErrors); notify("Pilih meja yang tersedia sebelum melanjutkan.", "error"); return; }
      saveCurrentDraft(); setErrors({}); setCurrentStep(4); window.scrollTo({ top: 0, behavior: "smooth" }); return;
    }

    if (currentStep === 4) {
      if (mode === "meja_menu" && cartItems.length === 0) {
        setErrors({ order: "Tambahkan minimal satu makanan atau minuman, atau pilih Reservasi Tempat Saja." });
        notify("Pesanan masih kosong. Tambahkan menu terlebih dahulu.", "error");
        return;
      }
      setContinuing(true);
      try {
        const next = currentDraft();
        const result = await api.checkReservation(next, mode === "meja_menu" ? cart : []);
        if (!result.ok) {
          const fieldErrors = result.fieldErrors ?? {};
          setErrors(fieldErrors);
          if (fieldErrors.customerName || fieldErrors.phone || fieldErrors.email) setCurrentStep(1);
          else if (fieldErrors.date || fieldErrors.time || fieldErrors.guests) setCurrentStep(2);
          else if (fieldErrors.tableId) setCurrentStep(3);
          notify(result.error, "error");
          return;
        }
        saveDraft(next); setErrors({}); go("summary");
      } finally { setContinuing(false); }
    }
  };

  const goBack = () => {
    saveCurrentDraft(); setErrors({}); setCurrentStep((step) => Math.max(1, step - 1)); window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const goToMenu = () => { saveCurrentDraft(); go("menu"); };

  if (!user) return <main className="section"><EmptyState title="Masuk untuk Melakukan Reservasi" text="Silakan masuk atau buat akun pelanggan agar reservasi tersimpan pada riwayat Anda." action={<><button className="btn btn-primary" onClick={() => go("auth")}>Masuk atau Daftar</button><button className="btn btn-ghost" onClick={() => go("menu")}>Lihat Menu</button></>} /></main>;

  const stepCopy = [
    { eyebrow: "LANGKAH 01 DARI 05", title: "Data Pemesan", description: "Mulai dengan mengisi informasi kontak yang akan digunakan untuk reservasi." },
    { eyebrow: "LANGKAH 02 DARI 05", title: "Jadwal Kunjungan", description: "Tentukan tanggal, jam kedatangan, dan jumlah orang yang akan datang." },
    { eyebrow: "LANGKAH 03 DARI 05", title: "Pilih Meja Favorit Anda", description: "Pilih meja yang sesuai dengan jumlah pengunjung dan area yang Anda sukai." },
    { eyebrow: "LANGKAH 04 DARI 05", title: "Pilihan Pesanan", description: "Tentukan apakah ingin memesan menu sekarang atau saat tiba di restoran." },
  ][currentStep - 1];

  const bottomSummary = <div className="nr-v3-bottom-summary">
    {currentStep >= 3 && <><span><Icon name="armchair" size={17} /> {selectedTable ? `Meja ${selectedTable.number}` : "Meja belum dipilih"}</span><i /></>}
    {currentStep >= 4 && <><span><Icon name="cart" size={17} /> {mode === "meja_menu" ? `${cartCount} item` : "Tempat saja"}</span><i /></>}
    <div><small>{currentStep >= 4 ? "Total pesanan" : `Tahap ${currentStep} dari 5`}</small><strong>{currentStep >= 4 ? money(orderTotal) : RESERVATION_STEPS[currentStep - 1]}</strong></div>
  </div>;

  return (
    <main className="nr-reservation-v3">
      <form className="nr-v3-form" onSubmit={advanceStep}>
        <ReservationWizardHeader currentStep={currentStep} go={go} />
        <div className="nr-v3-content nr-v3-wizard-content">
          <div className="nr-v3-intro">
            <div><span className="nr-v3-eyebrow">RESERVASI RESTORAN · {stepCopy.eyebrow}</span><h1>{stepCopy.title}</h1><p>{stepCopy.description}</p></div>
            <div className="nr-v3-intro-note"><Icon name="info" size={17} /><span>Durasi reservasi {data.settings.reservationDuration / 60} jam. Data yang sudah diisi akan tersimpan saat Anda melanjutkan.</span></div>
          </div>

          {currentStep === 1 && <section className="nr-v3-panel nr-v3-step-panel">
            <div className="nr-v3-section-heading"><span>01</span><div><h2>Data Pemesan</h2><p>Pastikan informasi kontak Anda benar agar restoran dapat menghubungi Anda.</p></div></div>
            <div className="nr-v3-fields nr-v3-fields-three">
              <label>Nama Lengkap<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Masukkan nama lengkap" autoComplete="name" />{errors.customerName && <small className="field-error">{errors.customerName}</small>}</label>
              <label>Nomor Telepon<input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Contoh: 0812 3456 7890" autoComplete="tel" inputMode="tel" />{errors.phone && <small className="field-error">{errors.phone}</small>}</label>
              <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" autoComplete="email" />{errors.email && <small className="field-error">{errors.email}</small>}</label>
            </div>
            <div className="nr-v3-step-helper"><Icon name="shield" size={17}/><span>Informasi ini digunakan untuk detail reservasi dan pemberitahuan dari restoran.</span></div>
          </section>}

          {currentStep === 2 && <section className="nr-v3-panel nr-v3-step-panel">
            <div className="nr-v3-section-heading"><span>02</span><div><h2>Jadwal Kunjungan</h2><p>Pilih waktu yang sesuai dengan rencana kunjungan Anda.</p></div></div>
            <div className="nr-v3-schedule-grid">
              <label className="nr-v3-schedule-field"><span><Icon name="calendar" />Tanggal Reservasi</span><input type="date" min={localDateISO()} max={maxDate} value={date} onChange={(e) => { setDate(e.target.value); setTableId(""); }} />{errors.date && <small className="field-error">{errors.date}</small>}</label>
              <label className="nr-v3-schedule-field"><span><Icon name="clock" />Jam Kedatangan</span><select value={time} onChange={(e) => { setTime(e.target.value); setTableId(""); }}><option value="">Pilih jam kedatangan</option>{times.map((t) => <option key={t} value={t}>{t} WIB</option>)}</select>{errors.time && <small className="field-error">{errors.time}</small>}{times.length === 0 && <small className="field-error">Tidak ada jadwal tersedia untuk tanggal ini.</small>}</label>
              <label className="nr-v3-schedule-field"><span><Icon name="users" />Jumlah Pengunjung</span><select value={guests} onChange={(e) => { setGuests(Number(e.target.value)); setTableId(""); }} >{Array.from({ length: data.settings.maxGuests }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} orang</option>)}</select>{errors.guests && <small className="field-error">{errors.guests}</small>}</label>
            </div>
            <div className="nr-v3-visit-summary"><span><Icon name="calendar"/> {date ? formatDate(date, "long") : "Tanggal belum dipilih"}</span><span><Icon name="clock"/> {time ? `${time} WIB` : "Jam belum dipilih"}</span><span><Icon name="users"/> {guests} pengunjung</span></div>
          </section>}

          {currentStep === 3 && <section className="nr-v3-panel nr-v3-table-panel nr-v3-step-panel">
            <div className="nr-v3-section-heading"><span>03</span><div><h2>Pilih Meja Favorit Anda</h2><p>Meja yang ditampilkan mengikuti tanggal, jam, jumlah pengunjung, dan durasi reservasi {data.settings.reservationDuration / 60} jam.</p></div></div>
            {!time ? <div className="nr-v3-empty-note"><Icon name="calendar" size={18} /> Pilih tanggal dan jam pada langkah sebelumnya untuk melihat meja yang tersedia.</div> : loadingSlots ? <div className="nr-v3-empty-note"><Icon name="refresh" size={18} /> Sedang memeriksa ketersediaan meja...</div> : <>
              <div className="nr-v3-table-toolbar"><div className="nr-v3-area-filters" role="group" aria-label="Filter area meja">{tableAreas.map((area) => <button type="button" key={area} className={tableAreaFilter === area ? "active" : ""} aria-pressed={tableAreaFilter === area} onClick={() => setTableAreaFilter(area)}>{area}</button>)}</div><div className="nr-v3-table-legend"><span><i className="available" /> Tersedia</span><span><i className="selected" /> Dipilih</span><span><i className="unavailable" /> Tidak tersedia</span><b>{visibleSlots.length} meja</b></div></div>
              {visibleSlots.length > 0 ? <div className="nr-v3-table-grid">{visibleSlots.map(({ table, state, fits }) => {
                const disabled = !fits || state !== "Tersedia";
                const isSelected = tableId === table.id;
                const statusLabel = !fits ? "Kapasitas kurang" : state === "Sudah Dipesan" ? "Sudah dipesan" : state === "Tidak Tersedia" ? "Tidak tersedia" : isSelected ? "Dipilih" : "Tersedia";
                return <button type="button" key={table.id} className={`nr-v3-table-card ${isSelected ? "is-selected" : ""} ${disabled ? "is-unavailable" : ""}`} onClick={() => setTableId(table.id)} disabled={disabled} aria-pressed={isSelected}><span className="nr-v3-table-card-top"><span className="nr-v3-table-icon"><Icon name="table" size={19}/></span>{isSelected ? <Icon name="checkCircle" size={17}/> : <span className="nr-v3-table-number">#{table.number}</span>}</span><strong>Meja {table.number}</strong><small><Icon name="users" size={13}/> Kapasitas {table.capacity} orang</small><span className={`nr-v3-table-status ${disabled ? "muted" : isSelected ? "chosen" : "ready"}`}>{statusLabel}</span></button>;
              })}</div> : <div className="nr-v3-empty-note">Tidak ada meja pada area ini. Silakan pilih area lainnya.</div>}
              {selectedTable && <div className="nr-v3-selected-table"><span><Icon name="checkCircle" size={18}/><span><strong>Meja {selectedTable.number} dipilih</strong><small>{selectedTable.area} · Kapasitas {selectedTable.capacity} orang</small></span></span><button type="button" onClick={() => setTableId("")}>Ubah pilihan</button></div>}
            </>}
            {errors.tableId && <small className="field-error">{errors.tableId}</small>}
          </section>}

          {currentStep === 4 && <>
            <section className="nr-v3-panel nr-v3-order-section nr-v3-step-panel">
              <div className="nr-v3-section-heading"><span>04</span><div><h2>Pilihan Pesanan</h2><p>Tentukan apakah Anda ingin memesan menu sekarang atau saat tiba di restoran.</p></div></div>
              <div className="nr-v3-order-layout">
                <div className="nr-v3-order-options-column">
                  <div className="nr-v3-order-mode-grid">
                    <button type="button" aria-pressed={mode === "meja"} className={mode === "meja" ? "is-selected" : ""} onClick={() => { setMode("meja"); setErrors({}); }}><span className="nr-v3-mode-icon"><Icon name="table"/></span><span className="nr-v3-mode-copy"><strong>Reservasi Tempat Saja</strong><small>Pesan meja terlebih dahulu. Makanan dan minuman dapat dipilih saat tiba.</small></span>{mode === "meja" && <span className="nr-v3-mode-check"><Icon name="check" size={13}/> Dipilih</span>}</button>
                    <button type="button" aria-pressed={mode === "meja_menu"} className={mode === "meja_menu" ? "is-selected" : ""} onClick={() => { setMode("meja_menu"); setErrors({}); }}><span className="nr-v3-mode-icon"><Icon name="utensils"/></span><span className="nr-v3-mode-copy"><strong>Reservasi dan Pesan Menu</strong><small>Pilih makanan dan minuman sekarang agar pesanan dapat disiapkan sebelum Anda tiba.</small></span>{mode === "meja_menu" && <span className="nr-v3-mode-check"><Icon name="check" size={13}/> Dipilih</span>}</button>
                  </div>
                  <div className="nr-v3-order-guidance"><Icon name={mode === "meja_menu" ? "utensils" : "checkCircle"} size={17}/><p>{mode === "meja_menu" ? "Periksa kembali makanan dan minuman pada rincian pesanan. Anda masih dapat mengubah jumlah atau menghapus menu." : "Anda memilih reservasi tempat saja. Makanan dan minuman dapat dipesan langsung saat tiba di restoran."}</p></div>
                  {mode === "meja_menu" && <button type="button" className="btn btn-outline nr-v3-add-menu-button" onClick={goToMenu}><Icon name="plus" size={16}/> {cartItems.length ? "Tambah Menu Lain" : "Pilih Makanan dan Minuman"}</button>}
                </div>
                <div className="nr-v3-order-panel">
                  {mode === "meja_menu" ? <>
                    <div className="nr-v3-order-head"><div><span className="nr-v3-eyebrow">PESANAN ANDA</span><h3>Periksa Pilihan Menu</h3><p>Rincian pesanan ditampilkan langsung di sini.</p></div><span className="nr-v3-order-count">{cartItems.length} jenis · {cartCount} item</span></div>
                    {cartItems.length > 0 ? <div className="nr-v3-order-lines">{cartItems.map(({ item, quantity, subtotal }) => <div className="nr-v3-order-line" key={item.id}><MenuImage src={item.image} alt={item.name}/><div className="nr-v3-order-copy"><strong>{item.name}</strong><small>{money(item.price)} per porsi</small><b>{money(subtotal)}</b></div><QuantityStepper value={quantity} onChange={(next) => setCartQty(item.id, next)} max={50} label={item.name}/><button type="button" className="nr-v3-order-remove" aria-label={`Hapus ${item.name} dari pesanan`} onClick={() => removeFromCart(item.id)}><Icon name="trash" size={17}/></button></div>)}</div> : <div className="nr-v3-order-empty"><Icon name="cart" size={23}/><div><strong>Belum ada menu yang dipilih</strong><p>Pilih minimal satu makanan atau minuman untuk menggunakan layanan pre-order.</p></div></div>}
                    <div className="nr-v3-order-footer"><span><small>{cartItems.length} jenis menu · {cartCount} item</small><strong>{money(cartSubtotal)}</strong></span></div>
                  </> : <div className="nr-v3-table-only nr-v3-table-only-panel"><Icon name="armchair" size={22}/><div><strong>Reservasi tempat saja</strong><p>Anda belum perlu memilih menu. Makanan dan minuman dapat dipesan langsung saat tiba di restoran.</p><small className="nr-v3-zero-total">Total pesanan: {money(0)}</small></div></div>}
                </div>
              </div>
              {errors.order && <small className="field-error nr-v3-order-error">{errors.order}</small>}
            </section>
            <section className="nr-v3-panel nr-v3-notes-panel nr-v3-step-panel">
              <div className="nr-v3-section-heading"><span>05</span><div><h2>Catatan Tambahan</h2><p>Sampaikan kebutuhan khusus selama kunjungan, jika ada.</p></div></div>
              <label className="nr-v3-notes-field"><textarea value={notes} maxLength={300} onChange={(e) => setNotes(e.target.value)} placeholder="Contoh: kebutuhan kursi bayi, perayaan ulang tahun, atau informasi alergi..."/><small>{notes.length}/300 karakter</small></label>
            </section>
          </>}
        </div>

        <div className="nr-v3-bottom-bar nr-v3-wizard-bottom">
          {bottomSummary}
          <div className="nr-v3-step-buttons">
            {currentStep > 1 && <button className="btn btn-ghost" type="button" onClick={goBack}><Icon name="back"/> Kembali</button>}
            <button className="btn btn-primary" type="submit" disabled={continuing || (currentStep === 3 && loadingSlots)}>{continuing ? "Memeriksa..." : currentStep === 4 ? "Lanjut ke Ringkasan & Pembayaran" : `Lanjut ke ${RESERVATION_STEPS[currentStep]}`} <Icon name="arrow"/></button>
          </div>
        </div>
      </form>
    </main>
  );
}

function SummaryPage({ go, onConfirmed }: { go: (p: Page) => void; onConfirmed: (r: Reservation) => void }) {
  const { draft, data, cart, cartItems, notify, clearDraft } = useApp();
  const [busy, setBusy] = useState(false);
  const table = data.tables.find((t) => t.id === draft?.tableId);
  const orderLines = draft?.mode === "meja_menu" ? cartItems : [];
  const subtotal = orderLines.reduce((sum, line) => sum + line.subtotal, 0);
  if (!draft || !table) return <main className="section"><EmptyState title="Data reservasi belum tersedia" text="Silakan isi formulir reservasi terlebih dahulu." action={<button className="btn btn-primary" onClick={() => go("reservation")}>Isi Formulir Reservasi</button>} /></main>;
  const confirm = async () => {
    setBusy(true);
    try {
      const result = await api.createReservation(draft, draft.mode === "meja_menu" ? cart : []);
      if (!result.ok) { notify(result.error, "error"); if (result.fieldErrors) go("reservation"); return; }
      clearDraft();
      onConfirmed(result.data);
    } finally { setBusy(false); }
  };
  return <main className="summary-page section"><div className="page-heading"><span>PERIKSA KEMBALI</span><h1>Ringkasan Reservasi</h1><p>Pastikan seluruh informasi sudah benar. Setelah reservasi dibuat, Anda akan diarahkan ke halaman pembayaran untuk menyelesaikan tagihan pre-order.</p></div><div className="summary-card"><div className="summary-top"><div><span>RESERVASI ATAS NAMA</span><h2>{draft.customerName}</h2><p>{draft.phone} · {draft.email}</p></div><div className="status-pill">Siap dikirim</div></div><div className="summary-facts"><div><Icon name="calendar" /><span>Jadwal Kunjungan<strong>{formatDate(draft.date)}<br />{draft.time} WIB – {endTimeFor(draft.time, data.settings)} WIB</strong></span></div><div><Icon name="users" /><span>Jumlah Pengunjung<strong>{draft.guests} orang</strong></span></div><div><Icon name="table" /><span>Detail Meja<strong>Meja {table.number} · {table.area}<br />Kapasitas {table.capacity} orang</strong></span></div></div><div className="summary-order"><h3>Pesanan</h3>{draft.mode === "meja" ? <p>Reservasi tempat saja. Makanan dan minuman dipesan langsung di restoran.</p> : <>{orderLines.map((line) => <div key={line.item.id}><span>{line.quantity} × {line.item.name}</span><strong>{money(line.subtotal)}</strong></div>)}<div className="total"><span>Total Pembayaran</span><strong>{money(subtotal)}</strong></div></>}</div>{draft.notes && <div className="summary-note"><Icon name="leaf" /><p><strong>Catatan Tambahan</strong>{draft.notes}</p></div>}<div className="summary-actions"><button className="btn btn-ghost" onClick={() => go("reservation")}>Ubah Data</button><button className="btn btn-primary" disabled={busy} onClick={confirm}>{busy ? "Menyimpan..." : (draft.mode === "meja_menu" && subtotal > 0 ? "Konfirmasi dan Lanjutkan ke Pembayaran" : "Konfirmasi Reservasi")} <Icon name="check" /></button></div></div></main>;
}

function PaymentPage({ reservationId, go, onPaid }: { reservationId: string; go: (p: Page) => void; onPaid: (r: Reservation) => void }) {
  const { data, notify } = useApp();
  const [method, setMethod] = useState<PaymentMethod>("QRIS");
  const [busy, setBusy] = useState(false);
  const reservation = data.reservations.find((r) => r.id === reservationId);
  const order = data.orders.find((o) => o.reservationId === reservationId);
  const paymentStatus = reservation?.paymentStatus ?? (reservation?.orderTotal ? "Belum Dibayar" : "Tidak Diperlukan");

  if (!reservation) return <main className="section"><EmptyState title="Data pembayaran tidak ditemukan" text="Silakan buka riwayat reservasi untuk memeriksa pesanan Anda." action={<button className="btn btn-primary" onClick={() => go("history")}>Lihat Riwayat Reservasi</button>} /></main>;
  if (paymentStatus === "Dibayar") return <main className="section"><div className="payment-result"><span className="payment-result-icon">✓</span><span className="payment-kicker">PEMBAYARAN SELESAI</span><h1>Tagihan sudah dibayar</h1><p>Pembayaran untuk reservasi <strong>{reservation.code}</strong> sudah tercatat pada prototipe lokal. Tidak ada dana yang dipindahkan.</p><button className="btn btn-primary" onClick={() => go("history")}>Lihat Riwayat Reservasi</button></div></main>;
  if (reservation.orderTotal <= 0 || paymentStatus === "Tidak Diperlukan") return <main className="section"><div className="payment-result"><span className="payment-result-icon">✓</span><span className="payment-kicker">RESERVASI TEMPAT</span><h1>Tidak ada tagihan menu</h1><p>Reservasi tempat saja tidak memiliki tagihan makanan atau minuman. Pembayaran dilakukan langsung di restoran apabila Anda memesan menu saat datang.</p><button className="btn btn-primary" onClick={() => go("history")}>Lihat Riwayat Reservasi</button></div></main>;

  const pay = async () => {
    setBusy(true);
    try {
      const result = await api.simulatePayment(reservation.id, method);
      if (!result.ok) { notify(result.error, "error"); return; }
      notify("Pembayaran berhasil dicatat.");
      onPaid(result.data);
    } finally { setBusy(false); }
  };

  const virtualAccount = `8808  ${reservation.code.replace(/\D/g, "").slice(-8).padStart(8, "0")}`;
  return <main className="payment-page section">
    <div className="page-heading"><span>LANGKAH TERAKHIR</span><h1>Pembayaran Reservasi</h1><p>Pilih metode pembayaran untuk menyelesaikan pesanan Anda.</p></div>
    <div className="payment-layout">
      <section className="payment-main-card">
        <div className="payment-section-heading"><div><span>01</span><h2>Pilih Metode Pembayaran</h2></div><small>Pilih salah satu metode pembayaran</small></div>
        <div className="payment-methods">
          <button type="button" className={`payment-method ${method === "Transfer Bank" ? "selected" : ""}`} onClick={() => setMethod("Transfer Bank")}><span className="payment-method-mark bank">BANK</span><span><strong>Transfer Bank</strong><small>Nomor referensi pembayaran</small></span><i>{method === "Transfer Bank" ? "✓" : ""}</i></button>
          <button type="button" className={`payment-method ${method === "QRIS" ? "selected" : ""}`} onClick={() => setMethod("QRIS")}><span className="payment-method-mark qris">QR</span><span><strong>QRIS</strong><small>Pindai kode QR</small></span><i>{method === "QRIS" ? "✓" : ""}</i></button>
          <button type="button" className={`payment-method ${method === "Dompet Digital" ? "selected" : ""}`} onClick={() => setMethod("Dompet Digital")}><span className="payment-method-mark wallet">e-W</span><span><strong>Dompet Digital</strong><small>Pembayaran melalui dompet digital</small></span><i>{method === "Dompet Digital" ? "✓" : ""}</i></button>
        </div>
        <div className="payment-instructions">
          {method === "Transfer Bank" && <><h3>Instruksi Transfer Bank</h3><p>Gunakan nomor referensi berikut untuk melihat format instruksi pembayaran.</p><div className="payment-reference-box"><small>Nomor Referensi Pembayaran</small><strong>{virtualAccount}</strong></div><small className="payment-muted">Nomor ini hanya untuk tampilan prototipe dan bukan nomor rekening aktif.</small></>}
          {method === "QRIS" && <><h3>Pembayaran QRIS</h3><p>Gunakan kode QR berikut sebagai tampilan metode pembayaran.</p><div className="payment-qr-placeholder"><img src="/assets/payment/qris-nusantara.png" alt="Kode QR pembayaran Nusantara Rasa" /></div><small className="payment-muted">Kode QR ini merupakan gambar referensi. Pembayaran belum terhubung ke penyedia QRIS.</small></>}
          {method === "Dompet Digital" && <><h3>Dompet Digital</h3><p>Pilih metode dompet digital. Pada prototipe lokal ini, status pembayaran akan dicatat tanpa membuka aplikasi eksternal.</p><div className="payment-wallet-note"><strong>Dompet Digital</strong><span>Pencatatan pembayaran dilakukan di dalam website.</span></div></>}
        </div>
        <div className="payment-notice"><strong>Informasi Pembayaran</strong><p>Website ini masih berupa prototipe lokal dan belum terhubung ke bank, QRIS, atau penyedia dompet digital. Tombol pembayaran hanya mencatat status tagihan di website; tidak ada dana yang dipindahkan.</p></div>
      </section>
      <aside className="payment-order-card">
        <span className="payment-kicker">RINCIAN TAGIHAN</span><h2>Reservasi {reservation.code}</h2>
        <div className="payment-order-meta"><span>Atas nama</span><strong>{reservation.customerName}</strong><span>Tanggal kunjungan</span><strong>{formatDate(reservation.date, "short")} · {reservation.time} WIB</strong><span>Meja</span><strong>Meja {reservation.tableNumber}</strong></div>
        {order && <div className="payment-order-lines"><h3>Pesanan Anda</h3>{order.items.map((line) => <div key={line.menuId}><span>{line.quantity} × {line.name}</span><strong>{money(line.subtotal)}</strong></div>)}<div><span>Subtotal</span><strong>{money(order.subtotal)}</strong></div></div>}
        <div className="payment-total"><span>Total yang harus dibayar</span><strong>{money(reservation.orderTotal)}</strong></div>
        <button className="btn btn-primary full" type="button" disabled={busy} onClick={() => void pay()}>{busy ? "Memproses pembayaran..." : `Bayar ${money(reservation.orderTotal)}`}</button>
        <button className="text-link payment-back" type="button" onClick={() => go("history")}>Bayar nanti melalui Riwayat Reservasi</button>
      </aside>
    </div>
  </main>;
}

function SuccessPage({ reservation, go }: { reservation: Reservation | null; go: (p: Page) => void }) {
  if (!reservation) return <main className="section"><EmptyState title="Reservasi belum ditemukan" action={<button className="btn btn-primary" onClick={() => go("history")}>Lihat Riwayat Reservasi</button>} /></main>;
  return <main className="section"><div className="nr-success"><div className="nr-success-icon"><Icon name="checkCircle" size={42} /></div><span>RESERVASI TERSIMPAN</span><h1>Reservasi Berhasil Dikirim!</h1><p>{reservation.paymentStatus === "Dibayar" ? "Pembayaran Anda sudah dicatat pada prototipe lokal. Reservasi akan menunggu pemeriksaan dari pihak restoran." : "Terima kasih telah melakukan reservasi di Nusantara Rasa. Pesanan makanan akan dibayar langsung di restoran."}</p><div className="nr-code"><small>Nomor Reservasi</small><strong>{reservation.code}</strong><StatusBadge status={reservation.status} /></div><div className="nr-success-details"><div><span>Status Pembayaran</span><strong>{reservation.paymentStatus ?? (reservation.orderTotal > 0 ? "Belum Dibayar" : "Tidak Diperlukan")}</strong></div><div><span>Metode Pembayaran</span><strong>{reservation.paymentMethod ?? "-"}</strong></div><div><span>Tanggal</span><strong>{formatDate(reservation.date)}</strong></div><div><span>Jam</span><strong>{reservation.time} WIB</strong></div><div><span>Meja</span><strong>{reservation.tableNumber}</strong></div><div><span>Jumlah Pengunjung</span><strong>{reservation.guests} orang</strong></div></div><div className="button-row"><button className="btn btn-primary" onClick={() => go("history")}>Lihat Riwayat Reservasi</button><button className="btn btn-ghost" onClick={() => go("home")}>Kembali ke Beranda</button></div></div></main>;
}

function HistoryPage({ go, select }: { go: (p: Page) => void; select: (id: string) => void }) {
  const { data, user } = useApp();
  if (!user) return <main className="section"><EmptyState title="Masuk untuk Melihat Riwayat" action={<button className="btn btn-primary" onClick={() => go("auth")}>Masuk</button>} /></main>;
  return <main className="history-page section"><div className="history-head"><div className="page-heading"><span>AKUN PELANGGAN</span><h1>Riwayat Reservasi Saya</h1><p>Lihat jadwal kunjungan dan perkembangan reservasi Anda.</p></div><button className="btn btn-primary" onClick={() => go("reservation")}>+ Reservasi Baru</button></div><div className="reservation-list">{data.reservations.length ? data.reservations.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map((r) => <button className="reservation-card" key={r.id} onClick={() => { select(r.id); go("history-detail"); }}><div className="date-block"><strong>{r.date.slice(8, 10)}</strong><span>{formatDate(r.date, "short")}</span></div><div><small>NOMOR RESERVASI</small><strong>{r.code}</strong></div><div><small>JAM KEDATANGAN</small><strong>{r.time} WIB</strong></div><div><small>PENGUNJUNG / MEJA</small><strong>{r.guests} orang · {r.tableNumber}</strong></div><StatusBadge status={r.status} /><Icon name="chevron" /></button>) : <EmptyState title="Belum ada reservasi" text="Reservasi pertama Anda dapat dimulai sekarang." action={<button className="btn btn-primary" onClick={() => go("reservation")}>Buat Reservasi</button>} />}</div></main>;
}

function HistoryDetailPage({ id, go, startPayment }: { id: string; go: (p: Page) => void; startPayment: (id: string) => void }) {
  const { data, notify, refresh, confirm } = useApp();
  const reservation = data.reservations.find((r) => r.id === id);
  const order = data.orders.find((o) => o.reservationId === id);
  const table = reservation ? data.tables.find((t) => t.id === reservation.tableId) : undefined;
  const cancel = async () => {
    if (!reservation || !await confirm({ title: "Batalkan Reservasi?", message: "Reservasi ini akan dibatalkan dan meja dapat dipesan pelanggan lain.", confirmLabel: "Ya, Batalkan", danger: true })) return;
    const result = await api.cancelReservation(reservation.id);
    if (!result.ok) notify(result.error, "error"); else { notify("Reservasi berhasil dibatalkan."); await refresh(); }
  };
  if (!reservation) return <main className="section"><EmptyState title="Reservasi tidak ditemukan" action={<button className="btn btn-primary" onClick={() => go("history")}>Kembali</button>} /></main>;
  return <main className="detail-status section"><button className="back-link" onClick={() => go("history")}>← Kembali ke Riwayat Reservasi</button><div className="status-hero"><div><StatusBadge status={reservation.status} /><h1>Reservasi {reservation.code}</h1><p>Dibuat pada {formatDateTime(reservation.createdAt)}</p></div><div className="status-hero-actions">{reservation.orderTotal > 0 && (reservation.paymentStatus ?? "Belum Dibayar") !== "Dibayar" && !["Ditolak", "Dibatalkan", "Selesai"].includes(reservation.status) && <button className="btn btn-primary" onClick={() => startPayment(reservation.id)}>Bayar Sekarang <Icon name="arrow" /></button>}{["Menunggu Konfirmasi", "Dikonfirmasi"].includes(reservation.status) && <button className="btn btn-outline" onClick={cancel}>Batalkan Reservasi</button>}</div></div><div className="status-layout"><div className="status-card"><h2>Detail Kunjungan</h2><div className="summary-facts"><div><Icon name="calendar" /><span>Jadwal<strong>{formatDate(reservation.date)}<br />{reservation.time} WIB</strong></span></div><div><Icon name="users" /><span>Pengunjung<strong>{reservation.guests} orang</strong></span></div><div><Icon name="table" /><span>Meja<strong>{reservation.tableNumber} · {reservation.tableArea}{table ? ` (${table.capacity} orang)` : ""}</strong></span></div></div><hr /><h2>Informasi Pemesan</h2><p>{reservation.customerName}<br />{reservation.phone}<br />{reservation.email}</p><h2>Informasi Pembayaran</h2><div className="payment-history-info"><div><span>Status pembayaran</span><strong>{reservation.paymentStatus ?? (reservation.orderTotal > 0 ? "Belum Dibayar" : "Tidak Diperlukan")}</strong></div><div><span>Metode pembayaran</span><strong>{reservation.paymentMethod ?? "-"}</strong></div>{reservation.paymentReference && <div><span>Nomor referensi</span><strong>{reservation.paymentReference}</strong></div>}{reservation.paidAt && <div><span>Waktu pembayaran</span><strong>{formatDateTime(reservation.paidAt)}</strong></div>}</div><h2>Daftar Pesanan</h2>{order ? <div className="summary-order">{order.items.map((line) => <div key={line.menuId}><span>{line.quantity} × {line.name}</span><strong>{money(line.subtotal)}</strong></div>)}<div className="total"><span>Total</span><strong>{money(order.total)}</strong></div></div> : <p>Reservasi tempat saja. Pesanan dilakukan di restoran.</p>}{reservation.notes && <p><strong>Catatan:</strong> {reservation.notes}</p>}</div><aside className="timeline"><h2>Status Reservasi</h2>{reservation.statusHistory.map((log, i) => <div className="timeline-item done" key={`${log.at}-${i}`}><i><Icon name="check" size={14} /></i><p><strong>{log.status}</strong><span>{formatDateTime(log.at)}</span></p></div>)}</aside></div></main>;
}

function AuthPage({ go }: { go: (p: Page) => void }) {
  const { refresh, notify } = useApp();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState(""); const [phone, setPhone] = useState(""); const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [confirmPassword, setConfirmPassword] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true);
    try {
      if (mode === "register") {
        const registered = await api.register({ name, phone, email, password, confirmPassword });
        if (!registered.ok) { notify(registered.error, "error"); return; }
      }
      const result = await api.login(email, password);
      if (!result.ok) { notify(result.error, "error"); return; }
      await refresh(); notify(mode === "register" ? "Akun berhasil dibuat. Selamat datang!" : "Berhasil masuk."); go(result.data.role === "admin" ? "admin" : "home");
    } finally { setBusy(false); }
  };
  const demoAdmin = async () => { setBusy(true); try { const result = await api.login("admin@nusantararasa.id", "admin123"); if (!result.ok) { notify(result.error, "error"); return; } await refresh(); notify("Berhasil masuk sebagai admin."); go("admin"); } finally { setBusy(false); } };
  return <main className="auth-page"><div className="auth-visual"><button onClick={() => go("home")}><Logo light /></button><div><span>SELAMAT DATANG DI NUSANTARA RASA</span><h1>Makanan lezat terasa lebih nikmat <em>saat dinikmati bersama.</em></h1><p>Reservasi meja, pilih hidangan favorit, dan nikmati pengalaman bersantap khas Indonesia.</p></div><small>Jl. Poris Gaga No. 99 · Jakarta Barat</small></div><div className="auth-form-wrap"><form className="auth-form" onSubmit={submit}><div className="auth-tabs"><button type="button" className={mode === "login" ? "active" : ""} onClick={() => setMode("login")}>Masuk</button><button type="button" className={mode === "register" ? "active" : ""} onClick={() => setMode("register")}>Daftar</button></div><h2>{mode === "login" ? "Selamat Datang Kembali" : "Buat Akun Baru"}</h2><p>{mode === "login" ? "Masuk untuk mengelola reservasi Anda." : "Daftar untuk menikmati kemudahan reservasi."}</p>
    {mode === "register" && <><label>Nama Lengkap<input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama lengkap" required /></label><label>Nomor Telepon<input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0812 3456 7890" required /></label></>}
    <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" required /></label><label>Kata Sandi<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Minimal 6 karakter" minLength={6} required /></label>
    {mode === "register" && <label>Konfirmasi Kata Sandi<input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Ulangi kata sandi" minLength={6} required /></label>}
    <button className="btn btn-primary full" type="submit" disabled={busy}>{busy ? "Memproses..." : mode === "login" ? "Masuk ke Akun" : "Buat Akun"} <Icon name="arrow" /></button>
    <button className="admin-link" type="button" onClick={demoAdmin} disabled={busy}>Masuk sebagai admin demo</button>
    <small className="field-hint">Akun admin demo: admin@nusantararasa.id · Kata sandi: admin123</small>
  </form></div></main>;
}

function ProfilePage({ go }: { go: (p: Page) => void }) {
  const { user, refresh, notify, logout } = useApp();
  const [name, setName] = useState(user?.name ?? ""); const [email, setEmail] = useState(user?.email ?? ""); const [phone, setPhone] = useState(user?.phone ?? ""); const [busy, setBusy] = useState(false);
  if (!user) return <main className="section"><EmptyState title="Silakan masuk terlebih dahulu" action={<button className="btn btn-primary" onClick={() => go("auth")}>Masuk</button>} /></main>;
  const submit = async (e: FormEvent) => { e.preventDefault(); setBusy(true); try { const result = await api.updateProfile({ name, email, phone }); if (!result.ok) notify(result.error, "error"); else { await refresh(); notify("Profil berhasil diperbarui."); } } finally { setBusy(false); } };
  return <main className="section nr-narrow"><div className="page-heading"><span>AKUN ANDA</span><h1>Profil Saya</h1><p>Kelola informasi akun pelanggan.</p></div><form className="nr-panel nr-form" onSubmit={submit}><label>Nama Lengkap<input value={name} onChange={(e) => setName(e.target.value)} required /></label><label>Email<input value={email} type="email" onChange={(e) => setEmail(e.target.value)} required /></label><label>Nomor Telepon<input value={phone} onChange={(e) => setPhone(e.target.value)} required /></label><div className="button-row"><button className="btn btn-primary" disabled={busy}>Simpan Perubahan</button><button type="button" className="btn btn-ghost" onClick={() => { void logout().then(() => go("home")); }}>Keluar dari Akun</button></div></form></main>;
}

function AdminPage({ go }: { go: (p: Page) => void }) {
  const { data, user, refresh, notify, confirm, logout } = useApp();
  const [section, setSection] = useState<AdminSection>("Ringkasan");
  const [editingMenu, setEditingMenu] = useState<MenuItem | null>(null);
  const [editingTable, setEditingTable] = useState<DiningTable | null>(null);
  const [menuForm, setMenuForm] = useState<MenuInput>({ name: "", categoryId: data.categories[0]?.id ?? "", description: "", price: 0, image: DEFAULT_MENU_IMAGE, available: true, featured: false });
  const [tableForm, setTableForm] = useState<TableInput>({ number: "", capacity: 2, area: "Ruang Utama", status: "Tersedia" });
  const [categoryForm, setCategoryForm] = useState<CategoryInput>({ name: "", description: "", kind: "makanan" });
  const [busy, setBusy] = useState(false);
  if (user?.role !== "admin") return <main className="section"><EmptyState title="Akses admin diperlukan" text="Masuk menggunakan akun administrator untuk membuka halaman ini." action={<button className="btn btn-primary" onClick={() => go("auth")}>Masuk sebagai Admin</button>} /></main>;
  const runAction = async (action: () => Promise<{ ok: boolean; error?: string }>): Promise<boolean> => { setBusy(true); try { const result = await action(); if (!result.ok) { notify(result.error ?? "Tindakan gagal.", "error"); return false; } await refresh(); notify("Perubahan berhasil disimpan."); return true; } finally { setBusy(false); } };
  const saveMenu = async (e: FormEvent) => { e.preventDefault(); if (await runAction(() => api.saveMenuItem(menuForm, editingMenu?.id))) { setEditingMenu(null); setMenuForm({ name: "", categoryId: data.categories[0]?.id ?? "", description: "", price: 0, image: DEFAULT_MENU_IMAGE, available: true, featured: false }); } };
  const saveTable = async (e: FormEvent) => { e.preventDefault(); if (await runAction(() => api.saveTable(tableForm, editingTable?.id))) { setEditingTable(null); setTableForm({ number: "", capacity: 2, area: "Ruang Utama", status: "Tersedia" }); } };
  const saveCategory = async (e: FormEvent) => { e.preventDefault(); if (await runAction(() => api.saveCategory(categoryForm))) setCategoryForm({ name: "", description: "", kind: "makanan" }); };
  const remove = async (title: string, message: string, action: () => Promise<{ ok: boolean; error?: string }>) => { if (await confirm({ title, message, confirmLabel: "Hapus", danger: true })) await runAction(action); };
  const changeStatus = async (r: Reservation, status: ReservationStatus) => runAction(() => api.updateReservationStatus(r.id, status));
  const nav: AdminSection[] = ["Ringkasan", "Kelola Reservasi", "Kelola Menu", "Kelola Kategori", "Kelola Meja", "Kelola Pesanan", "Data Pelanggan", "Laporan"];
  const titleToIcon: Record<AdminSection, string> = { Ringkasan: "dashboard", "Kelola Reservasi": "calendar", "Kelola Menu": "utensils", "Kelola Kategori": "tag", "Kelola Meja": "table", "Kelola Pesanan": "receipt", "Data Pelanggan": "users", Laporan: "chart" };
  return <main className="admin"><aside className="admin-sidebar"><Logo light /><nav>{nav.map((n) => <button className={section === n ? "active" : ""} onClick={() => setSection(n)} key={n}><Icon name={titleToIcon[n]} />{n}</button>)}</nav><button className="logout" onClick={() => { void logout().then(() => go("home")); }}>← Keluar</button><div className="admin-profile"><span>{initials(user.name)}</span><p><strong>{user.name}</strong><small>Administrator</small></p></div></aside><section className="admin-main"><header><div><span>KELOLA RESTORAN</span><h1>{section}</h1></div><div className="admin-header-actions"><button className="btn btn-outline" onClick={() => go("home")}>Lihat Website</button><span>{initials(user.name)}</span></div></header>
    {section === "Ringkasan" && <><div className="admin-welcome"><div><p>{new Intl.DateTimeFormat("id-ID", { dateStyle: "full" }).format(new Date())}</p><h2>{greeting()}, {user.name.split(" ")[0]}.</h2><span>Berikut ringkasan aktivitas Nusantara Rasa.</span></div><button className="admin-primary" onClick={() => setSection("Kelola Reservasi")}>Lihat Reservasi <Icon name="arrow" /></button></div><div className="stats-grid"><Stat label="Total Reservasi" value={String(data.reservations.length)} icon="calendar" /><Stat label="Menunggu Konfirmasi" value={String(data.reservations.filter((r) => r.status === "Menunggu Konfirmasi").length)} icon="clock" urgent /><Stat label="Dikonfirmasi" value={String(data.reservations.filter((r) => r.status === "Dikonfirmasi").length)} icon="check" /><Stat label="Total Pelanggan" value={String(data.users.filter((u) => u.role === "customer").length)} icon="users" /></div><AdminReservationTable rows={data.reservations.slice(0, 6)} update={changeStatus} /></>}
    {section === "Kelola Reservasi" && <><div className="management-head"><div><h2>Semua Permintaan Reservasi</h2><p>Periksa dan proses permintaan reservasi pelanggan.</p></div></div><AdminReservationTable rows={data.reservations} update={changeStatus} /></>}
    {section === "Kelola Menu" && <><div className="management-head"><div><h2>Daftar Menu</h2><p>Tambah, ubah, dan atur ketersediaan menu.</p></div></div><form className="nr-admin-form" onSubmit={saveMenu}><h3>{editingMenu ? "Ubah Menu" : "Tambah Menu Baru"}</h3><div className="nr-form-grid"><label>Nama Menu<input value={menuForm.name} onChange={(e) => setMenuForm({ ...menuForm, name: e.target.value })} required /></label><label>Kategori<select value={menuForm.categoryId} onChange={(e) => setMenuForm({ ...menuForm, categoryId: e.target.value })}>{data.categories.map((c) => <option value={c.id} key={c.id}>{c.name}</option>)}</select></label><label>Harga (Rupiah)<input type="number" min="1000" step="1000" value={menuForm.price || ""} onChange={(e) => setMenuForm({ ...menuForm, price: Number(e.target.value) })} required /></label><label>Alamat Foto Menu<input value={menuForm.image} onChange={(e) => setMenuForm({ ...menuForm, image: e.target.value })} required /></label><label className="nr-full">Deskripsi<textarea value={menuForm.description} onChange={(e) => setMenuForm({ ...menuForm, description: e.target.value })} required /></label><label className="nr-check"><input type="checkbox" checked={menuForm.available} onChange={(e) => setMenuForm({ ...menuForm, available: e.target.checked })} /> Tersedia</label><label className="nr-check"><input type="checkbox" checked={menuForm.featured} onChange={(e) => setMenuForm({ ...menuForm, featured: e.target.checked })} /> Menu Pilihan</label></div><div className="button-row"><button className="btn btn-primary" disabled={busy}>{editingMenu ? "Simpan Perubahan" : "Tambah Menu"}</button>{editingMenu && <button type="button" className="btn btn-ghost" onClick={() => { setEditingMenu(null); setMenuForm({ name: "", categoryId: data.categories[0]?.id ?? "", description: "", price: 0, image: DEFAULT_MENU_IMAGE, available: true, featured: false }); }}>Batal</button>}</div></form><div className="admin-table-card"><div className="table-scroll"><table><thead><tr><th>Menu</th><th>Kategori</th><th>Harga</th><th>Status</th><th>Aksi</th></tr></thead><tbody>{data.menu.map((m) => <tr key={m.id}><td><strong>{m.name}</strong><small>{m.id}</small></td><td>{data.categories.find((c) => c.id === m.categoryId)?.name}</td><td>{money(m.price)}</td><td>{m.available ? "Tersedia" : "Tidak Tersedia"}</td><td><div className="row-actions"><button onClick={() => { setEditingMenu(m); setMenuForm({ name: m.name, categoryId: m.categoryId, description: m.description, price: m.price, image: m.image, available: m.available, featured: m.featured }); }}>Ubah</button><button onClick={() => void runAction(() => api.setMenuAvailability(m.id, !m.available))}>{m.available ? "Nonaktifkan" : "Aktifkan"}</button><button onClick={() => void remove("Hapus Menu", `Hapus menu ${m.name}?`, () => api.deleteMenuItem(m.id))}>Hapus</button></div></td></tr>)}</tbody></table></div></div></>}
    {section === "Kelola Kategori" && <><div className="management-head"><div><h2>Kategori Menu</h2><p>Kelompokkan makanan dan minuman restoran.</p></div></div><form className="nr-admin-form" onSubmit={saveCategory}><h3>Tambah Kategori</h3><div className="nr-form-grid"><label>Nama Kategori<input value={categoryForm.name} onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })} required /></label><label>Jenis Kategori<select value={categoryForm.kind} onChange={(e) => setCategoryForm({ ...categoryForm, kind: e.target.value as CategoryInput["kind"] })}><option value="makanan">Makanan</option><option value="minuman">Minuman</option></select></label><label className="nr-full">Deskripsi<input value={categoryForm.description} onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })} /></label></div><button className="btn btn-primary" disabled={busy}>Tambah Kategori</button></form><div className="admin-table-card"><div className="table-scroll"><table><thead><tr><th>Nama Kategori</th><th>Jenis</th><th>Jumlah Menu</th><th>Aksi</th></tr></thead><tbody>{data.categories.map((c) => <tr key={c.id}><td><strong>{c.name}</strong></td><td>{c.kind === "makanan" ? "Makanan" : "Minuman"}</td><td>{data.menu.filter((m) => m.categoryId === c.id).length}</td><td><button className="danger" onClick={() => void remove("Hapus Kategori", `Hapus kategori ${c.name}? Kategori yang masih dipakai tidak dapat dihapus.`, () => api.deleteCategory(c.id))}>Hapus</button></td></tr>)}</tbody></table></div></div></>}
    {section === "Kelola Meja" && <><div className="management-head"><div><h2>Daftar Meja</h2><p>Atur nomor meja, kapasitas, dan ketersediaan.</p></div></div><form className="nr-admin-form" onSubmit={saveTable}><h3>{editingTable ? "Ubah Meja" : "Tambah Meja"}</h3><div className="nr-form-grid"><label>Nomor Meja<input value={tableForm.number} onChange={(e) => setTableForm({ ...tableForm, number: e.target.value })} required /></label><label>Kapasitas<select value={tableForm.capacity} onChange={(e) => setTableForm({ ...tableForm, capacity: Number(e.target.value) })}>{Array.from({ length: 20 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} orang</option>)}</select></label><label>Area Meja<input value={tableForm.area} onChange={(e) => setTableForm({ ...tableForm, area: e.target.value })} required /></label><label>Status<select value={tableForm.status} onChange={(e) => setTableForm({ ...tableForm, status: e.target.value as TableInput["status"] })}><option>Tersedia</option><option>Tidak Tersedia</option></select></label></div><div className="button-row"><button className="btn btn-primary" disabled={busy}>{editingTable ? "Simpan Perubahan" : "Tambah Meja"}</button>{editingTable && <button type="button" className="btn btn-ghost" onClick={() => { setEditingTable(null); setTableForm({ number: "", capacity: 2, area: "Ruang Utama", status: "Tersedia" }); }}>Batal</button>}</div></form><div className="admin-table-card"><div className="table-scroll"><table><thead><tr><th>Meja</th><th>Area</th><th>Kapasitas</th><th>Status</th><th>Aksi</th></tr></thead><tbody>{data.tables.map((t) => <tr key={t.id}><td><strong>Meja {t.number}</strong></td><td>{t.area}</td><td>{t.capacity} orang</td><td>{t.status}</td><td><div className="row-actions"><button onClick={() => { setEditingTable(t); setTableForm({ number: t.number, capacity: t.capacity, area: t.area, status: t.status }); }}>Ubah</button><button onClick={() => void remove("Hapus Meja", `Hapus meja ${t.number}?`, () => api.deleteTable(t.id))}>Hapus</button></div></td></tr>)}</tbody></table></div></div></>}
    {section === "Kelola Pesanan" && <div className="admin-table-card"><h3>Daftar Pesanan</h3><div className="table-scroll"><table><thead><tr><th>Nomor Pesanan</th><th>Pelanggan</th><th>Jumlah Item</th><th>Total</th><th>Status</th></tr></thead><tbody>{data.orders.map((o) => <tr key={o.id}><td><strong>{o.reservationCode}</strong></td><td>{o.customerName}</td><td>{o.itemCount}</td><td>{money(o.total)}</td><td>{o.status}</td></tr>)}</tbody></table></div>{data.orders.length === 0 && <p>Belum ada pesanan pre-order.</p>}</div>}
    {section === "Data Pelanggan" && <div className="admin-table-card"><h3>Data Pelanggan</h3><div className="table-scroll"><table><thead><tr><th>Nama</th><th>Email</th><th>Telepon</th><th>Tanggal Daftar</th></tr></thead><tbody>{data.users.filter((u) => u.role === "customer").map((u) => <tr key={u.id}><td><strong>{u.name}</strong></td><td>{u.email}</td><td>{u.phone}</td><td>{formatDate(u.createdAt.slice(0, 10), "short")}</td></tr>)}</tbody></table></div></div>}
    {section === "Laporan" && <><div className="stats-grid"><Stat label="Total Reservasi" value={String(data.reservations.length)} icon="calendar" /><Stat label="Reservasi Selesai" value={String(data.reservations.filter((r) => r.status === "Selesai").length)} icon="check" /><Stat label="Total Pre-order" value={String(data.orders.length)} icon="receipt" /><Stat label="Total Nilai Pesanan" value={money(data.orders.reduce((n, o) => n + o.total, 0))} icon="chart" /></div><div className="admin-table-card"><h3>Rekap Status Reservasi</h3>{(["Menunggu Konfirmasi", "Dikonfirmasi", "Ditolak", "Dibatalkan", "Selesai"] as ReservationStatus[]).map((status) => <div className="service-row" key={status}><span>{status}</span><strong>{data.reservations.filter((r) => r.status === status).length}</strong></div>)}</div></>}
  </section></main>;
}

function AdminReservationTable({ rows, update }: { rows: Reservation[]; update: (r: Reservation, status: ReservationStatus) => void }) {
  const [query, setQuery] = useState("");
  const filtered = rows.filter((r) => `${r.code} ${r.customerName} ${r.phone}`.toLowerCase().includes(query.toLowerCase()));
  return <div className="admin-table-card"><div className="card-head"><div><h3>Daftar Reservasi</h3><p>Permintaan reservasi pelanggan</p></div><input className="nr-search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Cari nama atau nomor reservasi" /></div><div className="table-scroll"><table><thead><tr><th>Pelanggan</th><th>Tanggal & Jam</th><th>Pengunjung</th><th>Meja</th><th>Status Reservasi</th><th>Pembayaran</th><th>Aksi</th></tr></thead><tbody>{filtered.map((r) => <tr key={r.id}><td><strong>{r.customerName}</strong><small>{r.code} · {r.phone}</small></td><td>{formatDate(r.date, "short")}<small>{r.time} WIB</small></td><td>{r.guests} orang</td><td>{r.tableNumber}</td><td><StatusBadge status={r.status} /></td><td><span className={`payment-status-text ${(r.paymentStatus ?? (r.orderTotal > 0 ? "Belum Dibayar" : "Tidak Diperlukan")) === "Dibayar" ? "paid" : "unpaid"}`}>{r.paymentStatus ?? (r.orderTotal > 0 ? "Belum Dibayar" : "Tidak Diperlukan")}</span></td><td><div className="row-actions">{r.status === "Menunggu Konfirmasi" && (r.orderTotal > 0 && r.paymentStatus !== "Dibayar" ? <span>Menunggu pembayaran</span> : <><button onClick={() => update(r, "Dikonfirmasi")}>Konfirmasi</button><button onClick={() => update(r, "Ditolak")}>Tolak</button></>)}{r.status === "Dikonfirmasi" && <><button onClick={() => update(r, "Selesai")}>Tandai Selesai</button><button onClick={() => update(r, "Dibatalkan")}>Batalkan</button></>}{!["Menunggu Konfirmasi", "Dikonfirmasi"].includes(r.status) && <span>-</span>}</div></td></tr>)}</tbody></table></div>{filtered.length === 0 && <p>Belum ada reservasi yang cocok.</p>}</div>;
}

function Stat({ label, value, icon, urgent = false }: { label: string; value: string; icon: string; urgent?: boolean }) {
  return <div className="stat-card"><div className={urgent ? "urgent" : ""}><Icon name={icon} /></div><p>{label}</p><h2>{value}</h2></div>;
}

export default function App() {
  const { data, user, ready, cartCount, addToCart, clearCart, refresh, logout, categoryName } = useApp();
  const [page, setPage] = useState<Page>("home");
  const [selectedMenuId, setSelectedMenuId] = useState<string | null>(null);
  const [selectedReservationId, setSelectedReservationId] = useState<string | null>(null);
  const [lastReservation, setLastReservation] = useState<Reservation | null>(null);
  const [paymentReservationId, setPaymentReservationId] = useState<string>(() => { try { return window.localStorage.getItem("nr_v1_pending_payment") ?? ""; } catch { return ""; } });
  const go = (next: Page) => { setPage(next); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const add = (id: string, qty = 1) => { addToCart(id, qty); };
  const selectedMenu = data.menu.find((m) => m.id === selectedMenuId);
  const selectedReservation = selectedReservationId ?? "";

  useEffect(() => { if (ready) void refresh(); }, [ready, refresh]);

  useEffect(() => {
    if (!ready || !paymentReservationId || user?.role !== "customer") return;
    const pending = data.reservations.find((r) => r.id === paymentReservationId);
    if (!pending || pending.userId !== user.id) return;
    if (["Ditolak", "Dibatalkan", "Selesai"].includes(pending.status)) {
      try { window.localStorage.removeItem("nr_v1_pending_payment"); } catch { /* diabaikan */ }
      setPaymentReservationId("");
      return;
    }
    if (pending.orderTotal > 0 && pending.paymentStatus !== "Dibayar") setPage("payment");
  }, [ready, paymentReservationId, data.reservations, user]);

  const startPayment = (reservationId: string) => {
    try { window.localStorage.setItem("nr_v1_pending_payment", reservationId); } catch { /* tetap dapat dibayar selama halaman terbuka */ }
    setPaymentReservationId(reservationId);
    go("payment");
  };

  const confirmReservation = async (reservation: Reservation) => {
    setLastReservation(reservation);
    clearCart();
    await refresh();
    if (reservation.orderTotal > 0 && reservation.paymentStatus !== "Dibayar") {
      startPayment(reservation.id);
      return;
    }
    go("success");
  };

  const paymentCompleted = async (reservation: Reservation) => {
    setLastReservation(reservation);
    try { window.localStorage.removeItem("nr_v1_pending_payment"); } catch { /* diabaikan */ }
    setPaymentReservationId("");
    await refresh();
    go("success");
  };

  if (!ready) return <div className="nr-loading"><Logo /><p>Menyiapkan Nusantara Rasa...</p></div>;

  if (page === "auth") return <AuthPage go={go} />;
  if (page === "admin") return user?.role === "admin" ? <AdminPage go={go} /> : <AuthPage go={go} />;
  if (page === "profile") return <div className="customer-app"><Header page={page} go={go} cartCount={cartCount} user={user} logout={() => { void logout(); go("home"); }} /><ProfilePage go={go} /><Footer go={go} /></div>;
  if (page === "reservation") return <div className="customer-app nr-reservation-standalone"><ReservationPage go={go} /></div>;
  if (page === "summary") return <div className="customer-app nr-reservation-standalone"><ReservationWizardHeader currentStep={5} go={go} /><SummaryPage go={go} onConfirmed={confirmReservation} /></div>;
  if (page === "payment") return <div className="customer-app nr-reservation-standalone"><ReservationWizardHeader currentStep={5} go={go} /><PaymentPage reservationId={paymentReservationId} go={go} onPaid={paymentCompleted} /></div>;

  return <div className="customer-app">
    <Header page={page} go={go} cartCount={cartCount} user={user} logout={() => { void logout(); go("home"); }} />
    {page === "home" && <Home go={go} menu={data.menu} add={add} categoryName={categoryName} selectMenu={setSelectedMenuId} />}
    {page === "menu" && <MenuPage items={data.menu} categories={data.categories} go={go} add={add} selectMenu={setSelectedMenuId} />}
    {page === "detail" && <DetailPage item={selectedMenu} category={selectedMenu ? categoryName(selectedMenu.categoryId) : ""} go={go} add={add} />}
    {page === "cart" && <CartPage go={go} />}
    {page === "success" && <SuccessPage reservation={lastReservation} go={go} />}
    {page === "history" && <HistoryPage go={go} select={setSelectedReservationId} />}
    {page === "history-detail" && <HistoryDetailPage id={selectedReservation} go={go} startPayment={startPayment} />}
    <Footer go={go} />
  </div>;
}
