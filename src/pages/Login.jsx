import { useEffect, useState } from 'react'
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  IdCard,
  Info,
  KeyRound,
  Mail,
  Phone,
  ScanLine,
  Smartphone,
  Users,
  User,
  Wallet,
} from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { forgotPassword, login as apiLogin, resendOtp, resetPassword } from '../api/auth'
import { USE_DUMMY } from '../api/mode'
import cekostLogo from '../assets/cekost-logo-transparent.png'
import Button from '../components/Button'
import Card from '../components/Card'
import Input from '../components/Input'
import { useAuth } from '../context/auth-context'

export default function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const auth = useAuth()

  // Tab peran hanya visual: tidak memengaruhi payload atau alur autentikasi API
  const [activeRole, setActiveRole] = useState('owner')
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [propertyName, setPropertyName] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [isRegistering, setIsRegistering] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [infoNotice, setInfoNotice] = useState('')
  const [otpEmail, setOtpEmail] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [resendIn, setResendIn] = useState(0)
  const [otpMode, setOtpMode] = useState('verify')
  const [newPassword, setNewPassword] = useState('')

  useEffect(() => {
    if (resendIn <= 0) return undefined
    const timer = setTimeout(() => setResendIn((value) => value - 1), 1000)
    return () => clearTimeout(timer)
  }, [resendIn])

  const handleForgotPassword = async () => {
    setErrorMessage('')
    setInfoNotice('')
    const targetEmail = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(targetEmail)) {
      setErrorMessage('Isi email akunmu dulu, lalu klik Lupa Kata Sandi.')
      return
    }
    setLoading(true)
    try {
      const result = await forgotPassword(targetEmail)
      setOtpMode('reset')
      setOtpEmail(targetEmail)
      setOtpCode('')
      setResendIn(60)
      setInfoNotice(result?.message || 'Kode OTP reset kata sandi telah dikirim ke email kamu.')
    } catch (err) {
      setErrorMessage(err?.response?.data?.message || err?.message || 'Gagal mengirim kode OTP.')
    } finally {
      setLoading(false)
    }
  }

  const handleResendOtp = async () => {
    setErrorMessage('')
    try {
      const result = otpMode === 'reset' ? await forgotPassword(otpEmail) : await resendOtp(otpEmail)
      setInfoNotice(result?.message || 'Kode OTP baru telah dikirim.')
      setResendIn(60)
    } catch (err) {
      setErrorMessage(err?.response?.data?.message || err?.message || 'Gagal mengirim ulang kode OTP.')
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setErrorMessage('')
    setInfoNotice('')

    if (isRegistering && password !== confirmPassword) {
      setErrorMessage('Konfirmasi kata sandi belum sama.')
      return
    }

    setLoading(true)

    try {
      if (otpEmail && otpMode === 'reset') {
        const result = await resetPassword(otpEmail, otpCode.trim(), newPassword)
        setOtpEmail('')
        setOtpCode('')
        setNewPassword('')
        setPassword('')
        setInfoNotice(result?.message || 'Kata sandi berhasil diganti. Silakan masuk.')
        return
      } else if (otpEmail) {
        await auth.verifyOtp(otpEmail, otpCode.trim())
      } else if (isRegistering) {
        const result = await auth.register({
          nama: fullName.trim(),
          namaKos: propertyName.trim(),
          email: email.trim(),
          telepon: phone.trim(),
          password,
          role: 'owner',
        })
        if (result?.needsOtp) {
          setOtpEmail(result.email)
          setResendIn(60)
          setInfoNotice(
            result.mailWarning
              ? 'Akun dibuat, tetapi email OTP belum terkirim. Periksa konfigurasi SMTP server, lalu kirim ulang kode.'
              : `Kode OTP 6 digit telah dikirim ke ${result.email}. Berlaku 10 menit.`
          )
          return
        }
      } else if (typeof auth?.login === 'function') {
        await auth.login(email, password, activeRole, rememberMe)
      } else {
        const result = await apiLogin({ email, password, role: activeRole })
        if (result?.token) {
          localStorage.setItem('cekost_token', result.token)
        }
      }

      const targetDestination =
        location.state?.from?.pathname || location.state?.from || '/'
      navigate(targetDestination, { replace: true })
    } catch (err) {
      if (err?.response?.data?.data?.needsOtp) {
        setOtpEmail(err.response.data.data.email)
        setInfoNotice('Email belum terverifikasi. Masukkan kode OTP dari email kamu, atau kirim ulang kode.')
        return
      }
      setErrorMessage(
        err?.message ||
          'Email atau kata sandi salah. Periksa kembali dan coba lagi.'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="h-dvh overflow-hidden bg-app-bg font-sans text-sm leading-[22px] text-ink flex flex-col justify-between selection:bg-primary-100 selection:text-primary-700">
      <main className="w-full flex-1 min-h-0 flex flex-col items-center justify-center p-2.5 sm:p-3 md:p-4">
        <div className="flex flex-col w-full max-w-6xl mx-auto h-full min-h-0">
          <Card
            padding="none"
            className="w-full shadow-xl border-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden h-full min-h-0"
          >
            {/* Sisi Kiri: Branding & Showcase Fitur SaaS CeKost (Desktop >= 1024px) */}
            <div className="hidden lg:flex lg:col-span-5 bg-primary-600 text-on-primary p-6 flex-col justify-between relative overflow-hidden">
              <div
                className="absolute -right-20 -bottom-20 w-80 h-80 bg-primary-700/40 rounded-full blur-3xl pointer-events-none"
                aria-hidden="true"
              />
              <div
                className="absolute -left-16 top-10 w-60 h-60 bg-primary-500/30 rounded-full blur-2xl pointer-events-none"
                aria-hidden="true"
              />

              {/* Top Header Brand & Badge */}
              <div className="relative z-10 space-y-2.5">
                <div className="inline-flex items-center gap-2 px-3 py-1 bg-surface/15 backdrop-blur-md rounded-full text-on-primary">
                  <span className="w-2 h-2 rounded-full bg-secondary-fixed animate-pulse" />
                  <span className="text-[11px] leading-4 font-semibold tracking-wide uppercase">
                    Sistem Manajemen Properti Kos Modern
                  </span>
                </div>

                <div>
                  <h2 className="text-[24px] leading-[30px] font-bold text-on-primary tracking-tight">
                    Otomatisasi Kos,
                    <br />
                    Bebas Ribet Tagihan.
                  </h2>
                  <p className="mt-2 text-sm leading-[22px] text-primary-100/90">
                    Platform terpadu untuk pemilik properti mengontrol okupansi
                    dan penghuni memantau kuitansi pembayaran secara real-time.
                  </p>
                </div>
              </div>

              {/* Highlights Key Features */}
              <div className="relative z-10 mt-3 flex flex-1 flex-col gap-1.5 min-h-0">
                <div className="flex flex-1 items-center gap-2.5 p-2 rounded-xl min-h-0 bg-surface/10 backdrop-blur-sm transition-all hover:bg-surface/15">
                  <div className="w-8 h-8 rounded-lg bg-surface/20 flex items-center justify-center shrink-0">
                    <Smartphone
                      className="w-[22px] h-[22px] text-on-primary"
                      aria-hidden="true"
                    />
                  </div>
                  <div>
                    <h4 className="text-sm leading-[22px] font-semibold text-on-primary">
                      Notifikasi Tagihan WhatsApp
                    </h4>
                    <p className="text-xs leading-[18px] text-primary-100/80">
                      Kirim tautan pembayaran otomatis tanpa perlu menyalin pesan
                      manual satu per satu.
                    </p>
                  </div>
                </div>

                <div className="flex flex-1 items-center gap-2.5 p-2 rounded-xl min-h-0 bg-surface/10 backdrop-blur-sm transition-all hover:bg-surface/15">
                  <div className="w-8 h-8 rounded-lg bg-surface/20 flex items-center justify-center shrink-0">
                    <Wallet
                      className="w-[22px] h-[22px] text-on-primary"
                      aria-hidden="true"
                    />
                  </div>
                  <div>
                    <h4 className="text-sm leading-[22px] font-semibold text-on-primary">
                      Rekap Okupansi &amp; Finansial
                    </h4>
                    <p className="text-xs leading-[18px] text-primary-100/80">
                      Laporan pemasukan transparan, kalkulasi sewa parsial, dan
                      data kamar kosong instan.
                    </p>
                  </div>
                </div>

                <div className="flex flex-1 items-center gap-2.5 p-2 rounded-xl min-h-0 bg-surface/10 backdrop-blur-sm transition-all hover:bg-surface/15">
                  <div className="w-8 h-8 rounded-lg bg-surface/20 flex items-center justify-center shrink-0">
                    <BadgeCheck
                      className="w-[22px] h-[22px] text-on-primary"
                      aria-hidden="true"
                    />
                  </div>
                  <div>
                    <h4 className="text-sm leading-[22px] font-semibold text-on-primary">
                      Kuitansi Digital Sah
                    </h4>
                    <p className="text-xs leading-[18px] text-primary-100/80">
                      Penghuni menerima bukti pembayaran resmi ber-QR Code untuk
                      arsip langsung.
                    </p>
                  </div>
                </div>
                <div className="flex flex-1 items-center gap-2.5 p-2 rounded-xl min-h-0 bg-surface/10 backdrop-blur-sm transition-all hover:bg-surface/15">
                  <div className="w-8 h-8 rounded-lg bg-surface/20 flex items-center justify-center shrink-0">
                    <ScanLine
                      className="w-[22px] h-[22px] text-on-primary"
                      aria-hidden="true"
                    />
                  </div>
                  <div>
                    <h4 className="text-sm leading-[22px] font-semibold text-on-primary">
                      Verifikasi Bukti Otomatis
                    </h4>
                    <p className="text-xs leading-[18px] text-primary-100/80">
                      Bukti transfer penghuni terbaca sistem dan tinggal
                      disetujui pemilik dalam sekali klik.
                    </p>
                  </div>
                </div>

                <div className="flex flex-1 items-center gap-2.5 p-2 rounded-xl min-h-0 bg-surface/10 backdrop-blur-sm transition-all hover:bg-surface/15">
                  <div className="w-8 h-8 rounded-lg bg-surface/20 flex items-center justify-center shrink-0">
                    <Users
                      className="w-[22px] h-[22px] text-on-primary"
                      aria-hidden="true"
                    />
                  </div>
                  <div>
                    <h4 className="text-sm leading-[22px] font-semibold text-on-primary">
                      Portal Penghuni Mandiri
                    </h4>
                    <p className="text-xs leading-[18px] text-primary-100/80">
                      Penghuni melihat tagihan, mengunggah bukti bayar, dan
                      mengunduh kuitansi dari akunnya sendiri.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Sisi Kanan: Formulir Autentikasi Terpadu */}
            <div className="col-span-1 lg:col-span-7 p-4 sm:p-6 md:p-7 flex flex-col justify-center bg-surface overflow-y-auto min-h-0">
              <div className="max-w-md w-full mx-auto">
                {/* Header Logo & Identity */}
                <div className="flex items-center justify-center gap-3 mb-2 sm:mb-5 [@media(max-height:700px)]:hidden">
                  <div className="flex items-center gap-3">
                    <img
                      src={cekostLogo}
                      alt="CeKost Logo"
                      className="h-10 w-10 object-contain rounded-lg shrink-0"
                    />
                    <div>
                      <span className="text-[22px] leading-[30px] text-primary-600 tracking-tight font-bold block">
                        CeKost
                      </span>
                      <span className="text-[11px] leading-4 font-medium text-muted mt-1 block">
                        Sistem Otomasi Tagihan &amp; Kamar
                      </span>
                    </div>
                  </div>
                </div>

                {/* Greeting & Subtext */}
                <div className="mb-2.5 sm:mb-5">
                  <h1 className="text-[22px] leading-[30px] text-ink font-bold">
                    {isRegistering ? 'Buat Akun Pemilik' : 'Selamat Datang di CeKost'}
                  </h1>
                  <p className="text-sm leading-[22px] text-muted mt-1">
                    {isRegistering
                      ? 'Mulai kelola properti kos Anda dengan lebih praktis.'
                      : 'Kelola kos lebih tertata, sewa hunian lebih nyaman.'}
                  </p>
                </div>

                {/* Role Switcher Tabs (Visual Only) */}
                {!isRegistering && <div
                  className="bg-surface-container-low p-1.5 rounded-xl mb-3 sm:mb-5 flex items-center gap-1.5"
                  role="tablist"
                  aria-label="Pilih peran tampilan masuk"
                >
                  <button
                    type="button"
                    role="tab"
                    id="tab-owner"
                    aria-selected={activeRole === 'owner'}
                    onClick={() => {
                      setActiveRole('owner')
                      setErrorMessage('')
                      setInfoNotice('')
                    }}
                    className={`flex-1 min-h-[44px] py-2.5 px-3 rounded-lg text-sm leading-[22px] font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                      activeRole === 'owner'
                        ? 'text-on-primary bg-primary-600 shadow-sm'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    <Building2 className="w-[18px] h-[18px]" aria-hidden="true" />
                    <span>Pemilik Kos</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    id="tab-tenant"
                    aria-selected={activeRole === 'tenant'}
                    onClick={() => {
                      setActiveRole('tenant')
                      setErrorMessage('')
                      setInfoNotice('')
                    }}
                    className={`flex-1 min-h-[44px] py-2.5 px-3 rounded-lg text-sm leading-[22px] font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                      activeRole === 'tenant'
                        ? 'text-on-primary bg-primary-600 shadow-sm'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    <User className="w-[18px] h-[18px]" aria-hidden="true" />
                    <span>Penghuni Kos</span>
                  </button>
                </div>}

                {/* Context Role Banner */}
                {!isRegistering && <div
                  id="role-context-banner"
                  className={`mb-3 sm:mb-4 p-2.5 sm:p-3 rounded-lg flex items-center gap-2 text-xs leading-[18px] ${
                    activeRole === 'owner'
                      ? 'bg-primary-50 text-primary-700'
                      : 'bg-status-paid-bg text-secondary'
                  }`}
                >
                  <Info className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                  <span>
                    {activeRole === 'owner'
                      ? 'Mode Pemilik: Kelola kamar, monitor arus kas, dan kirim tagihan sewa.'
                      : 'Mode Penghuni: Cek tagihan berjalan, rincian kamar, dan unduh kuitansi resmi.'}
                  </span>
                </div>}

                {/* Form Input Fields */}
                {otpEmail ? (
                <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
                  <div>
                    <label htmlFor="otp-input" className="block text-sm font-semibold text-ink mb-1.5">
                      Kode OTP dari Email
                    </label>
                    <input
                      id="otp-input"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="------"
                      className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-center text-2xl font-bold tracking-[0.5em] text-ink outline-none focus:border-primary-500"
                    />
                    <p className="mt-2 text-xs text-muted">
                      Dikirim ke {otpEmail}. Periksa juga folder Spam/Promosi.
                    </p>
                  </div>
                  {otpMode === 'reset' && (
                    <div>
                      <label htmlFor="new-password-input" className="block text-sm font-semibold text-ink mb-1.5">
                        Kata Sandi Baru
                      </label>
                      <input
                        id="new-password-input"
                        type="password"
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimal 8 karakter"
                        className="w-full rounded-xl border border-line bg-surface px-4 py-3 text-ink outline-none focus:border-primary-500"
                      />
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={loading || otpCode.length !== 6 || (otpMode === 'reset' && newPassword.length < 8)}
                    className="w-full rounded-xl bg-primary-600 px-4 py-3 font-semibold text-white disabled:opacity-50"
                  >
                    {loading ? 'Memproses...' : otpMode === 'reset' ? 'Ganti Kata Sandi' : 'Verifikasi & Masuk'}
                  </button>
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={resendIn > 0}
                    className="w-full text-sm font-semibold text-primary-600 disabled:text-muted"
                  >
                    {resendIn > 0 ? `Kirim ulang kode (${resendIn} detik)` : 'Kirim ulang kode OTP'}
                  </button>
                </form>
              ) : (
              <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
                  {errorMessage && (
                    <div
                      role="alert"
                      className="bg-status-late-bg border border-status-late/30 text-status-late rounded-control p-3 text-xs font-medium leading-[18px]"
                    >
                      {errorMessage}
                    </div>
                  )}

                  {infoNotice && (
                    <div
                      role="status"
                      className="bg-primary-50 text-primary-700 rounded-control p-3 text-xs font-medium leading-[18px]"
                    >
                      {infoNotice}
                    </div>
                  )}

                  {isRegistering && (
                    <>
                      <div>
                        <label
                          htmlFor="owner-name-input"
                          className="block text-sm leading-[22px] font-semibold text-ink mb-1.5"
                        >
                          Nama Pemilik
                        </label>
                        <Input
                          id="owner-name-input"
                          type="text"
                          placeholder="Nama lengkap"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          autoComplete="name"
                          prefix={<User className="w-5 h-5 text-muted" aria-hidden="true" />}
                          required
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="owner-property-input"
                          className="block text-sm leading-[22px] font-semibold text-ink mb-1.5"
                        >
                          Nama Kos
                        </label>
                        <Input
                          id="owner-property-input"
                          type="text"
                          placeholder="Contoh: Kos Melati Asri"
                          value={propertyName}
                          onChange={(e) => setPropertyName(e.target.value)}
                          autoComplete="organization"
                          maxLength={80}
                          prefix={<Building2 className="w-5 h-5 text-muted" aria-hidden="true" />}
                          required
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="owner-email-input"
                          className="block text-sm leading-[22px] font-semibold text-ink mb-1.5"
                        >
                          Email
                        </label>
                        <Input
                          id="owner-email-input"
                          type="email"
                          placeholder="nama@email.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          autoComplete="email"
                          prefix={<Mail className="w-5 h-5 text-muted" aria-hidden="true" />}
                          required
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="owner-phone-input"
                          className="block text-sm leading-[22px] font-semibold text-ink mb-1.5"
                        >
                          Nomor WhatsApp
                        </label>
                        <Input
                          id="owner-phone-input"
                          type="tel"
                          placeholder="08xxxxxxxxxx"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          autoComplete="tel"
                          prefix={<Phone className="w-5 h-5 text-muted" aria-hidden="true" />}
                          required
                        />
                      </div>
                    </>
                  )}

                  <div>
                    <label
                      htmlFor={isRegistering ? 'owner-password-input' : 'identifier-input'}
                      className="block text-sm leading-[22px] font-semibold text-ink mb-1.5"
                    >
                      {isRegistering ? 'Kata Sandi' : 'Email atau No. WhatsApp'}
                    </label>
                    {!isRegistering && (
                      <Input
                        id="identifier-input"
                        type="text"
                        placeholder={
                          activeRole === 'owner'
                            ? 'nama@email.com atau 08123456789'
                            : '0812xxxx (No. HP terdaftar pada kos)'
                        }
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        autoComplete="username"
                        prefix={
                          <IdCard
                            className="w-5 h-5 text-muted"
                            aria-hidden="true"
                          />
                        }
                        required
                      />
                    )}
                    {isRegistering && (
                      <Input
                        id="owner-password-input"
                        type="password"
                        placeholder="Minimal 8 karakter"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="new-password"
                        minLength={8}
                        prefix={<KeyRound className="w-5 h-5 text-muted" aria-hidden="true" />}
                        required
                      />
                    )}
                  </div>

                  {!isRegistering && <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="password-input"
                        className="text-sm leading-[22px] font-semibold text-ink"
                      >
                        Kata Sandi
                      </label>
                      <button
                        type="button"
                        onClick={handleForgotPassword}
                        className="min-h-[44px] lg:min-h-0 inline-flex items-center text-xs leading-[18px] text-primary-600 hover:text-primary-700 font-medium hover:underline cursor-pointer"
                      >
                        Lupa Kata Sandi?
                      </button>
                    </div>
                    <Input
                      id="password-input"
                      type="password"
                      placeholder="Masukkan kata sandi akun"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      prefix={
                        <KeyRound
                          className="w-5 h-5 text-muted"
                          aria-hidden="true"
                        />
                      }
                      autoComplete="current-password"
                      required
                    />
                  </div>}

                  {isRegistering && (
                    <div>
                      <label
                        htmlFor="owner-confirm-password-input"
                        className="block text-sm leading-[22px] font-semibold text-ink mb-1.5"
                      >
                        Konfirmasi Kata Sandi
                      </label>
                      <Input
                        id="owner-confirm-password-input"
                        type="password"
                        placeholder="Ulangi kata sandi"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        autoComplete="new-password"
                        minLength={8}
                        prefix={<KeyRound className="w-5 h-5 text-muted" aria-hidden="true" />}
                        required
                      />
                    </div>
                  )}

                  {/* Remember me & Session info */}
                  {!isRegistering && <div className="flex items-center justify-between pt-1">
                    <label className="min-h-[44px] lg:min-h-0 flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="w-4 h-4 rounded text-primary-600 focus:ring-primary-500 accent-primary-600 cursor-pointer"
                      />
                      <span className="text-xs leading-[18px] text-muted">
                        Ingat saya di perangkat ini
                      </span>
                    </label>
                    <span className="text-[11px] leading-4 font-medium text-disabled">
                      Tetap masuk sampai Anda keluar
                    </span>
                  </div>}

                  {/* Submit Button */}
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    fullWidth
                    loading={loading}
                    icon={<ArrowRight className="w-[18px] h-[18px]" />}
                    className="shadow-md shadow-primary-600/20"
                  >
                    {isRegistering ? 'Daftar Akun Pemilik' : 'Masuk ke Akun'}
                  </Button>

                  {!isRegistering && activeRole === 'owner' && (
                    <p className="text-center text-sm leading-[22px] text-muted pt-1">
                      Belum punya akun pemilik?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setIsRegistering(true)
                          setErrorMessage('')
                          setInfoNotice('')
                        }}
                        className="font-semibold text-primary-600 hover:text-primary-700 hover:underline cursor-pointer"
                      >
                        Daftar di sini
                      </button>
                    </p>
                  )}

                  {isRegistering && (
                    <p className="text-center text-sm leading-[22px] text-muted pt-1">
                      Sudah punya akun?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setIsRegistering(false)
                          setErrorMessage('')
                          setInfoNotice('')
                        }}
                        className="font-semibold text-primary-600 hover:text-primary-700 hover:underline cursor-pointer"
                      >
                        Masuk ke akun
                      </button>
                    </p>
                  )}
                  {USE_DUMMY && !isRegistering && (
                    <p className="rounded-xl bg-primary-50 px-4 py-3 text-center text-xs leading-5 text-primary-700">
                      Mode demo: <strong>owner@cekost.test</strong> (pemilik) atau{' '}
                      <strong>tenant@cekost.test</strong> (penghuni), kata sandi{' '}
                      <strong>password123</strong>.
                    </p>
                  )}
                </form>
              )}
              </div>

              {/* Card Footer Links */}
              <div className="max-w-md w-full mx-auto mt-5 pt-4 text-center">
                <div className="flex items-center justify-center gap-3 text-[11px] leading-4 font-medium text-disabled">
                  <button
                    type="button"
                    onClick={() =>
                      setInfoNotice(
                        'Syarat & Ketentuan CeKost tersedia melalui pengelola properti kos Anda.'
                      )
                    }
                    className="min-h-[44px] lg:min-h-0 inline-flex items-center hover:text-muted cursor-pointer"
                  >
                    Syarat &amp; Ketentuan
                  </button>
                  <span aria-hidden="true">•</span>
                  <button
                    type="button"
                    onClick={() =>
                      setInfoNotice(
                        'Bantuan WhatsApp tersedia melalui kontak resmi pengelola kos Anda.'
                      )
                    }
                    className="min-h-[44px] lg:min-h-0 inline-flex items-center hover:text-muted cursor-pointer"
                  >
                    Bantuan WhatsApp
                  </button>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </main>

      <footer className="w-full py-2 text-center shrink-0">
        <p className="text-xs leading-[18px] text-muted">
          &copy; {new Date().getFullYear()} CeKost. Kelola kos &amp; tagihan lebih praktis.
        </p>
      </footer>
    </div>
  )
}
