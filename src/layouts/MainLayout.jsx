import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BarChart3,
  Bell,
  CheckCheck,
  Calendar,
  ChevronsUpDown,
  CircleCheck,
  CreditCard,
  DoorOpen,
  Landmark,
  Mail,
  LayoutGrid,
  LogOut,
  Phone,
  ReceiptText,
  Save,
  Plus,
  QrCode,
  Trash2,
  Upload,
  User,
  Users,
  X,
} from 'lucide-react'
import cekostLogo from '../assets/cekost-logo-transparent.png'
import { getToken } from '../api/axios'
import { getOwnerSummary } from '../api/dashboard'
import { getRooms } from '../api/rooms'
import { getTenants } from '../api/tenants'
import { getInvoices } from '../api/invoices'
import Button from '../components/Button'
import Input from '../components/Input'
import SearchBar from '../components/SearchBar'
import ThemeToggle from '../components/ThemeToggle'
import { useAuth } from '../context/auth-context'
import { cropQrImage } from '../utils/cropQrImage'
import { formatDateTimeWib, formatRupiah } from '../utils/format'

// Menu per peran. Pemilik melihat semua, penghuni hanya Beranda dan Tagihan.
const MENU = {
  owner: [
    { to: '/', label: 'Beranda', icon: LayoutGrid, end: true },
    { to: '/kamar', label: 'Kamar', icon: DoorOpen },
    { to: '/penghuni', label: 'Penghuni', icon: Users },
    { to: '/tagihan', label: 'Tagihan', icon: ReceiptText },
    { to: '/laporan', label: 'Laporan', icon: BarChart3 },
  ],
  tenant: [
    { to: '/', label: 'Beranda', icon: LayoutGrid, end: true },
    { to: '/tagihan', label: 'Tagihan', icon: ReceiptText },
  ],
}

const ROLE_LABEL = { owner: 'Pemilik Kos', tenant: 'Penghuni' }
const SEEN_NOTIFICATIONS_KEY = 'cekost_seen_payments'
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
const REALTIME_ENABLED = import.meta.env.VITE_USE_DUMMY !== 'true' // sama dengan api/mode.js: dummy hanya bila eksplisit 'true'

function getSeenPaymentIds(userId) {
  try {
    const stored = localStorage.getItem(`${SEEN_NOTIFICATIONS_KEY}_${userId}`)
    const parsed = stored ? JSON.parse(stored) : []
    return new Set(Array.isArray(parsed) ? parsed.map(String) : [])
  } catch {
    return new Set()
  }
}

function formatNotificationDate(value) {
  const formatted = formatDateTimeWib(value)
  return formatted === '-' ? 'Tanggal tidak tersedia' : formatted
}

