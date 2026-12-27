import { useEffect, useState } from 'react'
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Bed,
  Clock,
  DoorOpen,
  MessageSquare,
  PlusCircle,
  RefreshCw,
  TrendingUp,
  UserPlus,
  Wallet,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { getOwnerSummary } from '../api/dashboard'
import Button from '../components/Button'
import Card from '../components/Card'
import PaymentRow from '../components/PaymentRow'
import PaymentProofReviewPanel from '../components/PaymentProofReviewPanel'
import RoomMosaicTile from '../components/RoomMosaicTile'
import StatusBadge from '../components/StatusBadge'
import SummaryCard from '../components/SummaryCard'
import UrgentInvoiceRow from '../components/UrgentInvoiceRow'
import { useAuth } from '../context/auth-context'
import { formatRupiah } from '../utils/format'
import TenantHome from './tenant/TenantHome'
import RealTimeClock from '../components/RealTimeClock'
import ReminderPreviewModal from '../utils/reminderMessages'
import { openWhatsApp } from '../utils/whatsapp'

export default function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const isOwner = user?.role === 'owner'

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(isOwner)
  const [error, setError] = useState('')
  const [retryTrigger, setRetryTrigger] = useState(0)
  const [lastUpdated, setLastUpdated] = useState(null)
  
  const propertyName = user?.namaKos || 'Kos Anda'

  // Bank accounts for reminder messages (from owner profile)
  const bankAccounts = (user?.rekeningPembayaran || []).map((acc) => ({
    bankName: acc.bankName,
    accountNumber: acc.accountNumber,
    accountHolder: acc.accountHolder || user?.name || 'Pemilik Kos',
  }))
  
  // Reminder modal state
  const [reminderModal, setReminderModal] = useState({ isOpen: false, invoice: null })

  const handleRetry = () => {
    setLoading(true)
    setError('')
    setRetryTrigger((prev) => prev + 1)
  }

  useEffect(() => {
    if (!isOwner) return undefined

    let ignore = false

    async function fetchData() {
      try {
        const res = await getOwnerSummary()
        if (!ignore) {
          setData(res)
          setError('')
          setLoading(false)
          setLastUpdated(new Date())
        }
      } catch (err) {
        if (!ignore) {
          // Polling latar yang gagal tidak mengganti dashboard yang sudah tampil.
          setData((prev) => {
            if (!prev) setError(err?.message || 'Gagal memuat data')
            return prev
          })
          setLoading(false)
        }
      }
    }

    fetchData()
    
    // Poll every 30 seconds for real-time updates
    const pollInterval = setInterval(fetchData, 30000)
    
    return () => {
      ignore = true
      clearInterval(pollInterval)
    }
  }, [isOwner, retryTrigger])

  const handleSendReminder = (invoice) => {
    if (!invoice) return
    setReminderModal({ isOpen: true, invoice })
  }

  const handleReminderSend = (message) => {
    const phone = reminderModal.invoice?.noHp || reminderModal.invoice?.tenantPhone
    openWhatsApp(phone, message)
    setReminderModal({ isOpen: false, invoice: null })
  }

  // Konten khusus peran penghuni
  if (!isOwner) {
    return <TenantHome />
  }

  // Kondisi Memuat
  if (loading) {
    return (
      <div
        className="flex flex-col w-full gap-6"
        role="status"
        aria-label="Memuat beranda"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-7 w-64 bg-line rounded-lg animate-pulse" />
            <div className="h-4 w-full max-w-80 bg-line/60 rounded-lg animate-pulse" />
          </div>
          <div className="flex gap-2">
            <div className="h-11 w-36 bg-surface rounded-xl animate-pulse" />
            <div className="h-11 w-40 bg-line rounded-xl animate-pulse" />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-44 bg-surface rounded-card p-5 animate-pulse flex flex-col justify-between"
            >
              <div className="h-4 w-32 bg-line rounded" />
              <div className="h-8 w-40 bg-line rounded" />
              <div className="h-3 w-full bg-line/60 rounded" />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 h-96 bg-surface rounded-card animate-pulse" />
          <div className="lg:col-span-5 h-96 bg-surface rounded-card animate-pulse" />
        </div>
      </div>
    )
  }

  // Kondisi Galat
  if (error) {
    return (
      <Card className="p-8 my-8 text-center max-w-lg mx-auto">
        <div className="w-12 h-12 rounded-full bg-status-late-bg text-status-late mx-auto flex items-center justify-center mb-4">
          <AlertTriangle className="w-6 h-6" aria-hidden="true" />
        </div>
        <h2 className="text-lg leading-[26px] font-semibold text-ink">
          Gagal memuat data
        </h2>
        <p className="text-sm leading-[22px] text-muted mt-1.5 mb-6">{error}</p>
        <Button
          type="button"
          variant="primary"
          onClick={handleRetry}
          icon={<RefreshCw className="w-4 h-4" aria-hidden="true" />}
        >
          Coba Lagi
        </Button>
      </Card>
    )
  }

  const occupancy = data?.occupancy
  const urgentInvoices = data?.urgentInvoices ?? []
  const recentPayments = data?.recentPayments ?? []
  const roomMosaic = data?.roomMosaic ?? []

  // Kondisi Kosong
  if (
    !data ||
    (!occupancy &&
      urgentInvoices.length === 0 &&
      recentPayments.length === 0 &&
      roomMosaic.length === 0)
  ) {
    return (
      <Card className="p-8 my-8 text-center max-w-lg mx-auto">
        <h2 className="text-lg leading-[26px] font-semibold text-ink">
          Belum ada data beranda
        </h2>
        <p className="text-sm leading-[22px] text-muted mt-1.5 mb-6">
          Data ringkasan kos akan tampil setelah kamar dan penghuni ditambahkan.
        </p>
        <Button
          type="button"
          variant="primary"
          onClick={() => navigate('/kamar/baru')}
        >
          Kelola Kamar
        </Button>
      </Card>
    )
  }

  const totalRooms = occupancy?.total ?? 0
  const occupiedRooms = occupancy?.occupied ?? 0
  const availableRooms = occupancy?.available ?? occupancy?.emptyRooms?.length ?? 0
  const occupancyPct = Math.round(occupancy?.percentage ?? 0)
  const emptyRoomsLabel =
    occupancy?.emptyRooms?.map((r) => `Kamar ${r}`).join(', ') || '-'

  const incomeThisMonth = data.incomeThisMonth ?? 0
  const incomeTarget = data.incomeTarget ?? 0
  const incomeRemaining = Math.max(0, incomeTarget - incomeThisMonth)
  const incomeTargetPct = incomeTarget
    ? Number(Math.min(100, (incomeThisMonth / incomeTarget) * 100).toFixed(1))
    : 0
  const pendingCount = urgentInvoices.length
  const overduePct = incomeTarget
    ? Math.min(100, Math.round(((data.totalOverdue ?? 0) / incomeTarget) * 100))
    : pendingCount > 0 ? 100 : 0
  const hour = new Date().getHours()
  const greeting = hour < 11 ? 'Selamat pagi' : hour < 15 ? 'Selamat siang' : hour < 19 ? 'Selamat sore' : 'Selamat malam'

  const totalOverdue = data.totalOverdue ?? 0
  const ownerName = user?.name || 'Pemilik Kos'
  const firstUrgent = urgentInvoices[0]

  return (
    <>
    <div className="flex flex-col w-full gap-6">
      {/* Top Greeting & Action Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-[22px] leading-[30px] text-ink font-bold tracking-tight">
              {greeting}, {ownerName}
            </h1>
            <StatusBadge status="aktif" />
            <RealTimeClock size="sm" showSeconds={true} />
          </div>
          <p className="text-sm leading-[22px] text-muted">
            Periode Berjalan:{' '}
            <span className="text-ink font-semibold">
              {new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}
            </span>{' '}
            • {propertyName} ({totalRooms} Kamar Terdaftar)
          </p>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate('/penghuni/baru')}
            icon={
              <UserPlus className="w-[18px] h-[18px]" aria-hidden="true" />
            }
            className="bg-surface border-line text-ink hover:bg-surface-container-low shadow-sm px-4 rounded-xl"
          >
            Tambah Penghuni
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => navigate('/kamar')}
            icon={
              <DoorOpen className="w-[18px] h-[18px]" aria-hidden="true" />
            }
            className="bg-surface border-line text-ink hover:bg-surface-container-low shadow-sm px-4 rounded-xl"
          >
            + Tambah Kamar
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={() => navigate(firstUrgent ? `/tagihan/${firstUrgent.id}/bayar` : '/tagihan')}
            icon={<PlusCircle className="w-5 h-5" aria-hidden="true" />}
            className="px-5 rounded-xl shadow-md shadow-primary-600/20"
          >
            Catat Pembayaran
          </Button>
          {lastUpdated && (
            <span className="flex items-center gap-1 text-xs text-muted ml-2 px-2 py-1 bg-surface rounded-lg border border-line">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              Update: {lastUpdated.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}
            </span>
          )}
        </div>
      </div>

      <PaymentProofReviewPanel />

      {/* 3-Column Summary Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <SummaryCard
          label="TINGKAT OKUPANSI"
          tone="default"
          value={
            <>
              {occupiedRooms} / {totalRooms}{' '}
              <span className="text-sm leading-[22px] font-normal text-muted">
                kamar
              </span>
            </>
          }
          icon={<Bed className="w-6 h-6" aria-hidden="true" />}
          className="p-5 border-0 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.08)] hover:shadow-md transition-shadow"
          subtext={
            <span className="mt-4 pt-3 flex flex-col gap-1">
              <span className="flex items-center justify-between">
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-primary-100 text-primary-700 text-[11px] leading-4 font-semibold">
                  Hunian {occupancyPct}%
                </span>
                <span className="text-[11px] leading-4 font-medium text-muted">
                  {availableRooms} Tersedia
                </span>
              </span>
              <span className="w-full bg-surface-container-high h-2 rounded-full overflow-hidden mt-1 block">
                <span
                  className="bg-primary-600 h-full rounded-full transition-all duration-500 block"
                  style={{ width: `${occupancyPct}%` }}
                />
              </span>
              <span className="text-xs leading-[18px] text-muted mt-1 truncate block">
                {availableRooms} Kamar Kosong:{' '}
                <span className="font-semibold text-ink">
                  {emptyRoomsLabel}
                </span>
              </span>
            </span>
          }
        />

        <SummaryCard
          label="PEMASUKAN BULAN INI"
          tone="success"
          value={formatRupiah(incomeThisMonth)}
          icon={<Wallet className="w-6 h-6" aria-hidden="true" />}
          className="p-5 border-0 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.08)] hover:shadow-md transition-shadow"
          subtext={
            <span className="mt-4 pt-3 flex flex-col gap-1">
              <span className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-status-paid-bg text-status-paid text-[11px] leading-4 font-semibold">
                  <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{data.incomeGrowth ? `${data.incomeGrowth} vs bulan lalu` : 'Belum ada pembanding bulan lalu'}</span>
                </span>
                <span className="text-[11px] leading-4 font-medium text-muted tabular-nums">
                  {incomeTargetPct}% target
                </span>
              </span>
              <span className="w-full bg-surface-container-high h-2 rounded-full overflow-hidden mt-1 block">
                <span
                  className="bg-status-paid h-full rounded-full transition-all duration-500 block"
                  style={{ width: `${incomeTargetPct}%` }}
                />
              </span>
              <span className="text-xs leading-[18px] text-muted mt-1 block">
                Target:{' '}
                <span className="font-semibold text-ink tabular-nums">
                  {formatRupiah(incomeTarget)}
                </span>{' '}
                (Tersisa {formatRupiah(incomeRemaining)})
              </span>
            </span>
          }
        />

        <SummaryCard
          label="PERLU DITAGIH"
          tone="danger"
          value={formatRupiah(totalOverdue)}
          icon={<AlertCircle className="w-6 h-6" aria-hidden="true" />}
          className="p-5 border-0 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.08)] hover:shadow-md transition-shadow"
          subtext={
            <span className="mt-4 pt-3 flex flex-col gap-1">
              <span className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-status-late-bg text-status-late text-[11px] leading-4 font-semibold">
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{pendingCount} Tagihan Tertunda</span>
                </span>
                <span className="text-[11px] leading-4 font-semibold text-status-late">
                  Tindakan Cepat
                </span>
              </span>
              <span className="w-full bg-surface-container-high h-2 rounded-full overflow-hidden mt-1 block">
                <span
                  className="bg-status-late h-full rounded-full transition-all duration-500 block"
                  style={{ width: `${overduePct}%` }}
                />
              </span>
              <span className="text-xs leading-[18px] text-muted mt-1 block">
                {pendingCount} penyewa belum melunasi biaya sewa{' '}
                {new Date().toLocaleDateString('id-ID', { month: 'long' })}
              </span>
            </span>
          }
        />
      </div>

      {/* Two-Column Main Operational Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Perlu Ditagih */}
        <Card className="lg:col-span-7 p-5 border-0 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.08)] flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-lg leading-[26px] font-bold text-ink">
                Perlu Ditagih
              </h2>
              <StatusBadge status="telat" label={`${pendingCount} Penghuni`} />
            </div>
            <Link
              to="/tagihan"
              className="text-sm leading-[22px] font-semibold text-primary-600 hover:text-primary-700 flex items-center gap-1 group"
            >
              <span>Kelola Semua</span>
              <ArrowRight
                className="w-[18px] h-[18px] group-hover:translate-x-0.5 transition-transform"
                aria-hidden="true"
              />
            </Link>
          </div>

          <p className="text-xs leading-[18px] text-muted -mt-2">
            Daftar penyewa yang melewati jatuh tempo atau belum melunasi tagihan
            bulan berjalan.
          </p>

          {urgentInvoices.length === 0 ? (
            <div className="p-4 rounded-xl bg-surface-container-low text-center text-xs text-muted">
              Tidak ada tagihan yang perlu ditagih saat ini.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {urgentInvoices.map((inv) => (
                <UrgentInvoiceRow
                  key={inv.id}
                  invoice={inv}
                  onSendReminder={handleSendReminder}
                />
              ))}
            </div>
          )}

          {/* Quick WhatsApp Generator Preview Banner */}
          {firstUrgent && (
            <div className="p-3 rounded-xl bg-status-paid-bg/40 flex items-start gap-3">
              <MessageSquare
                className="w-[22px] h-[22px] text-secondary shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="flex flex-col gap-1 min-w-0 flex-1">
                <div className="flex items-center justify-between">
                  <span className="text-sm leading-[22px] font-semibold text-ink">
                    Generator Pesan Otomatis
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setReminderModal({ isOpen: true, invoice: firstUrgent })}
                    className="text-xs"
                  >
                    Pratinjau & Kirim
                  </Button>
                </div>
                <p className="text-[11px] leading-4 text-muted">
                  Klik untuk melihat pratinjau pesan lengkap dengan pilihan tone (Formal/Ramah/Tegas),
                  rekening bank, dan opsi catatan khusus sebelum kirim via WhatsApp.
                </p>
              </div>
            </div>
          )}
        </Card>

        {/* Right Column: Pembayaran Terbaru */}
        <Card className="lg:col-span-5 p-5 border-0 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.08)] flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg leading-[26px] font-bold text-ink">
              Pembayaran Terbaru
            </h2>
            <Link
              to="/tagihan"
              className="text-sm leading-[22px] font-semibold text-primary-600 hover:text-primary-700 flex items-center gap-1 group"
            >
              <span>Lihat Semua</span>
              <ArrowRight
                className="w-[18px] h-[18px] group-hover:translate-x-0.5 transition-transform"
                aria-hidden="true"
              />
            </Link>
          </div>

          <p className="text-xs leading-[18px] text-muted -mt-2">
            {recentPayments.length} transaksi pembayaran terakhir yang telah
            diverifikasi.
          </p>

          {recentPayments.length === 0 ? (
            <div className="p-4 rounded-xl bg-surface-container-low text-center text-xs text-muted">
              Belum ada pembayaran terbaru.
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {recentPayments.map((pay) => (
                <PaymentRow key={pay.id} payment={pay} />
              ))}
            </div>
          )}

          {/* Feature Highlight Card */}
          <div className="p-3 rounded-xl bg-primary-50 flex items-start gap-2 mt-auto">
            <BadgeCheck
              className="w-5 h-5 text-primary-600 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p className="text-[11px] leading-relaxed font-medium text-primary-700">
              <strong className="font-semibold">Kwitansi Digital CeKost</strong>{' '}
              otomatis dikirimkan ke WhatsApp penghuni tepat saat verifikasi
              status pembayaran ditandai Lunas.
            </p>
          </div>
        </Card>
      </div>

      {/* Bottom Visual Section: Room Occupancy Mini Grid */}
      <Card className="p-5 border-0 shadow-[0_1px_2px_rgba(15,23,42,0.06),0_1px_3px_rgba(15,23,42,0.08)] flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 className="text-lg leading-[26px] font-bold text-ink">
              Status Kamar Singkat (Lantai 1 &amp; 2)
            </h2>
            <p className="text-xs leading-[18px] text-muted">
              Tinjau distribusi kamar, status penyewa aktif, serta unit siap
              huni.
            </p>
          </div>

          {/* Legend */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-50 text-primary-600 text-[11px] leading-4 font-semibold">
              <span className="w-2 h-2 rounded-full bg-primary-600" />
              <span>{occupiedRooms} Terisi</span>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-status-paid-bg text-status-paid text-[11px] leading-4 font-semibold">
              <span className="w-2 h-2 rounded-full bg-status-paid" />
              <span>{availableRooms} Tersedia</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {roomMosaic.map((room) => (
            <RoomMosaicTile key={room.number} room={room} />
          ))}
        </div>
      </Card>
    </div>
    
    {/* Reminder Preview Modal */}
    <ReminderPreviewModal
      isOpen={reminderModal.isOpen}
      onClose={() => setReminderModal({ isOpen: false, invoice: null })}
      invoice={reminderModal.invoice}
      bankAccounts={bankAccounts}
      propertyName={propertyName}
      ownerName={ownerName}
      onSend={handleReminderSend}
    />
    </>
  ) 
}
