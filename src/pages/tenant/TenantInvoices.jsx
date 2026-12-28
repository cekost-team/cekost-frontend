import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Upload,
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
import {
  getMyInvoices,
  getMyPayments,
  getMyPaymentSubmissions,
  submitPaymentProof,
} from '../../api/invoices';
import { getMyTenant } from '../../api/tenants';
import { getTenantSummary } from '../../api/dashboard';
import { useAuth } from '../../context/auth-context';
import { formatDate, formatInvoiceNumber, formatMonthYear, formatRupiah } from '../../utils/format';
import { openWhatsApp } from '../../utils/whatsapp';
import { printDocument } from '../../utils/printDocument';
import {
  buildWifiSsid,
  facilityName,
  findWifiFacility,
  resolveRoomFacilities,
  resolveRoomUtility,
} from '../../utils/roomFacilities';

function getCurrentPeriodKey() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function getTodayInputValue() {
  const today = new Date();
  const offset = today.getTimezoneOffset() * 60_000;
  return new Date(today.getTime() - offset).toISOString().slice(0, 10);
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
      description: `Sisa tagihan ${formatRupiah(invoice.sisa)} dapat dibayar menggunakan metode pembayaran resmi di bawah ini.`,
    };
  }
  if (invoice.status === 'telat') {
    return {
      title: 'Terlambat Dibayar',
      toneClass: 'text-status-late',
      iconBgClass: 'bg-status-late-bg text-status-late',
      description:
        'Segera selesaikan menggunakan metode pembayaran resmi di bawah ini untuk menghindari keterlambatan.',
    };
  }
  return {
    title: 'Belum Dibayar',
    toneClass: 'text-status-late',
    iconBgClass: 'bg-status-late-bg text-status-late',
    description:
      'Silakan selesaikan menggunakan metode pembayaran resmi di bawah ini sebelum tanggal jatuh tempo.',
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
          <div className="h-4 w-full max-w-80 rounded bg-surface-container-low animate-pulse" />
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
  const [tenantSummary, setTenantSummary] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [payments, setPayments] = useState([]);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'paid' | 'unpaid'
  const [periodFilter, setPeriodFilter] = useState('all');
  const [selectedInvoiceId, setSelectedInvoiceId] = useState('');
  const [copiedRekening, setCopiedRekening] = useState('');
  const [paymentSubmissions, setPaymentSubmissions] = useState([]);
  const [proofFile, setProofFile] = useState(null);
  const [proofSubmitting, setProofSubmitting] = useState(false);
  const [proofError, setProofError] = useState('');
  const [proofSuccess, setProofSuccess] = useState('');
  const [proofValidation, setProofValidation] = useState(null);
  const [proofPreview, setProofPreview] = useState('');
  const proofPreviewUrlRef = useRef('');
  const [proofInputKey, setProofInputKey] = useState(0);
  const [paymentRefreshError, setPaymentRefreshError] = useState('');

  useEffect(() => () => {
    if (proofPreviewUrlRef.current) URL.revokeObjectURL(proofPreviewUrlRef.current);
  }, []);

  function setSelectedProofFile(file) {
    if (proofPreviewUrlRef.current) URL.revokeObjectURL(proofPreviewUrlRef.current);
    proofPreviewUrlRef.current = file ? URL.createObjectURL(file) : '';
    setProofPreview(proofPreviewUrlRef.current);
    setProofFile(file);
  }

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const userId = user?.id;
      const [tenantRes, invoicesRes, paymentsRes, summaryRes, submissionsRes] = await Promise.all([
        getMyTenant(userId),
        getMyInvoices(userId),
        getMyPayments(userId),
        getTenantSummary(),
        getMyPaymentSubmissions(userId),
      ]);
      setTenant(tenantRes?.data ?? null);
      setTenantSummary(summaryRes ?? null);
      setInvoices(invoicesRes?.data ?? []);
      setPayments(paymentsRes?.data ?? []);
      setPaymentSubmissions(submissionsRes?.data ?? []);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          'Gagal memuat data tagihan Anda.'
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    const initialLoad = setTimeout(loadData, 0);
    return () => clearTimeout(initialLoad);
  }, [loadData]);

  const refreshPaymentStatus = useCallback(async () => {
    try {
      const userId = user?.id;
      const [invoicesRes, paymentsRes, submissionsRes] = await Promise.all([
        getMyInvoices(userId),
        getMyPayments(userId),
        getMyPaymentSubmissions(userId),
      ]);
      setInvoices(invoicesRes?.data ?? []);
      setPayments(paymentsRes?.data ?? []);
      setPaymentSubmissions(submissionsRes?.data ?? []);
      setPaymentRefreshError('');
    } catch (refreshError) {
      setPaymentRefreshError(
        refreshError?.message || 'Status pembayaran gagal diperbarui.'
      );
    }
  }, [user]);

  useEffect(() => {
    const interval = setInterval(refreshPaymentStatus, 15000);
    return () => clearInterval(interval);
  }, [refreshPaymentStatus]);

  const activeInvoice = useMemo(() => {
    if (!invoices.length) return null;
    const selected = invoices.find((inv) => String(inv.id) === String(selectedInvoiceId));
    if (selected) return selected;
    // Tunggakan tertua didahulukan supaya tidak tersembunyi di balik
    // tagihan bulan berjalan yang sudah lunas.
    const unpaidOldest = [...invoices]
      .filter((inv) => inv.status !== 'lunas' && (inv.sisa ?? 0) > 0)
      .sort((a, b) => String(a.periode).localeCompare(String(b.periode)))[0];
    if (unpaidOldest) return unpaidOldest;
    const currentPeriod = getCurrentPeriodKey();
    return invoices.find((inv) => inv.periode === currentPeriod) || invoices[0] || null;
  }, [invoices, selectedInvoiceId]);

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

  const activePaymentSubmission = useMemo(
    () =>
      paymentSubmissions.find(
        (submission) => submission.invoiceId === activeInvoice?.id
      ) || null,
    [paymentSubmissions, activeInvoice?.id]
  );

  const roomNumber = tenant?.kamarNomor || activeInvoice?.kamarNomor || '-';
  const roomType = tenant?.kamarTipe || activeInvoice?.kamarTipe || '-';
  const floorNumber = tenant?.lantai || activeInvoice?.lantai || 1;
  const tenantFirstName = (user?.name || tenant?.nama || 'Penghuni')
    .trim()
    .split(/\s+/)[0];

  // Komponen layanan mengikuti pengaturan kamar yang sebenarnya:
  // Wi-Fi hanya tampil bila fasilitas Wi-Fi dicentang di kamar, dan
  // SSID-nya memakai nama kos yang didaftarkan pemilik.
  const roomFacilities = resolveRoomFacilities(tenant, tenantSummary);
  const wifiFacility = findWifiFacility(roomFacilities);
  const roomUtility = resolveRoomUtility(tenant, tenantSummary);
  const wifiSsid = buildWifiSsid(
    tenantSummary?.propertyName || tenant?.namaKos,
    floorNumber
  );
  const serviceComponents = [
    ...(roomUtility === 'include'
      ? [
          {
            Icon: Droplets,
            iconClass: 'text-status-paid',
            title: 'Fasilitas Listrik & Air Bersih',
            desc: 'Pemakaian wajar tanpa alat pemanas tambahan',
            badge: 'Termasuk',
          },
        ]
      : roomUtility === 'iuran'
        ? [
            {
              Icon: Droplets,
              iconClass: 'text-status-paid',
              title: 'Listrik & Air (Iuran Flat)',
              desc: 'Iuran utilitas Rp75.000/bulan sudah masuk total sewa',
              badge: 'Termasuk',
            },
          ]
        : roomUtility === 'token'
          ? [
              {
                Icon: Droplets,
                iconClass: 'text-muted',
                title: 'Listrik Token Mandiri',
                desc: 'Token listrik dibayar sendiri oleh penghuni',
                badge: 'Mandiri',
              },
            ]
          : []),
    ...(wifiFacility
      ? [
          {
            Icon: Wifi,
            iconClass: 'text-primary-600',
            title: /internet/i.test(facilityName(wifiFacility))
              ? facilityName(wifiFacility)
              : `Internet ${facilityName(wifiFacility)}`,
            desc: wifiSsid
              ? `Akses tanpa batas SSID ${wifiSsid}`
              : `Akses internet kos lantai ${floorNumber}`,
            badge: 'Termasuk',
          },
        ]
      : []),
  ];

  function handleScrollToPaymentBox(invoice) {
    if (invoice?.id) setSelectedInvoiceId(String(invoice.id));
    const el = document.getElementById('payment-action-box');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }

  function handleCopyRekening(accountNumber) {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(accountNumber).catch(() => {});
    }
    setCopiedRekening(accountNumber);
    setTimeout(() => setCopiedRekening(''), 2200);
  }

  const ownerPhone = tenantSummary?.ownerPhone || '';
  const ownerName = tenantSummary?.ownerName || 'Pengelola Kos';

  function contactOwner(message) {
    if (!openWhatsApp(ownerPhone, message)) {
      setProofError(
        'Nomor WhatsApp pemilik belum tersedia. Minta pemilik mengisi nomor telepon di profil CeKost.'
      );
    }
  }

  function handleDownloadRecap() {
    const rows = filteredInvoices.map((invoice) => ({
      label: `${formatMonthYear(`${invoice.periode}-01`)} — Kamar ${invoice.kamarNomor || roomNumber}`,
      value: `${formatRupiah(invoice.jumlah)} · terbayar ${formatRupiah(invoice.terbayar)} · sisa ${formatRupiah(invoice.sisa)} · ${invoice.status}`,
    }));
    const ok = printDocument({
      title: 'Rekap Tagihan Sewa Kos',
      subtitle: `${user?.name || tenant?.nama || 'Penghuni'} — Kamar ${roomNumber}`,
      rows: rows.length ? rows : [{ label: 'Tagihan', value: 'Belum ada tagihan pada filter ini' }],
      footer: 'Rekap ini dibuat otomatis oleh CeKost. Pilih "Simpan sebagai PDF" pada dialog cetak.',
    });
    if (!ok) setProofError('Jendela cetak diblokir browser. Izinkan pop-up untuk CeKost lalu coba lagi.');
  }

  function handleConfirmViaWa() {
    contactOwner(
      `Halo ${ownerName}, saya ${user?.name || tenant?.nama || 'penghuni'} Kamar ${roomNumber} ingin mengonfirmasi pembayaran tagihan ${activeInvoice ? formatMonthYear(`${activeInvoice.periode}-01`) : ''}.`
    );
  }

  function handleDownloadReceipt(payment) {
    const ok = printDocument({
      title: 'Kuitansi Pembayaran Sewa Kos',
      subtitle: tenantSummary?.propertyName || 'CeKost',
      rows: [
        { label: 'Nama penghuni', value: user?.name || tenant?.nama || '-' },
        { label: 'Kamar', value: roomNumber },
        { label: 'Periode', value: payment?.periode ? formatMonthYear(`${payment.periode}-01`) : activeInvoice?.periode ? formatMonthYear(`${activeInvoice.periode}-01`) : '-' },
        { label: 'Tanggal bayar', value: payment?.tanggal ? formatDate(payment.tanggal, 'long') : '-' },
        { label: 'Metode', value: payment?.metode || '-' },
        { label: 'Jumlah dibayar', value: formatRupiah(payment?.jumlah ?? payment?.terbayar ?? payment?.nominal ?? 0) },
        { label: 'Status', value: 'Tercatat di CeKost' },
      ],
      footer: 'Kuitansi ini dibuat otomatis oleh CeKost. Pilih "Simpan sebagai PDF" pada dialog cetak.',
    });
    if (!ok) setProofError('Jendela cetak diblokir browser. Izinkan pop-up untuk CeKost lalu coba lagi.');
  }

  function handleReportDiscrepancy() {
    contactOwner(
      `Halo ${ownerName}, saya ${user?.name || tenant?.nama || 'penghuni'} Kamar ${roomNumber}. Saya ingin menanyakan tagihan ${activeInvoice ? formatMonthYear(`${activeInvoice.periode}-01`) : ''} sebesar ${activeInvoice ? formatRupiah(activeInvoice.jumlah) : ''} karena ada yang ingin saya pastikan.`
    );
  }

  async function handleSubmitPaymentProof(event) {
    event.preventDefault();
    setProofError('');
    setProofSuccess('');
    setProofValidation(null);

    if (!activeInvoice || !proofFile) {
      setProofError('Pilih gambar bukti pembayaran terlebih dahulu.');
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(proofFile.type)) {
      setProofError('Bukti harus berupa gambar JPG, PNG, atau WEBP.');
      return;
    }
    if (proofFile.size > 5 * 1024 * 1024) {
      setProofError('Ukuran gambar bukti maksimal 5 MB.');
      return;
    }

    const form = event.currentTarget;
    const formData = new FormData(form);
    const nominal = Number(formData.get('proofAmount'));
    if (!Number.isSafeInteger(nominal) || nominal <= 0 || nominal > activeInvoice.sisa) {
      setProofError(`Nominal harus lebih dari Rp0 dan tidak melebihi sisa ${formatRupiah(activeInvoice.sisa)}.`);
      return;
    }

    setProofSubmitting(true);
    try {
      const response = await submitPaymentProof(activeInvoice.id, {
        nominal,
        tanggalBayar: formData.get('proofDate'),
        metode: formData.get('proofMethod'),
        proofFile,
      });
      setProofValidation(response?.data || null);
      setProofSuccess('Bukti terkirim. Pemeriksaan OCR hanya pemeriksaan awal; pemilik tetap harus mencocokkan dana masuk.');
      setSelectedProofFile(null);
      setProofInputKey((key) => key + 1);
      await refreshPaymentStatus();
    } catch (err) {
      setProofError(err?.message || 'Bukti pembayaran gagal dikirim.');
    } finally {
      setProofSubmitting(false);
    }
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

  const paymentStatusInfo =
    ['PENDING_OWNER', 'menunggu_verifikasi'].includes(activePaymentSubmission?.status)
      ? {
          title: 'Menunggu Verifikasi',
          toneClass: 'text-status-partial',
          iconBgClass: 'bg-status-partial-bg text-status-partial',
          description:
            'Bukti pembayaran sudah diterima dan tagihan akan diperbarui setelah pengelola memverifikasi dana masuk.',
        }
      : getPaymentStatusSummary(activeInvoice);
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
                  <span className="whitespace-nowrap font-mono text-[11px]" title={activeInvoice.id}>
                    {formatInvoiceNumber(activeInvoice.id)}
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
              {tenant?.deposit ? formatRupiah(tenant.deposit) : 'Tidak ada deposit tercatat'}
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
        {paymentRefreshError && (
          <p role="alert" className="border-b border-line bg-status-late-bg px-5 py-2 text-xs text-status-late">
            {paymentRefreshError}
          </p>
        )}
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
            <span className="text-muted">No. Tagihan:</span>
            <span className="whitespace-nowrap px-2 py-0.5 bg-surface rounded font-mono font-semibold text-ink" title={activeInvoice?.id || ''}>
              {activeInvoice ? formatInvoiceNumber(activeInvoice.id) : '-'}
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

                    {serviceComponents.map(({ Icon, iconClass, title, desc, badge }) => (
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
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${
                            badge === 'Termasuk'
                              ? 'bg-status-paid-bg text-status-paid'
                              : 'bg-surface-container-low text-muted'
                          }`}
                        >
                          {badge}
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
                      Catatan Pemilik:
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

            {(tenantSummary?.paymentMethods?.bankAccounts || []).map((account) => (
              <div
                key={`${account.bankName}-${account.accountNumber}`}
                className="bg-surface rounded-control p-4 shadow-xs space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-lg bg-primary-50 flex items-center justify-center text-[11px] font-bold text-primary-600">
                      {account.bankName.slice(0, 4).toUpperCase()}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-ink">
                        Transfer {account.bankName}
                      </p>
                      <p className="text-[11px] text-muted">
                        a.n {account.accountHolder}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary-50 text-primary-600">
                    Manual Cek
                  </span>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 bg-surface-container-low px-3.5 py-2.5 rounded-lg">
                  <span className="text-lg font-bold text-ink font-mono tracking-wider select-all">
                    {account.accountNumber}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyRekening(account.accountNumber)}
                    className="min-h-[44px] lg:min-h-[34px] px-3 rounded-lg bg-surface text-primary-600 hover:bg-primary-50 text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                  >
                    {copiedRekening === account.accountNumber ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-status-paid" aria-hidden="true" />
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
            ))}

            {tenantSummary?.paymentMethods?.qrCode?.imageData && (
              <div className="bg-surface rounded-control p-4 shadow-xs flex flex-col sm:flex-row items-center gap-4">
                <div className="w-36 h-36 shrink-0 bg-white cekost-keep-white rounded-lg p-1.5 border border-line flex items-center justify-center">
                  <img
                    src={tenantSummary.paymentMethods.qrCode.imageData}
                    alt={`QR pembayaran ${tenantSummary.paymentMethods.qrCode.name || 'kos'}`}
                    className="h-full w-full object-contain"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1.5 text-center sm:text-left">
                  <p className="break-all text-sm font-semibold text-ink">
                    {tenantSummary.paymentMethods.qrCode.name || 'QR Pembayaran'}
                  </p>
                  <p className="text-[11px] text-muted leading-relaxed">
                    Pindai QR ini untuk membayar tagihan kos. Pastikan nama penerima sesuai informasi pengelola.
                  </p>
                  <div className="inline-flex items-center justify-center sm:justify-start gap-1 text-[11px] font-semibold text-primary-600">
                    <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>QR resmi dari pengelola kos</span>
                  </div>
                </div>
              </div>
            )}

            {['PENDING_OWNER', 'menunggu_verifikasi'].includes(activePaymentSubmission?.status) ? (
              <div
                role="status"
                className="rounded-control border border-status-partial/30 bg-status-partial-bg/60 p-4"
              >
                <div className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-5 w-5 shrink-0 text-status-partial" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      Bukti pembayaran sedang diverifikasi
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-muted">
                      Tagihan belum dianggap lunas. Status akan berubah setelah
                      pengelola mencocokkan dana masuk dan menyetujui bukti.
                    </p>
                    <p className="mt-2 text-xs font-semibold text-ink">
                      Nominal: {formatRupiah(activePaymentSubmission.amount)}
                    </p>
                    <p className="mt-2 text-xs text-muted">
                      Hasil pemeriksaan awal: {
                        activePaymentSubmission.systemValidationStatus === 'MATCHED'
                          ? 'nominal dan status terdeteksi cocok'
                          : activePaymentSubmission.systemValidationStatus === 'MISMATCH_AMOUNT'
                            ? 'nominal terdeteksi tidak cocok'
                            : 'perlu diperiksa manual'
                      }. Hasil ini tidak menggantikan pemeriksaan mutasi oleh pemilik.
                    </p>
                  </div>
                </div>
              </div>
            ) : activeInvoice && activeInvoice.sisa > 0 ? (
              <form
                key={`${activeInvoice.id}-${activeInvoice.sisa}-${proofInputKey}`}
                onSubmit={handleSubmitPaymentProof}
                className="space-y-3 rounded-control border border-line bg-surface p-4"
              >
                {['REJECTED', 'ditolak'].includes(activePaymentSubmission?.status) && (
                  <div className="rounded-lg bg-status-late-bg p-3 text-xs text-status-late">
                    <p className="font-semibold">Bukti sebelumnya ditolak.</p>
                    <p className="mt-0.5">{activePaymentSubmission.note || 'Silakan hubungi pengelola untuk klarifikasi.'}</p>
                  </div>
                )}
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary-600" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-semibold text-ink">Kirim bukti pembayaran</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted">
                      Pembayaran baru dicatat setelah pengelola memeriksa mutasi
                      DANA/bank. Gambar bukti tidak otomatis membuktikan dana masuk.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="space-y-1.5 text-xs font-semibold text-ink">
                    Nominal yang dibayar
                    <input
                      name="proofAmount"
                      type="number"
                      min="1"
                      max={activeInvoice.sisa}
                      step="1"
                      defaultValue={activeInvoice.sisa}
                      required
                      className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm font-normal outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-100"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs font-semibold text-ink">
                    Tanggal pembayaran
                    <input
                      name="proofDate"
                      type="date"
                      max={getTodayInputValue()}
                      defaultValue={getTodayInputValue()}
                      required
                      className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm font-normal outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-100"
                    />
                  </label>
                  <label className="space-y-1.5 text-xs font-semibold text-ink sm:col-span-2">
                    Metode pembayaran
                    <select
                      name="proofMethod"
                      defaultValue="QRIS"
                      required
                      className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm font-normal outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-100"
                    >
                      <option value="QRIS">QRIS</option>
                      <option value="Transfer bank">Transfer bank</option>
                      <option value="Dompet digital">Dompet digital</option>
                    </select>
                  </label>
                </div>

                <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-line bg-surface-container-low px-3 text-xs font-semibold text-primary-700 hover:bg-primary-50">
                  <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 truncate">
                    {proofFile?.name || 'Pilih bukti transfer (JPG/PNG/WEBP, maks. 5 MB)'}
                  </span>
                  <input
                    key={proofInputKey}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(event) => {
                      const file = event.currentTarget.files?.[0] || null;
                      setProofError('');
                      if (file && !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
                        setSelectedProofFile(null);
                        setProofError('Bukti harus berupa gambar JPG, PNG, atau WEBP.');
                        return;
                      }
                      if (file && file.size > 5 * 1024 * 1024) {
                        setSelectedProofFile(null);
                        setProofError('Ukuran gambar bukti maksimal 5 MB.');
                        return;
                      }
                      setSelectedProofFile(file);
                    }}
                    className="sr-only"
                  />
                </label>

                {proofPreview && (
                  <img
                    src={proofPreview}
                    alt="Pratinjau bukti pembayaran yang dipilih"
                    className="max-h-56 w-full rounded-lg border border-line bg-white cekost-keep-white object-contain"
                  />
                )}
                {proofValidation && (
                  <div className="rounded-lg border border-primary-100 bg-primary-50 p-3 text-xs text-ink">
                    <p className="font-semibold">
                      Hasil pemeriksaan awal: {
                        proofValidation.systemValidationStatus === 'MATCHED'
                          ? 'nominal dan status terdeteksi cocok'
                          : proofValidation.systemValidationStatus === 'MISMATCH_AMOUNT'
                            ? 'nominal terdeteksi tidak cocok'
                            : 'perlu diperiksa manual'
                      }
                    </p>
                    <p className="mt-1 text-muted">
                      Pemeriksaan otomatis bukan bukti dana diterima. Tagihan baru berubah setelah pemilik menyetujui.
                    </p>
                  </div>
                )}
                {proofError && (
                  <p role="alert" className="text-xs font-medium text-status-late">
                    {proofError}
                  </p>
                )}
                {proofSuccess && (
                  <p role="status" className="text-xs font-medium text-status-paid">
                    {proofSuccess}
                  </p>
                )}
                <Button type="submit" fullWidth loading={proofSubmitting}>
                  {proofSubmitting ? 'Memproses OCR…' : 'Kirim untuk verifikasi'}
                </Button>
              </form>
            ) : null}

            {(tenantSummary?.paymentMethods?.bankAccounts || []).length === 0 &&
              !tenantSummary?.paymentMethods?.qrCode?.imageData && (
                <div className="rounded-control border border-dashed border-line bg-surface p-6 text-center">
                  <Landmark className="mx-auto h-6 w-6 text-muted" aria-hidden="true" />
                  <p className="mt-2 text-sm font-semibold text-ink">
                    Metode pembayaran belum tersedia
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Hubungi pengelola kos untuk informasi pembayaran.
                  </p>
                </div>
              )}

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
                  Unggah bukti pada formulir ini. Pengelola akan mencocokkan
                  transaksi pada mutasi DANA/bank; kuitansi hanya dibuat setelah
                  pembayaran disetujui.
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
            <option value="all">Semua periode</option>
            {[...new Set(periodOptions.map((p) => String(p).slice(0, 4)))].map((year) => (
              <option key={year} value={year}>Tahun {year}</option>
            ))}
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
          <span>Laporkan ke Pengelola</span>
        </Button>
      </Card>

      {/* Footer Note (tanpa klaim enkripsi/SSL/SHA-256) */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1 py-1 text-[11px] text-muted">
        <span>CeKost Penghuni v2.4 &bull; Portal Tagihan Penghuni</span>
        <span>Kamar {roomNumber} &bull; {tenantSummary?.propertyName || 'Portal Penghuni'}</span>
      </div>
    </div>
  );
}
