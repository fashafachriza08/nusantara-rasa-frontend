import { useState } from "react";
import { useApp } from "../store";
import { Icon, Logo } from "./ui";
import { initials } from "../lib/utils";

export function Header() {
  const { route, navigate, user, cartCount, logout } = useApp();
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const path = route.path;

  const go = (to: string, scrollTo?: string) => {
    setOpen(false);
    setProfileOpen(false);
    navigate(to, scrollTo ? { scrollTo } : undefined);
  };

  const items = [
    { label: "Beranda", action: () => go("/"), active: path === "/" },
    { label: "Daftar Menu", action: () => go("/menu"), active: path.startsWith("/menu") },
    { label: "Reservasi", action: () => go("/reservasi"), active: path.startsWith("/reservasi") },
    { label: "Tentang Kami", action: () => go("/", "tentang"), active: false },
    { label: "Hubungi Kami", action: () => go("/", "kontak"), active: false },
  ];

  return (
    <header className="site-header">
      <button className="logo-button" onClick={() => go("/")} aria-label="Nusantara Rasa, ke Beranda">
        <Logo />
      </button>

      <nav className={open ? "nav-open" : ""} aria-label="Navigasi utama">
        {items.map((item) => (
          <button key={item.label} className={item.active ? "active" : ""} aria-current={item.active ? "page" : undefined} onClick={item.action}>
            {item.label}
          </button>
        ))}
        <div className="nav-mobile-extra">
          <button onClick={() => go("/keranjang")}>Keranjang Pesanan {cartCount > 0 && `(${cartCount})`}</button>
          {user ? (
            <>
              <button onClick={() => go("/profil")}>Profil Saya</button>
              {user.role === "customer" && <button onClick={() => go("/riwayat")}>Riwayat Reservasi</button>}
              {user.role === "admin" && <button onClick={() => go("/admin")}>Dashboard Admin</button>}
              <button onClick={() => { setOpen(false); void logout(); }}>Keluar</button>
            </>
          ) : (
            <>
              <button onClick={() => go("/masuk")}>Masuk</button>
              <button onClick={() => go("/daftar")}>Daftar</button>
            </>
          )}
        </div>
      </nav>

      <div className="header-actions">
        <button className={`icon-button cart-button ${path === "/keranjang" ? "is-active" : ""}`} onClick={() => go("/keranjang")} aria-label={`Keranjang Pesanan, ${cartCount} item`} title="Keranjang Pesanan">
          <Icon name="cart" />
          {cartCount > 0 && <b>{cartCount}</b>}
        </button>
        {user ? (
          <div className="relative desktop-only">
            <button className="profile-trigger" onClick={() => setProfileOpen((v) => !v)} aria-expanded={profileOpen} aria-haspopup="menu">
              <span className="grid size-8 place-items-center rounded-full bg-terra text-xs font-bold text-white">{initials(user.name)}</span>
              <span className="max-w-28 truncate">{user.name.split(" ")[0]}</span>
              <Icon name="chevronDown" size={16} />
            </button>
            {profileOpen && (
              <>
                <button className="fixed inset-0 z-40 cursor-default" aria-hidden="true" tabIndex={-1} onClick={() => setProfileOpen(false)} />
                <div role="menu" className="absolute top-full right-0 z-50 mt-2 w-60 overflow-hidden rounded-2xl border border-line bg-white py-2 shadow-xl">
                  <div className="border-b border-line px-4 pt-1 pb-3">
                    <p className="truncate text-sm font-semibold">{user.name}</p>
                    <p className="truncate text-xs text-muted">{user.email}</p>
                  </div>
                  <MenuLink icon="user" label="Profil Saya" onClick={() => go("/profil")} />
                  {user.role === "customer" && <MenuLink icon="calendar" label="Riwayat Reservasi" onClick={() => go("/riwayat")} />}
                  {user.role === "admin" && <MenuLink icon="dashboard" label="Dashboard Admin" onClick={() => go("/admin")} />}
                  <MenuLink icon="logout" label="Keluar" onClick={() => { setProfileOpen(false); void logout(); }} />
                </div>
              </>
            )}
          </div>
        ) : (
          <button className="btn btn-outline btn-sm desktop-only" onClick={() => go("/masuk")}>
            Masuk
          </button>
        )}
        <button className="mobile-menu" onClick={() => setOpen(!open)} aria-label={open ? "Tutup menu" : "Buka menu"} aria-expanded={open}>
          <Icon name={open ? "close" : "menu"} />
        </button>
      </div>
    </header>
  );
}

