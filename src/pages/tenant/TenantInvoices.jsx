import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BedDouble,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Droplets,
  HelpCircle,
  Info,
  Landmark,
  Lock,
  MessageSquare,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Wallet,
  Wifi,
} from 'lucide-react';
import Button from '../../components/Button';
import Card from '../../components/Card';
import FilterChip from '../../components/FilterChip';
import SearchBar from '../../components/SearchBar';
import Select from '../../components/Select';
import StatusBadge from '../../components/StatusBadge';
import TenantInvoiceTable from '../../components/TenantInvoiceTable';
import { getMyInvoices, getMyPayments } from '../../api/invoices';
import { getMyTenant } from '../../api/tenants';
import { useAuth } from '../../context/AuthContext';
import { formatDate, formatMonthYear, formatRupiah } from '../../utils/format';

function getCurrentPeriodKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function getPaymentStatusSummary(invoice) {
  if (!invoice) {
    return {
      title: 'Belum Ada Tagihan',
      toneClass: 'text-muted',
      iconBgClass: 'bg-surface-container-low text-muted',
      description: 'Belum ada tagihan aktif yang perlu dibayarkan saat ini.',
    };
  }
  if (invoice.status === 'lunas') {
    return {
      title: 'Sudah Lunas',
      toneClass: 'text-status-paid',
      iconBgClass: 'bg-status-paid-bg text-status-paid',
      description:
        'Tagihan periode ini sudah terverifikasi lunas. Kuitansi digital tersedia di tabel bawah.',
    };
  }
  if (invoice.status === 'sebagian') {
    return {
      title: 'Dibayar Sebagian',
      toneClass: 'text-status-partial',
      iconBgClass: 'bg-status-partial-bg text-status-partial',
      description: `Sisa tagihan ${formatRupiah(invoice.sisa)} dapat diselesaikan via Transfer BCA atau QRIS.`,
    };
  }
  if (invoice.status === 'telat') {
    return {
      title: 'Terlambat Dibayar',
      toneClass: 'text-status-late',
      iconBgClass: 'bg-status-late-bg text-status-late',
      description:
        'Segera selesaikan via Transfer BCA atau QRIS untuk menghindari denda keterlambatan operasional.',
    };
  }
  return {
    title: 'Belum Dibayar',
    toneClass: 'text-status-late',
    iconBgClass: 'bg-status-late-bg text-status-late',
    description:
      'Silakan selesaikan via Transfer BCA atau QRIS sebelum tanggal jatuh tempo.',
  };
}

