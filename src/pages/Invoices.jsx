import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowUpDown,
  Building2,
  Calendar,
  CalendarClock,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  Download,
  Eye,
  MessageSquareDot,
  PlusCircle,
  ReceiptText,
  RefreshCw,
  Send,
  Wallet,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { getInvoices } from '../api/invoices'
import Button from '../components/Button'
import Card from '../components/Card'
import FilterChip from '../components/FilterChip'
import InvoiceTable from '../components/InvoiceTable'
import PaymentProofReviewPanel from '../components/PaymentProofReviewPanel'
import SearchBar from '../components/SearchBar'
import SummaryCard from '../components/SummaryCard'
import RealTimeClock from '../components/RealTimeClock'
import { useAuth } from '../context/AuthContext'
import { formatMonthYear, formatRupiah } from '../utils/format'
import TenantInvoices from './tenant/TenantInvoices'
import ReminderPreviewModal from '../utils/reminderMessages'

function getCurrentPeriode() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  return `${y}-${m}`
}

function shiftPeriode(periode, deltaMonths) {
  const [yStr, mStr] = periode.split('-')
  const date = new Date(Number(yStr), Number(mStr) - 1 + deltaMonths, 1)
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  return `${y}-${m}`
}

function formatPeriodeLabel(periode) {
  const [yStr, mStr] = periode.split('-')
  return formatMonthYear(new Date(Number(yStr), Number(mStr) - 1, 1))
}

function formatPeriodeShort(periode) {
  const [yStr, mStr] = periode.split('-')
  return new Intl.DateTimeFormat('id-ID', {
    month: 'short',
    year: 'numeric',
  }).format(new Date(Number(yStr), Number(mStr) - 1, 1))
}

