import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  BedDouble,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Search,
  User,
  UserPlus,
} from 'lucide-react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { createTenant, getTenant, updateTenant } from '../api/tenants'
import { getRooms } from '../api/rooms'
import Button from '../components/Button'
import Card from '../components/Card'
import Input from '../components/Input'
import Select from '../components/Select'
import StatusBadge from '../components/StatusBadge'
import { formatRupiah } from '../utils/format'
import { useAuth } from '../context/auth-context'

export default function TenantForm() {
  const { user } = useAuth()
  const propertyName = user?.namaKos || 'Kos Anda'
  const navigate = useNavigate()
  const location = useLocation()
  const { id } = useParams()
  const isEdit = Boolean(id)

  const namaRef = useRef(null)

  const [rooms, setRooms] = useState([])
  const [loadingInitial, setLoadingInitial] = useState(true)
  const [notFound, setNotFound] = useState(false)

  const [nama, setNama] = useState('')
  const [noHp, setNoHp] = useState('')
  const [email, setEmail] = useState('')
  const [buatAkun, setBuatAkun] = useState(false)
  const [passwordAwal, setPasswordAwal] = useState('')
  const initialRoomId = location.state?.kamarId ? String(location.state.kamarId) : ''
  const [roomId, setRoomId] = useState(initialRoomId)
  const [tanggalMasuk, setTanggalMasuk] = useState(() => new Date().toISOString().slice(0, 10))
  const [tanggalJatuhTempo, setTanggalJatuhTempo] = useState('5')
  const [hargaSewa, setHargaSewa] = useState(0)
  const [deposit, setDeposit] = useState(0)
  const [status, setStatus] = useState('aktif')
  const [pembayaranPertama, setPembayaranPertama] = useState(false)
  const [metodePembayaranPertama, setMetodePembayaranPertama] = useState('Tunai')
  const [catatan, setCatatan] = useState('')
  const [selectedRoomDetails, setSelectedRoomDetails] = useState(null)

  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let ignore = false

    async function loadFormData() {
      setLoadingInitial(true)
      setNotFound(false)

      try {
        const roomsRes = await getRooms()
        const roomsList = Array.isArray(roomsRes) ? roomsRes : roomsRes?.data || []
        // Mode tambah: hanya kamar tersedia. Mode edit: kamar penghuni saat
        // ini (status terisi) harus tetap muncul sebagai pilihan terpilih.
        let selectableRooms = roomsList.filter((r) => r.status === 'tersedia')
        if (!ignore) setRooms(selectableRooms)

        if (isEdit) {
          const tenantRes = await getTenant(id)
          const tenantData = tenantRes?.data || tenantRes
          if (!tenantData) {
            if (!ignore) setNotFound(true)
            return
          }
          if (!ignore) {
            setNama(tenantData.nama || '')
            setNoHp(tenantData.noHp || '')
            setEmail(tenantData.email || '')
            setRoomId(tenantData.roomId || tenantData.kamarId || '')
            setTanggalMasuk(tenantData.tanggalMasuk ? tenantData.tanggalMasuk.slice(0, 10) : '')
            setTanggalJatuhTempo(String(tenantData.jatuhTempo || 5))
            setHargaSewa(Number(tenantData.hargaSewa) || 0)
            setDeposit(Number(tenantData.deposit) || 0)
            setStatus(tenantData.status || 'aktif')
            setCatatan(tenantData.catatan || '')
            
            // Set room details for preview
            const currentRoomId = String(tenantData.roomId || tenantData.kamarId)
            const roomDetail = roomsList.find((r) => String(r.id) === currentRoomId)
            if (roomDetail) {
              setRooms((prev) =>
                prev.some((r) => String(r.id) === currentRoomId) ? prev : [roomDetail, ...prev]
              )
              setSelectedRoomDetails(roomDetail)
            }
          }
        } else if (!ignore) {
          setTanggalMasuk(new Date().toISOString().slice(0, 10))
          // Kamar yang sudah terpilih dari halaman Kamar: harga sewa dan
          // deposit langsung terisi dari kamar itu, tidak kosong.
          const preselected = selectableRooms.find(
            (r) => String(r.id) === initialRoomId
          )
          if (preselected) {
            setSelectedRoomDetails(preselected)
            setHargaSewa(Number(preselected.harga ?? preselected.hargaDasar) || 0)
            setDeposit(Number(preselected.deposit) || 0)
          }
        }
      } catch {
        if (!ignore && isEdit) setNotFound(true)
      } finally {
        if (!ignore) setLoadingInitial(false)
      }
    }

    loadFormData()
    return () => {
      ignore = true
    }
  }, [id, isEdit, initialRoomId])

  const parseDigits = (val) => Number(String(val || '').replace(/\D/g, '')) || 0

  const formatThousands = (val) => {
    const num = Number(val)
    if (!Number.isFinite(num) || num <= 0) return ''
    return new Intl.NumberFormat('id-ID').format(num)
  }

  const handleNavigateBack = () => {
    navigate('/penghuni')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSubmitError('')

    const nextErrors = {}
    const trimmedNama = nama.trim()
    const trimmedNoHp = noHp.trim()

    if (!trimmedNama) {
      nextErrors.nama = 'Nama penghuni wajib diisi.'
    }

    if (!trimmedNoHp) {
      nextErrors.noHp = 'Nomor WhatsApp wajib diisi.'
    } else if (!/^\d{10,13}$/.test(trimmedNoHp.replace(/\D/g, ''))) {
      nextErrors.noHp = 'Nomor WhatsApp tidak valid (10-13 digit).'
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      nextErrors.email = 'Format email tidak valid.'
    }

    if (buatAkun && !email.trim()) {
      nextErrors.email = 'Email wajib diisi untuk membuat akun.'
    }

    if (buatAkun && passwordAwal.length < 8) {
      nextErrors.passwordAwal = 'Password awal minimal 8 karakter.'
    }

    if (!roomId) {
      nextErrors.roomId = 'Pilih kamar yang tersedia.'
    }

    if (!tanggalMasuk) {
      nextErrors.tanggalMasuk = 'Tanggal masuk wajib diisi.'
    }

    const dueDay = Number(tanggalJatuhTempo)
    if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 28) {
      nextErrors.tanggalJatuhTempo = 'Tanggal jatuh tempo harus antara 1 dan 28.'
    }

    if (!hargaSewa || hargaSewa <= 0) {
      nextErrors.hargaSewa = 'Harga sewa wajib diisi dengan angka positif.'
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      if (nextErrors.nama) namaRef.current?.focus()
      else if (nextErrors.noHp) document.getElementById('inputNoHp')?.focus()
      else if (nextErrors.roomId) document.getElementById('inputRoomId')?.focus()
      return
    }

    setErrors({})
    setSubmitting(true)

    const payload = {
      nama: trimmedNama,
      noHp: trimmedNoHp,
      email: email.trim(),
      buatAkun,
      ...(buatAkun ? { password: passwordAwal } : {}),
      roomId,
      tanggalMasuk,
      jatuhTempo: dueDay,
      hargaSewa,
      deposit,
      status: isEdit ? (status === 'keluar' ? 'pindah' : status) : 'aktif',
      pembayaranPertamaSudahDiterima: !isEdit && pembayaranPertama,
      metodePembayaranPertama,
      catatan: catatan.trim(),
    }

    try {
      if (isEdit) {
        await updateTenant(id, payload)
      } else {
        await createTenant(payload)
      }
      navigate('/penghuni')
    } catch (err) {
      setSubmitError(err?.message || 'Gagal menyimpan data penghuni.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loadingInitial) {
    return (
      <div className="flex flex-col gap-6 pb-16" role="status" aria-label="Memuat formulir penghuni">
        <div className="h-8 w-56 bg-line rounded-lg animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-6">
            <div className="h-72 bg-surface rounded-card animate-pulse" />
          </div>
          <div className="lg:col-span-4 h-96 bg-surface rounded-card animate-pulse" />
        </div>
      </div>
    )
  }

  if (notFound) {
    return (
      <Card className="p-8 my-8 text-center max-w-lg mx-auto">
        <div className="w-12 h-12 rounded-full bg-status-late-bg text-status-late mx-auto flex items-center justify-center mb-4">
          <AlertCircle className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="text-lg leading-[26px] font-bold text-ink">
          Penghuni tidak ditemukan
        </h1>
        <p className="text-sm leading-[22px] text-muted mt-1.5 mb-6">
          Data penghuni dengan ID tersebut tidak tersedia atau telah dihapus.
        </p>
        <Link to="/penghuni" className="inline-flex items-center justify-center h-11 px-5 rounded-control bg-primary-600 text-on-primary text-sm font-semibold hover:bg-primary-700 transition-colors">
          Kembali ke Kelola Penghuni
        </Link>
      </Card>
    )
  }

  const selectedRoom = selectedRoomDetails || rooms.find((r) => String(r.id) === String(roomId))
  const previewTitle = nama.trim() ? nama.trim() : 'Nama Penghuni'
  const previewRoom = selectedRoom ? `Kamar ${selectedRoom.nomor}` : 'Belum dipilih kamar'
  const previewPrice = hargaSewa > 0 ? formatRupiah(hargaSewa) : 'Rp 0'

  return (
    <div className="flex flex-col w-full pb-28 lg:pb-24">
      {/* Top Breadcrumb & Title Header */}
      <div className="pb-4 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1 text-xs leading-[18px] text-muted flex-wrap">
            <span>Properti</span>
            <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="max-w-[240px] truncate">{propertyName}</span>
            <ChevronRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <Link to="/penghuni" className="hover:text-primary-600 transition-colors">
              Kelola Penghuni
            </Link>
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="text-sm leading-[22px] font-semibold text-ink">
              {isEdit ? `Ubah Penghuni ${nama || id}` : 'Tambah Penghuni Baru'}
            </span>
          </nav>

          <Button type="button" variant="secondary" size="sm" onClick={handleNavigateBack} icon={<ArrowLeft className="w-[18px] h-[18px]" aria-hidden="true" />} className="min-h-[44px] lg:min-h-0 lg:h-10 px-3 rounded-xl bg-surface border-0 text-ink hover:bg-surface-container shadow-sm">
            Kembali ke Kelola Penghuni
          </Button>
        </div>

        <div className="flex flex-col gap-1 mt-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-[22px] leading-[30px] text-ink tracking-tight font-bold">
              {isEdit ? `Ubah Penghuni ${nama || id}` : 'Tambah Penghuni Baru'}
            </h1>
            <span className="px-2 py-0.5 rounded-full bg-primary-100 text-primary-700 text-[11px] leading-4 font-semibold tracking-wide uppercase">
              {isEdit ? 'Edit Data' : 'Data Baru'}
            </span>
          </div>
          <p className="text-sm leading-[22px] text-muted max-w-3xl">
            Lengkapi data identitas, kamar, kontrak sewa, dan detail pembayaran untuk penghuni baru di {propertyName}.
          </p>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Form Column */}
        <form
          id="tambahPenghuniForm"
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-8 flex flex-col gap-6"
        >
          {submitError && (
            <div role="alert" className="p-3 rounded-xl bg-status-late-bg border border-status-late/30 text-status-late text-xs leading-[18px] font-medium">
              {submitError}
            </div>
          )}

          {/* SECTION 1: Identitas Penghuni */}
          <Card padding="none" className="p-6 border-0 shadow-sm flex flex-col gap-5 rounded-xl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-primary-50 text-primary-600">
                <User className="w-[22px] h-[22px]" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg leading-[26px] text-ink font-semibold">1. Identitas Penghuni</h2>
                <p className="text-xs leading-[18px] text-muted">Data pribadi dan kontak yang dapat dihubungi.</p>
              </div>
              <span className="text-[11px] leading-4 font-semibold px-2.5 py-1 rounded-full bg-surface-container text-muted shrink-0">Langkah 1/3</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Input
                ref={namaRef}
                id="inputNama"
                label="Nama Lengkap"
                placeholder="Contoh: Andi Saputra"
                maxLength={50}
                value={nama}
                onChange={(e) => { setNama(e.target.value); if (errors.nama) setErrors((prev) => ({ ...prev, nama: '' })) }}
                error={errors.nama}
                required
              />

              <Input
                id="inputNoHp"
                label="Nomor WhatsApp (Aktif)"
                inputMode="tel"
                placeholder="08123456789"
                prefix="+62 "
                value={noHp}
                onChange={(e) => { setNoHp(e.target.value); if (errors.noHp) setErrors((prev) => ({ ...prev, noHp: '' })) }}
                error={errors.noHp}
                helperText="Digunakan untuk notifikasi tagihan & broadcast WA. Format: 08xxxxxxxxxx"
                required
              />
            </div>

            <Input
              id="inputEmail"
              label={buatAkun ? 'Email Akun Penghuni' : 'Email (Opsional)'}
              type="email"
              placeholder="andi@email.com"
              value={email}
              onChange={(e) => { setEmail(e.target.value); if (errors.email) setErrors((prev) => ({ ...prev, email: '' })) }}
              error={errors.email}
              helperText={buatAkun ? 'Email ini digunakan penghuni untuk login.' : 'Opsional: untuk notifikasi email jika diperlukan.'}
            />

            {!isEdit && (
              <div className="flex flex-col gap-3">
                <label className="flex items-start gap-2.5 text-sm text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={buatAkun}
                    onChange={(e) => {
                      setBuatAkun(e.target.checked)
                      if (!e.target.checked) {
                        setPasswordAwal('')
                        setErrors((prev) => ({ ...prev, email: '', passwordAwal: '' }))
                      }
                    }}
                    className="mt-0.5 h-4 w-4 accent-primary-600"
                  />
                  <span>
                    <span className="block font-semibold">Buat akun login penghuni</span>
                    <span className="block text-xs text-muted mt-0.5">
                      Penghuni dapat masuk menggunakan email dan password awal.
                    </span>
                  </span>
                </label>

                {buatAkun && (
                  <Input
                    id="inputPasswordAwal"
                    label="Password Awal"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    placeholder="Minimal 8 karakter"
                    value={passwordAwal}
                    onChange={(e) => {
                      setPasswordAwal(e.target.value)
                      if (errors.passwordAwal) setErrors((prev) => ({ ...prev, passwordAwal: '' }))
                    }}
                    error={errors.passwordAwal}
                    helperText="Berikan password ini kepada penghuni secara pribadi."
                    required
                  />
                )}
              </div>
            )}
          </Card>

          {/* SECTION 2: Kamar & Kontrak */}
          <Card padding="none" className="p-6 border-0 shadow-sm flex flex-col gap-5 rounded-xl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-status-paid-bg text-status-paid">
                <BedDouble className="w-[22px] h-[22px]" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg leading-[26px] text-ink font-semibold">2. Kamar & Kontrak Sewa</h2>
                <p className="text-xs leading-[18px] text-muted">Pilih unit yang tersedia dan tentukan jangka waktu kontrak.</p>
              </div>
              <span className="text-[11px] leading-4 font-semibold px-2.5 py-1 rounded-full bg-surface-container text-muted shrink-0">Langkah 2/3</span>
            </div>

            {!isEdit && rooms.length === 0 && (
              <div className="rounded-xl border border-status-partial/30 bg-status-partial-bg p-3 text-sm text-ink">
                Belum ada kamar tersedia.{' '}
                <Link to="/kamar/baru" className="font-semibold text-primary-700 underline">
                  Tambahkan kamar terlebih dahulu
                </Link>
                .
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Select
                id="inputRoomId"
                label="Pilih Kamar Tersedia"
                value={roomId}
                onChange={(e) => { 
                  const newRoomId = e.target.value
                  setRoomId(newRoomId)
                  if (errors.roomId) setErrors((prev) => ({ ...prev, roomId: '' }))
                  
                  // Auto-fill price and room details from selected room
                  const selectedRoom = rooms.find((r) => String(r.id) === String(newRoomId))
                  if (selectedRoom) {
                    setSelectedRoomDetails(selectedRoom)
                    setHargaSewa(Number(selectedRoom.harga ?? selectedRoom.hargaDasar) || 0)
                  }
                }}
                error={errors.roomId}
                required
              >
                <option value="">-- Pilih Kamar --</option>
                {rooms.map((room) => (
                  <option key={room.id} value={room.id}>
                    Kamar {room.nomor} (Lantai {room.lantai}) - {room.tipe} - {formatRupiah(room.harga)}/bln
                  </option>
                ))}
              </Select>

              <Input
                id="inputTanggalMasuk"
                label="Tanggal Masuk"
                type="date"
                value={tanggalMasuk}
                onChange={(e) => { setTanggalMasuk(e.target.value); if (errors.tanggalMasuk) setErrors((prev) => ({ ...prev, tanggalMasuk: '' })) }}
                error={errors.tanggalMasuk}
                required
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Input
                id="inputTanggalJatuhTempo"
                label="Tanggal Jatuh Tempo Bulanan"
                type="number"
                min={1}
                max={28}
                inputMode="numeric"
                placeholder="1-28"
                value={tanggalJatuhTempo}
                onChange={(e) => { setTanggalJatuhTempo(e.target.value); if (errors.tanggalJatuhTempo) setErrors((prev) => ({ ...prev, tanggalJatuhTempo: '' })) }}
                error={errors.tanggalJatuhTempo}
                helperText="Contoh: 1 = setiap tanggal 1. Tagihan dibuat otomatis."
                required
              />

              <Input
                id="inputHargaSewa"
                label="Harga Sewa Bulanan"
                inputMode="numeric"
                prefix="Rp"
                suffix="/ bulan"
                placeholder="1.400.000"
                value={hargaSewa > 0 ? formatThousands(hargaSewa) : ''}
                onChange={(e) => { setHargaSewa(parseDigits(e.target.value)); if (errors.hargaSewa) setErrors((prev) => ({ ...prev, hargaSewa: '' })) }}
                onBlur={(e) => setHargaSewa(parseDigits(e.target.value))}
                error={errors.hargaSewa}
                required
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-sm leading-[22px] font-semibold text-ink">Uang Jaminan / Deposit</span>
              <Input
                id="inputDeposit"
                inputMode="numeric"
                prefix="Rp"
                placeholder="500.000"
                value={deposit > 0 ? formatThousands(deposit) : ''}
                onChange={(e) => setDeposit(parseDigits(e.target.value))}
                onBlur={(e) => setDeposit(parseDigits(e.target.value))}
                helperText="Dikembalikan saat checkout tanpa tunggakan/kerusakan."
              />
            </div>
          </Card>

          {/* SECTION 3: Status & Catatan */}
          <Card padding="none" className="p-6 border-0 shadow-sm flex flex-col gap-5 rounded-xl">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-primary-100 text-primary-700">
                <Calendar className="w-[22px] h-[22px]" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-lg leading-[26px] text-ink font-semibold">3. Status & Catatan</h2>
                <p className="text-xs leading-[18px] text-muted">Status keaktifan dan memo internal.</p>
              </div>
              <span className="text-[11px] leading-4 font-semibold px-2.5 py-1 rounded-full bg-surface-container text-muted shrink-0">Langkah 3/3</span>
            </div>

            {isEdit ? (
            <div className="flex flex-col gap-1.5">
              <span className="text-sm leading-[22px] font-semibold text-ink">Status Penghuni</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {['aktif', 'pindah', 'keluar'].map((st) => {
                  const selected = status === st
                  return (
                    <label key={st} className={`min-h-[44px] p-3 rounded-xl cursor-pointer transition-all flex items-center gap-3 ${
                      selected
                        ? 'bg-primary-50 ring-2 ring-primary-600'
                        : 'bg-surface-container-low hover:bg-surface-container'
                    }`}>
                      <input type="radio" name="status_penghuni" value={st} checked={selected} onChange={() => setStatus(st)} className="accent-primary-600" />
                      <span className="flex flex-col">
                        <span className="text-sm leading-[22px] font-semibold text-ink capitalize">{st}</span>
                        <span className="text-[11px] leading-4 text-muted">
                          {st === 'aktif' ? 'Masih menempati kamar' : st === 'pindah' ? 'Pindah ke kamar lain' : 'Sudah check-out'}
                        </span>
                      </span>
                    </label>
                  )
                })}
              </div>
            </div>
            ) : (
            <div className="flex flex-col gap-3">
              <label className="flex items-start gap-2.5 text-sm text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={pembayaranPertama}
                  onChange={(e) => setPembayaranPertama(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-primary-600"
                />
                <span>
                  <span className="block font-semibold">Pembayaran pertama sudah diterima</span>
                  <span className="block text-xs text-muted mt-0.5">
                    Centang hanya bila penghuni benar-benar sudah membayar sewa pertama.
                    Bila tidak dicentang, penghuni berstatus Menunggu Pembayaran dan
                    kamar Dipesan (belum Aktif, belum Terisi) sampai pembayaran
                    terverifikasi melunasi tagihan pertama.
                  </span>
                </span>
              </label>
              {pembayaranPertama && (
                <Select
                  id="inputMetodePembayaranPertama"
                  label="Metode Pembayaran Pertama"
                  value={metodePembayaranPertama}
                  onChange={(e) => setMetodePembayaranPertama(e.target.value)}
                >
                  <option value="Tunai">Tunai</option>
                  <option value="Transfer bank">Transfer bank</option>
                  <option value="QRIS">QRIS</option>
                  <option value="Dompet digital">Dompet digital</option>
                </Select>
              )}
            </div>
            )}

            <div className="flex flex-col gap-1.5">
              <span className="text-sm leading-[22px] font-semibold text-ink">Catatan Internal</span>
              <textarea
                id="inputCatatan"
                rows={3}
                className="h-28 w-full rounded-control bg-surface text-ink text-sm border border-line placeholder:text-muted focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500 p-3.5 resize-y transition-colors"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Contoh: Memiliki hewan peliharaan kucing, membutuhkan kunci cadangan, dll."
              />
            </div>
          </Card>

          {/* Mobile Action Bar */}
          <div className="flex flex-col gap-2 lg:hidden">
            <Button type="submit" variant="primary" fullWidth loading={submitting} icon={<CheckCircle2 className="w-[18px] h-[18px]" aria-hidden="true" />}>
              {isEdit ? 'Simpan Perubahan' : 'Simpan & Tambah Penghuni'}
            </Button>
            <Button type="button" variant="secondary" fullWidth onClick={handleNavigateBack}>Batal</Button>
          </div>
        </form>

        {/* Right Column: Live Preview */}
        <div className="lg:col-span-4 lg:sticky lg:top-24 flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-muted">
              <UserPlus className="w-[18px] h-[18px] text-primary-600" aria-hidden="true" />
              <span className="text-[11px] leading-4 font-semibold uppercase tracking-wider text-ink">Pratinjau Kartu Penghuni</span>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed text-[11px] leading-4 font-semibold flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse" /> Langsung Sinkron
            </span>
          </div>

          <Card padding="none" className="overflow-hidden shadow-md border-0 rounded-xl">
            <div className="relative w-full h-32 bg-surface-container overflow-hidden">
              <div className="absolute top-3 left-3 flex items-center gap-1.5">
                <StatusBadge status={isEdit ? status : pembayaranPertama ? 'aktif' : 'menunggu'} />
                <span className="px-2 py-1 rounded-full bg-surface/90 text-ink text-[11px] leading-4 font-semibold shadow-sm">
                  {selectedRoom ? `Lantai ${selectedRoom.lantai}` : 'Belum ada kamar'}
                </span>
              </div>
              <div className="absolute bottom-3 right-3 px-3 py-1 rounded-xl bg-surface/90 shadow-sm flex items-baseline gap-1">
                <span className="text-[11px] leading-4 text-muted">Sewa:</span>
                <span className="text-sm leading-[22px] font-semibold text-primary-700 tabular-nums">{previewPrice}</span>
                <span className="text-[11px] leading-4 text-muted">/bln</span>
              </div>
            </div>

            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-lg leading-[26px] font-bold text-ink">{previewTitle}</h3>
                  <p className="text-xs leading-[18px] text-muted">{previewRoom}</p>
                </div>
                <div className="w-8 h-8 rounded-lg bg-surface-container flex items-center justify-center text-muted shrink-0">
                  <User className="w-[18px] h-[18px]" aria-hidden="true" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-2 rounded-lg bg-surface-container">
                  <span className="text-muted">Tgl Masuk</span>
                  <p className="font-semibold text-ink mt-0.5">{tanggalMasuk || '-'}</p>
                </div>
                <div className="p-2 rounded-lg bg-surface-container">
                  <span className="text-muted">Jatuh Tempo</span>
                  <p className="font-semibold text-ink mt-0.5">{tanggalJatuhTempo ? `Setiap tgl ${tanggalJatuhTempo}` : '-'}</p>
                </div>
                <div className="p-2 rounded-lg bg-surface-container">
                  <span className="text-muted">Deposit</span>
                  <p className="font-semibold text-ink mt-0.5">{deposit > 0 ? formatRupiah(deposit) : 'Rp 0'}</p>
                </div>
                <div className="p-2 rounded-lg bg-surface-container">
                  <span className="text-muted">Status</span>
                  <p className="font-semibold text-ink mt-0.5">
                    {isEdit
                      ? status === 'menunggu'
                        ? 'Menunggu Pembayaran'
                        : status === 'pindah'
                          ? 'Pindah'
                          : 'Aktif'
                      : pembayaranPertama
                        ? 'Aktif'
                        : 'Menunggu Pembayaran'}
                  </p>
                </div>
              </div>

              <div className="h-px bg-surface-container w-full my-0.5" />

              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-full bg-primary-50 flex items-center justify-center text-primary-600 shrink-0">
                  <Search className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-xs leading-[18px] font-semibold text-ink truncate">{noHp ? `+62 ${noHp.slice(1)}` : 'Belum ada WhatsApp'}</span>
                  <span className="text-[11px] leading-4 text-muted truncate">{email || 'Belum ada email'}</span>
                </div>
              </div>
            </div>
          </Card>

          {/* Helpful Tips */}
          <Card padding="none" className="p-4 border-0 shadow-sm rounded-xl flex flex-col gap-2">
            <div className="flex items-center gap-2 text-primary-600">
              <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
              <span className="text-sm leading-[22px] font-semibold text-ink">Tips Penghuni Baru</span>
            </div>
            <p className="text-xs leading-relaxed text-muted">
              Pastikan nomor WhatsApp aktif untuk menerima notifikasi tagihan otomatis via broadcast WA. Tanggal jatuh tempo akan digunakan sistem untuk membuat tagihan bulanan otomatis.
            </p>
            <div className="p-2 rounded-lg bg-surface-container-low flex items-center justify-between">
              <span className="text-[11px] leading-4 text-muted">Kamar Tersedia:</span>
              <span className="text-[11px] leading-4 font-semibold text-ink">{rooms.length} unit</span>
            </div>
          </Card>
        </div>
      </div>

      {/* Desktop Persistent Action Bar */}
      <div className="hidden lg:block fixed bottom-0 left-64 right-0 bg-surface/95 backdrop-blur-xl shadow-[0_-4px_16px_rgba(0,0,0,0.06)] z-30 px-8 py-3">
        <div className="max-w-[1024px] mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-2.5 h-2.5 rounded-full bg-status-paid animate-ping" />
            <div className="flex flex-col">
              <span className="text-sm leading-[22px] font-semibold text-ink">Draf Otomatis Tersimpan</span>
              <span className="text-[11px] leading-4 text-muted">Perubahan terakhir 1 menit lalu</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button type="button" variant="secondary" onClick={handleNavigateBack} className="border-0 text-muted hover:bg-surface-container shadow-none px-5 rounded-xl">Batal</Button>
            <Button type="submit" form="tambahPenghuniForm" variant="primary" loading={submitting} icon={<CheckCircle2 className="w-[18px] h-[18px]" aria-hidden="true" />} className="px-6 rounded-xl shadow-md">
              {isEdit ? 'Simpan Perubahan' : 'Simpan & Tambah Penghuni'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}