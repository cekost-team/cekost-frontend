import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowUpDown,
  Building2,
  Calendar,
  CalendarClock,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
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
import { useLocation, useNavigate } from 'react-router-dom'
import { generateInvoices, getInvoices } from '../api/invoices'
import Button from '../components/Button'
import Card from '../components/Card'
import FilterChip from '../components/FilterChip'
import InvoiceTable from '../components/InvoiceTable'
import Pagination from '../components/Pagination'
import PaymentProofReviewPanel from '../components/PaymentProofReviewPanel'
import SearchBar from '../components/SearchBar'
import SummaryCard from '../components/SummaryCard'
import RealTimeClock from '../components/RealTimeClock'
import { useAuth } from '../context/auth-context'
import { formatDate, formatMonthYear, formatRupiah } from '../utils/format'
import TenantInvoices from './tenant/TenantInvoices'
import ReminderPreviewModal from '../utils/reminderMessages'
import { showToast } from '../utils/toast'
import { openWhatsApp } from '../utils/whatsapp'
import { printDocument } from '../utils/printDocument'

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
  const location = useLocation()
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
  const [notice, setNotice] = useState('')
  const [detailInvoice, setDetailInvoice] = useState(null)
  const [paymentChooser, setPaymentChooser] = useState(null)
  const [page, setPage] = useState(1)
  const hasLoadedRef = useRef(false)

  const [search, setSearch] = useState(() => location.state?.kamarNomor ? String(location.state.kamarNomor) : '')
  const [statusFilter, setStatusFilter] = useState('all')
  const [methodFilter, setMethodFilter] = useState('all')
  const [sortBy, setSortBy] = useState('due-asc')

  useEffect(() => {
    if (isTenant) return undefined

    let ignore = false

    async function loadInvoices() {
      // Skeleton hanya muat pertama; polling latar tidak mengedipkan layar.
      if (!hasLoadedRef.current) setLoading(true)
      setError('')
      try {
        const res = await getInvoices(periode)
        const list = Array.isArray(res) ? res : res?.data || []
        if (!ignore) {
          setInvoices(list)
          hasLoadedRef.current = true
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
    // Titik koma + BOM supaya rapi dibuka di Excel Indonesia.
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(';')).join('\r\n')
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `rekap-tagihan-${periode}.csv`
    link.click()
    URL.revokeObjectURL(url)
    showToast('Rekap tagihan berhasil diunduh (CSV).')
  }

  const handleNewPayment = async () => {
    // Pemilik memilih tagihannya dulu dari daftar tunggakan (tertua di
    // atas), bukan langsung dilompatkan ke tagihan pertama.
    const openOf = (list) => list
      .filter((invoice) => invoice.status !== 'lunas' && invoice.status !== 'dibatalkan' && (invoice.sisa ?? 0) > 0)
      .sort((a, b) => String(a.jatuhTempo || a.periode).localeCompare(String(b.jatuhTempo || b.periode)))
    try {
      const res = await getInvoices()
      const open = openOf(res?.data || res || [])
      if (open.length) setPaymentChooser(open)
      else showToast('Tidak ada tagihan yang belum lunas. Tambahkan penghuni atau buat tagihan terlebih dahulu.')
    } catch {
      const open = openOf(invoices)
      if (open.length) setPaymentChooser(open)
      else showToast('Daftar tagihan gagal dimuat. Coba lagi.')
    }
  }

  const handleSendReminder = (invoice) => {
    if (!invoice) return
    setReminderModal({ isOpen: true, invoice, mode: 'single' })
  }

  const handleBroadcastReminder = () => {
    const unpaidInvoices = filteredInvoices.filter((invoice) => invoice.status !== 'lunas' && invoice.status !== 'dibatalkan')
    if (unpaidInvoices.length === 0) {
      setNotice('Semua tagihan pada periode ini sudah lunas.')
      return
    }
    setReminderModal({ isOpen: true, invoices: unpaidInvoices, mode: 'broadcast' })
  }

  const handleReminderSend = (message) => {
    if (reminderModal.mode === 'broadcast') {
      // For broadcast, just copy to clipboard and let user paste to multiple contacts
      navigator.clipboard?.writeText(message).catch(() => {})
      setNotice('Pesan broadcast disalin. Tempel ke grup atau broadcast list WhatsApp.')
    } else {
      const phone = reminderModal.invoice?.noHp || reminderModal.invoice?.tenantPhone
      if (!openWhatsApp(phone, message)) {
        setNotice('Nomor WhatsApp penghuni belum tersedia pada data penghuni.')
      }
    }
    setReminderModal({ isOpen: false, invoice: null, mode: 'single' })
  }

  const handleReceipt = (invoice) => {
    if (!invoice) return
    const ok = printDocument({
      title: 'Kuitansi Pembayaran Sewa Kos',
      subtitle: propertyName,
      rows: [
        { label: 'Nama penghuni', value: invoice.tenantNama || '-' },
        { label: 'Kamar', value: invoice.kamarNomor || '-' },
        { label: 'Periode', value: formatPeriodeLabel(invoice.periode) },
        { label: 'Nominal tagihan', value: formatRupiah(invoice.jumlah) },
        { label: 'Jumlah terbayar', value: formatRupiah(invoice.terbayar) },
        { label: 'Sisa', value: formatRupiah(invoice.sisa) },
        { label: 'Status', value: invoice.status },
      ],
      footer: 'Kuitansi ini dibuat otomatis oleh CeKost. Pilih "Simpan sebagai PDF" pada dialog cetak.',
    })
    if (!ok) setNotice('Jendela cetak diblokir browser. Izinkan pop-up untuk CeKost lalu coba lagi.')
  }

  const handleDetailInvoice = (invoice) => {
    if (invoice) setDetailInvoice(invoice)
  }

  const [pageFilterSignature, setPageFilterSignature] = useState('')
  const filterSignature = `${search}|${statusFilter}|${methodFilter}|${sortBy}|${periode}`
  if (filterSignature !== pageFilterSignature) {
    setPageFilterSignature(filterSignature)
    setPage(1)
  }

  const filteredInvoices = (() => {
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
        const matchId = String(inv.id || '').toLowerCase().includes(query)
        const matchTenant = String(inv.tenantNama || '').toLowerCase().includes(query)
        const matchRoom = String(inv.kamarNomor || '').toLowerCase().includes(query)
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
  })()

  // Konten khusus peran penghuni
  if (isTenant) {
    return <TenantInvoices />
  }

  const periodeLabel = formatPeriodeLabel(periode)
  const periodeShort = formatPeriodeShort(periode)

  // Tagihan dibatalkan (penghuni sudah check-out) tidak masuk total.
  const activeInvoices = invoices.filter((inv) => inv.status !== 'dibatalkan')
  const totalTagihan = activeInvoices.reduce((sum, inv) => sum + inv.jumlah, 0)
  const totalTerbayar = activeInvoices.reduce((sum, inv) => sum + inv.terbayar, 0)
  const totalTunggakan = activeInvoices.reduce((sum, inv) => sum + inv.sisa, 0)

  const lunasCount = invoices.filter((inv) => inv.status === 'lunas').length
  const telatCount = invoices.filter((inv) => inv.status === 'telat').length
  const sebagianCount = invoices.filter((inv) => inv.status === 'sebagian').length
  const belumBayarCount = invoices.filter(
    (inv) => inv.status === 'belum_bayar'
  ).length
  const PAGE_SIZE = 10
  const totalPages = Math.max(1, Math.ceil(filteredInvoices.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pagedInvoices = filteredInvoices.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const unpaidTotalCount = telatCount + sebagianCount + belumBayarCount
  const paidPct =
    totalTagihan > 0 ? Math.round((totalTerbayar / totalTagihan) * 100) : 0
  // Jatuh tempo terdekat harus menghitung tagihan telat juga; tagihan
  // telat justru yang paling mendesak, bukan disembunyikan dari widget.
  const dueSoonInvoices = invoices
    .filter((inv) => inv.status !== 'lunas' && inv.status !== 'dibatalkan' && (inv.sisa ?? 0) > 0)
    .sort((a, b) => String(a.jatuhTempo || '').localeCompare(String(b.jatuhTempo || '')))
  const nearestDueInvoice = dueSoonInvoices[0] || null
  const nearestDueDaysLate = nearestDueInvoice?.jatuhTempo && lastUpdated
    ? Math.floor((lastUpdated.getTime() - new Date(nearestDueInvoice.jatuhTempo).getTime()) / 86400000)
    : 0
  const dueSoonRooms = nearestDueInvoice
    ? `Kamar ${nearestDueInvoice.kamarNomor} · ${
        nearestDueDaysLate > 0
          ? `Telat ${nearestDueDaysLate} hari`
          : `Jatuh tempo ${formatDate(nearestDueInvoice.jatuhTempo)}`
      }`
    : 'Tidak ada tagihan menunggu'
  const totalRoomsCount = new Set(activeInvoices.map((inv) => inv.kamarNomor)).size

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
            variant="secondary"
            onClick={async () => {
              try {
                const res = await generateInvoices(periode)
                showToast(res?.message || 'Tagihan berhasil dibuat.')
                setRetryTrigger((value) => value + 1)
              } catch (error) {
                showToast(error?.response?.data?.message || 'Gagal membuat tagihan.')
              }
            }}
            className="bg-surface border-0 text-ink shadow-sm hover:bg-surface-container-low px-4 rounded-xl"
          >
            Buat Tagihan Periode Ini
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
                {totalRoomsCount} Kamar ({activeInvoices.length} Tagihan Aktif)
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
                {dueSoonRooms}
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
                <option value="transfer">Transfer Bank</option>
                <option value="qris">QRIS</option>
                <option value="dompet">Dompet Digital</option>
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
          invoices={pagedInvoices}
          onPay={(inv) => navigate(`/tagihan/${inv.id}/bayar`)}
          onRemind={handleSendReminder}
          onReceipt={handleReceipt}
          onDetail={handleDetailInvoice}
          footer={
            <Pagination
              page={safePage}
              totalPages={totalPages}
              totalItems={filteredInvoices.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
              label="tagihan"
            />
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
              untuk periode {periodeLabel}. Tombol di samping menyalin satu pesan
              ringkasan untuk Anda tempel sendiri; untuk mengirim ke tiap penghuni
              secara pribadi, pakai tombol pengingat pada baris tagihannya.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 flex-wrap w-full md:w-auto">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setReminderModal({ isOpen: true, invoices: filteredInvoices.filter(inv => inv.status !== 'lunas' && inv.status !== 'dibatalkan'), mode: 'broadcast' })}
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
            Salin Pesan Broadcast ({unpaidTotalCount} belum lunas)
          </Button>
        </div>
      </Card>
    </div>

    {notice && (
      <div role="status" className="flex items-start justify-between gap-3 rounded-control bg-primary-50 px-4 py-3 text-sm text-primary-700">
        <span>{notice}</span>
        <button type="button" aria-label="Tutup pemberitahuan" onClick={() => setNotice('')} className="shrink-0 font-bold">×</button>
      </div>
    )}

    {paymentChooser && (
      <div className="fixed inset-0 z-[90] flex items-end justify-center bg-ink/50 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Pilih tagihan yang dibayar" onClick={() => setPaymentChooser(null)}>
        <div className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-surface p-5 shadow-xl sm:rounded-3xl sm:p-6" onClick={(event) => event.stopPropagation()}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-ink">Pilih Tagihan yang Dibayar</h2>
              <p className="mt-0.5 text-sm text-muted">Tunggakan tertua tampil paling atas.</p>
            </div>
            <button type="button" aria-label="Tutup pilihan tagihan" onClick={() => setPaymentChooser(null)} className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-muted hover:bg-surface-container-high">×</button>
          </div>
          <div className="mt-4 flex flex-col gap-2">
            {paymentChooser.map((invoice) => (
              <button
                key={invoice.id}
                type="button"
                onClick={() => { setPaymentChooser(null); navigate(`/tagihan/${invoice.id}/bayar`) }}
                className="flex min-h-[44px] items-center justify-between gap-3 rounded-xl bg-surface-container-low px-4 py-3 text-left transition-colors hover:bg-primary-50 cursor-pointer"
              >
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold text-ink">{invoice.tenantNama || '-'} · Kamar {invoice.kamarNomor || '-'}</span>
                  <span className="block text-xs text-muted">{formatPeriodeLabel(invoice.periode)} · Jatuh tempo {invoice.jatuhTempo ? formatDate(invoice.jatuhTempo) : '-'}</span>
                </span>
                <span className="shrink-0 text-sm font-bold text-status-late tabular-nums">{formatRupiah(invoice.sisa)}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    )}

    {detailInvoice && (
      <div className="fixed inset-0 z-[90] flex items-end justify-center bg-ink/50 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Detail tagihan" onClick={() => setDetailInvoice(null)}>
        <div className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-surface p-5 shadow-xl sm:rounded-3xl sm:p-6" onClick={(event) => event.stopPropagation()}>
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-lg font-bold text-ink">Detail Tagihan</h2>
            <button type="button" aria-label="Tutup detail" onClick={() => setDetailInvoice(null)} className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-muted hover:bg-surface-container-high">×</button>
          </div>
          <dl className="mt-3 space-y-2 text-sm">
            {[
              ['Penghuni', detailInvoice.tenantNama || '-'],
              ['Kamar', detailInvoice.kamarNomor || '-'],
              ['Periode', formatPeriodeLabel(detailInvoice.periode)],
              ['Jatuh tempo', detailInvoice.jatuhTempo || '-'],
              ['Nominal', formatRupiah(detailInvoice.jumlah)],
              ['Terbayar', formatRupiah(detailInvoice.terbayar)],
              ['Sisa', formatRupiah(detailInvoice.sisa)],
              ['Status', detailInvoice.status],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between gap-4 border-b border-line pb-2">
                <dt className="text-muted">{label}</dt>
                <dd className="font-semibold text-ink text-right">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button variant="secondary" onClick={() => handleReceipt(detailInvoice)}>Unduh Kuitansi</Button>
            <Button variant="primary" onClick={() => setDetailInvoice(null)}>Tutup</Button>
          </div>
        </div>
      </div>
    )}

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
