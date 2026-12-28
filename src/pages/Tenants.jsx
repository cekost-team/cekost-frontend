import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  LayoutGrid,
  MessageSquare,
  MessageSquareDot,
  RefreshCw,
  TableProperties,
  UserPlus,
  Users,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { checkoutTenant, deleteTenant, getTenant, getTenants, updateTenant } from '../api/tenants'
import { getRooms } from '../api/rooms'
import { openWhatsApp } from '../utils/whatsapp'
import Button from '../components/Button'
import Card from '../components/Card'
import FilterChip from '../components/FilterChip'
import SearchBar from '../components/SearchBar'
import SummaryCard from '../components/SummaryCard'
import TenantCard from '../components/TenantCard'
import TenantTable from '../components/TenantTable'
import Pagination from '../components/Pagination'
import { formatRupiah } from '../utils/format'
import { useAuth } from '../context/auth-context'

export default function Tenants() {
  const { user } = useAuth()
  const propertyName = user?.namaKos || 'Kos Anda'
  const navigate = useNavigate()

  const [tenants, setTenants] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryTrigger, setRetryTrigger] = useState(0)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [floorFilter, setFloorFilter] = useState('all')
  const [sortBy, setSortBy] = useState('nama')
  const [viewMode, setViewMode] = useState(() => (typeof window !== 'undefined' && window.innerWidth < 1024 ? 'card' : 'table'))
  const [totalRooms, setTotalRooms] = useState(null)
  const [detailTenant, setDetailTenant] = useState(null)
  const [newTenantPassword, setNewTenantPassword] = useState('')
  const [passwordNotice, setPasswordNotice] = useState('')
  const [broadcastOpen, setBroadcastOpen] = useState(false)
  const [page, setPage] = useState(1)
  const [checkoutTarget, setCheckoutTarget] = useState(null)
  const [checkoutLoading, setCheckoutLoading] = useState(false)
  const [checkoutError, setCheckoutError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [actionNotice, setActionNotice] = useState('')

  useEffect(() => {
    let ignore = false

    async function loadTenants() {
      try {
        const res = await getTenants()
        const list = Array.isArray(res) ? res : res?.data || []
        if (!ignore) {
          setTenants(list)
          setLoading(false)
        }
      } catch (err) {
        if (!ignore) {
          setError(err?.message || 'Gagal memuat data penghuni.')
          setLoading(false)
        }
      }
    }

    loadTenants()
    return () => {
      ignore = true
    }
  }, [retryTrigger])

  const handleRetry = () => {
    setLoading(true)
    setError('')
    setRetryTrigger((prev) => prev + 1)
  }

  const handleExport = () => {
    const rows = [['Nama','No HP','Kamar','Lantai','Status','Jatuh Tempo'], ...tenants.map((tenant) => [tenant.nama, tenant.noHp, tenant.kamarNomor, tenant.lantai, tenant.status, tenant.jatuhTempo])]
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'data-penghuni-cekost.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  const handleViewInvoices = (tenant) => {
    navigate('/tagihan', { state: { tenantId: tenant?.id } })
  }

  const handleEditTenant = (tenant) => {
    if (tenant?.id) navigate(`/penghuni/${tenant.id}/ubah`)
  }

  const handleDetailTenant = async (tenant) => {
    if (!tenant) return
    setDetailTenant(tenant)
    // Ambil data terbaru supaya detail (mis. deposit) sama persis dengan
    // yang tampil di form edit, bukan salinan daftar yang basi.
    try {
      const res = await getTenant(tenant.id)
      const fresh = res?.data || res
      if (fresh?.id) setDetailTenant((current) => (current?.id === tenant.id ? { ...current, ...fresh } : current))
    } catch {
      // Detail dari daftar tetap ditampilkan.
    }
  }

  // Konfirmasi check-out memakai dialog CeKost sendiri, bukan
  // window.confirm yang bisa diblokir browser sampai tombol terasa
  // tidak bereaksi sama sekali.
  const handleCheckoutTenant = (tenant) => {
    if (!tenant) return
    setCheckoutError('')
    setCheckoutTarget(tenant)
  }

  const confirmCheckoutTenant = async () => {
    if (!checkoutTarget || checkoutLoading) return
    setCheckoutLoading(true)
    setCheckoutError('')
    try {
      const res = await checkoutTenant(checkoutTarget.id)
      setActionNotice(res?.message || `Penghuni ${checkoutTarget.nama} berhasil check-out. Kamarnya sekarang tersedia.`)
      setCheckoutTarget(null)
      setDetailTenant(null)
      setStatusFilter('pindah')
      setRetryTrigger((value) => value + 1)
    } catch (err) {
      setCheckoutError(err?.response?.data?.message || err?.message || 'Gagal melakukan check-out. Coba lagi.')
    } finally {
      setCheckoutLoading(false)
    }
  }

  const handleDeleteTenant = (tenant) => {
    if (!tenant) return
    setDeleteError('')
    setDeleteTarget(tenant)
  }

  const confirmDeleteTenant = async () => {
    if (!deleteTarget || deleteLoading) return
    setDeleteLoading(true)
    setDeleteError('')
    try {
      const res = await deleteTenant(deleteTarget.id)
      setActionNotice(res?.message || `Data penghuni ${deleteTarget.nama} berhasil dihapus.`)
      setDeleteTarget(null)
      setDetailTenant(null)
      setRetryTrigger((value) => value + 1)
    } catch (err) {
      setDeleteError(err?.response?.data?.message || err?.message || 'Gagal menghapus data penghuni. Coba lagi.')
    } finally {
      setDeleteLoading(false)
    }
  }

  const handleSendReminder = (tenant) => {
    if (!tenant?.noHp) {
      setError('Nomor WhatsApp penghuni belum tersedia.')
      return
    }
    const sisa = tenant.tagihanTerbaru?.nominal
    openWhatsApp(
      tenant.noHp,
      `Halo ${tenant.nama}, ini pengingat tagihan kos ${propertyName} untuk Kamar ${tenant.kamarNomor}${sisa ? ` sebesar ${formatRupiah(sisa)}` : ''}. Terima kasih.`
    )
  }

  useEffect(() => {
    let ignore = false
    getRooms()
      .then((res) => {
        const list = Array.isArray(res) ? res : res?.data || []
        if (!ignore) setTotalRooms(list.length)
      })
      .catch(() => {
        if (!ignore) setTotalRooms(null)
      })
    return () => {
      ignore = true
    }
  }, [retryTrigger])

  const totalCount = tenants.length
  const activeTenants = tenants.filter((t) => t.status === 'aktif')
  const waitingTenants = tenants.filter((t) => t.status === 'menunggu')
  const movedTenants = tenants.filter((t) => t.status === 'pindah')
  // Penghuni menunggu pembayaran pertama juga harus ditagih: tagihan
  // pertamanya periode bulan masuk walau jatuh temponya bulan depan.
  const overdueTenants = tenants.filter(
    (t) =>
      (t.status === 'aktif' || t.status === 'menunggu') &&
      (t.tagihanTerbaru?.status === 'telat' ||
        t.tagihanTerbaru?.status === 'sebagian' ||
        t.tagihanTerbaru?.status === 'belum_bayar')
  )
  const paidOnTimeCount = activeTenants.filter(
    (t) => t.tagihanTerbaru?.status === 'lunas'
  ).length
  const expiringCount = activeTenants.filter((t) => t.kontrakSegeraHabis).length
  const overdueTotalAmount = overdueTenants.reduce(
    (sum, t) => sum + (t.tagihanTerbaru?.nominal || 0),
    0
  )
  const emptyRoomsCount = totalRooms === null ? 0 : Math.max(0, totalRooms - activeTenants.length)
  const occupancyPct = totalRooms ? Math.round((activeTenants.length / totalRooms) * 100) : 0
  const onTimePct =
    activeTenants.length > 0
      ? Math.round((paidOnTimeCount / activeTenants.length) * 100)
      : 0

  const [pageFilterSignature, setPageFilterSignature] = useState('')
  const filterSignature = `${search}|${statusFilter}|${floorFilter}|${sortBy}`
  if (filterSignature !== pageFilterSignature) {
    setPageFilterSignature(filterSignature)
    setPage(1)
  }

  const filteredTenants = useMemo(() => {
    const query = search.trim().toLowerCase()

    const result = tenants.filter((t) => {
      if (statusFilter === 'aktif' && t.status !== 'aktif') return false
      if (statusFilter === 'menunggu' && t.status !== 'menunggu') return false
      if (statusFilter === 'pindah' && t.status !== 'pindah') return false
      if (statusFilter === 'menunggak') {
        const inv = t.tagihanTerbaru?.status
        if (
          (t.status !== 'aktif' && t.status !== 'menunggu') ||
          (inv !== 'telat' && inv !== 'sebagian' && inv !== 'belum_bayar')
        ) {
          return false
        }
      }

      if (floorFilter !== 'all' && String(t.lantai || 1) !== floorFilter) {
        return false
      }

      if (query) {
        const matchName = t.nama?.toLowerCase().includes(query)
        const matchRoom = t.kamarNomor?.toLowerCase().includes(query)
        const matchRoomFull = `kmr ${t.kamarNomor}`.toLowerCase().includes(query)
        const matchPhone = t.noHp?.toLowerCase().includes(query)
        if (!matchName && !matchRoom && !matchRoomFull && !matchPhone) {
          return false
        }
      }

      return true
    })

    const sorted = [...result]
    if (sortBy === 'nama') {
      sorted.sort((a, b) => a.nama.localeCompare(b.nama, 'id'))
    } else if (sortBy === 'jatuhTempo') {
      sorted.sort((a, b) => (a.jatuhTempo || 0) - (b.jatuhTempo || 0))
    } else if (sortBy === 'kamar') {
      sorted.sort((a, b) =>
        String(a.kamarNomor).localeCompare(String(b.kamarNomor), 'id')
      )
    } else if (sortBy === 'status') {
      sorted.sort((a, b) =>
        String(a.tagihanTerbaru?.status || '').localeCompare(
          String(b.tagihanTerbaru?.status || '')
        )
      )
    }

    return sorted
  }, [tenants, search, statusFilter, floorFilter, sortBy])

  const PAGE_SIZE = 10
  const totalPages = Math.max(1, Math.ceil(filteredTenants.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pagedTenants = filteredTenants.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  if (loading) {
    return (
      <div
        className="flex flex-col gap-6"
        role="status"
        aria-label="Memuat daftar penghuni"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="h-4 w-44 bg-line rounded animate-pulse" />
            <div className="h-7 w-52 bg-line rounded animate-pulse" />
          </div>
          <div className="flex gap-2">
            <div className="h-11 w-32 bg-surface rounded-xl animate-pulse" />
            <div className="h-11 w-48 bg-line rounded-xl animate-pulse" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="h-32 bg-surface rounded-xl p-4 animate-pulse flex flex-col justify-between"
            >
              <div className="h-4 w-28 bg-line rounded" />
              <div className="h-7 w-24 bg-line rounded" />
            </div>
          ))}
        </div>

        <div className="bg-surface rounded-xl p-4 space-y-3">
          {[1, 2, 3, 4, 5].map((idx) => (
            <div
              key={idx}
              className="h-14 bg-app-bg rounded-xl animate-pulse"
            />
          ))}
        </div>
      </div>
    )
  }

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

  if (tenants.length === 0) {
    return (
      <Card className="p-8 my-8 text-center max-w-lg mx-auto">
        <div className="w-12 h-12 rounded-full bg-primary-50 text-primary-600 mx-auto flex items-center justify-center mb-4">
          <Users className="w-6 h-6" aria-hidden="true" />
        </div>
        <h2 className="text-lg leading-[26px] font-bold text-ink">
          Belum ada penghuni
        </h2>
        <p className="text-sm leading-[22px] text-muted mt-1.5 mb-6">
          Tambahkan penghuni pertama untuk mulai mencatat kontrak sewa dan
          tagihan bulanan.
        </p>
        <Button
          type="button"
          variant="primary"
          onClick={() => navigate('/penghuni/baru')}
          icon={<UserPlus className="w-5 h-5" aria-hidden="true" />}
        >
          Tambah Penghuni Pertama
        </Button>
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Breadcrumb & Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1 text-muted text-[11px] leading-4 font-medium"
          >
            <span>Properti</span>
            <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="max-w-[240px] truncate">{propertyName}</span>
            <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="font-semibold text-ink">Kelola Penghuni</span>
          </nav>

          <h1 className="text-[22px] leading-[30px] text-ink tracking-tight font-bold mt-1">
            Kelola Penghuni
          </h1>
          <p className="text-sm leading-[22px] text-muted max-w-2xl">
            Pantau daftar penyewa aktif, riwayat kamar, status tagihan sewa, dan
            kontak darurat penghuni {propertyName}.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0 flex-wrap">
          <Button
            type="button"
            variant="secondary"
            onClick={handleExport}
            icon={<Download className="w-[18px] h-[18px]" aria-hidden="true" />}
            className="bg-surface border-0 text-ink shadow-sm hover:bg-surface-container px-4 rounded-xl"
          >
            Ekspor Data
          </Button>
          <Button
            type="button"
            variant="primary"
            onClick={() => navigate('/penghuni/baru')}
            icon={<UserPlus className="w-5 h-5" aria-hidden="true" />}
            className="px-5 rounded-xl shadow-md"
          >
            + Tambah Penghuni Baru
          </Button>
        </div>
      </div>

      {/* 2. Metric Summary Grid (4 Bento Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <SummaryCard
          label="TOTAL PENGHUNI"
          tone="default"
          value={
            <>
              {activeTenants.length}{' '}
              <span className="text-sm leading-[22px] font-normal text-muted">
                / {totalRooms} Kamar
              </span>
            </>
          }
          icon={<Users className="w-5 h-5" aria-hidden="true" />}
          className="p-4 border-0 shadow-sm hover:shadow-md transition-all"
          subtext={
            <span className="mt-2 pt-2 flex items-center justify-between text-[11px] leading-4">
              <span className="flex items-center gap-1.5 text-muted">
                <span className="w-2 h-2 rounded-full bg-primary-600" />
                <span>Okupansi {occupancyPct}%</span>
              </span>
              <span className="font-semibold text-primary-600">
                {emptyRoomsCount} Kosong
              </span>
            </span>
          }
        />

        <SummaryCard
          label="TAGIHAN LANCAR"
          tone="success"
          value={
            <>
              {paidOnTimeCount}{' '}
              <span className="text-sm leading-[22px] font-normal text-muted">
                Penyewa
              </span>
            </>
          }
          icon={<CheckCircle2 className="w-5 h-5" aria-hidden="true" />}
          className="p-4 border-0 shadow-sm hover:shadow-md transition-all"
          subtext={
            <span className="mt-2 pt-2 flex items-center justify-between text-[11px] leading-4">
              <span className="flex items-center gap-1.5 text-muted">
                <span className="w-2 h-2 rounded-full bg-status-paid" />
                <span>{onTimePct}% Tepat Waktu</span>
              </span>
              <span className="font-semibold text-status-paid">Tertib</span>
            </span>
          }
        />

        <SummaryCard
          label="MENUNGGAK / TELAT"
          tone="danger"
          value={
            <>
              {overdueTenants.length}{' '}
              <span className="text-sm leading-[22px] font-normal text-muted">
                Penghuni
              </span>
            </>
          }
          icon={<AlertTriangle className="w-5 h-5" aria-hidden="true" />}
          className="p-4 border-0 shadow-sm hover:shadow-md transition-all"
          subtext={
            <span className="mt-2 pt-2 flex items-center justify-between text-[11px] leading-4">
              <span className="flex items-center gap-1.5 text-muted">
                <span className="w-2 h-2 rounded-full bg-status-late" />
                <span>Tertunda</span>
              </span>
              <span className="font-semibold text-status-late tabular-nums">
                {formatRupiah(overdueTotalAmount)}
              </span>
            </span>
          }
        />

        <SummaryCard
          label="KONTRAK SEGERA HABIS"
          tone="default"
          value={
            <span className="text-status-repair">
              {expiringCount}{' '}
              <span className="text-sm leading-[22px] font-normal text-muted">
                Penyewa
              </span>
            </span>
          }
          icon={
            <Clock
              className="w-5 h-5 text-status-repair"
              aria-hidden="true"
            />
          }
          className="p-4 border-0 shadow-sm hover:shadow-md transition-all"
          subtext={
            <span className="mt-2 pt-2 flex items-center justify-between text-[11px] leading-4">
              <span className="flex items-center gap-1.5 text-muted">
                <span className="w-2 h-2 rounded-full bg-status-repair" />
                <span>&lt; 30 Hari Ke Depan</span>
              </span>
              <span className="font-semibold text-status-repair">
                Konfirmasi
              </span>
            </span>
          }
        />
      </div>

      {/* 3. Search, Filters, and View Switcher */}
      <Card padding="sm" className="border-0 shadow-sm flex flex-col gap-3">
        <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-3">
          <div className="flex-1 max-w-lg">
            <SearchBar
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama penghuni, nomor kamar, atau nomor WhatsApp..."
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 xl:pb-0">
            <FilterChip
              label="Semua Penghuni"
              count={totalCount}
              active={statusFilter === 'all'}
              onClick={() => setStatusFilter('all')}
              className="min-h-[44px] lg:min-h-0"
            />
            <FilterChip
              label="Aktif"
              count={activeTenants.length}
              active={statusFilter === 'aktif'}
              onClick={() => setStatusFilter('aktif')}
              className="min-h-[44px] lg:min-h-0"
            />
            <FilterChip
              label="Menunggu Bayar"
              count={waitingTenants.length}
              active={statusFilter === 'menunggu'}
              onClick={() => setStatusFilter('menunggu')}
              className="min-h-[44px] lg:min-h-0"
            />
            <FilterChip
              label="Menunggak"
              count={overdueTenants.length}
              active={statusFilter === 'menunggak'}
              onClick={() => setStatusFilter('menunggak')}
              className="min-h-[44px] lg:min-h-0"
            />
            <FilterChip
              label="Riwayat Pindah"
              count={movedTenants.length}
              active={statusFilter === 'pindah'}
              onClick={() => setStatusFilter('pindah')}
              className="min-h-[44px] lg:min-h-0"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <div className="relative">
              <select
                aria-label="Filter lantai"
                value={floorFilter}
                onChange={(e) => setFloorFilter(e.target.value)}
                className="h-11 lg:h-10 pl-3 pr-8 bg-app-bg rounded-xl text-sm leading-[22px] text-ink appearance-none cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary-500"
              >
                <option value="all">Semua Lantai (1 &amp; 2)</option>
                <option value="1">Lantai 1</option>
                <option value="2">Lantai 2</option>
              </select>
              <ChevronDown
                className="w-[18px] h-[18px] text-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
            </div>

            <div className="relative">
              <select
                aria-label="Urutkan penghuni"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="h-11 lg:h-10 pl-3 pr-8 bg-app-bg rounded-xl text-sm leading-[22px] text-ink appearance-none cursor-pointer focus:outline-none focus:ring-1 focus:ring-primary-500"
              >
                <option value="nama">Urutkan: Nama (A-Z)</option>
                <option value="jatuhTempo">Urutkan: Jatuh Tempo</option>
                <option value="kamar">Urutkan: Kamar (01-12)</option>
                <option value="status">Urutkan: Status Bayar</option>
              </select>
              <ChevronDown
                className="w-[18px] h-[18px] text-muted pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
            </div>

            <div className="flex items-center p-1 bg-app-bg rounded-xl">
              <button
                type="button"
                aria-label="Tampilan tabel"
                aria-pressed={viewMode === 'table'}
                title="Tampilan Tabel"
                onClick={() => setViewMode('table')}
                className={`min-w-[44px] min-h-[44px] lg:min-w-0 lg:min-h-0 p-1.5 rounded-lg transition-all flex items-center justify-center cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-surface text-primary-600 shadow-sm'
                    : 'text-muted hover:text-ink'
                }`}
              >
                <TableProperties className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Tampilan grid kartu"
                aria-pressed={viewMode === 'grid'}
                title="Tampilan Grid Kartu"
                onClick={() => setViewMode('grid')}
                className={`min-w-[44px] min-h-[44px] lg:min-w-0 lg:min-h-0 p-1.5 rounded-lg transition-all flex items-center justify-center cursor-pointer ${
                  viewMode === 'grid'
                    ? 'bg-surface text-primary-600 shadow-sm'
                    : 'text-muted hover:text-ink'
                }`}
              >
                <LayoutGrid className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </Card>

      {actionNotice && (
        <div role="status" className="flex items-start justify-between gap-3 rounded-control bg-status-paid-bg px-4 py-3 text-sm font-medium text-status-paid">
          <span>{actionNotice}</span>
          <button type="button" aria-label="Tutup pemberitahuan" onClick={() => setActionNotice('')} className="shrink-0 font-bold">×</button>
        </div>
      )}

      {/* 4. Tenant Table or Grid Cards */}
      {filteredTenants.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-sm leading-[22px] font-semibold text-ink">
            Tidak ada penghuni yang sesuai filter
          </p>
          <p className="text-xs leading-[18px] text-muted mt-1 mb-4">
            Ubah kata kunci pencarian atau pilih filter status penghuni lain.
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              setSearch('')
              setStatusFilter('all')
              setFloorFilter('all')
            }}
          >
            Tampilkan Semua Penghuni
          </Button>
        </Card>
      ) : viewMode === 'table' ? (
        <TenantTable
          tenants={pagedTenants}
          onDetail={handleDetailTenant}
          onViewInvoices={handleViewInvoices}
          onEdit={handleEditTenant}
          onCheckout={handleCheckoutTenant}
          onDelete={handleDeleteTenant}
          onSendReminder={handleSendReminder}
          footer={
            <Pagination
              page={safePage}
              totalPages={totalPages}
              totalItems={filteredTenants.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
              label={`penghuni (${emptyRoomsCount} kamar kosong)`}
            />
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTenants.map((tenant) => (
            <TenantCard
              key={tenant.id}
              tenant={tenant}
              onViewInvoices={handleViewInvoices}
              onEdit={handleEditTenant}
              onDetail={handleDetailTenant}
              onCheckout={handleCheckoutTenant}
              onDelete={handleDeleteTenant}
            />
          ))}
        </div>
      )}

      {/* 6. Bottom Helper Card: WhatsApp Integration & Broadcast */}
      <Card
        padding="md"
        className="border-0 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4 rounded-xl"
      >
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-status-paid-bg flex items-center justify-center shrink-0">
            <MessageSquareDot
              className="w-6 h-6 text-secondary"
              aria-hidden="true"
            />
          </div>
          <div className="flex flex-col">
            <span className="text-sm leading-[22px] font-semibold text-ink">
              Kirim Pengingat Tagihan Otomatis
            </span>
            <p className="text-xs leading-[18px] text-muted">
              Ada {overdueTenants.length} penghuni yang belum melunasi tagihan
              bulan {new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(new Date())}.
              Kirim pengingat WhatsApp ke masing-masing penghuni dari daftar berikut.
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="primary"
          onClick={() => setBroadcastOpen(true)}
          icon={<MessageSquare className="w-[18px] h-[18px]" aria-hidden="true" />}
          className="w-full md:w-auto bg-secondary hover:opacity-90 text-on-primary rounded-xl shadow-sm shrink-0"
        >
          Broadcast Pengingat ({overdueTenants.length} Orang)
        </Button>
      </Card>

      {detailTenant && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-ink/50 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Detail penghuni" onClick={() => setDetailTenant(null)}>
          <div className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-surface p-5 shadow-xl sm:rounded-3xl sm:p-6" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-lg font-bold text-ink">{detailTenant.nama}</h2>
              <button type="button" aria-label="Tutup detail" onClick={() => setDetailTenant(null)} className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-muted hover:bg-surface-container-high">×</button>
            </div>
            <dl className="mt-3 space-y-2 text-sm">
              {[
                ['Kamar', detailTenant.kamarNomor || '-'],
                ['Tipe kamar', detailTenant.kamarTipe || '-'],
                ['WhatsApp', detailTenant.noHp || '-'],
                ['Tanggal masuk', detailTenant.tanggalMasuk || '-'],
                ['Jatuh tempo', detailTenant.jatuhTempo ? `Tanggal ${detailTenant.jatuhTempo}` : '-'],
                ['Harga sewa', formatRupiah(detailTenant.hargaSewa || 0)],
                ['Deposit', formatRupiah(detailTenant.deposit || 0)],
                ['Status', detailTenant.status || '-'],
                ['Catatan', detailTenant.catatan || '-'],
              ].map(([label, value]) => (
                <div key={label} className="flex items-center justify-between gap-4 border-b border-line pb-2">
                  <dt className="text-muted">{label}</dt>
                  <dd className="font-semibold text-ink text-right">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5 rounded-2xl bg-surface-container-low p-4">
              <p className="text-sm font-semibold text-ink">Ganti kata sandi penghuni</p>
              <p className="mt-0.5 text-xs text-muted">Untuk penghuni yang lupa kata sandi akunnya.</p>
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={newTenantPassword}
                  onChange={(event) => setNewTenantPassword(event.target.value)}
                  placeholder="Kata sandi baru (min. 8 karakter)"
                  className="min-h-[44px] flex-1 rounded-lg border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-primary-600"
                />
                <Button
                  variant="secondary"
                  onClick={async () => {
                    try {
                      await updateTenant(detailTenant.id, { passwordBaru: newTenantPassword })
                      setPasswordNotice('Kata sandi penghuni berhasil diganti.')
                      setNewTenantPassword('')
                    } catch (error) {
                      setPasswordNotice(error?.response?.data?.message || error?.message || 'Gagal mengganti kata sandi.')
                    }
                  }}
                >
                  Ganti Kata Sandi
                </Button>
              </div>
              {passwordNotice && <p className="mt-2 text-xs font-medium text-primary-700">{passwordNotice}</p>}
            </div>
            <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button variant="secondary" onClick={() => { setDetailTenant(null); handleEditTenant(detailTenant) }}>Ubah Data</Button>
              <Button variant="primary" onClick={() => handleViewInvoices(detailTenant)}>Lihat Tagihan</Button>
              {detailTenant.status !== 'pindah' ? (
                <Button variant="danger" onClick={() => handleCheckoutTenant(detailTenant)}>Check-out Penghuni</Button>
              ) : (
                <Button variant="danger" onClick={() => handleDeleteTenant(detailTenant)}>Hapus Data Penghuni</Button>
              )}
            </div>
          </div>
        </div>
      )}

      {checkoutTarget && (
        <div className="fixed inset-0 z-[95] flex items-end justify-center bg-ink/50 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Konfirmasi check-out penghuni" onClick={() => !checkoutLoading && setCheckoutTarget(null)}>
          <div className="w-full max-w-md rounded-t-3xl bg-surface p-5 shadow-xl sm:rounded-3xl sm:p-6" onClick={(event) => event.stopPropagation()}>
            <h2 className="text-lg font-bold text-ink">Check-out {checkoutTarget.nama}?</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {checkoutTarget.status === 'menunggu'
                ? `Pesanan Kamar ${checkoutTarget.kamarNomor} dibatalkan, tagihan pertamanya dibatalkan, dan kamarnya kembali tersedia.`
                : `Penghuni Kamar ${checkoutTarget.kamarNomor} akan berpindah ke Riwayat Pindah dan kamarnya menjadi tersedia. Tagihan yang belum lunas dibatalkan dan tidak lagi ditagih.`}
            </p>
            {checkoutError && <p role="alert" className="mt-3 rounded-control bg-status-late-bg px-3 py-2 text-sm text-status-late">{checkoutError}</p>}
            <div className="mt-5 grid grid-cols-2 gap-2">
              <Button variant="secondary" disabled={checkoutLoading} onClick={() => setCheckoutTarget(null)}>Batal</Button>
              <Button variant="danger" disabled={checkoutLoading} onClick={confirmCheckoutTenant}>
                {checkoutLoading ? 'Memproses…' : 'Ya, Check-out'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-[95] flex items-end justify-center bg-ink/50 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Konfirmasi hapus data penghuni" onClick={() => !deleteLoading && setDeleteTarget(null)}>
          <div className="w-full max-w-md rounded-t-3xl bg-surface p-5 shadow-xl sm:rounded-3xl sm:p-6" onClick={(event) => event.stopPropagation()}>
            <h2 className="text-lg font-bold text-ink">Hapus data {deleteTarget.nama}?</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Data penghuni ini beserta <strong className="text-ink">semua tagihan dan pembayarannya</strong> akan
              dihapus permanen dari laporan. Gunakan hanya untuk data tes atau salah input.
              Setelah ini kamarnya bisa dihapus dari halaman Kamar bila memang tidak dipakai.
            </p>
            {deleteError && <p role="alert" className="mt-3 rounded-control bg-status-late-bg px-3 py-2 text-sm text-status-late">{deleteError}</p>}
            <div className="mt-5 grid grid-cols-2 gap-2">
              <Button variant="secondary" disabled={deleteLoading} onClick={() => setDeleteTarget(null)}>Batal</Button>
              <Button variant="danger" disabled={deleteLoading} onClick={confirmDeleteTenant}>
                {deleteLoading ? 'Menghapus…' : 'Ya, Hapus Permanen'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {broadcastOpen && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-ink/50 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Kirim pengingat tagihan" onClick={() => setBroadcastOpen(false)}>
          <div className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-surface p-5 shadow-xl sm:rounded-3xl sm:p-6" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-ink">Pengingat Tagihan</h2>
                <p className="mt-1 text-sm text-muted">Kirim pesan WhatsApp ke tiap penghuni yang belum lunas.</p>
              </div>
              <button type="button" aria-label="Tutup pengingat" onClick={() => setBroadcastOpen(false)} className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-muted hover:bg-surface-container-high">×</button>
            </div>
            <div className="mt-4 space-y-2">
              {overdueTenants.length === 0 ? (
                <p className="text-sm text-muted">Tidak ada penghuni yang menunggak.</p>
              ) : overdueTenants.map((tenant) => (
                <div key={tenant.id} className="flex items-center justify-between gap-3 rounded-control bg-surface-container-low p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">{tenant.nama} — Kamar {tenant.kamarNomor}</p>
                    <p className="text-xs text-muted">{formatRupiah(tenant.tagihanTerbaru?.nominal || 0)} · {tenant.noHp || 'tanpa nomor WA'}</p>
                  </div>
                  <Button variant="primary" size="sm" disabled={!tenant.noHp} onClick={() => handleSendReminder(tenant)}>
                    Kirim WA
                  </Button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
