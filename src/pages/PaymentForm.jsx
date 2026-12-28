import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Hash,
  MessageSquare,
  Paperclip,
  Phone,
  QrCode,
  ReceiptText,
  ShieldCheck,
  TrendingUp,
  UserSearch,
  Wallet,
} from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { createPayment, getInvoice, getInvoices } from '../api/invoices'
import Button from '../components/Button'
import Card from '../components/Card'
import Input from '../components/Input'
import Select from '../components/Select'
import StatusBadge from '../components/StatusBadge'
import Textarea from '../components/Textarea'
import { useAuth } from '../context/auth-context'
import { formatDate, formatInvoiceNumber, formatMonthYear, formatRupiah } from '../utils/format'
import { openWhatsApp } from '../utils/whatsapp'

const PAYMENT_METHODS = [
  {
    value: 'transfer',
    label: 'Transfer',
    badge: 'Utama',
    badgeClass: 'bg-primary-100 text-primary-700',
    line1: 'Transfer Bank BCA / Mandiri / BRI',
    line2: 'Sesuai rekening pemilik kos',
  },
  {
    value: 'tunai',
    label: 'Tunai',
    line1: 'Diterima langsung oleh pengelola',
    line2: 'Siap cetak kuitansi fisik/PDF',
    line2Class: 'text-secondary',
  },
  {
    value: 'dompet_digital',
    label: 'Dompet Digital',
    badge: 'Instan',
    badgeClass: 'bg-status-paid-bg text-status-paid',
    line1: 'QRIS, GoPay, OVO, ShopeePay, DANA',
    line2: 'Sesuai QRIS / dompet digital pemilik kos',
  },
]

const METHOD_LABEL = {
  transfer: 'Transfer',
  tunai: 'Tunai',
  dompet_digital: 'Dompet Digital',
}

const ALLOWED_PROOF_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]
const MAX_PROOF_SIZE_BYTES = 2 * 1024 * 1024

function getTodayIso() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function getInitials(name) {
  if (!name) return '?'
  return String(name)
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('')
}

function formatThousands(num) {
  if (!num || num <= 0) return ''
  return new Intl.NumberFormat('id-ID').format(num)
}

function parseDigits(rawValue) {
  const digits = String(rawValue || '').replace(/\D/g, '')
  return digits ? Number(digits) : 0
}

function formatPeriodeFull(periode) {
  if (!periode) return '-'
  const [y, m] = periode.split('-')
  return formatMonthYear(new Date(Number(y), Number(m) - 1, 1))
}

