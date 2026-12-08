import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Bath,
  BedDouble,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Headphones,
  Info,
  Lock,
  MessageSquare,
  MessageSquareCheck,
  ReceiptText,
  RotateCcw,
  Router,
  ScrollText,
  Send,
  ShieldAlert,
  Trash2,
  Utensils,
  Wallet,
  Wifi,
  Wind,
  Wrench,
} from 'lucide-react';
import Button from '../../components/Button';
import Card from '../../components/Card';
import StatusBadge from '../../components/StatusBadge';
import WhatsAppIcon from '../../components/WhatsAppIcon';
import { getMyInvoices, getMyPayments } from '../../api/invoices';
import { getMyTenant } from '../../api/tenants';
import { useAuth } from '../../context/AuthContext';
import { formatDate, formatMonthYear, formatRupiah } from '../../utils/format';

function getCurrentPeriodKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function formatPaymentTimeWib(isoDate) {
  if (!isoDate) return '-';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return formatDate(isoDate, 'long');
  const datePart = formatDate(isoDate, 'long');
  if (String(isoDate).includes('T')) {
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${datePart} • ${hh}:${mm} WIB`;
  }
  return datePart;
}

function getInvoiceHeadlineColor(status) {
  if (status === 'telat') return 'text-status-late';
  if (status === 'sebagian') return 'text-status-partial';
  if (status === 'lunas') return 'text-status-paid';
  return 'text-ink';
}

function TenantHomeSkeleton() {
  return (
    <div
      className="space-y-5"
      role="status"
      aria-label="Memuat beranda penghuni"
    >
      <Card className="h-24 animate-pulse">
        <div className="flex items-center justify-between gap-4">
          <div className="h-7 w-48 rounded-lg bg-line" />
          <div className="flex gap-2">
            <div className="h-11 w-40 rounded-control bg-surface-container-low" />
            <div className="h-11 w-32 rounded-control bg-surface-container-low" />
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[1, 2, 3].map((idx) => (
          <Card key={idx} className="h-56 animate-pulse">
            <div className="h-4 w-28 rounded bg-line" />
            <div className="mt-4 h-8 w-40 rounded bg-line" />
            <div className="mt-3 h-4 w-32 rounded bg-surface-container-low" />
            <div className="mt-8 h-11 w-full rounded-control bg-surface-container-low" />
          </Card>
        ))}
      </div>

      <Card className="h-80 animate-pulse">
        <div className="h-5 w-60 rounded bg-line" />
        <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 h-56 rounded-card bg-surface-container-low" />
          <div className="lg:col-span-7 h-56 rounded-card bg-surface-container-low" />
        </div>
      </Card>

      <Card className="h-64 animate-pulse">
        <div className="h-5 w-52 rounded bg-line" />
        <div className="mt-4 space-y-3">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-12 w-full rounded-control bg-surface-container-low"
            />
          ))}
        </div>
      </Card>
    </div>
  );
}

export default function TenantHome() {
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tenant, setTenant] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [payments, setPayments] = useState([]);

  const [copiedNorek, setCopiedNorek] = useState(false);
  const [copiedWifi, setCopiedWifi] = useState(false);

  const loadTenantHome = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const userId = user?.id || 'u2';
      const [tenantRes, invoicesRes, paymentsRes] = await Promise.all([
        getMyTenant(userId),
        getMyInvoices(userId),
        getMyPayments(userId),
      ]);

      setTenant(tenantRes?.data ?? null);
      setInvoices(invoicesRes?.data ?? []);
      setPayments(paymentsRes?.data ?? []);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          'Gagal memuat data beranda penghuni.'
      );
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadTenantHome();
  }, [loadTenantHome]);

  const currentInvoice = useMemo(() => {
    if (!invoices.length) return null;
    const currentPeriod = getCurrentPeriodKey();
    return (
      invoices.find((inv) => inv.periode === currentPeriod) ||
      invoices.find((inv) => inv.status !== 'lunas') ||
      null
    );
  }, [invoices]);

  const firstName = useMemo(() => {
    const raw = (user?.name || tenant?.nama || 'Penghuni').trim();
    return raw.split(/\s+/)[0] || 'Penghuni';
  }, [user?.name, tenant?.nama]);

  const roomNumber = tenant?.kamarNomor || currentInvoice?.kamarNomor || '02';
  const roomType = tenant?.kamarTipe || currentInvoice?.kamarTipe || 'Tunggal AC';
  const floorNumber = tenant?.lantai || currentInvoice?.lantai || 1;
  const contractStartLabel = formatDate(tenant?.tanggalMasuk || '2026-04-03');
  const contractEndLabel = '31 Des 2026';

  function handleContactOwner() {
    // TODO: hubungkan tombol Hubungi Pemilik Kos ke tautan WhatsApp pemilik
  }

  function handleOpenRules() {
    // TODO: tampilkan modal tata tertib kos (read-only)
  }

  function handleScrollToPaymentMethod() {
    const el = document.getElementById('section-payment-method');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }

  function handleCopyNorek() {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText('1370019283911').catch(() => {});
    }
    setCopiedNorek(true);
    setTimeout(() => setCopiedNorek(false), 2000);
  }

  function handleCopyWifi() {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText('kemangmelati2026').catch(() => {});
    }
    setCopiedWifi(true);
    setTimeout(() => setCopiedWifi(false), 2000);
  }

  function handleSendProof() {
    // TODO: hubungkan tombol Kirim Bukti Bayar ke WhatsApp pemilik kos
  }

  function handleDownloadReceipt() {
    // TODO: implementasi unduh kuitansi pembayaran PDF resmi
  }

  function handleChatManager() {
    // TODO: hubungkan tombol Chat WA pengelola kos
  }

  function handleReportFacilityIssue() {
    // TODO: hubungkan tombol Laporkan Kendala Fasilitas Kamar
  }

  if (loading) {
    return <TenantHomeSkeleton />;
  }

  if (error) {
    return (
      <Card className="p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-status-late-bg text-status-late">
          <AlertCircle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-3 text-base font-bold text-ink">
          Gagal memuat data
        </h2>
        <p className="mt-1 text-sm text-muted max-w-md mx-auto">{error}</p>
        <div className="mt-5">
          <Button variant="primary" onClick={loadTenantHome}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Coba Lagi</span>
          </Button>
        </div>
      </Card>
    );
  }

  const currentPeriodLabel = currentInvoice
    ? formatMonthYear(`${currentInvoice.periode}-01`)
    : formatMonthYear(`${getCurrentPeriodKey()}-01`);

  return (
    <div className="space-y-5">
      {/* Hero Welcome Banner */}
      <Card className="relative overflow-hidden p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-primary-50 blur-2xl"
        />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-[22px] leading-[30px] font-bold tracking-tight text-ink">
              Halo, {firstName} 👋
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto shrink-0">
            <button
              type="button"
              onClick={handleContactOwner}
              className="min-h-[44px] px-4 rounded-control bg-status-paid hover:bg-status-paid/90 text-on-primary text-sm font-semibold inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
            >
              <WhatsAppIcon size={20} />
              <span>Hubungi Pemilik Kos</span>
            </button>

            <Button variant="secondary" onClick={handleOpenRules}>
              <ScrollText className="h-4 w-4 text-primary-600" aria-hidden="true" />
              <span>Tata Tertib Kos</span>
            </Button>
          </div>
        </div>
      </Card>

      {/* 3 Top Bento Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: Unit Hunian */}
        <Card className="flex flex-col justify-between overflow-hidden p-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Unit Hunian
              </span>
              <StatusBadge status={tenant?.status || 'aktif'} />
            </div>

            <div>
              <div className="flex items-baseline gap-2">
                <h2 className="text-[28px] leading-[36px] font-bold text-ink tracking-tight">
                  Kamar {roomNumber}
                </h2>
                <span className="text-xs text-muted">
                  Lt. {floorNumber} &bull; 3x4 m&sup2;
                </span>
              </div>
              <p className="text-sm text-muted mt-0.5">Tipe {roomType}</p>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-surface-container-low text-ink text-xs font-medium">
                <Bath className="h-3.5 w-3.5 text-primary-600" aria-hidden="true" />
                <span>KM Dalam</span>
              </span>
              {roomType.toLowerCase().includes('ac') && (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-surface-container-low text-ink text-xs font-medium">
                  <Wind className="h-3.5 w-3.5 text-primary-600" aria-hidden="true" />
                  <span>AC</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-surface-container-low text-ink text-xs font-medium">
                <BedDouble
                  className="h-3.5 w-3.5 text-primary-600"
                  aria-hidden="true"
                />
                <span>Springbed</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-surface-container-low text-ink text-xs font-medium">
                <Wifi className="h-3.5 w-3.5 text-primary-600" aria-hidden="true" />
                <span>Wi-Fi 50M</span>
              </span>
            </div>
          </div>

          <div className="mt-5 -mx-5 -mb-5 bg-surface-container-low/70 px-5 py-3 flex items-center justify-between gap-2 text-xs text-muted border-t border-line/50">
            <span>Periode Kontrak:</span>
            <span className="font-semibold text-ink tabular-nums">
              {contractStartLabel} - {contractEndLabel}
            </span>
          </div>
        </Card>

        {/* Card 2: Tagihan Bulan Ini */}
        <Card className="flex flex-col justify-between p-5">
          {currentInvoice ? (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                    Tagihan {currentPeriodLabel}
                  </span>
                  <StatusBadge status={currentInvoice.status} />
                </div>

                <div>
                  <div
                    className={`text-[28px] leading-[36px] font-bold tracking-tight tabular-nums ${getInvoiceHeadlineColor(
                      currentInvoice.status
                    )}`}
                  >
                    {formatRupiah(
                      currentInvoice.sisa > 0
                        ? currentInvoice.sisa
                        : currentInvoice.jumlah
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted tabular-nums">
                    Total: {formatRupiah(currentInvoice.jumlah)} &bull; Sisa:{' '}
                    <span className="font-semibold text-ink">
                      {formatRupiah(currentInvoice.sisa)}
                    </span>
                  </p>
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-muted">
                    <Clock
                      className={`h-3.5 w-3.5 shrink-0 ${
                        currentInvoice.status === 'telat'
                          ? 'text-status-late'
                          : 'text-muted'
                      }`}
                      aria-hidden="true"
                    />
                    <span>
                      Jatuh Tempo:{' '}
                      <strong className="font-semibold text-ink">
                        {formatDate(currentInvoice.jatuhTempo, 'long')}
                      </strong>
                    </span>
                  </p>
                </div>
              </div>

              <div className="mt-4 pt-2">
                <Button
                  variant="primary"
                  fullWidth
                  onClick={handleScrollToPaymentMethod}
                >
                  <Wallet className="h-4 w-4" aria-hidden="true" />
                  <span>Bayar / Konfirmasi Sekarang</span>
                </Button>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center text-center h-full py-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-container-low text-muted">
                <ReceiptText className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="mt-3 text-sm font-semibold text-ink">
                Belum ada tagihan
              </p>
              <p className="mt-1 text-xs text-muted">
                Tagihan sewa kamar Anda akan muncul di sini saat diterbitkan.
              </p>
            </div>
          )}
        </Card>

        {/* Card 3: Uang Deposit Tersimpan */}
        <Card className="flex flex-col justify-between p-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                Uang Deposit Tersimpan
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-surface-container-high text-primary-700">
                <Lock className="h-3 w-3" aria-hidden="true" />
                <span>Aman Tersimpan</span>
              </span>
            </div>

            <div>
              <div className="text-[28px] leading-[36px] font-bold text-ink tabular-nums tracking-tight">
                {formatRupiah(tenant?.deposit ?? 500000)}
              </div>
              <p className="text-sm text-muted mt-1">
                Jaminan fasilitas kamar &amp; kunci fisik.
              </p>
            </div>

            <div className="p-2.5 rounded-control bg-surface-container-low text-muted text-xs flex items-start gap-2">
              <Info
                className="h-4 w-4 text-primary-600 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>
                Dapat dikembalikan saat masa sewa berakhir setelah serah terima
                kunci &amp; cek kondisi kamar.
              </span>
            </div>
          </div>

          <div className="pt-3 flex items-center justify-between text-[11px] text-muted">
            <span>Tercatat sejak: {contractStartLabel}</span>
            <span className="text-primary-600 font-semibold">
              Bukti Tersimpan
            </span>
          </div>
        </Card>
      </div>

      {/* Section 1: Rincian Invoice & Metode Transfer */}
      <Card id="section-payment-method" className="p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-primary-600">
              Instruksi Pembayaran
            </span>
            <h2 className="text-lg leading-[26px] font-bold text-ink">
              Rincian Invoice &amp; Metode Transfer
            </h2>
          </div>
          <span className="self-start md:self-auto px-3 py-1 rounded-lg bg-surface-container-low text-xs text-muted">
            No. Invoice:{' '}
            <strong className="font-semibold text-ink">
              {currentInvoice?.id || '-'}
            </strong>
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Kiri: Breakdown Komponen Sewa */}
          <div className="lg:col-span-5 flex flex-col justify-between p-5 rounded-card bg-surface-container-low/70">
            {currentInvoice ? (
              <>
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-ink">
                      Rincian Komponen Sewa
                    </span>
                    <span className="text-xs text-muted">
                      Bulan {currentPeriodLabel}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between py-1 text-sm text-ink">
                      <span>
                        Sewa Kamar {roomNumber} ({roomType})
                      </span>
                      <span className="font-semibold tabular-nums">
                        {formatRupiah(currentInvoice.jumlah)}
                      </span>
                    </div>

                    {[
                      'Listrik & Pemakaian Air',
                      'Internet Wi-Fi Cepat 50 Mbps',
                      'Iuran Kebersihan Lingkungan',
                    ].map((itemLabel) => (
                      <div
                        key={itemLabel}
                        className="flex items-center justify-between py-1 text-xs text-muted gap-2"
                      >
                        <span className="flex items-center gap-1.5">
                          <CheckCircle2
                            className="h-3.5 w-3.5 text-status-paid shrink-0"
                            aria-hidden="true"
                          />
                          <span>{itemLabel}</span>
                        </span>
                        <span className="font-semibold text-[11px] text-status-paid uppercase whitespace-nowrap">
                          Gratis / Termasuk
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-5 rounded-control bg-surface p-3.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-muted">
                    <span>
                      {currentInvoice.sisa > 0 && currentInvoice.terbayar > 0
                        ? `Sudah dibayar: ${formatRupiah(currentInvoice.terbayar)}`
                        : 'Total Tagihan Saat Ini'}
                    </span>
                    <StatusBadge status={currentInvoice.status} />
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-ink">
                      {currentInvoice.sisa > 0 ? 'Sisa Tagihan:' : 'Jumlah Bersih:'}
                    </span>
                    <span className="text-2xl font-bold text-primary-600 tabular-nums">
                      {formatRupiah(
                        currentInvoice.sisa > 0
                          ? currentInvoice.sisa
                          : currentInvoice.jumlah
                      )}
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center text-center py-10">
                <p className="text-sm font-semibold text-ink">
                  Belum ada tagihan
                </p>
                <p className="mt-1 text-xs text-muted">
                  Rincian tagihan akan tampil di sini setelah invoice diterbitkan.
                </p>
              </div>
            )}
          </div>

          {/* Kanan: Rekening & QRIS & Konfirmasi WA */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {/* Rekening Resmi Kos */}
              <div className="p-4 rounded-card bg-surface-container-low flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                      Rekening Resmi Kos
                    </span>
                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-primary-100 text-primary-700">
                      Bank BCA
                    </span>
                  </div>

                  <div className="pt-1">
                    <span className="text-[11px] text-muted">
                      Nomor Rekening:
                    </span>
                    <div className="text-lg font-bold text-ink tracking-wider font-mono select-all">
                      137-00-19283-911
                    </div>
                    <span className="text-xs text-muted">
                      a.n{' '}
                      <strong className="font-semibold text-ink">
                        Bambang Sutrisno
                      </strong>
                    </span>
                  </div>
                </div>

                <div className="mt-4">
                  <Button
                    variant="secondary"
                    size="sm"
                    fullWidth
                    onClick={handleCopyNorek}
                    className="min-h-[44px] lg:min-h-[40px]"
                  >
                    {copiedNorek ? (
                      <>
                        <Check
                          className="h-4 w-4 text-status-paid"
                          aria-hidden="true"
                        />
                        <span>Tersalin</span>
                      </>
                    ) : (
                      <>
                        <Copy
                          className="h-4 w-4 text-primary-600"
                          aria-hidden="true"
                        />
                        <span>Salin Nomor Rekening</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>

              {/* Pembayaran Instan (QRIS) */}
              <div className="p-4 rounded-card bg-surface-container-low flex flex-col items-center text-center justify-between">
                <div className="flex flex-col items-center gap-0.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                    Pembayaran Instan (QRIS)
                  </span>
                  <span className="text-[11px] text-muted">
                    CeKost &bull; Melati Asri {roomNumber}
                  </span>
                </div>

                <div className="p-2 bg-surface rounded-control shadow-sm my-2">
                  <svg
                    className="w-28 h-28 text-ink"
                    fill="currentColor"
                    viewBox="0 0 100 100"
                    role="img"
                    aria-label={`Kode QRIS pembayaran kamar ${roomNumber}`}
                  >
                    <rect height="30" rx="3" width="30" x="0" y="0" />
                    <rect fill="var(--color-surface)" height="20" width="20" x="5" y="5" />
                    <rect height="12" width="12" x="9" y="9" />
                    <rect height="30" rx="3" width="30" x="70" y="0" />
                    <rect fill="var(--color-surface)" height="20" width="20" x="75" y="5" />
                    <rect height="12" width="12" x="79" y="9" />
                    <rect height="30" rx="3" width="30" x="0" y="70" />
                    <rect fill="var(--color-surface)" height="20" width="20" x="5" y="75" />
                    <rect height="12" width="12" x="9" y="79" />
                    <rect height="6" width="6" x="36" y="8" />
                    <rect height="6" width="12" x="46" y="8" />
                    <rect height="6" width="8" x="36" y="18" />
                    <rect height="8" width="8" x="50" y="18" />
                    <rect height="6" width="10" x="8" y="38" />
                    <rect height="6" width="6" x="22" y="38" />
                    <rect height="8" width="8" x="8" y="48" />
                    <rect height="8" width="8" x="20" y="52" />
                    <rect
                      fill="var(--color-primary-600)"
                      height="28"
                      rx="2"
                      width="28"
                      x="36"
                      y="36"
                    />
                    <circle cx="50" cy="50" fill="var(--color-surface)" r="7" />
                    <rect height="6" width="8" x="72" y="38" />
                    <rect height="10" width="8" x="84" y="38" />
                    <rect height="6" width="16" x="72" y="50" />
                    <rect height="6" width="14" x="36" y="72" />
                    <rect height="14" width="8" x="54" y="72" />
                    <rect height="8" width="12" x="36" y="84" />
                    <rect height="8" width="10" x="70" y="70" />
                    <rect height="18" width="8" x="84" y="72" />
                    <rect height="8" width="8" x="72" y="84" />
                  </svg>
                </div>

                <span className="text-[11px] text-muted">
                  Support GoPay, OVO, BCA, Dana, dll
                </span>
              </div>
            </div>

            {copiedNorek && (
              <div
                role="status"
                className="px-3 py-1.5 rounded-control bg-status-paid-bg text-status-paid text-xs font-medium flex items-center justify-center gap-1.5"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Nomor rekening BCA berhasil disalin ke clipboard!</span>
              </div>
            )}

            <div className="p-4 rounded-card bg-status-paid-bg/55 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <MessageSquareCheck
                  className="h-5 w-5 text-status-paid shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-ink">
                    Sudah Melakukan Transfer?
                  </p>
                  <p className="text-xs text-muted mt-0.5">
                    Kirimkan bukti transfer tangkapan layar langsung ke WhatsApp
                    Pak Bambang agar sistem segera memverifikasi kuitansi Anda.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSendProof}
                className="min-h-[44px] px-4 rounded-control bg-status-paid hover:bg-status-paid/90 text-on-primary text-sm font-semibold inline-flex items-center gap-2 shadow-sm shrink-0 transition-colors cursor-pointer w-full md:w-auto justify-center"
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                <span>Kirim Bukti Bayar</span>
              </button>
            </div>
          </div>
        </div>
      </Card>

      {/* Section 2: Riwayat Pembayaran Saya */}
      <Card className="p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
              Arsip Finansial
            </span>
            <h2 className="text-lg leading-[26px] font-bold text-ink">
              Riwayat Pembayaran Saya
            </h2>
          </div>

          <Link
            to="/tagihan"
            className="inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700 min-h-[44px] lg:min-h-0 self-start sm:self-auto"
          >
            <span>Buka Semua Riwayat Tagihan</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="overflow-x-auto -mx-5 px-5 sm:-mx-6 sm:px-6">
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="bg-surface-container-low text-muted text-[11px] font-semibold uppercase tracking-wider">
                <th className="py-3 px-4 rounded-l-control">Bulan / Periode</th>
                <th className="py-3 px-4">Nominal</th>
                <th className="py-3 px-4">Waktu &amp; Metode Bayar</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right rounded-r-control">
                  Kuitansi Resmi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/60">
              {payments.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-8 text-center text-sm text-muted"
                  >
                    Belum ada riwayat pembayaran.
                  </td>
                </tr>
              ) : (
                payments.slice(0, 5).map((payment) => (
                  <tr
                    key={payment.id}
                    className="hover:bg-surface-container-low/50 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex flex-col">
                        <span className="text-sm font-semibold text-ink">
                          {formatMonthYear(`${payment.periode}-01`)}
                        </span>
                        <span className="text-[11px] text-muted">
                          {payment.invoiceId}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-sm font-semibold text-ink tabular-nums">
                      {formatRupiah(payment.jumlah)}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-col">
                        <span className="text-xs text-ink">
                          {formatPaymentTimeWib(payment.tanggal)}
                        </span>
                        <span className="text-[11px] text-muted">
                          {payment.metode}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={payment.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleDownloadReceipt(payment)}
                        className="min-h-[44px] lg:min-h-[34px] px-3 rounded-lg bg-surface border border-line hover:bg-primary-50 text-primary-600 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Unduh PDF</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Section 3: Fasilitas Kos & Kontak Penting */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Kiri: Akses Internet & Jadwal Kos */}
        <Card className="p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Fasilitas Bersama
                </span>
                <h3 className="text-lg leading-[26px] font-bold text-ink">
                  Akses Internet &amp; Jadwal Kos
                </h3>
              </div>
              <div className="h-10 w-10 rounded-control bg-primary-50 flex items-center justify-center text-primary-600 shrink-0">
                <Wifi className="h-5 w-5" aria-hidden="true" />
              </div>
            </div>

            <div className="p-4 rounded-card bg-surface-container-low flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <span className="text-[11px] font-semibold uppercase text-muted">
                  SSID Jaringan Lantai {floorNumber}
                </span>
                <p className="text-sm font-semibold text-ink flex items-center gap-1.5">
                  <Router
                    className="h-4 w-4 text-primary-600"
                    aria-hidden="true"
                  />
                  <span>KosMelatiAsri_Lt{floorNumber}</span>
                </p>
                <div className="flex items-center gap-2 pt-0.5">
                  <span className="text-[11px] text-muted">Password:</span>
                  <code className="px-2 py-0.5 rounded bg-surface text-ink font-mono text-xs font-semibold">
                    kemangmelati2026
                  </code>
                </div>
              </div>

              <Button
                variant="secondary"
                size="sm"
                onClick={handleCopyWifi}
                className="self-start sm:self-auto min-h-[44px] lg:min-h-[36px]"
              >
                {copiedWifi ? (
                  <>
                    <Check
                      className="h-3.5 w-3.5 text-status-paid"
                      aria-hidden="true"
                    />
                    <span>Tersalin</span>
                  </>
                ) : (
                  <>
                    <Copy
                      className="h-3.5 w-3.5 text-primary-600"
                      aria-hidden="true"
                    />
                    <span>Salin Sandi</span>
                  </>
                )}
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="p-3 rounded-control bg-surface-container-low flex items-start gap-2.5">
                <Trash2
                  className="h-4 w-4 text-primary-600 mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-ink">Buang Sampah</p>
                  <p className="text-xs text-muted mt-0.5">
                    Pukul 07:00 WIB di tempat sampah depan gerbang utama.
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-control bg-surface-container-low flex items-start gap-2.5">
                <ShieldAlert
                  className="h-4 w-4 text-status-late mt-0.5 shrink-0"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-ink">
                    Jam Malam Pagar
                  </p>
                  <p className="text-xs text-muted mt-0.5">
                    Pintu gerbang digembok pukul 23:00 WIB demi keamanan.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-muted text-[11px]">
            <Utensils
              className="h-4 w-4 text-primary-600 shrink-0"
              aria-hidden="true"
            />
            <span>
              Dapur umum &amp; dispenser air galon gratis terletak di koridor
              belakang Lantai 1.
            </span>
          </div>
        </Card>

        {/* Kanan: Kontak Pengelola */}
        <Card className="p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Kontak Pengelola
                </span>
                <h3 className="text-lg leading-[26px] font-bold text-ink">
                  Bantuan Darurat &amp; Kendala
                </h3>
              </div>
              <div className="h-10 w-10 rounded-control bg-surface-container-high flex items-center justify-center text-primary-700 shrink-0">
                <Headphones className="h-5 w-5" aria-hidden="true" />
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="p-3 rounded-control bg-surface-container-low flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-full bg-primary-100 flex items-center justify-center text-primary-700 text-sm font-semibold shrink-0">
                    PB
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink truncate">
                      Pak Bambang
                    </p>
                    <p className="text-[11px] text-muted truncate">
                      Pemilik Properti &bull; 0812-3456-7890
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleChatManager}
                  className="min-h-[44px] lg:min-h-[36px] px-3 rounded-lg bg-surface border border-line hover:bg-status-paid-bg/50 text-status-paid text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                >
                  <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Chat WA</span>
                </button>
              </div>

              <div className="p-3 rounded-control bg-surface-container-low flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-full bg-surface-container-high flex items-center justify-center text-muted text-sm font-semibold shrink-0">
                    PY
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink truncate">
                      Pak Yanto
                    </p>
                    <p className="text-[11px] text-muted truncate">
                      Penjaga Kos &amp; Kebersihan &bull; 0813-8899-0011
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleChatManager}
                  className="min-h-[44px] lg:min-h-[36px] px-3 rounded-lg bg-surface border border-line hover:bg-status-paid-bg/50 text-status-paid text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
                >
                  <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Chat WA</span>
                </button>
              </div>
            </div>
          </div>

          <Button
            variant="secondary"
            fullWidth
            onClick={handleReportFacilityIssue}
            className="text-primary-600"
          >
            <Wrench className="h-4 w-4" aria-hidden="true" />
            <span>Laporkan Kendala Fasilitas Kamar</span>
          </Button>
        </Card>
      </div>

      {/* Footer Context Banner */}
      <div className="rounded-control bg-surface-container-low/70 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] text-muted">
        <span>Portal Penghuni CeKost &bull; Versi 2.4 (Read-Only Tenant View)</span>
        <span>Pembaruan data otomatis &bull; Terakhir disinkronkan: Hari ini, 10:45 WIB</span>
      </div>
    </div>
  );
}