function TenantInvoicesSkeleton() {
  return (
    <div
      className="space-y-5"
      role="status"
      aria-label="Memuat daftar tagihan penghuni"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <div className="h-3.5 w-40 rounded bg-surface-container-low animate-pulse" />
          <div className="h-8 w-48 rounded bg-line animate-pulse" />
          <div className="h-4 w-80 rounded bg-surface-container-low animate-pulse" />
        </div>
        <div className="flex gap-2">
          <div className="h-11 w-36 rounded-control bg-surface animate-pulse" />
          <div className="h-11 w-40 rounded-control bg-line animate-pulse" />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {[1, 2, 3].map((idx) => (
          <Card key={idx} className="h-44 animate-pulse">
            <div className="h-4 w-32 rounded bg-line" />
            <div className="mt-4 h-8 w-40 rounded bg-line" />
            <div className="mt-4 h-10 w-full rounded-control bg-surface-container-low" />
          </Card>
        ))}
      </div>

      <Card className="h-80 animate-pulse">
        <div className="h-5 w-64 rounded bg-line" />
        <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 h-56 rounded-control bg-surface-container-low" />
          <div className="lg:col-span-6 h-56 rounded-control bg-surface-container-low" />
        </div>
      </Card>

      <Card className="h-64 animate-pulse">
        <div className="h-5 w-56 rounded bg-line" />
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

export default function TenantInvoices() {
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tenant, setTenant] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [payments, setPayments] = useState([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'paid' | 'unpaid'
  const [periodFilter, setPeriodFilter] = useState('2026');
  const [copiedRekening, setCopiedRekening] = useState(false);

  const loadData = useCallback(async () => {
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
          'Gagal memuat data tagihan Anda.'
      );
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeInvoice = useMemo(() => {
    if (!invoices.length) return null;
    const currentPeriod = getCurrentPeriodKey();
    return (
      invoices.find((inv) => inv.periode === currentPeriod) ||
      invoices.find((inv) => inv.status !== 'lunas') ||
      invoices[0] ||
      null
    );
  }, [invoices]);

  const periodOptions = useMemo(() => {
    const uniquePeriods = Array.from(
      new Set(invoices.map((inv) => inv.periode).filter(Boolean))
    ).sort((a, b) => b.localeCompare(a));
    return uniquePeriods;
  }, [invoices]);

  const counts = useMemo(() => {
    const periodScoped = invoices.filter((inv) =>
      periodFilter === 'all' ? true : String(inv.periode).startsWith(periodFilter)
    );
    const lunas = periodScoped.filter((inv) => inv.status === 'lunas').length;
    const unpaid = periodScoped.filter((inv) => inv.status !== 'lunas').length;
    return {
      all: periodScoped.length,
      lunas,
      unpaid,
    };
  }, [invoices, periodFilter]);

  const filteredInvoices = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (
        periodFilter !== 'all' &&
        !String(inv.periode).startsWith(periodFilter)
      ) {
        return false;
      }

      if (statusFilter === 'paid' && inv.status !== 'lunas') return false;
      if (statusFilter === 'unpaid' && inv.status === 'lunas') return false;

      if (q) {
        const periodLabel = formatMonthYear(`${inv.periode}-01`).toLowerCase();
        const matchId = String(inv.id || '').toLowerCase().includes(q);
        const matchPeriod = periodLabel.includes(q);
        const matchIso = String(inv.periode || '').toLowerCase().includes(q);
        if (!matchId && !matchPeriod && !matchIso) return false;
      }

      return true;
    });
  }, [invoices, periodFilter, statusFilter, search]);

  const paymentsByInvoice = useMemo(() => {
    const map = {};
    for (const pay of payments) {
      if (!map[pay.invoiceId]) map[pay.invoiceId] = [];
      map[pay.invoiceId].push(pay);
    }
    return map;
  }, [payments]);

  const roomNumber = tenant?.kamarNomor || activeInvoice?.kamarNomor || '02';
  const roomType = tenant?.kamarTipe || activeInvoice?.kamarTipe || 'Tunggal AC';
  const floorNumber = tenant?.lantai || activeInvoice?.lantai || 1;
  const tenantFirstName = (user?.name || tenant?.nama || 'Penghuni')
    .trim()
    .split(/\s+/)[0];

  function handleScrollToPaymentBox() {
    const el = document.getElementById('payment-action-box');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }

  function handleCopyRekening() {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText('1370019283911').catch(() => {});
    }
    setCopiedRekening(true);
    setTimeout(() => setCopiedRekening(false), 2200);
  }

  function handleDownloadRecap() {
    // TODO: implementasi unduh rekap tagihan PDF
  }

  function handleConfirmViaWa() {
    // TODO: hubungkan tombol Konfirmasi via WA ke tautan WhatsApp pemilik
  }

  function handleDownloadReceipt() {
    // TODO: implementasi unduh kuitansi pembayaran PDF
  }

  function handleReportDiscrepancy() {
    // TODO: hubungkan tombol Laporkan ke Pak Bambang untuk sanggahan tagihan
  }

  if (loading) {
    return <TenantInvoicesSkeleton />;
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
          <Button variant="primary" onClick={loadData}>
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Coba Lagi</span>
          </Button>
        </div>
      </Card>
    );
  }

  const activePeriodLabel = activeInvoice
    ? formatMonthYear(`${activeInvoice.periode}-01`)
    : formatMonthYear(`${getCurrentPeriodKey()}-01`);

  const paymentStatusInfo = getPaymentStatusSummary(activeInvoice);
  const netRemaining = activeInvoice
    ? activeInvoice.sisa > 0
      ? activeInvoice.sisa
      : activeInvoice.jumlah
    : 0;

  return (
    <div className="space-y-5">
      {/* Section 1: Breadcrumb & Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1 text-xs text-muted"
          >
            <span>Portal Penghuni</span>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="font-semibold text-ink">Tagihan Saya</span>
          </nav>
          <h1 className="text-[28px] leading-[36px] font-bold tracking-tight text-ink">
            Tagihan Saya
          </h1>
          <p className="text-sm text-muted max-w-2xl">
            Pantau tagihan sewa berjalan, cara pembayaran resmi, serta arsip
            kuitansi digital sah.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto shrink-0">
          <Button variant="secondary" onClick={handleDownloadRecap}>
            <Download className="h-4 w-4 text-muted" aria-hidden="true" />
            <span>Unduh Rekap PDF</span>
          </Button>
          <button
            type="button"
            onClick={handleConfirmViaWa}
            className="min-h-[44px] px-4 rounded-control bg-status-paid hover:bg-status-paid/90 text-on-primary text-sm font-semibold inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
          >
            <MessageSquare className="h-4 w-4" aria-hidden="true" />
            <span>Konfirmasi via WA</span>
          </button>
        </div>
      </div>

      {/* Section 2: 3 Top Financial Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {/* Card 1: Tagihan Berjalan */}
        <Card className="p-5 flex flex-col justify-between gap-4 relative overflow-hidden">
          {activeInvoice ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-muted block">
                    Tagihan Berjalan
                  </span>
                  <span className="text-lg font-bold text-ink">
                    {activePeriodLabel}
                  </span>
                </div>
                <StatusBadge status={activeInvoice.status} />
              </div>

              <div>
                <div className="text-[28px] leading-[36px] font-bold text-ink tabular-nums tracking-tight">
                  {formatRupiah(activeInvoice.jumlah)}
                </div>
                {activeInvoice.sisa > 0 && activeInvoice.terbayar > 0 && (
                  <p className="text-xs font-semibold text-status-partial mt-0.5 tabular-nums">
                    Sisa tagihan: {formatRupiah(activeInvoice.sisa)}
                  </p>
                )}
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                  <CalendarClock
                    className={`h-3.5 w-3.5 shrink-0 ${
                      activeInvoice.status === 'telat'
                        ? 'text-status-late'
                        : 'text-muted'
                    }`}
                    aria-hidden="true"
                  />
                  <span>
                    Jatuh tempo:{' '}
                    <strong className="font-semibold text-ink">
                      {formatDate(activeInvoice.jatuhTempo)}
                    </strong>
                  </span>
                  <span className="text-line">&bull;</span>
                  <span className="font-mono text-[11px]">
                    {activeInvoice.id}
                  </span>
                </div>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center text-center py-4">
              <p className="text-sm font-semibold text-ink">
                Belum ada tagihan
              </p>
              <p className="mt-1 text-xs text-muted">
                Tidak ada tagihan aktif untuk saat ini.
              </p>
            </div>
          )}
        </Card>

        {/* Card 2: Status Pembayaran */}
        <Card className="p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted block">
                Status Pembayaran
              </span>
              <span
                className={`text-lg font-bold inline-flex items-center gap-1.5 mt-0.5 ${paymentStatusInfo.toneClass}`}
              >
                <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{paymentStatusInfo.title}</span>
              </span>
            </div>
            <div
              className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${paymentStatusInfo.iconBgClass}`}
            >
              {activeInvoice?.status === 'lunas' ? (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-4 w-4" aria-hidden="true" />
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs text-muted leading-relaxed">
              {paymentStatusInfo.description}
            </p>
            {activeInvoice && activeInvoice.status !== 'lunas' && (
              <Button
                variant="primary"
                fullWidth
                onClick={handleScrollToPaymentBox}
              >
                <Wallet className="h-4 w-4" aria-hidden="true" />
                <span>Bayar Sekarang</span>
              </Button>
            )}
          </div>
        </Card>

        {/* Card 3: Uang Jaminan / Deposit */}
        <Card className="p-5 flex flex-col justify-between gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted block">
                Uang Jaminan / Deposit
              </span>
              <span className="text-lg font-bold text-ink">
                Kamar {roomNumber}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary-50 text-primary-600 shrink-0">
              <Lock className="h-3 w-3" aria-hidden="true" />
              <span>Aman Tersimpan</span>
            </span>
          </div>

          <div>
            <div className="text-[28px] leading-[36px] font-bold text-ink tabular-nums tracking-tight">
              {formatRupiah(tenant?.deposit ?? 500000)}
            </div>
            <p className="text-xs text-muted mt-1 leading-relaxed">
              Status jaminan aktif. Dana dapat dikembalikan penuh saat masa sewa
              kos berakhir sesuai inventaris.
            </p>
          </div>
        </Card>
      </div>

      {/* Section 3: Rincian Tagihan & Kanal Pembayaran Aktif */}
      <Card
        id="payment-action-box"
        padding="none"
        className="overflow-hidden flex flex-col"
      >
        <div className="px-5 py-3.5 bg-surface-container-low flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                activeInvoice?.status === 'lunas'
                  ? 'bg-status-paid'
                  : activeInvoice?.status === 'sebagian'
                    ? 'bg-status-partial'
                    : 'bg-status-late'
              }`}
            />
            <span className="text-base font-bold text-ink">
              Rincian Tagihan &amp; Kanal Pembayaran Aktif
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-muted">ID Transaksi:</span>
            <span className="px-2 py-0.5 bg-surface rounded font-mono font-semibold text-ink">
              {activeInvoice?.id || '-'}
            </span>
          </div>
        </div>

        <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Kiri: Rincian Komponen Layanan Sewa */}
          <div className="lg:col-span-6 flex flex-col justify-between gap-5">
            {activeInvoice ? (
              <>
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span className="font-semibold uppercase tracking-wider">
                      Komponen Layanan Sewa
                    </span>
                    <span>Bulan: {activePeriodLabel}</span>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between p-3 rounded-lg bg-surface-container-low/60 gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <BedDouble
                          className="h-4 w-4 text-primary-600 shrink-0"
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-ink truncate">
                            Sewa Kamar {roomNumber} ({roomType})
                          </p>
                          <p className="text-[11px] text-muted">
                            Periode sewa {activePeriodLabel}
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-semibold text-ink tabular-nums whitespace-nowrap">
                        {formatRupiah(activeInvoice.jumlah)}
                      </span>
                    </div>

                    {[
                      {
                        Icon: Droplets,
                        iconClass: 'text-status-paid',
                        title: 'Fasilitas Listrik & Air Bersih',
                        desc: 'Pemakaian wajar tanpa alat pemanas tambahan',
                      },
                      {
                        Icon: Wifi,
                        iconClass: 'text-primary-600',
                        title: 'Internet Wi-Fi 50 Mbps',
                        desc: `Akses tanpa batas SSID KosMelatiAsri_Lt${floorNumber}`,
                      },
                      {
                        Icon: Sparkles,
                        iconClass: 'text-muted',
                        title: 'Iuran Sampah & Kebersihan Koridor',
                        desc: 'Pemeliharaan area publik harian',
                      },
                    ].map(({ Icon, iconClass, title, desc }) => (
                      <div
                        key={title}
                        className="flex items-center justify-between p-3 rounded-lg bg-surface gap-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`h-4 w-4 shrink-0 ${iconClass}`}
                            aria-hidden="true"
                          />
                          <div className="min-w-0">
                            <p className="text-sm text-ink truncate">{title}</p>
                            <p className="text-[11px] text-muted truncate">
                              {desc}
                            </p>
                          </div>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-status-paid-bg text-status-paid shrink-0">
                          Termasuk
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="p-4 rounded-control bg-surface-container-low flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-semibold uppercase text-muted block">
                        {activeInvoice.sisa > 0 && activeInvoice.terbayar > 0
                          ? `Sisa Tagihan (Sudah bayar ${formatRupiah(activeInvoice.terbayar)})`
                          : 'Total Bersih Tagihan'}
                      </span>
                      <span className="text-[11px] text-muted">
                        Tepat nominal saat pembayaran
                      </span>
                    </div>
                    <span className="text-[28px] leading-[36px] font-bold text-primary-600 tabular-nums">
                      {formatRupiah(netRemaining)}
                    </span>
                  </div>
                </div>

                <div className="rounded-control bg-status-partial-bg/50 p-3.5 flex gap-2.5 items-start">
                  <Info
                    className="h-5 w-5 text-status-partial shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="space-y-0.5">
                    <span className="text-xs font-semibold text-status-partial">
                      Catatan Pemilik (Pak Bambang):
                    </span>
                    <p className="text-xs text-ink leading-relaxed">
                      &ldquo;Mohon transfer sebelum tanggal jatuh tempo{' '}
                      {formatDate(activeInvoice.jatuhTempo, 'long')}. Apabila
                      sudah transfer lewat mobile banking, sertakan catatan
                      &lsquo;Kamar {roomNumber} {tenantFirstName}&rsquo; dan
                      kirim resi ke WA agar status diperbarui.&rdquo;
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center text-center py-12">
                <p className="text-sm font-semibold text-ink">
                  Belum ada tagihan
                </p>
                <p className="mt-1 text-xs text-muted">
                  Rincian komponen sewa akan tampil saat tagihan diterbitkan.
                </p>
              </div>
            )}
          </div>

          {/* Kanan: Kanal Pembayaran Resmi */}
          <div className="lg:col-span-6 flex flex-col gap-3.5 bg-surface-container-low/60 p-4 rounded-control">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-ink">
                <Landmark
                  className="h-4 w-4 text-primary-600"
                  aria-hidden="true"
                />
                <span className="text-sm font-semibold">
                  Pilihan Cara Pembayaran Resmi
                </span>
              </div>
              <span className="text-[11px] text-muted">Pilih salah satu</span>
            </div>

            {/* Transfer BCA */}
            <div className="bg-surface rounded-control p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-lg bg-primary-50 flex items-center justify-center text-[11px] font-bold text-primary-600">
                    BCA
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      Transfer Bank Central Asia
                    </p>
                    <p className="text-[11px] text-muted">
                      a.n Bambang Sutrisno
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary-50 text-primary-600">
                  Manual Cek
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 bg-surface-container-low px-3.5 py-2.5 rounded-lg">
                <span className="text-lg font-bold text-ink font-mono tracking-wider select-all">
                  1370019283911
                </span>
                <button
                  type="button"
                  onClick={handleCopyRekening}
                  className="min-h-[44px] lg:min-h-[34px] px-3 rounded-lg bg-surface text-primary-600 hover:bg-primary-50 text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                >
                  {copiedRekening ? (
                    <>
                      <Check
                        className="h-3.5 w-3.5 text-status-paid"
                        aria-hidden="true"
                      />
                      <span>Tersalin!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Salin No. Rek</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* QRIS CeKost */}
            <div className="bg-surface rounded-control p-4 shadow-xs flex flex-col sm:flex-row items-center gap-4">
              <div className="w-28 h-28 shrink-0 bg-surface rounded-lg p-1.5 border border-line flex items-center justify-center">
                <svg
                  className="w-full h-full text-ink"
                  fill="currentColor"
                  viewBox="0 0 100 100"
                  role="img"
                  aria-label={`Kode QRIS pembayaran kamar ${roomNumber}`}
                >
                  <rect height="30" rx="3" width="30" x="0" y="0" />
                  <rect
                    fill="var(--color-surface)"
                    height="20"
                    rx="2"
                    width="20"
                    x="5"
                    y="5"
                  />
                  <rect height="12" rx="1" width="12" x="9" y="9" />
                  <rect height="30" rx="3" width="30" x="70" y="0" />
                  <rect
                    fill="var(--color-surface)"
                    height="20"
                    rx="2"
                    width="20"
                    x="75"
                    y="5"
                  />
                  <rect height="12" rx="1" width="12" x="79" y="9" />
                  <rect height="30" rx="3" width="30" x="0" y="70" />
                  <rect
                    fill="var(--color-surface)"
                    height="20"
                    rx="2"
                    width="20"
                    x="5"
                    y="75"
                  />
                  <rect height="12" rx="1" width="12" x="9" y="79" />
                  <rect height="6" width="6" x="36" y="6" />
                  <rect height="6" width="8" x="46" y="14" />
                  <rect height="10" width="6" x="58" y="4" />
                  <rect height="6" width="16" x="36" y="24" />
                  <rect height="14" width="6" x="6" y="36" />
                  <rect height="8" width="8" x="18" y="42" />
                  <rect height="6" width="6" x="28" y="38" />
                  <rect height="16" width="8" x="74" y="36" />
                  <rect height="12" width="6" x="88" y="44" />
                  <rect height="8" width="8" x="36" y="74" />
                  <rect height="10" width="10" x="48" y="82" />
                  <rect height="16" width="6" x="64" y="74" />
                  <rect height="6" width="14" x="78" y="74" />
                  <rect height="6" width="16" x="78" y="86" />
                  <rect
                    fill="var(--color-primary-600)"
                    height="24"
                    rx="4"
                    width="24"
                    x="38"
                    y="38"
                  />
                  <text
                    fill="var(--color-on-primary)"
                    fontFamily="sans-serif"
                    fontSize="10"
                    fontWeight="bold"
                    textAnchor="middle"
                    x="50"
                    y="54"
                  >
                    CK
                  </text>
                </svg>
              </div>

              <div className="space-y-1.5 text-center sm:text-left">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                  <span className="text-sm font-semibold text-ink">
                    QRIS CeKost Melati
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-surface-container-high text-[10px] font-bold text-muted">
                    NMID: ID10203049182
                  </span>
                </div>
                <p className="text-[11px] text-muted leading-relaxed">
                  Dapat dipindai dari BCA Mobile, Livin&apos; Mandiri, GoPay,
                  OVO, ShopeePay, DANA &amp; LinkAja.
                </p>
                <div className="inline-flex items-center justify-center sm:justify-start gap-1 text-[11px] font-semibold text-primary-600">
                  <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Bebas biaya admin antar-aplikasi</span>
                </div>
              </div>
            </div>

            {/* Langkah Konfirmasi Cepat */}
            <div className="p-3.5 rounded-control bg-status-paid-bg/55 flex items-start gap-2.5">
              <ShieldCheck
                className="h-5 w-5 text-status-paid shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <p className="text-xs font-semibold text-ink">
                  Langkah Konfirmasi Cepat
                </p>
                <p className="text-xs text-muted mt-0.5 leading-relaxed">
                  Kirim foto bukti mutasi atau tangkapan layar transaksi ke
                  WhatsApp Pengelola. Pak Bambang akan memverifikasi dan sistem
                  otomatis menerbitkan kuitansi digital sah di bawah ini.
                </p>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Section 4: Filter & Search Bar Riwayat */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="w-full lg:w-80">
          <SearchBar
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nomor invoice atau periode..."
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <FilterChip
            label="Semua Tagihan"
            count={counts.all}
            active={statusFilter === 'all'}
            onClick={() => setStatusFilter('all')}
            className="min-h-[44px] lg:min-h-[34px]"
          />
          <FilterChip
            label="Lunas"
            count={counts.lunas}
            active={statusFilter === 'paid'}
            onClick={() => setStatusFilter('paid')}
            className="min-h-[44px] lg:min-h-[34px]"
          />
          <FilterChip
            label="Menunggu Pembayaran"
            count={counts.unpaid}
            active={statusFilter === 'unpaid'}
            onClick={() => setStatusFilter('unpaid')}
            className="min-h-[44px] lg:min-h-[34px]"
          />

          <div className="h-5 w-px bg-line mx-1 hidden sm:block" />

          <Select
            fullWidth={false}
            aria-label="Filter periode tagihan"
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            className="min-w-[148px]"
          >
            <option value="2026">Tahun 2026</option>
            {periodOptions.map((p) => (
              <option key={p} value={p}>
                {formatMonthYear(`${p}-01`)}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Section 5: Riwayat Lengkap Tagihan & Kuitansi Digital */}
      <TenantInvoiceTable
        invoices={filteredInvoices}
        paymentsByInvoice={paymentsByInvoice}
        totalInvoiceCount={invoices.length}
        totalPaymentCount={payments.length}
        onDownloadReceipt={handleDownloadReceipt}
        onScrollToPayment={handleScrollToPaymentBox}
      />

      {/* Section 6: Bantuan Kekeliruan Nominal */}
      <Card className="p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="h-12 w-12 rounded-card bg-primary-50 text-primary-600 flex items-center justify-center shrink-0">
            <HelpCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-base font-bold text-ink">
              Ada kekeliruan nominal atau data tagihan?
            </h3>
            <p className="text-sm text-muted mt-0.5">
              Semua catatan kuitansi diverifikasi langsung oleh pemilik
              properti. Anda dapat menyampaikan sanggahan dengan menyertakan
              bukti mutasi bank.
            </p>
          </div>
        </div>

        <Button
          variant="secondary"
          onClick={handleReportDiscrepancy}
          className="bg-surface-container-high text-primary-700 border-0 shrink-0 w-full md:w-auto"
        >
          <MessageSquare className="h-4 w-4" aria-hidden="true" />
          <span>Laporkan ke Pak Bambang</span>
        </Button>
      </Card>

      {/* Footer Note (tanpa klaim enkripsi/SSL/SHA-256) */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1 py-1 text-[11px] text-muted">
        <span>CeKost Penghuni v2.4 &bull; Portal Tagihan Penghuni</span>
        <span>Kamar {roomNumber} &bull; Kos Melati Asri Yogyakarta</span>
      </div>
    </div>
  );
}