export default function Invoices() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const isTenant = user?.role === 'tenant'
  const propertyName = user?.namaKos || 'Kos Anda'
  const ownerName = user?.name || 'Pemilik Kos'

  const [periode, setPeriode] = useState(getCurrentPeriode)
  const [invoices, setInvoices] = useState([])
  const [loading, setLoading] = useState(!isTenant)
  const [error, setError] = useState('')
  const [retryTrigger, setRetryTrigger] = useState(0)
  const [lastUpdated, setLastUpdated] = useState(null)

  // Bank accounts for reminder messages (from owner profile)
  const bankAccounts = (user?.rekeningPembayaran || []).map((acc) => ({
    bankName: acc.bankName,
    accountNumber: acc.accountNumber,
    accountHolder: acc.accountHolder || ownerName,
  }))

  // Reminder modal state
  const [reminderModal, setReminderModal] = useState({ isOpen: false, invoice: null, mode: 'single' })

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [methodFilter, setMethodFilter] = useState('all')
  const [sortBy, setSortBy] = useState('due-asc')

  useEffect(() => {
    if (isTenant) return undefined

    let ignore = false

    async function loadInvoices() {
      setLoading(true)
      setError('')
      try {
        const res = await getInvoices(periode)
        const list = Array.isArray(res) ? res : res?.data || []
        if (!ignore) {
          setInvoices(list)
          setLoading(false)
          setLastUpdated(new Date())
        }
      } catch (err) {
        if (!ignore) {
          setError(err?.message || 'Gagal memuat daftar tagihan.')
          setLoading(false)
        }
      }
    }

    loadInvoices()
    
    // Poll every 15 seconds for real-time payment updates
    const pollInterval = setInterval(loadInvoices, 15000)
    
    return () => {
      ignore = true
      clearInterval(pollInterval)
    }
  }, [isTenant, periode, retryTrigger])

  const handleRetry = () => {
    setRetryTrigger((prev) => prev + 1)
  }

  const handleExport = () => {
    const rows = [['Penghuni','Kamar','Periode','Jumlah','Terbayar','Sisa','Status'], ...filteredInvoices.map((invoice) => [invoice.tenantNama, invoice.kamarNomor, invoice.periode, invoice.jumlah, invoice.terbayar, invoice.sisa, invoice.status])]
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `rekap-tagihan-${periode}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const handleNewPayment = () => {
    const openInvoice = filteredInvoices.find((invoice) => invoice.status !== 'lunas')
    if (openInvoice) navigate(`/tagihan/${openInvoice.id}/bayar`)
    else alert('Tidak ada tagihan yang perlu dibayar pada periode ini.')
  }

  const handleSendReminder = (invoice) => {
    if (!invoice) return
    setReminderModal({ isOpen: true, invoice, mode: 'single' })
  }

  const handleBroadcastReminder = () => {
    const unpaidInvoices = filteredInvoices.filter((invoice) => invoice.status !== 'lunas')
    if (unpaidInvoices.length === 0) {
      alert('Semua tagihan sudah lunas!')
      return
    }
    setReminderModal({ isOpen: true, invoices: unpaidInvoices, mode: 'broadcast' })
  }

  const handleReminderSend = (message) => {
    if (reminderModal.mode === 'broadcast') {
      // For broadcast, just copy to clipboard and let user paste to multiple contacts
      navigator.clipboard.writeText(message)
      alert('Pesan broadcast disalin ke clipboard. Paste ke grup/broadcast list WhatsApp.')
    } else {
      const phone = reminderModal.invoice?.noHp || reminderModal.invoice?.tenantPhone
      const encodedMessage = encodeURIComponent(message)
      window.open(phone ? `https://wa.me/${String(phone).replace(/\D/g, '')}?text=${encodedMessage}` : `https://wa.me/?text=${encodedMessage}`, '_blank')
    }
    setReminderModal({ isOpen: false, invoice: null, mode: 'single' })
  }

  const handleReceipt = (invoice) => {
    if (!invoice) return
    alert(`Kwitansi ${invoice.id}\n${invoice.tenantNama} - Kamar ${invoice.kamarNomor}\nJumlah: ${formatRupiah(invoice.terbayar)}\nStatus: ${invoice.status}`)
  }

  const handleDetailInvoice = (invoice) => {
    if (!invoice) return
    alert(`Tagihan ${invoice.id}\nPenghuni: ${invoice.tenantNama}\nKamar: ${invoice.kamarNomor}\nPeriode: ${invoice.periode}\nNominal: ${formatRupiah(invoice.jumlah)}\nSisa: ${formatRupiah(invoice.sisa)}\nStatus: ${invoice.status}`)
  }

  const filteredInvoices = useMemo(() => {
    const query = search.trim().toLowerCase()

    const list = invoices.filter((inv) => {
      if (statusFilter !== 'all' && inv.status !== statusFilter) return false

      if (methodFilter !== 'all') {
        const methods = (inv.pembayaran || []).map((p) =>
          String(p.metode || '').toLowerCase()
        )
        const matchMethod = methods.some((m) => m.includes(methodFilter))
        if (!matchMethod) return false
      }

      if (query) {
        const matchId = inv.id?.toLowerCase().includes(query)
        const matchTenant = inv.tenantNama?.toLowerCase().includes(query)
        const matchRoom = inv.kamarNomor?.toLowerCase().includes(query)
        const matchKmr = `kmr ${inv.kamarNomor}`.toLowerCase().includes(query)
        if (!matchId && !matchTenant && !matchRoom && !matchKmr) return false
      }

      return true
    })

    const sorted = [...list]
    if (sortBy === 'due-asc') {
      sorted.sort((a, b) =>
        String(a.jatuhTempo).localeCompare(String(b.jatuhTempo))
      )
    } else if (sortBy === 'nominal-desc') {
      sorted.sort((a, b) => b.jumlah - a.jumlah)
    } else if (sortBy === 'nominal-asc') {
      sorted.sort((a, b) => a.jumlah - b.jumlah)
    } else if (sortBy === 'room-asc') {
      sorted.sort((a, b) =>
        String(a.kamarNomor).localeCompare(String(b.kamarNomor), 'id')
      )
    }

    return sorted
  }, [invoices, search, statusFilter, methodFilter, sortBy])

  // Konten khusus peran penghuni
  if (isTenant) {
    return <TenantInvoices />
  }

  const periodeLabel = formatPeriodeLabel(periode)
  const periodeShort = formatPeriodeShort(periode)

  const totalTagihan = invoices.reduce((sum, inv) => sum + inv.jumlah, 0)
  const totalTerbayar = invoices.reduce((sum, inv) => sum + inv.terbayar, 0)
  const totalTunggakan = invoices.reduce((sum, inv) => sum + inv.sisa, 0)

  const lunasCount = invoices.filter((inv) => inv.status === 'lunas').length
  const telatCount = invoices.filter((inv) => inv.status === 'telat').length
  const sebagianCount = invoices.filter((inv) => inv.status === 'sebagian').length
  const belumBayarCount = invoices.filter(
    (inv) => inv.status === 'belum_bayar'
  ).length
  const unpaidTotalCount = telatCount + sebagianCount + belumBayarCount
  const paidPct =
    totalTagihan > 0 ? Math.round((totalTerbayar / totalTagihan) * 100) : 0
  const dueSoonInvoices = invoices.filter(
    (inv) => inv.status === 'belum_bayar' || inv.status === 'sebagian'
  )
  const dueSoonRooms =
    dueSoonInvoices.map((i) => i.kamarNomor).join(' & ') || '-'
  const totalRoomsCount = new Set(invoices.map((inv) => inv.kamarNomor)).size

  return (
    <>
    <div className="flex flex-col w-full gap-6">
      {/* Section 1: Header & Primary Actions */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex items-center gap-1 text-muted text-xs leading-[18px] flex-wrap">
            <span>Properti</span>
            <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="max-w-[240px] truncate">{propertyName}</span>
            <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="text-primary-700 font-semibold">
              Kelola Tagihan
            </span>
          </div>
          <h1 className="text-[22px] leading-[30px] text-ink tracking-tight font-bold">
            Kelola Tagihan &amp; Keuangan
          </h1>
          <p className="text-sm leading-[22px] text-muted max-w-2xl">
            Pantau status pembayaran sewa kamar periode {periodeLabel}, catat
            pembayaran tunai/transfer, dan kirim pengingat WhatsApp otomatis.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <RealTimeClock size="sm" showSeconds={true} />
          {lastUpdated && (
            <span className="flex items-center gap-1 text-xs text-muted px-2 py-1 bg-surface rounded-lg border border-line">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              Update: {lastUpdated.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}
            </span>
          )}
          <Button
            type="button"
            variant="secondary"
            onClick={handleExport}
            icon={<Download className="w-5 h-5 text-muted" aria-hidden="true" />}
            className="bg-surface border-0 text-ink shadow-sm hover:bg-surface-container-low px-4 rounded-xl"
          >
            Ekspor Rekap
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={handleNewPayment}
            icon={<PlusCircle className="w-5 h-5" aria-hidden="true" />}
            className="px-5 rounded-xl shadow-sm"
          >
            Catat Pembayaran Baru
          </Button>
        </div>
      </section>

      {/* Verifikasi Bukti Pembayaran dari Penghuni */}
      <PaymentProofReviewPanel />

      {/* Section 2: Financial Metric Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <SummaryCard
          label={`Total Tagihan (${periodeShort})`}
          tone="default"
          value={formatRupiah(totalTagihan)}
          icon={<ReceiptText className="w-[22px] h-[22px]" aria-hidden="true" />}
          className="p-5 border-0 shadow-sm"
          subtext={
            <span className="mt-3 flex items-center gap-1 text-muted text-xs leading-[18px]">
              <Building2
                className="w-4 h-4 text-primary-600 shrink-0"
                aria-hidden="true"
              />
              <span>
                {totalRoomsCount} Kamar ({invoices.length} Tagihan Aktif)
              </span>
            </span>
          }
        />

        <SummaryCard
          label="Pembayaran Diterima"
          tone="success"
          value={formatRupiah(totalTerbayar)}
          icon={<Wallet className="w-[22px] h-[22px]" aria-hidden="true" />}
          className="p-5 border-0 shadow-sm"
          subtext={
            <span className="mt-3 flex flex-col gap-1.5">
              <span className="inline-flex w-fit px-2 py-0.5 rounded-full bg-status-paid-bg text-status-paid text-[11px] leading-4 font-semibold">
                {paidPct}% Lancar
              </span>
              <span className="w-full bg-surface-container-high h-2 rounded-full overflow-hidden block">
                <span
                  className="bg-status-paid h-full rounded-full transition-all duration-500 block"
                  style={{ width: `${paidPct}%` }}
                />
              </span>
              <span className="flex justify-between items-center text-[11px] leading-4 text-muted">
                <span>{lunasCount} Penyewa Lunas</span>
                <span>Target: {formatRupiah(totalTagihan)}</span>
              </span>
            </span>
          }
        />

        <SummaryCard
          label="Total Tunggakan"
          tone="danger"
          value={formatRupiah(totalTunggakan)}
          icon={<AlertTriangle className="w-[22px] h-[22px]" aria-hidden="true" />}
          className="p-5 border-0 shadow-sm"
          subtext={
            <span className="mt-3 flex flex-col gap-2">
              <span className="inline-flex w-fit px-2 py-0.5 rounded-full bg-status-late-bg text-status-late text-[11px] leading-4 font-semibold">
                {unpaidTotalCount} Tagihan
              </span>
              <span className="flex items-center gap-2 text-xs leading-[18px] text-muted flex-wrap">
                <span className="inline-flex items-center gap-1 text-status-late font-semibold">
                  <span className="w-2 h-2 rounded-full bg-status-late" />
                  {telatCount} Telat
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1 text-status-partial font-semibold">
                  <span className="w-2 h-2 rounded-full bg-status-partial" />
                  {sebagianCount} Sebagian
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1 text-status-unpaid font-semibold">
                  <span className="w-2 h-2 rounded-full bg-status-unpaid" />
                  {belumBayarCount} Belum
                </span>
              </span>
            </span>
          }
        />

        <SummaryCard
          label="Jatuh Tempo Terdekat"
          tone="default"
          value={`${dueSoonInvoices.length} Tagihan`}
          icon={
            <CalendarClock
              className="w-[22px] h-[22px] text-status-partial"
              aria-hidden="true"
            />
          }
          className="p-5 border-0 shadow-sm"
          subtext={
            <span className="mt-3 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-muted text-xs leading-[18px] bg-surface-container-low px-3 py-1.5 rounded-lg">
              <span className="font-semibold text-ink min-w-0 truncate">
                Kamar {dueSoonRooms}
              </span>
              <span className="text-status-partial text-[11px] leading-4 font-semibold shrink-0">
                Menunggu Pelunasan
              </span>
            </span>
          }
        />
      </section>

      {/* Section 3: Control Bar, Period Navigator & Filter Matrix */}
      <Card padding="md" className="border-0 shadow-sm flex flex-col gap-4 rounded-xl">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          {/* Month Picker Switcher */}
          <div className="flex items-center justify-between sm:justify-start gap-2 bg-surface-container-low p-1 rounded-xl">
            <button
              type="button"
              aria-label="Bulan Sebelumnya"
              title="Bulan Sebelumnya"
              onClick={() => setPeriode((prev) => shiftPeriode(prev, -1))}
              className="min-w-[44px] min-h-[44px] lg:min-w-0 lg:min-h-0 lg:w-9 lg:h-9 rounded-lg flex items-center justify-center text-muted hover:bg-surface hover:text-ink transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-1.5 px-3">
              <Calendar
                className="w-[18px] h-[18px] text-primary-600"
                aria-hidden="true"
              />
              <span className="text-sm leading-[22px] font-semibold text-ink">
                {periodeLabel}
              </span>
            </div>
            <button
              type="button"
              aria-label="Bulan Berikutnya"
              title="Bulan Berikutnya"
              onClick={() => setPeriode((prev) => shiftPeriode(prev, 1))}
              className="min-w-[44px] min-h-[44px] lg:min-w-0 lg:min-h-0 lg:w-9 lg:h-9 rounded-lg flex items-center justify-center text-muted hover:bg-surface hover:text-ink transition-colors cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* Search Input */}
          <div className="w-full min-w-0 flex-1 xl:max-w-md">
            <SearchBar
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari invoice, penyewa, atau kamar..."
            />
          </div>

          {/* Method & Sort Dropdowns */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <select
                aria-label="Filter metode pembayaran"
                value={methodFilter}
                onChange={(e) => setMethodFilter(e.target.value)}
                className="h-11 pl-3.5 pr-8 rounded-xl bg-surface-container-low text-sm leading-[22px] font-semibold text-ink appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="all">Semua Metode</option>
                <option value="bca">Transfer BCA</option>
                <option value="qris">QRIS CeKost</option>
                <option value="tunai">Tunai</option>
              </select>
              <ChevronDown
                className="w-[18px] h-[18px] text-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
            </div>

            <div className="relative">
              <select
                aria-label="Urutkan tagihan"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="h-11 pl-3.5 pr-8 rounded-xl bg-surface-container-low text-sm leading-[22px] font-semibold text-ink appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="due-asc">Jatuh Tempo Terdekat</option>
                <option value="nominal-desc">Nominal Tertinggi</option>
                <option value="nominal-asc">Nominal Terendah</option>
                <option value="room-asc">Nomor Kamar (01-12)</option>
              </select>
              <ArrowUpDown
                className="w-[18px] h-[18px] text-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>

        {/* Filter Chips Row */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <FilterChip
            label="Semua Tagihan"
            count={invoices.length}
            active={statusFilter === 'all'}
            onClick={() => setStatusFilter('all')}
            className="min-h-[44px] lg:min-h-0"
          />
          <FilterChip
            label="Lunas"
            count={lunasCount}
            icon={<span className="w-2 h-2 rounded-full bg-status-paid" />}
            active={statusFilter === 'lunas'}
            onClick={() => setStatusFilter('lunas')}
            className="min-h-[44px] lg:min-h-0"
          />
          <FilterChip
            label="Telat"
            count={telatCount}
            icon={<span className="w-2 h-2 rounded-full bg-status-late" />}
            active={statusFilter === 'telat'}
            onClick={() => setStatusFilter('telat')}
            className="min-h-[44px] lg:min-h-0"
          />
          <FilterChip
            label="Sebagian"
            count={sebagianCount}
            icon={<span className="w-2 h-2 rounded-full bg-status-partial" />}
            active={statusFilter === 'sebagian'}
            onClick={() => setStatusFilter('sebagian')}
            className="min-h-[44px] lg:min-h-0"
          />
          <FilterChip
            label="Belum Bayar"
            count={belumBayarCount}
            icon={<span className="w-2 h-2 rounded-full bg-status-unpaid" />}
            active={statusFilter === 'belum_bayar'}
            onClick={() => setStatusFilter('belum_bayar')}
            className="min-h-[44px] lg:min-h-0"
          />
        </div>
      </Card>

      {/* Section 4: Loading / Error / Empty / Invoice Table */}
      {loading ? (
        <Card padding="md" className="border-0 shadow-sm space-y-3" role="status">
          {[1, 2, 3, 4, 5].map((idx) => (
            <div
              key={idx}
              className="h-14 rounded-xl bg-app-bg animate-pulse"
            />
          ))}
        </Card>
      ) : error ? (
        <Card className="p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-status-late-bg text-status-late mx-auto flex items-center justify-center mb-4">
            <AlertTriangle className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="text-lg leading-[26px] font-semibold text-ink">
            Gagal memuat data
          </h2>
          <p className="text-sm leading-[22px] text-muted mt-1.5 mb-6">
            {error}
          </p>
          <Button
            type="button"
            variant="primary"
            onClick={handleRetry}
            icon={<RefreshCw className="w-4 h-4" aria-hidden="true" />}
          >
            Coba Lagi
          </Button>
        </Card>
      ) : invoices.length === 0 ? (
        <Card className="p-8 text-center">
          <div className="w-12 h-12 rounded-full bg-primary-50 text-primary-600 mx-auto flex items-center justify-center mb-4">
            <ReceiptText className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="text-lg leading-[26px] font-bold text-ink">
            Belum ada tagihan pada periode ini
          </h2>
          <p className="text-sm leading-[22px] text-muted mt-1.5 mb-6">
            Tidak ditemukan tagihan untuk {periodeLabel}. Pilih periode lain
            atau catat tagihan baru.
          </p>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setPeriode(getCurrentPeriode())}
          >
            Kembali ke Bulan Ini
          </Button>
        </Card>
      ) : filteredInvoices.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-sm leading-[22px] font-semibold text-ink">
            Tidak ada tagihan yang sesuai filter
          </p>
          <p className="text-xs leading-[18px] text-muted mt-1 mb-4">
            Ubah kata kunci pencarian atau pilih status tagihan lainnya.
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              setSearch('')
              setStatusFilter('all')
              setMethodFilter('all')
            }}
          >
            Atur Ulang Filter
          </Button>
        </Card>
      ) : (
        <InvoiceTable
          invoices={filteredInvoices}
          onPay={(inv) => navigate(`/tagihan/${inv.id}/bayar`)}
          onRemind={handleSendReminder}
          onReceipt={handleReceipt}
          onDetail={handleDetailInvoice}
          footer={
            <div className="py-3 px-4 bg-surface flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs leading-[18px] text-muted border-t border-line/60">
              <div>
                Menampilkan{' '}
                <span className="font-semibold text-ink">
                  1 - {filteredInvoices.length}
                </span>{' '}
                dari{' '}
                <span className="font-semibold text-ink">
                  {invoices.length}
                </span>{' '}
                tagihan sewa aktif
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled
                  aria-label="Halaman pertama"
                  className="min-w-[44px] min-h-[44px] lg:min-w-0 lg:min-h-0 lg:w-8 lg:h-8 rounded-lg flex items-center justify-center text-disabled cursor-not-allowed"
                >
                  <ChevronsLeft className="w-[18px] h-[18px]" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled
                  aria-label="Halaman sebelumnya"
                  className="min-w-[44px] min-h-[44px] lg:min-w-0 lg:min-h-0 lg:w-8 lg:h-8 rounded-lg flex items-center justify-center text-disabled cursor-not-allowed"
                >
                  <ChevronLeft className="w-[18px] h-[18px]" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-current="page"
                  className="min-w-[44px] min-h-[44px] lg:min-w-0 lg:min-h-0 lg:w-8 lg:h-8 rounded-lg bg-primary-600 text-on-primary font-semibold flex items-center justify-center shadow-xs"
                >
                  1
                </button>
                <button
                  type="button"
                  disabled
                  aria-label="Halaman berikutnya"
                  className="min-w-[44px] min-h-[44px] lg:min-w-0 lg:min-h-0 lg:w-8 lg:h-8 rounded-lg flex items-center justify-center text-disabled cursor-not-allowed"
                >
                  <ChevronRight className="w-[18px] h-[18px]" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled
                  aria-label="Halaman terakhir"
                  className="min-w-[44px] min-h-[44px] lg:min-w-0 lg:min-h-0 lg:w-8 lg:h-8 rounded-lg flex items-center justify-center text-disabled cursor-not-allowed"
                >
                  <ChevronsRight className="w-[18px] h-[18px]" aria-hidden="true" />
                </button>
              </div>
            </div>
          }
        />
      )}

      {/* Section 5: Bulk Automated WhatsApp Notification Banner */}
      <Card
        padding="none"
        className="bg-status-paid-bg/40 border-0 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm"
      >
        <div className="flex items-start gap-3">
          <div className="w-12 h-12 rounded-xl bg-status-paid text-on-primary flex items-center justify-center shrink-0 shadow-sm">
            <MessageSquareDot className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg leading-[26px] text-ink font-bold">
                Kirim Pengingat Otomatis Massal
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-status-late-bg text-status-late text-[11px] leading-4 font-semibold">
                {unpaidTotalCount} Penghuni Belum Lunas
              </span>
            </div>
            <p className="text-sm leading-[22px] text-muted mt-0.5">
              Ada total tunggakan sebesar{' '}
              <span className="font-semibold text-status-late tabular-nums">
                {formatRupiah(totalTunggakan)}
              </span>{' '}
              untuk periode {periodeLabel}. Format pesan siap kirim langsung ke
              nomor WhatsApp masing-masing penyewa lengkap dengan nomor rekening
              BCA Anda.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 flex-wrap w-full md:w-auto">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setReminderModal({ isOpen: true, invoices: filteredInvoices.filter(inv => inv.status !== 'lunas'), mode: 'broadcast' })}
            icon={<Eye className="w-[18px] h-[18px] text-muted" aria-hidden="true" />}
            className="w-full sm:w-auto bg-surface border-0 hover:bg-surface-container-high text-ink shadow-xs rounded-xl"
          >
            Pratinjau Broadcast
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={handleBroadcastReminder}
            icon={<Send className="w-5 h-5" aria-hidden="true" />}
            className="w-full sm:w-auto bg-secondary hover:opacity-90 text-on-primary shadow-sm rounded-xl"
          >
            Broadcast ke {unpaidTotalCount} Penunggak
          </Button>
        </div>
      </Card>
    </div>

    {/* Reminder Preview Modal */}
    <ReminderPreviewModal
      isOpen={reminderModal.isOpen}
      onClose={() => setReminderModal({ isOpen: false, invoice: null, mode: 'single' })}
      invoice={reminderModal.invoice}
      invoices={reminderModal.invoices}
      mode={reminderModal.mode}
      bankAccounts={bankAccounts}
      propertyName={propertyName}
      ownerName={ownerName}
      onSend={handleReminderSend}
    />
    </>
  )
}
