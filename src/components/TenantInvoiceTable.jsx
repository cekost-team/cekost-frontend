import {
  CheckCircle2,
  CreditCard,
  Download,
  ReceiptText,
  SearchX,
} from 'lucide-react';
import Card from './Card';
import StatusBadge from './StatusBadge';
import { formatDate, formatMonthYear, formatRupiah } from '../utils/format';

function formatBayarTime(isoDate) {
  if (!isoDate) return null;
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return null;
  if (!String(isoDate).includes('T')) return null;
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm} WIB`;
}

/**
 * Tabel Riwayat Lengkap Tagihan & Kuitansi Digital untuk Portal Penghuni (Read-Only).
 * Mendukung gulir mendatar pada layar < 1024px di dalam kontainer kartu.
 */
export default function TenantInvoiceTable({
  invoices = [],
  paymentsByInvoice = {},
  totalInvoiceCount = 0,
  totalPaymentCount = 0,
  onDownloadReceipt,
  onScrollToPayment,
}) {
  const hasAnyInvoices = totalInvoiceCount > 0;
  const isFilteredEmpty = hasAnyInvoices && invoices.length === 0;

  return (
    <Card padding="none" className="overflow-hidden flex flex-col">
      <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-2 bg-surface">
        <div className="flex items-center gap-2">
          <ReceiptText className="h-5 w-5 text-primary-600" aria-hidden="true" />
          <h2 className="text-base font-bold text-ink">
            Riwayat Lengkap Tagihan &amp; Kuitansi Digital
          </h2>
        </div>
        <div className="flex items-center gap-3">
          {totalPaymentCount === 0 && hasAnyInvoices && (
            <span className="text-xs font-medium text-muted bg-surface-container-low px-2.5 py-1 rounded-full">
              Belum ada pembayaran
            </span>
          )}
          <span className="text-xs text-muted tabular-nums">
            Menampilkan {invoices.length} transaksi
          </span>
        </div>
      </div>

      {!hasAnyInvoices ? (
        <div className="px-6 py-12 text-center border-t border-line/60">
          <p className="text-sm font-semibold text-ink">Belum ada tagihan</p>
          <p className="mt-1 text-xs text-muted">
            Tagihan sewa bulanan Anda akan tercatat otomatis di sini.
          </p>
          {totalPaymentCount === 0 && (
            <p className="mt-2 text-xs text-muted">Belum ada pembayaran.</p>
          )}
        </div>
      ) : isFilteredEmpty ? (
        <div className="px-6 py-12 flex flex-col items-center justify-center text-center border-t border-line/60">
          <SearchX className="h-10 w-10 text-muted mb-2" aria-hidden="true" />
          <p className="text-sm font-semibold text-ink">
            Tagihan Tidak Ditemukan
          </p>
          <p className="mt-1 text-xs text-muted max-w-sm">
            Tidak ada riwayat invoice yang sesuai dengan pencarian atau filter
            yang dipilih.
          </p>
        </div>
      ) : (
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="bg-surface-container-low text-muted text-[11px] font-semibold uppercase tracking-wider">
                <th className="py-3 px-5" scope="col">
                  Periode &amp; No. Invoice
                </th>
                <th className="py-3 px-4" scope="col">
                  Nominal Tagihan
                </th>
                <th className="py-3 px-4" scope="col">
                  Jatuh Tempo
                </th>
                <th className="py-3 px-4" scope="col">
                  Status
                </th>
                <th className="py-3 px-4" scope="col">
                  Tanggal Bayar
                </th>
                <th className="py-3 px-4" scope="col">
                  Metode
                </th>
                <th className="py-3 px-5 text-right" scope="col">
                  Kuitansi / Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {invoices.map((inv) => {
                const isPaid = inv.status === 'lunas';
                const isLate = inv.status === 'telat';
                const isPartial = inv.status === 'sebagian';
                const linkedPayments = paymentsByInvoice[inv.id] || [];
                const latestPayment =
                  linkedPayments[0] ||
                  (inv.pembayaran && inv.pembayaran.length > 0
                    ? inv.pembayaran[inv.pembayaran.length - 1]
                    : null);
                const bayarTime = latestPayment
                  ? formatBayarTime(latestPayment.tanggal)
                  : null;

                const iconBoxClass = isPaid
                  ? 'bg-status-paid-bg text-status-paid'
                  : isLate
                    ? 'bg-status-late-bg text-status-late'
                    : isPartial
                      ? 'bg-status-partial-bg text-status-partial'
                      : 'bg-surface-container-low text-muted';

                return (
                  <tr
                    key={inv.id}
                    className="hover:bg-surface-container-low/40 transition-colors"
                  >
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <div
                          className={`h-9 w-9 rounded-control flex items-center justify-center shrink-0 ${iconBoxClass}`}
                        >
                          {isPaid ? (
                            <CheckCircle2
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                          ) : (
                            <ReceiptText
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <div className="flex flex-col">
                          <span className="text-sm font-semibold text-ink">
                            {formatMonthYear(`${inv.periode}-01`)}
                          </span>
                          <span className="text-[11px] text-muted font-mono">
                            {inv.id}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex flex-col">
                        <span className="text-sm font-semibold text-ink tabular-nums">
                          {formatRupiah(inv.jumlah)}
                        </span>
                        {inv.sisa > 0 && inv.terbayar > 0 && (
                          <span className="text-[11px] text-status-partial font-medium tabular-nums">
                            Sisa {formatRupiah(inv.sisa)}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-sm text-muted tabular-nums whitespace-nowrap">
                      {formatDate(inv.jatuhTempo)}
                    </td>

                    <td className="py-3.5 px-4">
                      <StatusBadge status={inv.status} />
                    </td>

                    <td className="py-3.5 px-4">
                      {latestPayment ? (
                        <div className="flex flex-col">
                          <span className="text-sm text-ink tabular-nums whitespace-nowrap">
                            {formatDate(latestPayment.tanggal)}
                          </span>
                          {bayarTime && (
                            <span className="text-[11px] text-muted tabular-nums">
                              {bayarTime}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-sm text-muted">&mdash;</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-sm text-muted whitespace-nowrap">
                      {latestPayment?.metode || '—'}
                    </td>

                    <td className="py-3.5 px-5 text-right">
                      {isPaid ? (
                        <button
                          type="button"
                          onClick={() => onDownloadReceipt?.(inv)}
                          className="min-h-[44px] lg:min-h-[34px] px-3 rounded-lg bg-surface border border-line hover:bg-surface-container-high text-ink text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Download
                            className="h-3.5 w-3.5 text-primary-600"
                            aria-hidden="true"
                          />
                          <span>Unduh PDF</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onScrollToPayment?.(inv)}
                          className="min-h-[44px] lg:min-h-[34px] px-3 rounded-lg bg-primary-50 hover:bg-primary-100 text-primary-600 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <CreditCard
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          <span>Instruksi Bayar</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
