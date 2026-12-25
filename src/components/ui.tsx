import { useEffect, useId, useRef, type ReactNode } from "react";
import type { OrderStatus, ReservationStatus, TableSlotState } from "../lib/types";
import { orderStatusClass, reservationStatusClass, tableStateClass } from "../lib/utils";

const ICONS: Record<string, ReactNode> = {
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  cart: <path d="M3 4h2l2.2 10.3a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 2-1.6L20.5 8H6.2M10 20h.01M17 20h.01" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  back: <path d="M19 12H5M11 18l-6-6 6-6" />,
  pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  phone: <path d="M7 3H4.5A1.5 1.5 0 0 0 3 4.5C3 13.6 10.4 21 19.5 21a1.5 1.5 0 0 0 1.5-1.5V17l-4-1-1.2 2a14 14 0 0 1-9.8-9.8L8 7 7 3Z" />,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
  leaf: <><path d="M20 4C10 4 5 8 5 15c4 1 11-1 15-11Z" /><path d="M4 20c2-5 6-8 11-10" /></>,
  star: <path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" />,
  heart: <path d="M12 20s-7-4.4-9-9a4.8 4.8 0 0 1 9-3 4.8 4.8 0 0 1 9 3c-2 4.6-9 9-9 9Z" />,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
  check: <path d="m5 12 4 4L19 6" />,
  checkCircle: <><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></>,
  xCircle: <><circle cx="12" cy="12" r="9" /><path d="m9 9 6 6M15 9l-6 6" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
  chevron: <path d="m9 18 6-6-6-6" />,
  chevronDown: <path d="m6 9 6 6 6-6" />,
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 14h10l1-14M9 7V4h6v3" />,
  edit: <><path d="M4 20h4L19 9l-4-4L4 16v4Z" /><path d="m14 6 4 4" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  eye: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7c1.6 0 3-.4 4.3-1" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>,
  dashboard: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></>,
  utensils: <path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18M17 21V3c-2 1-3 4-3 7s1 4 3 4" />,
  tag: <><path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9Z" /><circle cx="8" cy="8" r="1.5" /></>,
  table: <path d="M3 9h18M5 9v11M19 9v11M7 9V5h10v4" />,
  chart: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  receipt: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z" /><path d="M9 8h6M9 12h6" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" /></>,
  logout: <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11" />,
  lock: <><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
  shield: <><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z" /><path d="m9 12 2 2 4-4" /></>,
  alert: <><path d="M12 3 2 20h20L12 3Z" /><path d="M12 10v4M12 17h.01" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></>,
  download: <path d="M12 4v11M7 10l5 5 5-5M4 20h16" />,
  printer: <path d="M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z" />,
  home: <path d="m3 11 9-8 9 8M5 9v12h14V9" />,
  activity: <path d="M3 12h4l3-8 4 16 3-8h4" />,
  refresh: <path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" />,
  image: <><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></>,
};

export function Icon({ name, size = 20, className }: { name: string; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      {ICONS[name] ?? ICONS.info}
    </svg>
  );
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <div className={`logo ${light ? "logo-light" : ""}`}>
      <span className="logo-mark">NR</span>
      <span>
        <strong>Nusantara Rasa</strong>
        <small>DAPUR NUSANTARA</small>
      </span>
    </div>
  );
}

export function MenuImage({ src, alt, label, dim = false, className = "" }: { src: string; alt: string; label?: string; dim?: boolean; className?: string }) {
  return (
    <div className={`food-image ${className}`}>
      {src ? <img src={src} alt={alt} loading="lazy" className={dim ? "dim" : ""} /> : <div className="grid size-full place-items-center text-cream/60"><Icon name="image" size={36} /></div>}
      {label && <span className="image-label">{label}</span>}
    </div>
  );
}

export const StatusBadge = ({ status }: { status: ReservationStatus }) => <span className={`reservation-status ${reservationStatusClass[status]}`}>{status}</span>;
export const OrderStatusBadge = ({ status }: { status: OrderStatus }) => <span className={`reservation-status ${orderStatusClass[status]}`}>{status}</span>;
export const TableStateBadge = ({ state }: { state: TableSlotState }) => <span className={`reservation-status ${tableStateClass[state]}`}>{state}</span>;
export const AvailabilityBadge = ({ available }: { available: boolean }) => (
  <span className={`reservation-status ${available ? "accepted" : "rejected"}`}>{available ? "Tersedia" : "Sedang Tidak Tersedia"}</span>
);

