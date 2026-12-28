import {
  CalendarCheck2,
  MessageSquare,
  MoreVertical,
  Receipt,
  Wallet,
} from 'lucide-react'
import Button from './Button'
import Card from './Card'
import StatusBadge from './StatusBadge'
import { formatDate, formatInvoiceNumber, formatRupiah } from '../utils/format'

function getInitials(name) {
  if (!name) return '?'
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('')
}

/**
 * Tabel daftar tagihan pemilik kos sesuai layar Stitch "Tagihan Pemilik Kos - Desktop",
 * mendukung gulir mendatar di dalam kontainernya pada layar < 1024px.
 */
export default function InvoiceTable({
  invoices = [],
  onPay,
  onRemind,
  onReceipt,
  onDetail,
  footer = null,
}) {
  return (
    <Card padding="none" className="border-0 shadow-sm overflow-hidden flex flex-col rounded-xl">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[680px]">
          <thead>
            <tr className="bg-surface-container-low text-muted text-[11px] leading-4 font-semibold uppercase tracking-wider">
              <th className="py-3 px-4" scope="col">
                Invoice &amp; Tanggal
              </th>
              <th className="py-3 px-4" scope="col">
                Penyewa &amp; Kamar
              </th>
              <th className="py-3 px-4" scope="col">
                Jatuh Tempo
              </th>
              <th className="py-3 px-4" scope="col">
                Nominal
              </th>
              <th className="py-3 px-4" scope="col">
                Terbayar / Sisa
              </th>
              <th className="py-3 px-4" scope="col">
                Status
              </th>
              <th className="py-3 px-4" scope="col">
                Metode &amp; Catatan
              </th>
              <th className="py-3 px-4 text-right" scope="col">
                Aksi
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-line/60 text-ink">
            {invoices.map((inv) => {
              const isLate = inv.status === 'telat'
              const isPartial = inv.status === 'sebagian'
              const isUnpaid = inv.status === 'belum_bayar'
              const isPaid = inv.status === 'lunas' || inv.status === 'dibatalkan'
              const lastPayment =
                inv.pembayaran && inv.pembayaran.length > 0
                  ? inv.pembayaran[inv.pembayaran.length - 1]
                  : null

              const avatarClass = isLate
                ? 'bg-status-late-bg text-status-late'
                : isPartial
                  ? 'bg-status-partial-bg text-status-partial'
                  : isPaid
                    ? 'bg-status-paid-bg text-status-paid'
                    : 'bg-surface-container text-muted'

              return (
                <tr
                  key={inv.id}
                  className="hover:bg-surface-container-low/60 transition-colors"
                >
                  {/* Invoice & Tanggal */}
                  <td className="py-3 px-4">
                    <div className="flex flex-col">
                      <span className="whitespace-nowrap text-sm leading-[22px] font-semibold text-primary-700" title={inv.id}>
                        {formatInvoiceNumber(inv.id)}
                      </span>
                      <span className="text-xs leading-[18px] text-muted">
                        {formatDate(inv.tanggalTerbit || inv.jatuhTempo)}
                      </span>
                    </div>
                  </td>

                  {/* Penyewa & Kamar */}
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold shrink-0 ${avatarClass}`}
                      >
                        {getInitials(inv.tenantNama)}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="text-sm leading-[22px] font-semibold text-ink truncate">
                          {inv.tenantNama}
                        </span>
                        <span className="text-xs leading-[18px] text-muted truncate">
                          Kmr {inv.kamarNomor} • Lt. {inv.lantai || 1}{' '}
                          {inv.kamarTipe || 'Tunggal AC'}
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* Jatuh Tempo */}
                  <td className="py-3 px-4">
                    <div className="flex flex-col">
                      <span
                        className={`text-sm leading-[22px] font-semibold ${
                          isLate
                            ? 'text-status-late'
                            : isUnpaid
                              ? 'text-status-partial'
                              : isPaid
                                ? 'text-muted'
                                : 'text-ink'
                        }`}
                      >
                        {formatDate(inv.jatuhTempo)}
                      </span>
                      {isLate && (
                        <span className="text-[11px] leading-4 font-semibold text-status-late">
                          Lewat jatuh tempo
                        </span>
                      )}
                      {isUnpaid && (
                        <span className="text-[11px] leading-4 font-semibold text-status-partial">
                          Belum lunas
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Nominal */}
                  <td className="py-3 px-4 text-sm leading-[22px] font-semibold tabular-nums text-ink">
                    {formatRupiah(inv.jumlah)}
                  </td>

                  {/* Terbayar / Sisa */}
                  <td className="py-3 px-4">
                    <div className="flex flex-col tabular-nums">
                      <span
                        className={`text-xs leading-[18px] ${
                          inv.terbayar > 0
                            ? 'text-status-paid font-semibold'
                            : 'text-muted'
                        }`}
                      >
                        {formatRupiah(inv.terbayar)}
                      </span>
                      <span
                        className={`text-xs leading-[18px] font-semibold ${
                          isLate
                            ? 'text-status-late'
                            : isPartial
                              ? 'text-status-partial'
                              : 'text-muted'
                        }`}
                      >
                        {isPaid
                          ? 'Lunas (Sisa Rp 0)'
                          : `Sisa ${formatRupiah(inv.sisa)}`}
                      </span>
                    </div>
                  </td>

                  {/* Status */}
                  <td className="py-3 px-4">
                    <StatusBadge status={inv.status} />
                  </td>

                  {/* Metode & Catatan */}
                  <td className="py-3 px-4">
                    {lastPayment ? (
                      <div className="flex flex-col">
                        <span className="text-sm leading-[22px] font-semibold text-ink">
                          {lastPayment.metode}
                        </span>
                        <span className="text-[11px] leading-4 text-muted">
                          {inv.keterangan}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs leading-[18px] text-muted">
                        {inv.keterangan || '-'}
                      </span>
                    )}
                  </td>

                  {/* Aksi */}
                  <td className="py-3 px-4 text-right">
                    {isPaid ? (
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => onReceipt?.(inv)}
                          icon={<Receipt className="w-4 h-4" aria-hidden="true" />}
                          className="min-h-[44px] lg:min-h-0 lg:h-8 px-2.5 rounded-lg border-0 bg-surface-container hover:bg-surface-container-high text-primary-700 text-[11px]"
                        >
                          Kwitansi
                        </Button>
                        <button
                          type="button"
                          aria-label={`Detail tagihan ${formatInvoiceNumber(inv.id)}`}
                          title="Detail Invoice"
                          onClick={() => onDetail?.(inv)}
                          className="min-w-[44px] min-h-[44px] lg:min-w-0 lg:min-h-0 lg:w-8 lg:h-8 rounded-lg flex items-center justify-center text-muted hover:bg-surface-container-high hover:text-ink transition-colors cursor-pointer"
                        >
                          <MoreVertical className="w-[18px] h-[18px]" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => onRemind?.(inv)}
                          icon={<MessageSquare className="w-4 h-4" aria-hidden="true" />}
                          className="min-h-[44px] lg:min-h-0 lg:h-8 px-2.5 rounded-lg border-0 bg-status-paid-bg hover:bg-status-paid-bg/80 text-secondary text-[11px]"
                        >
                          Kirim WA
                        </Button>
                        <Button
                          type="button"
                          variant={isPartial ? 'secondary' : 'primary'}
                          size="sm"
                          onClick={() => onPay?.(inv)}
                          icon={
                            isPartial ? (
                              <Wallet className="w-4 h-4" aria-hidden="true" />
                            ) : (
                              <CalendarCheck2 className="w-4 h-4" aria-hidden="true" />
                            )
                          }
                          className={`min-h-[44px] lg:min-h-0 lg:h-8 px-2.5 rounded-lg text-[11px] ${
                            isPartial
                              ? 'border-0 bg-surface-container hover:bg-surface-container-high text-primary-700'
                              : ''
                          }`}
                        >
                          {isPartial ? 'Pelunasan' : 'Catat Pembayaran'}
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {footer}
    </Card>
  )
}
