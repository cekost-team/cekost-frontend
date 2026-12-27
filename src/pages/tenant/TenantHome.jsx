import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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
import { getTenantSummary } from '../../api/dashboard';
import { useAuth } from '../../context/auth-context';
import { formatDate, formatMonthYear, formatRupiah } from '../../utils/format';
import { openWhatsApp } from '../../utils/whatsapp';
import { printDocument } from '../../utils/printDocument';
import {
  buildWifiSsid,
  facilityName,
  findFacility,
  findWifiFacility,
  resolveRoomFacilities,
  resolveRoomUtility,
} from '../../utils/roomFacilities';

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
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tenant, setTenant] = useState(null);
  const [tenantSummary, setTenantSummary] = useState(null);
  const [invoices, setInvoices] = useState([]);
  const [payments, setPayments] = useState([]);

  const [copiedNorek, setCopiedNorek] = useState('');
  const [rulesOpen, setRulesOpen] = useState(false);
  const [actionNotice, setActionNotice] = useState('');

  const loadTenantHome = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const userId = user?.id;
      const [tenantRes, invoicesRes, paymentsRes, summaryRes] = await Promise.all([
        getMyTenant(userId),
        getMyInvoices(userId),
        getMyPayments(userId),
        getTenantSummary(),
      ]);

      setTenant(tenantRes?.data ?? null);
      setTenantSummary(summaryRes ?? null);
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
  }, [user]);

  useEffect(() => {
    const initialLoad = setTimeout(loadTenantHome, 0);
    return () => clearTimeout(initialLoad);
  }, [loadTenantHome]);

  const currentInvoice = useMemo(() => {
    if (!invoices.length) return null;
    const unpaidOldest = [...invoices]
      .filter((inv) => inv.status !== 'lunas' && (inv.sisa ?? 0) > 0)
      .sort((a, b) => String(a.periode).localeCompare(String(b.periode)))[0];
    if (unpaidOldest) return unpaidOldest;
    const currentPeriod = getCurrentPeriodKey();
    return invoices.find((inv) => inv.periode === currentPeriod) || null;
  }, [invoices]);

  const firstName = useMemo(() => {
    const raw = (user?.name || tenant?.nama || 'Penghuni').trim();
    return raw.split(/\s+/)[0] || 'Penghuni';
  }, [user?.name, tenant?.nama]);

  const roomNumber = tenant?.kamarNomor || currentInvoice?.kamarNomor || '-';
  const roomType = tenant?.kamarTipe || currentInvoice?.kamarTipe || '-';
  const floorNumber = tenant?.lantai || currentInvoice?.lantai || 1;
  const ownerName = tenantSummary?.ownerName || 'Pengelola Kos';
  const ownerInitials = ownerName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
  const ownerPhone = tenantSummary?.ownerPhone || '';
  // Fasilitas yang ditampilkan mengikuti centang fasilitas di kamar,
  // bukan daftar contoh. SSID memakai nama kos yang didaftarkan pemilik.
  const roomFacilities = resolveRoomFacilities(tenant, tenantSummary);
  const wifiFacility = findWifiFacility(roomFacilities);
  const roomUtility = resolveRoomUtility(tenant, tenantSummary);
  const wifiSsid = buildWifiSsid(
    tenantSummary?.propertyName || tenant?.namaKos,
    floorNumber
  );
  const hasKmDalam = Boolean(
    findFacility(roomFacilities, /km dalam|kamar mandi dalam/i)
  );
  const hasSpringbed = Boolean(
    findFacility(roomFacilities, /springbed|kasur/i)
  );
  const includedServices = [
    ...(roomUtility === 'include'
      ? ['Listrik & Pemakaian Air']
      : roomUtility === 'iuran'
        ? ['Listrik & Air (Iuran Flat Rp75.000/bulan)']
        : []),
    ...(wifiFacility
      ? [
          /internet/i.test(facilityName(wifiFacility))
            ? facilityName(wifiFacility)
            : `Internet ${facilityName(wifiFacility)}`,
        ]
      : []),
  ];
  const contractStartLabel = tenant?.tanggalMasuk
    ? formatDate(tenant.tanggalMasuk)
    : '-';
  const contractEndLabel = tenant?.tanggalKeluar
    ? formatDate(tenant.tanggalKeluar)
    : 'Selama menghuni';

  function contactOwner(message) {
    if (!openWhatsApp(ownerPhone, message)) {
      setActionNotice(
        'Nomor WhatsApp pemilik belum tersedia. Minta pemilik mengisi nomor telepon di profil CeKost.'
      );
    }
  }

  function handleContactOwner() {
    contactOwner(
      `Halo ${ownerName}, saya ${user?.name || tenant?.nama || 'penghuni'} dari Kamar ${roomNumber}. Saya ingin bertanya.`
    );
  }

  function handleOpenRules() {
    setRulesOpen(true);
  }

  function handleScrollToPaymentMethod() {
    const el = document.getElementById('section-payment-method');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }

  function handleCopyNorek(accountNumber) {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(accountNumber).catch(() => {});
    }
    setCopiedNorek(accountNumber);
    setTimeout(() => setCopiedNorek(''), 2000);
  }

  function handleAskWifi() {
    contactOwner(
      wifiSsid
        ? `Halo ${ownerName}, saya penghuni Kamar ${roomNumber}. Boleh info kata sandi WiFi ${wifiSsid}?`
        : `Halo ${ownerName}, saya penghuni Kamar ${roomNumber}. Boleh info nama jaringan dan kata sandi WiFi kos?`
    );
  }

  function handleSendProof() {
    navigate('/tagihan');
  }

  function handleDownloadReceipt(payment) {
    const ok = printDocument({
      title: 'Kuitansi Pembayaran Sewa Kos',
      subtitle: tenantSummary?.propertyName || 'CeKost',
      rows: [
        { label: 'Nama penghuni', value: user?.name || tenant?.nama || '-' },
        { label: 'Kamar', value: roomNumber },
        { label: 'Periode', value: payment?.periode || currentPeriodLabel },
        { label: 'Tanggal bayar', value: payment?.tanggal ? formatDate(payment.tanggal, 'long') : '-' },
        { label: 'Metode', value: payment?.metode || '-' },
        { label: 'Jumlah dibayar', value: formatRupiah(payment?.jumlah || payment?.nominal || 0) },
        { label: 'Status', value: 'Tercatat di CeKost' },
      ],
      footer: 'Kuitansi ini dibuat otomatis oleh CeKost. Pilih "Simpan sebagai PDF" pada dialog cetak.',
    });
    if (!ok) setActionNotice('Jendela cetak diblokir browser. Izinkan pop-up untuk CeKost lalu coba lagi.');
  }

  function handleChatManager() {
    handleContactOwner();
  }

  function handleReportFacilityIssue() {
    contactOwner(
      `Halo ${ownerName}, saya penghuni Kamar ${roomNumber}. Saya ingin melaporkan kendala fasilitas kamar: `
    );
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
      {actionNotice && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-control bg-status-partial-bg px-4 py-3 text-sm text-status-partial"
        >
          <span>{actionNotice}</span>
          <button
            type="button"
            aria-label="Tutup pemberitahuan"
            onClick={() => setActionNotice('')}
            className="shrink-0 font-bold"
          >
            ×
          </button>
        </div>
      )}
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

            {(hasKmDalam ||
              roomType.toLowerCase().includes('ac') ||
              hasSpringbed ||
              wifiFacility) && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {hasKmDalam && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-surface-container-low text-ink text-xs font-medium">
                    <Bath className="h-3.5 w-3.5 text-primary-600" aria-hidden="true" />
                    <span>KM Dalam</span>
                  </span>
                )}
                {roomType.toLowerCase().includes('ac') && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-surface-container-low text-ink text-xs font-medium">
                    <Wind className="h-3.5 w-3.5 text-primary-600" aria-hidden="true" />
                    <span>AC</span>
                  </span>
                )}
                {hasSpringbed && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-surface-container-low text-ink text-xs font-medium">
                    <BedDouble
                      className="h-3.5 w-3.5 text-primary-600"
                      aria-hidden="true"
                    />
                    <span>Springbed</span>
                  </span>
                )}
                {wifiFacility && (
                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-surface-container-low text-ink text-xs font-medium">
                    <Wifi className="h-3.5 w-3.5 text-primary-600" aria-hidden="true" />
                    <span>{facilityName(wifiFacility)}</span>
                  </span>
                )}
              </div>
            )}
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
                {tenant?.deposit ? formatRupiah(tenant.deposit) : 'Tidak ada deposit tercatat'}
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

                    {includedServices.map((itemLabel) => (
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
              {(tenantSummary?.paymentMethods?.bankAccounts || []).map((account) => (
                <div
                  key={`${account.bankName}-${account.accountNumber}`}
                  className="p-4 rounded-card bg-surface-container-low flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                        Rekening Resmi Kos
                      </span>
                      <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-primary-100 text-primary-700">
                        {account.bankName}
                      </span>
                    </div>
                    <div className="pt-1">
                      <span className="text-[11px] text-muted">Nomor Rekening:</span>
                      <div className="text-lg font-bold text-ink tracking-wider font-mono select-all">
                        {account.accountNumber}
                      </div>
                      <span className="text-xs text-muted">
                        a.n <strong className="font-semibold text-ink">{account.accountHolder}</strong>
                      </span>
                    </div>
                  </div>
                  <div className="mt-4">
                    <Button
                      variant="secondary"
                      size="sm"
                      fullWidth
                      onClick={() => handleCopyNorek(account.accountNumber)}
                      className="min-h-[44px] lg:min-h-[40px]"
                    >
                      {copiedNorek === account.accountNumber ? (
                        <>
                          <Check className="h-4 w-4 text-status-paid" aria-hidden="true" />
                          <span>Tersalin</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4 text-primary-600" aria-hidden="true" />
                          <span>Salin Nomor Rekening</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              ))}

              {tenantSummary?.paymentMethods?.qrCode?.imageData && (
                <div className="p-4 rounded-card bg-surface-container-low flex flex-col items-center text-center justify-between">
                  <div className="flex flex-col items-center gap-0.5">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                      QR Pembayaran
                    </span>
                    <span className="text-[11px] text-muted">
                      {tenantSummary.propertyName || 'Kos Anda'} • Kamar {roomNumber}
                    </span>
                  </div>
                  <div className="p-2 bg-surface rounded-control shadow-sm my-2">
                    <img
                      src={tenantSummary.paymentMethods.qrCode.imageData}
                      alt={`QR pembayaran ${tenantSummary.paymentMethods.qrCode.name || 'kos'}`}
                      className="h-36 w-36 object-contain"
                    />
                  </div>
                  <span className="text-[11px] text-muted">
                    {tenantSummary.paymentMethods.qrCode.name || 'Pindai untuk membayar'}
                  </span>
                </div>
              )}

              {(tenantSummary?.paymentMethods?.bankAccounts || []).length === 0 &&
                !tenantSummary?.paymentMethods?.qrCode?.imageData && (
                  <div className="md:col-span-2 rounded-card border border-dashed border-line bg-surface-container-low p-5 text-center">
                    <Wallet className="mx-auto h-6 w-6 text-muted" aria-hidden="true" />
                    <p className="mt-2 text-sm font-semibold text-ink">
                      Metode pembayaran belum tersedia
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      Hubungi pengelola kos untuk informasi pembayaran.
                    </p>
                  </div>
                )}
            </div>

            {copiedNorek && (
              <div
                role="status"
                className="px-3 py-1.5 rounded-control bg-status-paid-bg text-status-paid text-xs font-medium flex items-center justify-center gap-1.5"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Nomor rekening berhasil disalin ke clipboard!</span>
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
                    Unggah bukti pembayaran di halaman Tagihan. Pembayaran akan
                    menunggu pemeriksaan pengelola sebelum dicatat lunas.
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
          <table className="w-full text-left border-collapse min-w-[560px]">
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
        {/* Kiri: Akses Internet (bila dicentang) & Jadwal Kos */}
        <Card className="p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Fasilitas Bersama
                </span>
                <h3 className="text-lg leading-[26px] font-bold text-ink">
                  {wifiFacility ? 'Akses Internet & Jadwal Kos' : 'Jadwal Kos'}
                </h3>
              </div>
              <div className="h-10 w-10 rounded-control bg-primary-50 flex items-center justify-center text-primary-600 shrink-0">
                {wifiFacility ? (
                  <Wifi className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Trash2 className="h-5 w-5" aria-hidden="true" />
                )}
              </div>
            </div>

            {wifiFacility && (
              <div className="p-4 rounded-card bg-surface-container-low flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <span className="text-[11px] font-semibold uppercase text-muted">
                    WiFi Kos
                  </span>
                  <p className="text-sm text-muted flex items-start gap-1.5">
                    <Router
                      className="h-4 w-4 text-primary-600 mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      {wifiSsid ? (
                        <>
                          SSID <strong className="text-ink">{wifiSsid}</strong>.
                          Kata sandinya diberikan langsung oleh pemilik kos
                          demi keamanan bersama.
                        </>
                      ) : (
                        'Nama jaringan dan kata sandi WiFi diberikan langsung oleh pemilik kos demi keamanan bersama.'
                      )}
                    </span>
                  </p>
                </div>

                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleAskWifi}
                  className="self-start sm:self-auto min-h-[44px] lg:min-h-[36px] shrink-0"
                >
                  <MessageSquare className="h-3.5 w-3.5 text-primary-600" aria-hidden="true" />
                  <span>Minta Info WiFi</span>
                </Button>
              </div>
            )}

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
                    {ownerInitials || 'PK'}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink truncate">
                      {ownerName}
                    </p>
                    <p className="text-[11px] text-muted truncate">
                      Pemilik Properti{ownerPhone ? ` • ${ownerPhone}` : ''}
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
        <span>Portal Penghuni CeKost</span>
        <span>Data tagihan dan pembayaran diperbarui dari server CeKost.</span>
      </div>

      {rulesOpen && (
        <div
          className="fixed inset-0 z-[90] flex items-end justify-center bg-ink/50 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Tata tertib kos"
          onClick={() => setRulesOpen(false)}
        >
          <div
            className="max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-surface p-5 shadow-xl sm:rounded-3xl sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-lg font-bold text-ink">Tata Tertib Kos</h2>
              <button
                type="button"
                aria-label="Tutup tata tertib"
                onClick={() => setRulesOpen(false)}
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-muted hover:bg-surface-container-high"
              >
                ×
              </button>
            </div>
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-muted">
              <li>Bayar sewa paling lambat pada tanggal jatuh tempo yang tertera di tagihan.</li>
              <li>Jaga kebersihan kamar dan area bersama; buang sampah pada tempatnya.</li>
              <li>Hormati jam istirahat penghuni lain, terutama setelah pukul 22.00.</li>
              <li>Tamu wajib melapor ke pemilik/pengelola dan tidak menginap tanpa izin.</li>
              <li>Laporkan kerusakan fasilitas lewat tombol "Laporkan Kendala Fasilitas Kamar".</li>
              <li>Ketentuan khusus kos ini mengikuti kesepakatan dengan pemilik kos.</li>
            </ol>
            <Button variant="primary" fullWidth className="mt-5" onClick={() => setRulesOpen(false)}>
              Mengerti
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
