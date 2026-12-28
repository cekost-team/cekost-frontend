import { CalendarCheck2, MessageSquare } from 'lucide-react'
import Button from './Button'
import Card from './Card'
import StatusBadge from './StatusBadge'
import { formatDate, formatInvoiceNumber, formatRupiah } from '../utils/format'

/**
 * Kartu tagihan ringkas sesuai CeKost Design System dan preview katalog komponen.
 */
export default function InvoiceCard({
  invoice,
  onPay,
  onRemind,
  onDetail,
}) {
  const showSisa =
    (invoice.status === 'sebagian' || invoice.status === 'telat') &&
    invoice.sisa > 0

  return (
    <Card
      padding="md"
      accent={
        invoice.status === 'telat'
          ? 'late'
          : invoice.status === 'sebagian'
            ? 'partial'
            : invoice.status === 'lunas'
              ? 'paid'
              : 'none'
      }
      className="border-0 shadow-sm flex flex-col justify-between gap-3"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <span className="whitespace-nowrap text-xs font-semibold text-primary-700 block" title={invoice.id}>
            {formatInvoiceNumber(invoice.id)}
          </span>
          <h3 className="text-sm leading-[22px] font-semibold text-ink truncate">
            {invoice.tenantNama}
          </h3>
          <p className="text-xs leading-[18px] text-muted">
            Kamar {invoice.kamarNomor} • JT {formatDate(invoice.jatuhTempo)}
          </p>
        </div>
        <StatusBadge status={invoice.status} />
      </div>

      <div className="p-3 rounded-xl bg-surface-container-low flex items-center justify-between gap-2">
        <div>
          <span className="text-[11px] leading-4 text-muted block">
            Nominal Tagihan
          </span>
          <span className="text-base font-bold text-ink tabular-nums">
            {formatRupiah(invoice.jumlah)}
          </span>
        </div>
        {showSisa && (
          <div className="text-right">
            <span className="text-[11px] leading-4 text-muted block">
              Sisa Tagihan
            </span>
            <span
              className={`text-sm font-bold tabular-nums ${
                invoice.status === 'telat'
                  ? 'text-status-late'
                  : 'text-status-partial'
              }`}
            >
              {formatRupiah(invoice.sisa)}
            </span>
          </div>
        )}
      </div>

      <div className="pt-2 border-t border-line flex items-center justify-end gap-2 flex-wrap">
        {invoice.status !== 'lunas' && invoice.status !== 'dibatalkan' ? (
          <>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => onRemind?.(invoice)}
              icon={<MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />}
              className="min-h-[44px] lg:min-h-0 border-0 bg-status-paid-bg text-secondary hover:opacity-90"
            >
              Kirim Pengingat
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => onPay?.(invoice)}
              icon={<CalendarCheck2 className="w-3.5 h-3.5" aria-hidden="true" />}
              className="min-h-[44px] lg:min-h-0"
            >
              Catat Pembayaran
            </Button>
          </>
        ) : (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => onDetail?.(invoice)}
            className="min-h-[44px] lg:min-h-0 border-0 bg-surface-container text-primary-700 hover:bg-surface-container-high"
          >
            Kwitansi
          </Button>
        )}
      </div>
    </Card>
  )
}
