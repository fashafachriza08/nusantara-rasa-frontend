import type { Order, OrderLine, Reservation } from "../lib/types";
import { formatDate, formatDateTime, money } from "../lib/utils";
import { Icon } from "./ui";

export function ReservationFacts({ r, capacity }: { r: { date: string; time: string; endTime: string; guests: number; tableNumber: string; tableArea: string }; capacity?: number }) {
  return (
    <div className="summary-facts">
      <div>
        <Icon name="calendar" />
        <span>
          Jadwal Kunjungan
          <strong>
            {formatDate(r.date)}
            <br />
            {r.time} – {r.endTime} WIB
          </strong>
        </span>
      </div>
      <div>
        <Icon name="users" />
        <span>
          Jumlah Pengunjung
          <strong>{r.guests} orang</strong>
        </span>
      </div>
      <div>
        <Icon name="table" />
        <span>
          Detail Meja
          <strong>
            Meja {r.tableNumber} · {r.tableArea}
            {capacity ? (
              <>
                <br />
                Kapasitas {capacity} orang
              </>
            ) : null}
          </strong>
        </span>
      </div>
    </div>
  );
}

export function OrderItemsList({ items, subtotal, total }: { items: OrderLine[]; subtotal: number; total: number }) {
  return (
    <div>
      <ul className="divide-y divide-line">
        {items.map((item) => (
          <li key={item.menuId} className="flex items-start justify-between gap-4 py-3 text-[14px]">
            <span>
              <strong className="block font-semibold">{item.name}</strong>
              <span className="text-muted">
                {item.quantity} × {money(item.price)} · {item.kind === "minuman" ? "Minuman" : "Makanan"}
              </span>
            </span>
            <strong className="shrink-0 font-semibold">{money(item.subtotal)}</strong>
          </li>
        ))}
      </ul>
      <div className="mt-2 space-y-2 border-t border-line pt-4 text-[14px]">
        <div className="flex justify-between">
          <span className="text-muted">Subtotal</span>
          <span>{money(subtotal)}</span>
        </div>
        <div className="flex justify-between border-t border-line pt-3 text-base">
          <strong>Total Pesanan</strong>
          <strong className="font-serif text-xl font-normal">{money(total)}</strong>
        </div>
      </div>
    </div>
  );
}

export function ReservationOrder({ reservation, order }: { reservation: Reservation; order: Order | null }) {
  if (reservation.mode === "meja" || !order)
    return <p className="rounded-xl bg-cream p-4 text-[14px] text-muted">Reservasi tempat saja. Makanan dan minuman dipesan langsung di restoran.</p>;
  return <OrderItemsList items={order.items} subtotal={order.subtotal} total={order.total} />;
}

const STEP_LABEL: Record<string, string> = {
  "Menunggu Konfirmasi": "Reservasi dikirim",
  Dikonfirmasi: "Reservasi dikonfirmasi restoran",
  Ditolak: "Reservasi ditolak restoran",
  Selesai: "Kunjungan selesai",
};

export function StatusTimeline({ r }: { r: Reservation }) {
  const next =
    r.status === "Menunggu Konfirmasi"
      ? { title: "Menunggu konfirmasi restoran", text: "Biasanya dikonfirmasi dalam 30 menit pada jam operasional." }
      : r.status === "Dikonfirmasi"
        ? { title: "Kunjungan Anda", text: `${formatDate(r.date, "short")} pukul ${r.time} WIB` }
        : null;
  return (
    <div>
      {r.statusHistory.map((log, i) => (
        <div key={i} className={`timeline-item ${log.status === "Ditolak" || log.status === "Dibatalkan" ? "stopped" : "done"}`}>
          <i>{log.status === "Ditolak" || log.status === "Dibatalkan" ? <Icon name="close" size={12} /> : <Icon name="check" size={12} />}</i>
          <p>
            <strong>{log.status === "Dibatalkan" ? (log.by === "pelanggan" ? "Dibatalkan oleh pelanggan" : "Dibatalkan oleh restoran") : STEP_LABEL[log.status]}</strong>
            <span>{formatDateTime(log.at)}</span>
          </p>
        </div>
      ))}
      {next && (
        <div className="timeline-item active">
          <i />
          <p>
            <strong>{next.title}</strong>
            <span>{next.text}</span>
          </p>
        </div>
      )}
    </div>
  );
}