export function EmptyState({ icon = "info", title, text, action }: { icon?: string; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="empty-state">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-white text-terra">
        <Icon name={icon} size={26} />
      </span>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action && <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}

export function Field({ label, error, hint, children, className = "" }: { label: string; error?: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={`field ${className}`}>
      <span className="field-label">{label}</span>
      {children}
      {error ? (
        <small className="field-error" role="alert">
          {error}
        </small>
      ) : (
        hint && <small className="field-hint">{hint}</small>
      )}
    </label>
  );
}

export function QuantityStepper({ value, onChange, min = 1, max, label, disabled = false }: { value: number; onChange: (v: number) => void; min?: number; max: number; label: string; disabled?: boolean }) {
  return (
    <div className="quantity" role="group" aria-label={`Jumlah ${label}`}>
      <button type="button" onClick={() => onChange(value - 1)} disabled={disabled || value <= min} aria-label={`Kurangi ${label}`}>
        <Icon name="minus" size={16} />
      </button>
      <span aria-live="polite">{value}</span>
      <button type="button" onClick={() => onChange(value + 1)} disabled={disabled || value >= max} aria-label={`Tambah ${label}`}>
        <Icon name="plus" size={16} />
      </button>
    </div>
  );
}

export function Switch({ checked, onChange, label, disabled = false }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:opacity-50 ${checked ? "bg-olive" : "bg-[#cfc6b8]"}`}
    >
      <span className={`inline-block size-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-[22px]" : "translate-x-[2px]"}`} />
    </button>
  );
}

export function Modal({ title, onClose, children, footer, size = "md", z = "z-[100]" }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; size?: "md" | "lg"; z?: string }) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLElement>("[data-autofocus], input:not([type=hidden]):not([disabled]), select, textarea")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        closeRef.current();
      }
    };
    const node = panel.current;
    node?.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      node?.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, []);

  return (
    <div className={`fixed inset-0 ${z} flex items-end justify-center bg-brown/50 sm:items-center sm:p-6`} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-paper shadow-2xl outline-none sm:rounded-3xl ${size === "lg" ? "sm:max-w-3xl" : "sm:max-w-lg"}`}
      >
        <div className="flex items-center justify-between gap-4 border-b border-line px-6 py-4">
          <h2 id={titleId} className="font-serif text-2xl leading-tight">
            {title}
          </h2>
          <button type="button" aria-label="Tutup" onClick={onClose} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-cream">
            <Icon name="close" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-6 py-4">{footer}</div>}
      </div>
    </div>
  );
}

export interface ConfirmProps {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onResolve: (value: boolean) => void;
}

export function ConfirmDialog({ title, message, confirmLabel = "Ya, Lanjutkan", cancelLabel = "Batal", danger = false, onResolve }: ConfirmProps) {
  return (
    <Modal
      title={title}
      onClose={() => onResolve(false)}
      z="z-[130]"
      footer={
        <>
          <button className="btn btn-soft btn-sm" onClick={() => onResolve(false)}>
            {cancelLabel}
          </button>
          <button className={`btn btn-sm ${danger ? "btn-danger" : "btn-primary"}`} onClick={() => onResolve(true)} data-autofocus>
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex gap-4">
        <span className={`grid size-11 shrink-0 place-items-center rounded-full ${danger ? "bg-[#f8e3de] text-[#9b3c2b]" : "bg-cream text-terra"}`}>
          <Icon name={danger ? "alert" : "info"} />
        </span>
        <p className="text-[15px] leading-relaxed text-muted">{message}</p>
      </div>
    </Modal>
  );
}

export type ToastTone = "success" | "error" | "info";
export interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

const TOAST_STYLE: Record<ToastTone, { label: string; background: string; border: string; icon: string }> = {
  success: { label: "Berhasil", background: "#52613b", border: "#3f4d2c", icon: "checkCircle" },
  error: { label: "Terjadi Kesalahan", background: "#963d2b", border: "#762d20", icon: "alert" },
  info: { label: "Informasi", background: "#2f1e16", border: "#1f130e", icon: "info" },
};

export function Toaster({ toasts, onDismiss }: { toasts: ToastItem[]; onDismiss: (id: number) => void }) {
  return (
    <div
      className="pointer-events-none fixed inset-x-3 bottom-4 z-[9999] flex flex-col items-center gap-3 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:items-end"
      role="status"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map((toast) => {
        const style = TOAST_STYLE[toast.tone];
        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex w-full max-w-[420px] items-start gap-3 rounded-xl px-4 py-4 text-white"
            style={{
              backgroundColor: style.background,
              backgroundImage: "none",
              border: `1px solid ${style.border}`,
              color: "#ffffff",
              opacity: 1,
              backdropFilter: "none",
              boxShadow: "0 16px 40px rgba(31, 19, 14, 0.32)",
            }}
          >
            <span
              className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full"
              style={{ backgroundColor: "rgba(255, 255, 255, 0.16)", color: "#ffffff" }}
            >
              <Icon name={style.icon} />
            </span>
            <div className="min-w-0 flex-1">
              <strong className="mb-1 block text-sm font-bold leading-tight" style={{ color: "#ffffff" }}>
                {style.label}
              </strong>
              <p className="m-0 text-sm leading-snug" style={{ color: "#ffffff", opacity: 1 }}>
                {toast.message}
              </p>
            </div>
            <button
              className="grid h-7 w-7 shrink-0 place-items-center rounded-full"
              style={{ color: "#ffffff", backgroundColor: "rgba(255, 255, 255, 0.14)", opacity: 1, border: 0 }}
              onClick={() => onDismiss(toast.id)}
              aria-label="Tutup notifikasi"
            >
              <Icon name="close" size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