export default function PaymentForm() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()

  const ownerName = user?.name || 'Pemilik Kos'
  const propertyName = user?.namaKos || 'Kos Anda'
  const propertyAddress = user?.alamat || ''
  const paymentMethods = PAYMENT_METHODS.map((method) =>
    method.value === 'transfer'
      ? { ...method, line2: `a.n ${ownerName}` }
      : method
  )

  const nominalRef = useRef(null)
  const tanggalRef = useRef(null)
  const metodeRef = useRef(null)
  const fileInputRef = useRef(null)

  const todayIso = getTodayIso()

  const [invoice, setInvoice] = useState(null)
  const [openInvoices, setOpenInvoices] = useState([])
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)

  // Form states
  const [tanggal, setTanggal] = useState(todayIso)
  const [nominalNum, setNominalNum] = useState(0)
  const [metode, setMetode] = useState('transfer')
  const [referensi, setReferensi] = useState('')
  const [catatan, setCatatan] = useState('')
  const [sendWaReceipt, setSendWaReceipt] = useState(true)
  const [waRecipient, setWaRecipient] = useState('')
  const [buktiFile, setBuktiFile] = useState(null)
  const [buktiPreviewUrl, setBuktiPreviewUrl] = useState('')

  const [initialSnapshot, setInitialSnapshot] = useState('')
  const [errors, setErrors] = useState({})
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [draftNotice, setDraftNotice] = useState('')

  useEffect(() => {
    let ignore = false

    async function loadInvoiceData() {
      setLoading(true)
      setNotFound(false)

      try {
        const [invRes, allRes] = await Promise.all([
          getInvoice(id),
          getInvoices(),
        ])
        const target = invRes?.data || invRes
        const allList = Array.isArray(allRes) ? allRes : allRes?.data || []
        const openList = allList.filter((item) => item.status !== 'lunas' && item.status !== 'dibatalkan' && (item.sisa ?? 0) > 0)

        if (!target) {
          if (!ignore) setNotFound(true)
          return
        }

        if (!ignore) {
          setInvoice(target)
          setOpenInvoices(openList)
          setNominalNum(target.sisa > 0 ? target.sisa : 0)
          setTanggal(todayIso)
          setMetode('transfer')
          setCatatan('')
          setReferensi('')
          setWaRecipient(target.noHp || target.tenantPhone || '')
          try {
            const draft = JSON.parse(localStorage.getItem(`cekost_payment_draft_${target.id}`) || 'null')
            if (draft) {
              if (draft.tanggal) setTanggal(draft.tanggal)
              if (draft.nominalNum) setNominalNum(draft.nominalNum)
              if (draft.metode) setMetode(draft.metode)
              setReferensi(draft.referensi || '')
              setCatatan(draft.catatan || '')
              if (draft.waRecipient) setWaRecipient(draft.waRecipient)
              setDraftNotice('Draf tersimpan di perangkat ini dimuat kembali.')
            }
          } catch { /* draf rusak diabaikan */ }
          setInitialSnapshot(
            JSON.stringify({
              invoiceId: target.id,
              tanggal: todayIso,
              nominalNum: target.sisa > 0 ? target.sisa : 0,
              metode: 'transfer',
              referensi: '',
              catatan: '',
              buktiNama: '',
            })
          )
        }
      } catch {
        if (!ignore) setNotFound(true)
      } finally {
        if (!ignore) setLoading(false)
      }
    }

    loadInvoiceData()
    return () => {
      ignore = true
    }
  }, [id, todayIso])

  useEffect(() => {
    return () => {
      if (buktiPreviewUrl) URL.revokeObjectURL(buktiPreviewUrl)
    }
  }, [buktiPreviewUrl])

  const currentSnapshot = useMemo(
    () =>
      JSON.stringify({
        invoiceId: invoice?.id || '',
        tanggal,
        nominalNum,
        metode,
        referensi,
        catatan,
        buktiNama: buktiFile?.name || '',
      }),
    [invoice?.id, tanggal, nominalNum, metode, referensi, catatan, buktiFile?.name]
  )

  const isDirty = Boolean(initialSnapshot && currentSnapshot !== initialSnapshot)
  const isAlreadyPaid = invoice?.status === 'lunas' || (invoice?.sisa ?? 0) <= 0

  const handleBack = () => {
    if (isDirty) {
      const ok = window.confirm(
        'Ada perubahan yang belum disimpan. Keluar tanpa menyimpan?'
      )
      if (!ok) return
    }
    navigate('/tagihan')
  }

  const handleInvoiceSwitch = (nextId) => {
    if (nextId && nextId !== invoice?.id) {
      navigate(`/tagihan/${nextId}/bayar`)
    }
  }

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!ALLOWED_PROOF_TYPES.includes(file.type)) {
      setErrors((prev) => ({
        ...prev,
        bukti: 'Format file harus JPG, PNG, WEBP, atau PDF.',
      }))
      return
    }

    if (file.size > MAX_PROOF_SIZE_BYTES) {
      setErrors((prev) => ({
        ...prev,
        bukti: 'Ukuran file maksimal 2 MB.',
      }))
      return
    }

    if (buktiPreviewUrl) URL.revokeObjectURL(buktiPreviewUrl)
    const preview = file.type.startsWith('image/')
      ? URL.createObjectURL(file)
      : ''

    setBuktiFile(file)
    setBuktiPreviewUrl(preview)
    setErrors((prev) => ({ ...prev, bukti: '' }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!invoice || isAlreadyPaid) return

    setSubmitError('')
    const nextErrors = {}

    if (!tanggal) {
      nextErrors.tanggal = 'Tanggal bayar wajib diisi.'
    } else if (tanggal > todayIso) {
      nextErrors.tanggal = 'Tanggal bayar tidak boleh di masa depan.'
    }

    if (!nominalNum || nominalNum <= 0) {
      nextErrors.nominal = 'Nominal pembayaran wajib lebih dari Rp 0.'
    } else if (nominalNum > invoice.sisa) {
      nextErrors.nominal = `Nominal tidak boleh melebihi sisa tagihan (${formatRupiah(invoice.sisa)}).`
    }

    if (!metode) {
      nextErrors.metode = 'Metode pembayaran wajib dipilih.'
    }

    if (buktiFile) {
      if (!ALLOWED_PROOF_TYPES.includes(buktiFile.type)) {
        nextErrors.bukti = 'Format file harus JPG, PNG, WEBP, atau PDF.'
      } else if (buktiFile.size > MAX_PROOF_SIZE_BYTES) {
        nextErrors.bukti = 'Ukuran file maksimal 2 MB.'
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors)
      if (nextErrors.tanggal) tanggalRef.current?.focus()
      else if (nextErrors.nominal) nominalRef.current?.focus()
      else if (nextErrors.metode) metodeRef.current?.focus()
      else if (nextErrors.bukti) fileInputRef.current?.focus()
      return
    }

    setErrors({})
    setSubmitting(true)

    try {
      let buktiData = ''
      if (buktiFile && buktiFile.type.startsWith('image/')) {
        buktiData = await new Promise((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => resolve(String(reader.result || ''))
          reader.onerror = reject
          reader.readAsDataURL(buktiFile)
        })
      }
      await createPayment(invoice.id, {
        jumlah: nominalNum,
        metode,
        tanggal,
        catatan: catatan.trim(),
        referensi: referensi.trim(),
        buktiNama: buktiFile?.name || '',
        buktiData,
      })
      try { localStorage.removeItem(`cekost_payment_draft_${invoice.id}`) } catch { /* abaikan */ }
      if (sendWaReceipt && waRecipient) {
        openWhatsApp(
          waRecipient,
          `Halo ${invoice.tenantNama || ''}, pembayaran sewa Kamar ${invoice.kamarNomor} periode ${formatPeriodeFull(invoice.periode)} sebesar ${formatRupiah(nominalNum)} sudah kami catat di ${propertyName}. Terima kasih. — ${ownerName}`
        )
      }
      navigate('/tagihan')
    } catch (err) {
      setSubmitError(err?.message || 'Gagal mencatat pembayaran.')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div
        className="flex flex-col gap-6 pb-20"
        role="status"
        aria-label="Memuat formulir pembayaran"
      >
        <div className="h-24 bg-surface rounded-xl animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-6">
            <div className="h-64 bg-surface rounded-xl animate-pulse" />
            <div className="h-80 bg-surface rounded-xl animate-pulse" />
          </div>
          <div className="lg:col-span-5 h-96 bg-surface rounded-xl animate-pulse" />
        </div>
      </div>
    )
  }

  if (notFound || !invoice) {
    return (
      <Card className="p-8 my-8 text-center max-w-lg mx-auto">
        <div className="w-12 h-12 rounded-full bg-status-late-bg text-status-late mx-auto flex items-center justify-center mb-4">
          <AlertCircle className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="text-lg leading-[26px] font-bold text-ink">
          Tagihan tidak ditemukan
        </h1>
        <p className="text-sm leading-[22px] text-muted mt-1.5 mb-6">
          Data tagihan dengan ID tersebut tidak tersedia atau sudah dihapus.
        </p>
        <Link
          to="/tagihan"
          className="inline-flex items-center justify-center h-11 px-5 rounded-control bg-primary-600 text-on-primary text-sm font-semibold hover:bg-primary-700 transition-colors"
        >
          Kembali ke Kelola Tagihan
        </Link>
      </Card>
    )
  }

  const sisaSetelahBayar = Math.max(0, invoice.sisa - nominalNum)
  const resultingStatus = sisaSetelahBayar === 0 ? 'lunas' : 'sebagian'
  const periodeLabel = formatPeriodeFull(invoice.periode)
  const selectorOptions = openInvoices.some((o) => o.id === invoice.id)
    ? openInvoices
    : [invoice, ...openInvoices]

  return (
    <div className="flex flex-col w-full pb-28 lg:pb-24">
      {/* Top Context Header & Breadcrumbs */}
      <div className="p-5 sm:p-6 bg-surface rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.05)] mb-6">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-1 text-muted text-xs leading-[18px] mb-2 flex-wrap"
        >
          <span>Properti</span>
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="max-w-[240px] truncate">{propertyName}</span>
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          <Link to="/tagihan" className="hover:text-primary-600 transition-colors">
            Kelola Tagihan
          </Link>
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="font-semibold text-primary-600">
            Catat Pembayaran Baru
          </span>
        </nav>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-primary-100 flex items-center justify-center text-primary-600 shrink-0">
                <Wallet className="w-[22px] h-[22px]" aria-hidden="true" />
              </div>
              <h1 className="text-[22px] leading-[30px] font-bold text-ink">
                Catat Pembayaran Baru
              </h1>
            </div>
            <p className="text-sm leading-[22px] text-muted mt-1 max-w-3xl">
              Catat transaksi penerimaan sewa kamar secara tunai, transfer bank,
              atau dompet digital untuk memperbarui status tagihan dan mengirim
              kuitansi dapat dikirim lewat WhatsApp setelah pembayaran dicatat.
            </p>
          </div>

          <Button
            type="button"
            variant="secondary"
            onClick={handleBack}
            icon={<ArrowLeft className="w-[18px] h-[18px]" aria-hidden="true" />}
            className="bg-surface-container-low border-0 text-ink hover:bg-surface-container hover:text-primary-600 shadow-sm self-start md:self-auto px-4 rounded-xl"
          >
            Kembali ke Kelola Tagihan
          </Button>
        </div>
      </div>

      {/* Main Two-Column Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Form Sections */}
        <form
          id="payment-form"
          onSubmit={handleSubmit}
          noValidate
          className="lg:col-span-7 flex flex-col gap-6"
        >
          {isAlreadyPaid && (
            <div
              role="status"
              className="p-4 rounded-xl bg-status-paid-bg text-status-paid border border-status-paid/30 text-sm font-semibold flex items-center gap-2"
            >
              <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>Tagihan ini sudah lunas</span>
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-status-late-bg border border-status-late/30 text-status-late text-xs font-medium"
            >
              {submitError}
            </div>
          )}

          {/* Section 1: Pilih Tagihan & Penyewa */}
          <Card
            padding="none"
            className="p-6 border-0 rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.06)]"
          >
            <div className="flex items-center justify-between mb-4 gap-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-primary-50 text-primary-700 text-[11px] leading-4 font-semibold flex items-center justify-center">
                  1
                </span>
                <h2 className="text-lg leading-[26px] font-semibold text-ink">
                  Pilih Tagihan &amp; Penyewa
                </h2>
              </div>
              <span className="text-[11px] leading-4 font-medium text-muted flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-secondary" />
                {openInvoices.length} Tagihan Terbuka
              </span>
            </div>

            <div className="mb-4">
              <Select
                id="invoice-select"
                label="Cari Berdasarkan Nama, No. Kamar, atau ID Tagihan"
                prefix={
                  <UserSearch
                    className="w-5 h-5 text-primary-600"
                    aria-hidden="true"
                  />
                }
                value={invoice.id}
                onChange={(e) => handleInvoiceSwitch(e.target.value)}
                required
              >
                {selectorOptions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.tenantNama} — Kamar {item.kamarNomor} (
                    {formatPeriodeFull(item.periode)}) •{' '}
                    {item.status === 'lunas'
                      ? 'Lunas'
                      : `Sisa ${formatRupiah(item.sisa)}`}
                  </option>
                ))}
              </Select>
            </div>

            {/* Highlight Card: Tagihan Terpilih */}
            <div className="bg-surface-container-low rounded-xl p-4">
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-primary-100 text-primary-700 font-bold text-base flex items-center justify-center shrink-0">
                    {getInitials(invoice.tenantNama)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm leading-[22px] font-semibold text-ink">
                        {invoice.tenantNama}
                      </span>
                      <span className="text-[11px] leading-4 px-2 py-0.5 rounded bg-surface text-muted shadow-sm">
                        Kamar {invoice.kamarNomor}
                      </span>
                    </div>
                    <div className="text-xs leading-[18px] text-muted mt-0.5">
                      Lantai {invoice.lantai || 1} •{' '}
                      {invoice.kamarTipe || 'Standard'} • {periodeLabel}
                    </div>
                  </div>
                </div>
                <StatusBadge status={invoice.status} />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 bg-surface/70 rounded-lg p-3 [&>div]:min-w-0">
                <div>
                  <span className="block text-[11px] leading-4 text-muted">
                    Nomor Tagihan
                  </span>
                  <span
                    className="whitespace-nowrap block truncate text-sm leading-[22px] font-semibold text-primary-700"
                    title={invoice.id}
                  >
                    {formatInvoiceNumber(invoice.id)}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] leading-4 text-muted">
                    Jatuh Tempo
                  </span>
                  <span className="text-sm leading-[22px] font-semibold text-ink">
                    {formatDate(invoice.jatuhTempo)}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] leading-4 text-muted">
                    Total Tagihan
                  </span>
                  <span className="text-sm leading-[22px] font-semibold text-ink tabular-nums">
                    {formatRupiah(invoice.jumlah)}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] leading-4 text-muted">
                    Sudah Dibayar
                  </span>
                  <span className="text-sm leading-[22px] font-semibold text-status-paid tabular-nums">
                    {formatRupiah(invoice.terbayar)}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] leading-4 text-muted">
                    Sisa Tagihan
                  </span>
                  <span
                    className={`text-sm leading-[22px] font-semibold tabular-nums ${
                      invoice.sisa > 0 ? 'text-status-late' : 'text-status-paid'
                    }`}
                  >
                    {formatRupiah(invoice.sisa)}
                  </span>
                </div>
                <div>
                  <span className="block text-[11px] leading-4 text-muted">
                    Periode
                  </span>
                  <span className="text-sm leading-[22px] font-semibold text-ink">
                    {periodeLabel}
                  </span>
                </div>
              </div>
            </div>
          </Card>

          {/* Section 2: Rincian Pembayaran yang Diterima */}
          <Card
            padding="none"
            className="p-6 border-0 rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.06)]"
          >
            <div className="flex items-center gap-2 mb-5">
              <span className="w-6 h-6 rounded-full bg-primary-50 text-primary-700 text-[11px] leading-4 font-semibold flex items-center justify-center">
                2
              </span>
              <h2 className="text-lg leading-[26px] font-semibold text-ink">
                Rincian Pembayaran yang Diterima
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-5">
              <Input
                ref={tanggalRef}
                id="tanggal-bayar-input"
                type="date"
                label="Tanggal Pembayaran Diterima"
                max={todayIso}
                value={tanggal}
                onChange={(e) => {
                  setTanggal(e.target.value)
                  if (errors.tanggal) setErrors((p) => ({ ...p, tanggal: '' }))
                }}
                prefix={<Calendar className="w-5 h-5" aria-hidden="true" />}
                error={errors.tanggal}
                helperText="Waktu pencatatan disesuaikan hari ini"
                required
              />

              <div>
                <Input
                  ref={nominalRef}
                  id="nominal-input"
                  type="text"
                  inputMode="numeric"
                  label="Nominal Pembayaran Diterima"
                  prefix="Rp"
                  placeholder="1.200.000"
                  value={formatThousands(nominalNum)}
                  onChange={(e) => {
                    const parsed = parseDigits(e.target.value)
                    setNominalNum(parsed)
                    if (errors.nominal) {
                      setErrors((p) => ({ ...p, nominal: '' }))
                    }
                  }}
                  error={errors.nominal}
                  required
                />

                {invoice.sisa > 0 && (
                  <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        setNominalNum(invoice.sisa)
                        if (errors.nominal) {
                          setErrors((p) => ({ ...p, nominal: '' }))
                        }
                      }}
                      className="min-h-[44px] lg:min-h-0 px-2.5 py-1 rounded-full bg-primary-50 hover:bg-primary-100 text-primary-700 text-[11px] leading-4 font-semibold transition-colors cursor-pointer"
                    >
                      Bayar Penuh: {formatRupiah(invoice.sisa)}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const half = Math.max(
                          1,
                          Math.floor(invoice.sisa / 2)
                        )
                        setNominalNum(half)
                        if (errors.nominal) {
                          setErrors((p) => ({ ...p, nominal: '' }))
                        }
                      }}
                      className="min-h-[44px] lg:min-h-0 px-2.5 py-1 rounded-full bg-surface-container-high hover:bg-surface-container text-muted text-[11px] leading-4 font-medium transition-colors cursor-pointer"
                    >
                      Bayar Sebagian
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Metode Pembayaran Cards */}
            <div className="mb-5">
              <span className="block text-sm leading-[22px] font-semibold text-ink mb-2">
                Metode Pembayaran
              </span>
              <div
                className="grid grid-cols-1 sm:grid-cols-3 gap-3"
                role="radiogroup"
                aria-label="Metode Pembayaran"
              >
                {paymentMethods.map((opt, idx) => {
                  const selected = metode === opt.value
                  return (
                    <label
                      key={opt.value}
                      className={`min-h-[44px] cursor-pointer p-3 rounded-xl shadow-sm flex items-start gap-2.5 transition-all ${
                        selected
                          ? 'bg-primary-50 ring-1 ring-primary-600'
                          : 'bg-surface-container-low hover:bg-surface-container'
                      }`}
                    >
                      <input
                        ref={idx === 0 ? metodeRef : undefined}
                        type="radio"
                        name="payment_method"
                        value={opt.value}
                        checked={selected}
                        onChange={() => {
                          setMetode(opt.value)
                          if (errors.metode) {
                            setErrors((p) => ({ ...p, metode: '' }))
                          }
                        }}
                        className="mt-1 accent-primary-600"
                      />
                      <span className="flex flex-col min-w-0">
                        <span className="flex items-center gap-1 flex-wrap">
                          <span className="text-sm leading-[22px] font-semibold text-ink">
                            {opt.label}
                          </span>
                          {opt.badge && (
                            <span
                              className={`text-[10px] leading-4 font-semibold px-1.5 rounded ${opt.badgeClass}`}
                            >
                              {opt.badge}
                            </span>
                          )}
                        </span>
                        <span className="text-xs leading-[18px] text-muted">
                          {opt.line1}
                        </span>
                        <span
                          className={`text-[11px] leading-4 ${
                            opt.line2Class || 'text-muted'
                          }`}
                        >
                          {opt.line2}
                        </span>
                      </span>
                    </label>
                  )
                })}
              </div>
              {errors.metode && (
                <p className="text-xs text-status-late font-medium mt-1">
                  {errors.metode}
                </p>
              )}
            </div>

            {/* Reference & Proof Upload */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                id="referensi-input"
                type="text"
                label="Nomor Referensi Transaksi"
                placeholder="Contoh: TRF-BCA-98102391"
                prefix={<Hash className="w-[18px] h-[18px]" aria-hidden="true" />}
                value={referensi}
                onChange={(e) => setReferensi(e.target.value)}
                helperText="Diperlukan untuk rekonsiliasi mutasi rekening"
              />

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="bukti-bayar-input"
                  className="text-sm font-medium text-ink"
                >
                  Unggah Bukti Transfer / Nota (Opsional)
                </label>

                <input
                  ref={fileInputRef}
                  id="bukti-bayar-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={handleFileChange}
                  aria-invalid={errors.bukti ? 'true' : 'false'}
                  aria-describedby={
                    errors.bukti ? 'bukti-bayar-error' : 'bukti-bayar-helper'
                  }
                  className="sr-only"
                />

                <div className="h-11 px-3 bg-surface-container-low rounded-control border border-line flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Paperclip
                      className="w-[18px] h-[18px] text-primary-600 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="text-xs text-ink truncate">
                      {buktiFile
                        ? `${buktiFile.name} (${Math.round(buktiFile.size / 1024)} KB)`
                        : 'Belum ada file dipilih'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[44px] lg:min-h-0 px-2 text-xs font-semibold text-primary-600 hover:text-primary-700 whitespace-nowrap cursor-pointer"
                  >
                    {buktiFile ? 'Ganti' : 'Pilih File'}
                  </button>
                </div>

                {buktiPreviewUrl && (
                  <img
                    src={buktiPreviewUrl}
                    alt={`Pratinjau ${buktiFile?.name}`}
                    className="h-16 w-24 object-cover rounded-lg border border-line mt-1"
                  />
                )}

                {errors.bukti ? (
                  <p
                    id="bukti-bayar-error"
                    className="text-xs text-status-late font-medium"
                  >
                    {errors.bukti}
                  </p>
                ) : (
                  <p id="bukti-bayar-helper" className="text-xs text-muted">
                    Mendukung format JPG, PNG, atau PDF maks 2 MB
                  </p>
                )}
              </div>
            </div>
          </Card>

          {/* Section 3: Opsi Notifikasi & Kuitansi Digital */}
          <Card
            padding="none"
            className="p-6 border-0 rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.06)]"
          >
            <div className="flex items-center gap-2 mb-5">
              <span className="w-6 h-6 rounded-full bg-primary-50 text-primary-700 text-[11px] leading-4 font-semibold flex items-center justify-center">
                3
              </span>
              <h2 className="text-lg leading-[26px] font-semibold text-ink">
                Opsi Notifikasi &amp; Kuitansi Digital
              </h2>
            </div>

            <div className="p-4 rounded-xl bg-surface-container-low mb-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-status-paid-bg flex items-center justify-center text-secondary shrink-0">
                    <MessageSquare className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-sm leading-[22px] font-semibold text-ink">
                      Kirim Kuitansi ke WhatsApp Penyewa
                    </h3>
                    <p className="text-xs leading-[18px] text-muted">
                      Kuitansi sah ber-QR verifikasi langsung terkirim via bot
                      CeKost
                    </p>
                  </div>
                </div>

                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={sendWaReceipt}
                    onChange={(e) => setSendWaReceipt(e.target.checked)}
                    aria-label="Kirim kuitansi ke WhatsApp penyewa"
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-surface-container-high rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-surface after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600" />
                </label>
              </div>

              {sendWaReceipt && (
                <div className="mt-3 pt-3 border-t border-line/60">
                  <Input
                    id="wa-recipient-input"
                    label="Nomor WhatsApp Penerima"
                    prefix={
                      <Phone
                        className="w-[18px] h-[18px] text-secondary"
                        aria-hidden="true"
                      />
                    }
                    value={waRecipient}
                    onChange={(e) => setWaRecipient(e.target.value)}
                  />
                </div>
              )}
            </div>

            <Textarea
              id="catatan-kuitansi-input"
              label="Catatan Tambahan untuk Kuitansi (Memo Pengelola)"
              rows={3}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Tuliskan catatan khusus untuk penyewa jika ada..."
              helperText="Catatan ini akan dicetak di bagian bawah lembar kuitansi resmi."
            />
          </Card>

          {/* Mobile / <1024px Inline Actions */}
          <div className="flex flex-col gap-2 lg:hidden">
            <Button
              type="submit"
              variant="primary"
              fullWidth
              loading={submitting}
              disabled={submitting || isAlreadyPaid}
              icon={<ReceiptText className="w-5 h-5" aria-hidden="true" />}
            >
              Konfirmasi &amp; Simpan Pembayaran
            </Button>
            <Button
              type="button"
              variant="secondary"
              fullWidth
              onClick={handleBack}
            >
              Batal
            </Button>
          </div>
        </form>

        {/* RIGHT COLUMN: Live Receipt Preview & Financial Impact */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 flex flex-col gap-5">
          <Card
            padding="none"
            className="p-5 border-0 rounded-2xl shadow-[0_4px_20px_rgba(0,0,0,0.06)] relative overflow-hidden"
          >
            <div className="absolute top-0 left-0 right-0 h-2 bg-primary-600" />

            <div className="flex items-start justify-between mt-2 mb-4 gap-2">
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-lg leading-[26px] font-bold text-primary-600">
                    CeKost
                  </span>
                  <span className="text-[11px] leading-4 px-2 py-0.5 rounded-full bg-primary-100 text-primary-700">
                    Digital Receipt
                  </span>
                </div>
                <p className="text-xs leading-[18px] text-muted mt-0.5 break-words">
                  {propertyName}
                  {propertyAddress ? ` • ${propertyAddress}` : ''}
                </p>
              </div>

              <div className="flex flex-col items-end gap-1">
                <StatusBadge status={resultingStatus} />
                <span className="text-[11px] leading-4 text-muted">
                  {formatDate(tanggal)}
                </span>
              </div>
            </div>

            {/* Metadata Block */}
            <div className="bg-surface-container-low rounded-xl p-3 mb-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-muted shrink-0">Tagihan Terkait</span>
                <span className="whitespace-nowrap font-semibold text-primary-700 text-right" title={invoice.id}>
                  {formatInvoiceNumber(invoice.id)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted">Sisa Setelah Pembayaran</span>
                <span
                  className={`font-bold tabular-nums ${
                    sisaSetelahBayar === 0
                      ? 'text-status-paid'
                      : 'text-status-partial'
                  }`}
                >
                  {formatRupiah(sisaSetelahBayar)}
                </span>
              </div>
            </div>

            {/* Line Items */}
            <div className="space-y-3 mb-5 text-xs leading-[18px]">
              <div className="flex justify-between items-start gap-2">
                <span className="text-muted">Telah Diterima Dari</span>
                <div className="text-right">
                  <span className="font-semibold text-ink block">
                    {invoice.tenantNama}
                  </span>
                  <span className="text-[11px] text-muted">
                    Kamar {invoice.kamarNomor} • Lt. {invoice.lantai || 1}{' '}
                    {invoice.kamarTipe || ''}
                  </span>
                </div>
              </div>

              <div className="flex justify-between items-start gap-2">
                <span className="text-muted">Untuk Pembayaran</span>
                <div className="text-right">
                  <span className="font-semibold text-ink block">
                    Sewa Kamar Periode {periodeLabel}
                  </span>
                  <span className="text-[11px] text-muted">
                    Tagihan {formatRupiah(invoice.jumlah)} • Sudah bayar{' '}
                    {formatRupiah(invoice.terbayar)}
                  </span>
                </div>
              </div>

              <div className="flex justify-between items-start gap-2">
                <span className="text-muted">Metode Pembayaran</span>
                <div className="text-right">
                  <span className="font-semibold text-ink block">
                    {METHOD_LABEL[metode] || metode}
                  </span>
                  {referensi && (
                    <span className="text-[11px] text-muted font-mono">
                      Ref: {referensi}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex justify-between items-start gap-2">
                <span className="text-muted">Penerima Sah</span>
                <div className="text-right">
                  <span className="font-semibold text-ink block break-words">
                    {ownerName}
                  </span>
                  <span className="text-[11px] text-muted break-words">
                    Pemilik {propertyName}
                  </span>
                </div>
              </div>
            </div>

            {/* Amount Highlight Box */}
            <div className="bg-primary-50 rounded-xl p-4 text-center mb-4">
              <span className="text-[11px] leading-4 text-primary-700 tracking-wider uppercase block">
                Jumlah Uang Diterima
              </span>
              <span className="text-[28px] leading-[36px] font-bold text-primary-700 block my-1 tabular-nums">
                {formatRupiah(nominalNum)}
              </span>
              <span className="text-xs leading-[18px] text-primary-600 font-semibold block">
                Status setelah simpan:{' '}
                {resultingStatus === 'lunas' ? 'Lunas' : 'Sebagian'} (Sisa{' '}
                {formatRupiah(sisaSetelahBayar)})
              </span>
            </div>

            {/* WhatsApp Preview */}
            <div className="rounded-xl bg-status-paid-bg/60 p-3 mb-3 shadow-sm">
              <div className="flex items-center gap-1.5 text-secondary mb-1">
                <QrCode className="w-4 h-4" aria-hidden="true" />
                <span className="text-[11px] leading-4 font-semibold">
                  Pratinjau Pesan WhatsApp Otomatis:
                </span>
              </div>
              <p className="text-[11px] leading-relaxed text-ink">
                Halo {invoice.tenantNama}, pembayaran sewa kamar {propertyName}
                (Kamar {invoice.kamarNomor}) sebesar{' '}
                {formatRupiah(nominalNum)} untuk periode {periodeLabel} telah
                kami terima ({resultingStatus === 'lunas' ? 'Lunas' : 'Sebagian'}
                ). Terima kasih!
              </p>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2 text-muted text-[11px] leading-4">
              <div className="flex items-center gap-1 shrink-0">
                <ShieldCheck className="w-[18px] h-[18px]" aria-hidden="true" />
                <span>Dokumen digital CeKost System</span>
              </div>
              <span className="whitespace-nowrap font-mono truncate max-w-[45%] text-right" title={invoice.id}>
                {formatInvoiceNumber(invoice.id)}
              </span>
            </div>
          </Card>

          {/* Financial Impact Card */}
          <Card
            padding="none"
            className="p-5 border-0 rounded-xl shadow-[0_1px_3px_rgba(15,23,42,0.06)]"
          >
            <h3 className="text-sm leading-[22px] font-semibold text-ink mb-3 flex items-center gap-1.5">
              <TrendingUp
                className="w-[18px] h-[18px] text-primary-600"
                aria-hidden="true"
              />
              Dampak Terhadap Rekapitulasi Bulan Ini
            </h3>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-surface-container-low rounded-xl p-3">
                <span className="text-[11px] leading-4 text-muted block">
                  Sisa Tagihan Ini
                </span>
                <span className="text-sm leading-[22px] font-bold text-ink tabular-nums mt-1 block">
                  {formatRupiah(sisaSetelahBayar)}
                </span>
                <span className="text-[11px] leading-4 font-semibold text-secondary mt-0.5 inline-block">
                  {resultingStatus === 'lunas' ? 'Lunas penuh' : 'Cicilan / Sebagian'}
                </span>
              </div>

              <div className="bg-surface-container-low rounded-xl p-3">
                <span className="text-[11px] leading-4 text-muted block">
                  Pembayaran Masuk
                </span>
                <span className="text-sm leading-[22px] font-bold text-primary-600 tabular-nums mt-1 block">
                  {formatRupiah(nominalNum)}
                </span>
                <span className="text-[11px] leading-4 font-semibold text-primary-600 mt-0.5 inline-block">
                  {METHOD_LABEL[metode] || metode}
                </span>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Desktop Sticky Bottom Action Bar */}
      <aside
        aria-label="Aksi Simpan Pembayaran"
        className="hidden lg:block fixed bottom-0 left-64 right-0 bg-surface/95 backdrop-blur-md shadow-[0_-4px_16px_rgba(0,0,0,0.06)] z-30"
      >
        <div className="max-w-7xl mx-auto px-8 min-h-20 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-muted text-[11px] leading-4">
            <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
            <span>
              {draftNotice || 'Draf hanya tersimpan bila Anda menekan Simpan sebagai Draf.'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={handleBack}
              className="border-0 text-muted hover:text-ink hover:bg-surface-container shadow-none px-4 rounded-xl"
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                try {
                  localStorage.setItem(
                    `cekost_payment_draft_${invoice.id}`,
                    JSON.stringify({ tanggal, nominalNum, metode, referensi, catatan, waRecipient })
                  )
                  setDraftNotice('Draf tersimpan di perangkat ini.')
                } catch {
                  setDraftNotice('Draf gagal disimpan di perangkat ini.')
                }
              }}
              className="border-0 bg-surface-container-low hover:bg-surface-container text-ink shadow-sm px-4 rounded-xl whitespace-nowrap shrink-0"
            >
              Simpan sebagai Draf
            </Button>
            <Button
              type="submit"
              form="payment-form"
              variant="primary"
              loading={submitting}
              disabled={submitting || isAlreadyPaid}
              icon={<ReceiptText className="w-5 h-5" aria-hidden="true" />}
              className="px-6 rounded-xl shadow-md whitespace-nowrap shrink-0"
            >
              Konfirmasi &amp; Simpan Pembayaran
            </Button>
          </div>
        </div>
      </aside>
    </div>
  )
}