function MenuLink({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return (
    <button role="menuitem" onClick={onClick} className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-cream">
      <Icon name={icon} size={17} className="text-terra" />
      {label}
    </button>
  );
}

export function Footer() {
  const { navigate, data } = useApp();
  const s = data.settings;
  return (
    <footer>
      <div className="footer-grid">
        <div>
          <Logo light />
          <p>Restoran keluarga yang menghadirkan perjalanan rasa dari berbagai pulau di Indonesia, disajikan dengan kehangatan di jantung Jakarta.</p>
        </div>
        <div>
          <h4>Navigasi</h4>
          <button onClick={() => navigate("/")}>Beranda</button>
          <button onClick={() => navigate("/menu")}>Daftar Menu</button>
          <button onClick={() => navigate("/reservasi")}>Reservasi</button>
          <button onClick={() => navigate("/", { scrollTo: "tentang" })}>Tentang Kami</button>
          <button onClick={() => navigate("/riwayat")}>Riwayat Reservasi</button>
        </div>
        <div>
          <h4>Hubungi Kami</h4>
          <p>{s.address}</p>
          <p>
            <a href={`tel:${s.phone.replace(/\s/g, "")}`}>{s.phone}</a>
            <br />
            <a href={`mailto:${s.email}`}>{s.email}</a>
          </p>
        </div>
        <div>
          <h4>Jam Operasional</h4>
          <p>
            Setiap hari
            <br />
            {s.openTime} – {s.closeTime} WIB
          </p>
          <p>Reservasi dapat dilakukan hingga {s.maxAdvanceDays} hari ke depan.</p>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} {s.restaurantName}. Seluruh hak cipta dilindungi.</span>
        <span>Prototipe frontend · data disimpan sementara di browser</span>
      </div>
    </footer>
  );
}

export function LoginGate({ title = "Silakan masuk terlebih dahulu", message, back }: { title?: string; message: string; back?: string }) {
  const { navigate } = useApp();
  const query = back ? `?kembali=${encodeURIComponent(back)}` : "";
  return (
    <div className="mx-auto max-w-xl rounded-3xl border border-line bg-white p-8 text-center sm:p-12">
      <span className="mx-auto mb-5 grid size-14 place-items-center rounded-full bg-cream text-terra">
        <Icon name="lock" size={24} />
      </span>
      <h2 className="font-serif text-3xl">{title}</h2>
      <p className="mt-3 leading-relaxed text-muted">{message}</p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <button className="btn btn-primary" onClick={() => navigate(`/masuk${query}`)}>
          Masuk
        </button>
        <button className="btn btn-outline" onClick={() => navigate(`/daftar${query}`)}>
          Daftar Akun Baru
        </button>
      </div>
    </div>
  );
}

export function NotFound() {
  const { navigate } = useApp();
  return (
    <main className="section">
      <div className="empty-state">
        <h3>Halaman tidak ditemukan</h3>
        <p>Tautan yang Anda buka tidak tersedia atau sudah dipindahkan.</p>
        <button className="btn btn-primary mt-6" onClick={() => navigate("/")}>
          Kembali ke Beranda
        </button>
      </div>
    </main>
  );
}

export function SectionTitle({ eyebrow, title, text, center = false }: { eyebrow: string; title: string; text?: string; center?: boolean }) {
  return (
    <div className={`section-title ${center ? "mx-auto mb-12 text-center" : ""}`}>
      <span>{eyebrow}</span>
      <h2>{title}</h2>
      {text && <p>{text}</p>}
    </div>
  );
}