export default function MainLayout() {
  const { user, logout, updateProfile } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [searchOpen, setSearchOpen] = useState(false)
  const [currentDate, setCurrentDate] = useState(() => new Date())
  const [registeredRoomCount, setRegisteredRoomCount] = useState(null)
  const [recentPayments, setRecentPayments] = useState([])
  const [notificationError, setNotificationError] = useState('')
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  useEffect(() => {
    if (!notificationsOpen) return undefined
    const onKey = (event) => { if (event.key === 'Escape') setNotificationsOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [notificationsOpen])
  const [paymentToast, setPaymentToast] = useState(null)
  const [seenPaymentIds, setSeenPaymentIds] = useState(
    () => new Set(user?.id ? getSeenPaymentIds(user.id) : [])
  )
  const [profileOpen, setProfileOpen] = useState(false)
  const [toast, setToast] = useState('')
  useEffect(() => {
    const onToast = (e) => { setToast(e.detail); setTimeout(() => setToast(''), 4000) }
    window.addEventListener('cekost-toast', onToast)
    return () => window.removeEventListener('cekost-toast', onToast)
  }, [])
  const [profileForm, setProfileForm] = useState({
    name: '',
    propertyName: '',
    email: '',
    phone: '',
    bankAccounts: [],
    qrCode: null,
  })
  const [profileError, setProfileError] = useState('')
  const [profileSuccess, setProfileSuccess] = useState('')
  const [profileSaving, setProfileSaving] = useState(false)
  const [qrProcessing, setQrProcessing] = useState(false)
  const isOwner = user?.role === 'owner'
  const items = MENU[user?.role] ?? MENU.tenant
  const displayName = user?.name?.trim() || (isOwner ? 'Nama pemilik belum tersedia' : 'Penghuni')
  const propertyName = user?.namaKos?.trim() || 'Nama kos belum diatur'
  const displayRole = ROLE_LABEL[user?.role] || 'Penghuni'

  // Pencarian global pemilik: penghuni, kamar, dan tagihan periode berjalan.
  useEffect(() => {
    if (!isOwner || searchQuery.trim().length < 2) {
      return undefined
    }
    let ignore = false
    const timer = setTimeout(async () => {
      const query = searchQuery.trim().toLowerCase().replace(/^(kamar|tagihan|penghuni)\s+/, '')
      try {
        const period = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`
        const [tenantsRes, roomsRes, invoicesRes] = await Promise.allSettled([
          getTenants(),
          getRooms(),
          getInvoices(period),
        ])
        if (ignore) return
        const list = (res) => (res.status === 'fulfilled' ? (Array.isArray(res.value) ? res.value : res.value?.data || []) : [])
        const results = [
          ...list(tenantsRes)
            .filter((t) => `${t.nama} ${t.kamarNomor} ${t.noHp}`.toLowerCase().includes(query))
            .slice(0, 4)
            .map((t) => ({ key: `tenant-${t.id}`, label: t.nama, detail: `Penghuni · Kamar ${t.kamarNomor}`, to: '/penghuni' })),
          ...list(roomsRes)
            .filter((r) => `kamar ${r.nomor} ${r.nomor} ${String(r.nomor).replace(/^0+/, '')} ${r.tipe} ${r.penghuni || ''}`.toLowerCase().includes(query))
            .slice(0, 4)
            .map((r) => ({ key: `room-${r.id}`, label: `Kamar ${r.nomor}`, detail: `${r.tipe} · ${r.status}`, to: '/kamar' })),
          ...list(invoicesRes)
            .filter((inv) => `${inv.tenantNama} ${inv.kamarNomor} ${inv.status}`.toLowerCase().includes(query))
            .slice(0, 4)
            .map((inv) => ({ key: `invoice-${inv.id}`, label: `Tagihan ${inv.tenantNama}`, detail: `Kamar ${inv.kamarNomor} · ${inv.status}`, to: '/tagihan', state: { kamarNomor: inv.kamarNomor } })),
        ]
        setSearchResults(results)
        setSearchOpen(true)
      } catch {
        if (!ignore) setSearchResults([])
      }
    }, 300)
    return () => {
      ignore = true
      clearTimeout(timer)
    }
  }, [isOwner, searchQuery])

  useEffect(() => {
    const interval = setInterval(() => setCurrentDate(new Date()), 60_000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    if (!isOwner) return undefined

    let active = true
    const loadRegisteredRoomCount = async () => {
      try {
        const response = await getRooms()
        const rooms = Array.isArray(response)
          ? response
          : Array.isArray(response?.data)
            ? response.data
            : null
        if (active) setRegisteredRoomCount(rooms?.length ?? null)
      } catch {
        if (active) setRegisteredRoomCount(null)
      }
    }

    loadRegisteredRoomCount()
    // Counter kamar tidak boleh basi sampai reload: segarkan berkala,
    // saat tab kembali fokus, dan saat ada perubahan data kamar/penghuni.
    const interval = setInterval(loadRegisteredRoomCount, 20_000)
    window.addEventListener('focus', loadRegisteredRoomCount)
    window.addEventListener('cekost:rooms-changed', loadRegisteredRoomCount)
    return () => {
      active = false
      clearInterval(interval)
      window.removeEventListener('focus', loadRegisteredRoomCount)
      window.removeEventListener('cekost:rooms-changed', loadRegisteredRoomCount)
    }
  }, [isOwner, location.pathname])

  useEffect(() => {
    if (!isOwner) return undefined

    let active = true
    const loadRecentPayments = async () => {
      try {
        const summary = await getOwnerSummary()
        if (active) {
          setRecentPayments(
            Array.isArray(summary?.recentPayments)
              ? summary.recentPayments
              : []
          )
          setNotificationError('')
        }
      } catch (error) {
        if (active) {
          setNotificationError(
            error?.message || 'Notifikasi pembayaran gagal dimuat.'
          )
        }
      }
    }

    window.addEventListener('cekost:payment-recorded', loadRecentPayments)
    window.addEventListener('focus', loadRecentPayments)
    loadRecentPayments()
    const interval = setInterval(loadRecentPayments, 20_000)
    return () => {
      active = false
      window.removeEventListener('cekost:payment-recorded', loadRecentPayments)
      window.removeEventListener('focus', loadRecentPayments)
      clearInterval(interval)
    }
  }, [isOwner, user?.id, location.pathname, notificationsOpen])

  // Koneksi real-time (SSE) untuk notifikasi pembayaran masuk dari penghuni.
  useEffect(() => {
    if (!isOwner || !REALTIME_ENABLED) return undefined
    const token = getToken()
    if (!token) return undefined

    const source = new EventSource(
      `${API_BASE_URL}/payments/stream?token=${encodeURIComponent(token)}`
    )

    const handlePayment = (event) => {
      try {
        const data = JSON.parse(event.data)
        setPaymentToast(data)
        window.dispatchEvent(new Event('cekost:payment-recorded'))
        window.dispatchEvent(new Event('cekost:payment-proof-submitted'))
      } catch {
        /* abaikan payload yang tidak valid */
      }
    }

    source.addEventListener('payment', handlePayment)
    return () => {
      source.removeEventListener('payment', handlePayment)
      source.close()
    }
  }, [isOwner, user?.id])

  useEffect(() => {
    if (!paymentToast) return undefined
    const timer = setTimeout(() => setPaymentToast(null), 7000)
    return () => clearTimeout(timer)
  }, [paymentToast])

  const unreadPaymentCount = recentPayments.filter(
    (payment) => !seenPaymentIds.has(String(payment.id))
  ).length

  const markPaymentsRead = (ids) => {
    const nextSeenIds = new Set(seenPaymentIds)
    ids.forEach((id) => nextSeenIds.add(String(id)))
    setSeenPaymentIds(nextSeenIds)
    try {
      localStorage.setItem(
        `${SEEN_NOTIFICATIONS_KEY}_${user?.id}`,
        JSON.stringify(Array.from(nextSeenIds).slice(-100))
      )
    } catch {
      setNotificationError('Status notifikasi tidak dapat disimpan di perangkat ini.')
    }
  }

  const openProfileSettings = () => {
    setProfileForm({
      name: user?.name || '',
      propertyName: user?.namaKos || '',
      email: user?.email || '',
      phone: user?.phone || '',
      bankAccounts: Array.isArray(user?.rekeningPembayaran)
        ? user.rekeningPembayaran.map((account) => ({ ...account }))
        : [],
      qrCode: user?.qrisPembayaran || null,
    })
    setProfileError('')
    setProfileSuccess('')
    setProfileOpen(true)
  }

  const saveProfile = async (event) => {
    event.preventDefault()
    setProfileError('')
    setProfileSuccess('')
    setProfileSaving(true)

    try {
      await updateProfile({
        nama: profileForm.name.trim(),
        namaKos: profileForm.propertyName.trim(),
        email: profileForm.email.trim(),
        telepon: profileForm.phone.trim(),
        rekeningPembayaran: profileForm.bankAccounts,
        qrisPembayaran: profileForm.qrCode,
      })
      setProfileSuccess('Profil berhasil diperbarui.')
    } catch (error) {
      setProfileError(error?.message || 'Profil gagal diperbarui. Coba lagi.')
    } finally {
      setProfileSaving(false)
    }
  }

  const handleQrUpload = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setQrProcessing(true)
    setProfileError('')
    setProfileSuccess('')
    try {
      const qrCode = await cropQrImage(file)
      setProfileError('')
      setProfileForm((current) => ({
        ...current,
        qrCode,
      }))
    } catch (error) {
      setProfileError(error?.message || 'Gambar QR gagal diproses.')
    } finally {
      setQrProcessing(false)
    }
  }

  return (
    <div className="min-h-screen bg-app-bg text-ink font-sans">
      {/* Sidebar Desktop (>= 1024px) */}
      <aside className="fixed left-0 top-0 h-full w-64 bg-surface z-50 hidden lg:flex flex-col justify-between shadow-[0_1px_8px_rgba(0,0,0,0.04)]">
        <div className="flex flex-col">
          {/* Brand Logo */}
          <div className="h-16 px-5 flex items-center gap-2">
            <img
              src={cekostLogo}
              alt="Logo CeKost"
              className="w-8 h-8 object-contain shrink-0"
            />
            <span className="text-lg leading-[26px] font-bold text-primary-600 tracking-tight">
              CeKost
            </span>
          </div>

          {/* Info Properti Tunggal */}
          {isOwner && (
            <div className="px-4 mb-4">
              <div className="bg-surface-container-low rounded-xl p-3 flex items-center justify-between shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                <div className="flex flex-col min-w-0">
                  <span className="text-sm leading-[22px] font-semibold text-ink truncate max-w-[140px]">
                    {propertyName}
                  </span>
                  <span className="text-xs leading-[18px] text-muted">
                    {registeredRoomCount === null
                      ? 'Jumlah kamar tidak tersedia'
                      : `${registeredRoomCount} Kamar Terdaftar`}
                  </span>
                </div>
                <ChevronsUpDown
                  className="w-[18px] h-[18px] text-muted shrink-0"
                  aria-hidden="true"
                />
              </div>
            </div>
          )}

          {/* Navigasi Utama */}
          <nav className="flex flex-col px-3 gap-1" aria-label="Menu utama">
            {items.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-3 rounded-xl text-sm leading-[22px] transition-colors ${
                    isActive
                      ? 'bg-primary-600 text-on-primary font-semibold'
                      : 'text-on-surface-variant hover:bg-surface-container-high hover:text-ink font-normal'
                  }`
                }
              >
                <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        {/* Profil & Keluar di Bawah Sidebar */}
        <div className="p-4">
          <div className="bg-surface-container-low rounded-xl p-3 flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-8 h-8 rounded-full bg-primary-700 text-on-primary flex items-center justify-center shrink-0">
                <User className="w-[18px] h-[18px]" aria-hidden="true" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="text-sm leading-[22px] font-semibold text-ink truncate max-w-[110px]">
                  {displayName}
                </span>
                <span className="text-xs leading-[18px] text-muted truncate">
                  {displayRole}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={logout}
              aria-label="Keluar"
              title="Keluar"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-muted hover:bg-surface-container-high hover:text-status-late transition-colors cursor-pointer shrink-0"
            >
              <LogOut className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      {toast && (
        <div role="status" className="fixed bottom-24 left-1/2 z-[80] w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 rounded-xl bg-ink px-4 py-3 text-center text-sm font-semibold text-surface shadow-xl lg:bottom-8">
          {toast}
        </div>
      )}

      {/* Kolom Kanan: Header Atas + Konten */}
      <div className="lg:pl-64">
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between bg-surface/80 backdrop-blur-xl shadow-[0_1px_8px_rgba(0,0,0,0.04)] px-4 lg:px-8">
          {/* Logo Mobile */}
          <div className="flex items-center gap-2 lg:hidden">
            <img
              src={cekostLogo}
              alt="Logo CeKost"
              className="w-7 h-7 object-contain shrink-0"
            />
            <span className="text-lg leading-[26px] font-bold text-primary-600 tracking-tight">
              CeKost
            </span>
          </div>

          {/* Search Bar Global (Desktop) */}
          {isOwner ? (
          <div className="relative hidden lg:flex items-center flex-1 max-w-md">
            <SearchBar
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => searchResults.length > 0 && setSearchOpen(true)}
              onBlur={() => setTimeout(() => setSearchOpen(false), 150)}
              placeholder="Cari penghuni, kamar, atau tagihan..."
            />
            {searchOpen && isOwner && searchQuery.trim().length >= 2 && (
              <div className="absolute left-0 right-0 top-12 z-[60] overflow-hidden rounded-2xl border border-line bg-surface shadow-xl">
                {searchResults.length === 0 ? (
                  <p className="px-4 py-3 text-sm text-muted">Tidak ada hasil untuk "{searchQuery}".</p>
                ) : searchResults.map((result) => (
                  <button
                    key={result.key}
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      setSearchOpen(false)
                      setSearchQuery('')
                      navigate(result.to, result.state ? { state: result.state } : undefined)
                    }}
                    className="flex w-full flex-col px-4 py-2.5 text-left hover:bg-app-bg"
                  >
                    <span className="text-sm font-semibold text-ink">{result.label}</span>
                    <span className="text-xs text-muted">{result.detail}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          ) : (
            <div className="hidden lg:block flex-1" />
          )}

          {/* Sisi Kanan Header: Tanggal, Notifikasi, Avatar */}
          <div className="flex items-center gap-2 sm:gap-5">
            <div className="hidden sm:flex items-center gap-1 text-muted">
              <Calendar className="w-[18px] h-[18px]" aria-hidden="true" />
              <span className="text-[11px] leading-4 font-medium">
                {currentDate.toLocaleDateString('id-ID', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
            </div>

            <ThemeToggle />

            {isOwner && (
            <div className="relative">
              <button
                type="button"
                aria-label={`Notifikasi pembayaran${unreadPaymentCount ? `, ${unreadPaymentCount} belum dibaca` : ''}`}
                aria-expanded={notificationsOpen}
                onClick={() => setNotificationsOpen((open) => !open)}
                className="relative min-w-[44px] min-h-[44px] lg:min-w-0 lg:min-h-0 p-2 rounded-xl text-muted hover:bg-surface-container-high hover:text-ink transition-colors flex items-center justify-center cursor-pointer"
              >
                <Bell className="w-[22px] h-[22px]" aria-hidden="true" />
                {unreadPaymentCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 min-w-4 h-4 px-1 rounded-full bg-error text-white text-[10px] leading-4 font-bold text-center">
                    {unreadPaymentCount > 9 ? '9+' : unreadPaymentCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <section
                  aria-label="Notifikasi pembayaran terbaru"
                  className="fixed inset-x-4 top-[4.5rem] z-[60] overflow-hidden rounded-2xl border border-line bg-surface shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[22rem]"
                >
                  <div className="flex items-start justify-between gap-3 border-b border-line p-4">
                    <div>
                      <h2 className="text-sm font-bold text-ink">
                        Pembayaran terbaru
                      </h2>
                      <p className="mt-0.5 text-xs text-muted">
                        {unreadPaymentCount
                          ? `${unreadPaymentCount} notifikasi belum dibaca`
                          : 'Semua notifikasi sudah dibaca'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        markPaymentsRead(recentPayments.map((payment) => payment.id))
                      }
                      disabled={unreadPaymentCount === 0}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-primary-600 hover:bg-primary-50 disabled:cursor-default disabled:text-muted disabled:hover:bg-transparent"
                    >
                      <CheckCheck className="h-4 w-4" aria-hidden="true" />
                      Tandai dibaca
                    </button>
                  </div>

                  {notificationError && (
                    <p role="alert" className="m-3 rounded-lg bg-status-late-bg p-2.5 text-xs text-status-late">
                      {notificationError}
                    </p>
                  )}

                  <div className="max-h-80 overflow-y-auto p-2">
                    {recentPayments.length === 0 && !notificationError ? (
                      <div className="px-4 py-8 text-center">
                        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-primary-50 text-primary-600">
                          <CreditCard className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <p className="mt-3 text-sm font-semibold text-ink">
                          Belum ada pembayaran terbaru
                        </p>
                        <p className="mt-1 text-xs text-muted">
                          Pembayaran penghuni akan muncul di sini.
                        </p>
                      </div>
                    ) : (
                      recentPayments.map((payment) => {
                        const unread = !seenPaymentIds.has(String(payment.id))
                        return (
                          <button
                            key={payment.id}
                            type="button"
                            onClick={() => {
                              markPaymentsRead([payment.id])
                              setNotificationsOpen(false)
                              navigate('/tagihan')
                            }}
                            className={`flex w-full items-start gap-3 rounded-xl p-3 text-left transition-colors hover:bg-app-bg ${
                              unread ? 'bg-primary-50/70' : ''
                            }`}
                          >
                            <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                              unread
                                ? 'bg-primary-100 text-primary-700'
                                : 'bg-surface-container text-muted'
                            }`}>
                              <CreditCard className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center justify-between gap-2">
                                <span className="truncate text-sm font-semibold text-ink">
                                  {payment.tenantName || 'Penghuni'}
                                </span>
                                {unread && (
                                  <span className="h-2 w-2 shrink-0 rounded-full bg-primary-600" />
                                )}
                              </span>
                              <span className="mt-0.5 block text-xs text-muted">
                                Kamar {payment.roomNumber || '-'} membayar{' '}
                                <strong className="font-semibold text-status-paid">
                                  {formatRupiah(payment.amount || 0)}
                                </strong>
                              </span>
                              <span className="mt-1 block text-[11px] text-disabled">
                                {payment.method || 'Pembayaran'} · {formatNotificationDate(payment.date)}
                              </span>
                            </span>
                          </button>
                        )
                      })
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setNotificationsOpen(false)
                      navigate('/tagihan')
                    }}
                    className="flex w-full items-center justify-center gap-2 border-t border-line px-4 py-3 text-sm font-semibold text-primary-600 hover:bg-primary-50"
                  >
                    Lihat semua tagihan
                    <ReceiptText className="h-4 w-4" aria-hidden="true" />
                  </button>
                </section>
              )}
            </div>
            )}

            {isOwner && (
            <button
              type="button"
              onClick={openProfileSettings}
              aria-label="Pengaturan profil"
              title={`${displayName} • Pengaturan profil`}
              className="w-9 h-9 rounded-full bg-primary-700 text-on-primary flex items-center justify-center shadow-sm shrink-0 transition-transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
            >
              <User className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
            )}

            <button
              type="button"
              onClick={logout}
              aria-label="Keluar"
              title="Keluar"
              className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-muted hover:bg-surface-container-high hover:text-status-late transition-colors lg:hidden cursor-pointer"
            >
              <LogOut className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Area Konten Utama */}
        <main className="bg-app-bg min-h-[calc(100vh-4rem)]">
          <div className="max-w-[1024px] mx-auto w-full min-w-0 p-4 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:p-6 sm:pb-[calc(6rem+env(safe-area-inset-bottom))] lg:p-8 lg:pb-8">
            <div key={location.pathname} className="cekost-page-in min-w-0">
              <Outlet />
            </div>
          </div>
        </main>
      </div>

      {/* Bottom Navigation (< 1024px) */}
      <nav
        aria-label="Navigasi bawah"
        className="fixed inset-x-0 bottom-0 z-30 grid border-t border-line bg-surface lg:hidden pb-[env(safe-area-inset-bottom)]"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `min-h-[64px] flex flex-col items-center justify-center gap-0.5 py-2 text-[11px] leading-4 font-medium transition-colors ${
                isActive ? 'text-primary-600' : 'text-muted'
              }`
            }
          >
            <Icon className="w-5 h-5" aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {paymentToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 right-4 z-[65] w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-status-paid/30 bg-surface p-4 shadow-xl lg:bottom-6"
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-status-paid-bg text-status-paid">
              <CircleCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-ink">Pembayaran berhasil</p>
              <p className="mt-0.5 text-xs text-muted">
                {paymentToast.tenantName || 'Penghuni'} • Kamar{' '}
                {paymentToast.roomNumber || '-'}
              </p>
              <p className="mt-1 text-base font-bold text-status-paid tabular-nums">
                {formatRupiah(paymentToast.amount || 0)}
              </p>
              <button
                type="button"
                onClick={() => {
                  setPaymentToast(null)
                  navigate('/tagihan')
                }}
                className="mt-2 text-xs font-semibold text-primary-600 hover:text-primary-700 hover:underline"
              >
                Lihat &amp; verifikasi pembayaran
              </button>
            </div>
            <button
              type="button"
              onClick={() => setPaymentToast(null)}
              aria-label="Tutup notifikasi pembayaran"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-container"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {isOwner && profileOpen && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-settings-title"
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-surface shadow-2xl"
          >
            <div className="flex items-start justify-between border-b border-line p-5 sm:p-6">
              <div>
                <h2
                  id="profile-settings-title"
                  className="text-lg font-bold text-ink"
                >
                  Pengaturan Profil
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Perbarui informasi pemilik dan identitas kos Anda.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setProfileOpen(false)}
                aria-label="Tutup pengaturan profil"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-muted hover:bg-surface-container hover:text-ink"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={saveProfile} className="space-y-4 p-5 sm:p-6">
              {profileError && (
                <p
                  role="alert"
                  className="rounded-xl border border-status-late/30 bg-status-late-bg p-3 text-sm text-status-late"
                >
                  {profileError}
                </p>
              )}
              {profileSuccess && (
                <p
                  role="status"
                  className="flex items-center gap-2 rounded-xl bg-status-paid-bg p-3 text-sm font-medium text-status-paid"
                >
                  <CircleCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {profileSuccess}
                </p>
              )}

              <Input
                id="profile-owner-name"
                label="Nama Pemilik"
                value={profileForm.name}
                onChange={(event) =>
                  setProfileForm((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                autoComplete="name"
                maxLength={80}
                required
              />
              <Input
                id="profile-property-name"
                label="Nama Kos"
                value={profileForm.propertyName}
                onChange={(event) =>
                  setProfileForm((current) => ({
                    ...current,
                    propertyName: event.target.value,
                  }))
                }
                autoComplete="organization"
                maxLength={80}
                required
              />
              <Input
                id="profile-email"
                label="Email"
                type="email"
                value={profileForm.email}
                onChange={(event) =>
                  setProfileForm((current) => ({
                    ...current,
                    email: event.target.value,
                  }))
                }
                autoComplete="email"
                required
                prefix={<Mail className="h-4 w-4" aria-hidden="true" />}
              />
              <Input
                id="profile-phone"
                label="Nomor WhatsApp"
                type="tel"
                value={profileForm.phone}
                onChange={(event) =>
                  setProfileForm((current) => ({
                    ...current,
                    phone: event.target.value,
                  }))
                }
                autoComplete="tel"
                prefix={<Phone className="h-4 w-4" aria-hidden="true" />}
              />

              <div className="space-y-3 border-t border-line pt-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-ink">
                      Metode Pembayaran Penghuni
                    </h3>
                    <p className="text-xs text-muted">
                      Rekening dan QR yang disimpan akan tampil di portal penghuni.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() =>
                      setProfileForm((current) => ({
                        ...current,
                        bankAccounts: [
                          ...current.bankAccounts,
                          { bankName: '', accountNumber: '', accountHolder: '' },
                        ],
                      }))
                    }
                    icon={<Plus className="h-4 w-4" aria-hidden="true" />}
                    className="self-start sm:self-auto"
                  >
                    Tambah rekening
                  </Button>
                </div>

                {profileForm.bankAccounts.map((account, index) => (
                  <div
                    key={`bank-account-${index}`}
                    className="rounded-xl border border-line bg-app-bg/60 p-3"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 text-xs font-semibold text-ink">
                        <Landmark className="h-4 w-4 text-primary-600" aria-hidden="true" />
                        Rekening {index + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setProfileForm((current) => ({
                            ...current,
                            bankAccounts: current.bankAccounts.filter(
                              (_, accountIndex) => accountIndex !== index
                            ),
                          }))
                        }
                        aria-label={`Hapus rekening ${index + 1}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-status-late hover:bg-status-late-bg"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <Input
                        id={`profile-bank-name-${index}`}
                        label="Nama Bank"
                        placeholder="Contoh: BCA"
                        maxLength={60}
                        required
                        value={account.bankName}
                        onChange={(event) =>
                          setProfileForm((current) => ({
                            ...current,
                            bankAccounts: current.bankAccounts.map((item, accountIndex) =>
                              accountIndex === index
                                ? { ...item, bankName: event.target.value }
                                : item
                            ),
                          }))
                        }
                      />
                      <Input
                        id={`profile-bank-number-${index}`}
                        label="Nomor Rekening"
                        placeholder="Nomor rekening"
                        maxLength={40}
                        required
                        value={account.accountNumber}
                        onChange={(event) =>
                          setProfileForm((current) => ({
                            ...current,
                            bankAccounts: current.bankAccounts.map((item, accountIndex) =>
                              accountIndex === index
                                ? { ...item, accountNumber: event.target.value }
                                : item
                            ),
                          }))
                        }
                      />
                      <Input
                        id={`profile-bank-holder-${index}`}
                        label="Atas Nama"
                        placeholder="Nama pemilik rekening"
                        maxLength={100}
                        required
                        value={account.accountHolder}
                        onChange={(event) =>
                          setProfileForm((current) => ({
                            ...current,
                            bankAccounts: current.bankAccounts.map((item, accountIndex) =>
                              accountIndex === index
                                ? { ...item, accountHolder: event.target.value }
                                : item
                            ),
                          }))
                        }
                      />
                    </div>
                  </div>
                ))}

                <div className="rounded-xl border border-dashed border-line p-3">
                  <div className="mb-3 flex items-center gap-2">
                    <QrCode className="h-4 w-4 text-primary-600" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-semibold text-ink">QR pembayaran</p>
                      <p className="text-xs text-muted">
                        PNG, JPG, atau WEBP • otomatis dipotong menjadi QR • sumber maksimal 10 MB
                      </p>
                    </div>
                  </div>
                  {profileForm.qrCode?.imageData && (
                    <div className="mb-3 flex items-center gap-3 rounded-lg bg-app-bg p-2.5">
                      <img
                        src={profileForm.qrCode.imageData}
                        alt="Pratinjau QR pembayaran"
                        className="h-20 w-20 rounded-lg border border-line bg-white cekost-keep-white object-contain p-1"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-ink">
                          {profileForm.qrCode.name || 'QR pembayaran tersimpan'}
                        </p>
                        <p className="text-xs text-status-paid">Siap ditampilkan ke penghuni</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setProfileForm((current) => ({
                            ...current,
                            qrCode: null,
                          }))
                        }
                        aria-label="Hapus QR pembayaran"
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-status-late hover:bg-status-late-bg"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                  <label
                    htmlFor="profile-payment-qr"
                    className={`inline-flex min-h-10 items-center gap-2 rounded-xl border border-primary-600 bg-surface px-3 text-sm font-semibold text-primary-600 transition-colors ${
                      qrProcessing ? 'cursor-wait opacity-60' : 'cursor-pointer hover:bg-primary-50'
                    }`}
                  >
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    {qrProcessing
                      ? 'Memotong QR...'
                      : profileForm.qrCode?.imageData
                        ? 'Ganti gambar QR'
                        : 'Unggah gambar QR'}
                  </label>
                  <input
                    id="profile-payment-qr"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleQrUpload}
                    disabled={qrProcessing}
                    className="sr-only"
                  />
                </div>
              </div>

              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setProfileOpen(false)}
                  className="w-full sm:w-auto"
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  loading={profileSaving}
                  disabled={qrProcessing}
                  icon={<Save className="h-4 w-4" aria-hidden="true" />}
                  className="w-full sm:w-auto"
                >
                  Simpan Profil
                </Button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}
