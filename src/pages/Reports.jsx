import { showToast } from '../utils/toast'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  BedDouble,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Droplets,
  FileBarChart,
  MoreHorizontal,
  Plus,
  ReceiptText,
  RotateCcw,
  Sparkles,
  Trash2,
  TrendingUp,
  Wallet,
  Wrench,
  Zap,
} from 'lucide-react';
import Card from '../components/Card';
import SummaryCard from '../components/SummaryCard';
import Button from '../components/Button';
import StatusBadge from '../components/StatusBadge';
import Select from '../components/Select';
import BarChart from '../components/BarChart';
import DonutChart from '../components/DonutChart';
import {
  createExpense,
  deleteExpense,
  getExpenseBreakdown,
  getMonthlyIncome,
  getOccupancy,
  getReportSummary,
} from '../api/reports';
import { formatDate, formatMonthYear, formatRupiah } from '../utils/format'
import RealTimeClock from '../components/RealTimeClock';
import { useAuth } from '../context/auth-context';

const CATEGORY_ICON_MAP = {
  Listrik: { Icon: Zap, boxClass: 'bg-status-partial-bg text-status-partial' },
  Air: { Icon: Droplets, boxClass: 'bg-primary-50 text-primary-600' },
  Perbaikan: { Icon: Wrench, boxClass: 'bg-status-repair-bg text-status-repair' },
  Kebersihan: { Icon: Sparkles, boxClass: 'bg-status-paid-bg text-status-paid' },
  Lainnya: {
    Icon: MoreHorizontal,
    boxClass: 'bg-surface-container-low text-muted',
  },
};

function getInitialPeriod() {
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
  };
}

function ReportsSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Memuat data laporan">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map((idx) => (
          <Card key={idx} className="h-32 animate-pulse">
            <div className="flex items-center justify-between">
              <div className="h-3.5 w-28 rounded bg-line" />
              <div className="h-8 w-8 rounded-control bg-surface-container-low" />
            </div>
            <div className="mt-5 h-7 w-36 rounded bg-line" />
            <div className="mt-3 h-3 w-24 rounded bg-surface-container-low" />
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-7 h-96 animate-pulse">
          <div className="h-5 w-48 rounded bg-line" />
          <div className="mt-2 h-3.5 w-72 rounded bg-surface-container-low" />
          <div className="mt-6 h-56 w-full rounded-control bg-surface-container-low" />
        </Card>
        <Card className="lg:col-span-5 h-96 animate-pulse">
          <div className="h-5 w-44 rounded bg-line" />
          <div className="mt-8 mx-auto h-44 w-44 rounded-full bg-surface-container-low" />
          <div className="mt-6 h-14 w-full rounded-control bg-surface-container-low" />
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Card className="lg:col-span-7 h-80 animate-pulse">
          <div className="h-5 w-52 rounded bg-line" />
          <div className="mt-4 space-y-3">
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-12 w-full rounded-control bg-surface-container-low"
              />
            ))}
          </div>
        </Card>
        <Card className="lg:col-span-5 h-80 animate-pulse">
          <div className="h-5 w-48 rounded bg-line" />
          <div className="mt-5 h-3 w-full rounded-full bg-surface-container-low" />
          <div className="mt-5 space-y-3">
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-10 w-full rounded-control bg-surface-container-low"
              />
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

export default function Reports() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const propertyName = user?.namaKos || 'Kos Anda';
  const initial = useMemo(() => getInitialPeriod(), []);
  const [selectedYear, setSelectedYear] = useState(initial.year);
  const [selectedMonth, setSelectedMonth] = useState(initial.month);
  const [viewMode, setViewMode] = useState('month'); // 'month' | 'year'

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState(null);
  const [monthlySeries, setMonthlySeries] = useState([]);
  const [occupancy, setOccupancy] = useState(null);
  const [expenses, setExpenses] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const periodKey = useMemo(() => {
    if (viewMode === 'year') return String(selectedYear);
    return `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;
  }, [viewMode, selectedYear, selectedMonth]);

  const periodLabel = useMemo(() => {
    if (viewMode === 'year') return `Tahun ${selectedYear}`;
    return formatMonthYear(
      `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-01`
    );
  }, [viewMode, selectedYear, selectedMonth]);

  const hasLoadedRef = useRef(false);
  const loadReports = useCallback(async () => {
    // Skeleton hanya muat pertama; polling 30 detik berjalan di latar.
    if (!hasLoadedRef.current) setLoading(true);
    try {
      const needsPrevYear = viewMode === 'month' && selectedMonth < 6;
      const [
        summaryRes,
        incomeCurRes,
        incomePrevRes,
        occupancyRes,
        expenseRes,
      ] = await Promise.all([
        getReportSummary(periodKey),
        getMonthlyIncome(selectedYear),
        needsPrevYear
          ? getMonthlyIncome(selectedYear - 1)
          : Promise.resolve(null),
        getOccupancy(periodKey),
        getExpenseBreakdown(periodKey),
      ]);

      setSummary(summaryRes?.data ?? null);
      setOccupancy(occupancyRes?.data ?? null);
      setExpenses(expenseRes?.data ?? null);

      const currentYearMonths = incomeCurRes?.data ?? [];
      if (viewMode === 'year') {
        setMonthlySeries(
          currentYearMonths.map((item) => ({
            ...item,
            isCurrent:
              selectedYear === initial.year && item.month === initial.month,
          }))
        );
      } else {
        const combined = needsPrevYear
          ? [...(incomePrevRes?.data ?? []), ...currentYearMonths]
          : currentYearMonths;
        const endIdx = combined.findIndex((m) => m.period === periodKey);
        const sliced =
          endIdx >= 0
            ? combined.slice(Math.max(endIdx - 5, 0), endIdx + 1)
            : currentYearMonths.slice(0, 6);

        setMonthlySeries(
          sliced.map((item) => ({
            ...item,
            isCurrent: item.period === periodKey,
          }))
        );
      }
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          'Terjadi kesalahan saat mengambil data laporan.'
      );
    } finally {
      hasLoadedRef.current = true;
      setLoading(false);
      setLastUpdated(new Date());
    }
  }, [
    periodKey,
    selectedYear,
    selectedMonth,
    viewMode,
    initial.year,
    initial.month,
  ]);

  useEffect(() => {
    const initialLoad = setTimeout(loadReports, 0);
    // Poll every 30 seconds for real-time updates
    const pollInterval = setInterval(loadReports, 30000);
    return () => {
      clearTimeout(initialLoad);
      clearInterval(pollInterval);
    };
  }, [loadReports]);

  function handlePrevPeriod() {
    if (viewMode === 'year') {
      setSelectedYear((y) => y - 1);
      return;
    }
    if (selectedMonth === 1) {
      setSelectedYear((y) => y - 1);
      setSelectedMonth(12);
    } else {
      setSelectedMonth((m) => m - 1);
    }
  }

  function handleNextPeriod() {
    const now = getInitialPeriod();
    if (viewMode === 'year') {
      if (selectedYear >= now.year) return;
      setSelectedYear((y) => y + 1);
      return;
    }
    if (selectedYear > now.year || (selectedYear === now.year && selectedMonth >= now.month)) return;
    if (selectedMonth === 12) {
      setSelectedYear((y) => y + 1);
      setSelectedMonth(1);
    } else {
      setSelectedMonth((m) => m + 1);
    }
  }

  function handlePresetChange(e) {
    const val = e.target.value;
    if (val === 'current-month') {
      const now = getInitialPeriod();
      setSelectedYear(now.year);
      setSelectedMonth(now.month);
      setViewMode('month');
    } else if (val === 'month') {
      setViewMode('month');
    } else if (val === 'year') {
      setViewMode('year');
    }
  }

  function handleExportReport() {
    const rows = [['Laporan','Nilai'], ['Periode', periodKey], ['Pemasukan', summary?.totalPemasukan || 0], ['Pengeluaran', summary?.totalPengeluaran || 0], ['Laba Bersih', summary?.netProfit || 0], ['Okupansi (%)', summary?.occupancyPct || 0]]
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(';')).join('\r\n')
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `laporan-cekost-${periodKey}.csv`
    link.click()
    URL.revokeObjectURL(url)
    showToast('Laporan berhasil diunduh (CSV).')
  }

  function handleDownloadCsv() {
    handleExportReport()
  }

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expenseForm, setExpenseForm] = useState({ kategori: 'Lainnya', nominal: '', tanggal: '', keterangan: '' });
  const [expenseError, setExpenseError] = useState('');
  const [expenseSaving, setExpenseSaving] = useState(false);
  const [expenseDeleteTarget, setExpenseDeleteTarget] = useState(null);
  const [expenseDeleting, setExpenseDeleting] = useState(false);
  const [expenseDeleteError, setExpenseDeleteError] = useState('');

  function handleOpenExpenseModal() {
    const today = new Date();
    const inSelectedPeriod = today.getFullYear() === selectedYear && today.getMonth() + 1 === selectedMonth;
    setExpenseForm({
      kategori: 'Lainnya',
      nominal: '',
      tanggal: inSelectedPeriod
        ? today.toISOString().slice(0, 10)
        : `${selectedYear}-${String(selectedMonth).padStart(2, '0')}-01`,
      keterangan: '',
    });
    setExpenseError('');
    setExpenseModalOpen(true);
  }

  async function handleSubmitExpense(event) {
    event.preventDefault();
    const nominal = Number(String(expenseForm.nominal).replace(/\D/g, ''));
    if (!nominal || nominal <= 0) {
      setExpenseError('Nominal pengeluaran harus lebih dari Rp0.');
      return;
    }
    if (!expenseForm.tanggal) {
      setExpenseError('Tanggal pengeluaran wajib diisi.');
      return;
    }
    setExpenseSaving(true);
    setExpenseError('');
    try {
      await createExpense({
        kategori: expenseForm.kategori,
        nominal,
        tanggal: expenseForm.tanggal,
        keterangan: expenseForm.keterangan.trim() || expenseForm.kategori,
      });
      setExpenseModalOpen(false);
      await loadReports();
    } catch (error) {
      setExpenseError(error?.message || 'Gagal mencatat pengeluaran.');
    } finally {
      setExpenseSaving(false);
    }
  }

  async function confirmDeleteExpense() {
    if (!expenseDeleteTarget || expenseDeleting) return;
    setExpenseDeleting(true);
    setExpenseDeleteError('');
    try {
      const res = await deleteExpense(expenseDeleteTarget.id);
      showToast(res?.message || 'Pengeluaran berhasil dihapus.');
      setExpenseDeleteTarget(null);
      await loadReports();
    } catch (error) {
      setExpenseDeleteError(
        error?.response?.data?.message || error?.message || 'Gagal menghapus pengeluaran. Coba lagi.'
      );
    } finally {
      setExpenseDeleting(false);
    }
  }

  const presetValue = useMemo(() => {
    if (viewMode === 'year') return 'year';
    if (selectedYear === initial.year && selectedMonth === initial.month) {
      return 'current-month';
    }
    return 'month';
  }, [viewMode, selectedYear, selectedMonth, initial.year, initial.month]);

  const avgMonthlyIncome = useMemo(() => {
    if (!monthlySeries.length) return 0;
    const total = monthlySeries.reduce(
      (sum, m) => sum + (Number(m.pemasukan) || 0),
      0
    );
    return Math.round(total / monthlySeries.length);
  }, [monthlySeries]);

  const isPeriodEmpty =
    !loading &&
    !error &&
    summary &&
    summary.totalPemasukan === 0 &&
    summary.totalPengeluaran === 0 &&
    monthlySeries.length === 0 &&
    (!occupancy || occupancy.totalRooms === 0);

  const collectibility = summary?.collectibility || {
    totalCount: 0,
    targetTagihan: 0,
    tertagih: 0,
    sisaTertunggak: 0,
    persentaseTertagih: 0,
    buckets: {
      lunas: { count: 0, amount: 0 },
      sebagian: { count: 0, amount: 0 },
      belum_bayar: { count: 0, amount: 0 },
      telat: { count: 0, amount: 0 },
    },
  };

  const targetTotal = Math.max(collectibility.targetTagihan, 1);
  const paidBarPct = Math.round(
    (collectibility.buckets.lunas.amount / targetTotal) * 100
  );
  const partialBarPct = Math.round(
    (collectibility.buckets.sebagian.amount / targetTotal) * 100
  );
  const lateBarPct = Math.round(
    (collectibility.buckets.telat.amount / targetTotal) * 100
  );

  return (
    <div className="space-y-5">
      {/* Header & Kontrol Periode */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-xs font-medium text-muted mb-1.5"
          >
            <span>Properti</span>
            <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="max-w-[240px] truncate">{propertyName}</span>
            <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="text-primary-600 font-semibold">
              Laporan Keuangan &amp; Okupansi
            </span>
          </nav>
          <h1 className="text-[22px] leading-[30px] font-bold tracking-tight text-ink">
            Laporan Keuangan &amp; Okupansi
          </h1>
          <p className="mt-1 text-sm text-muted max-w-2xl">
            Analisis performa pendapatan sewa, arus kas bersih, tingkat hunian
            kamar, dan kontrol pengeluaran operasional {propertyName}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <RealTimeClock size="sm" showSeconds={true} />
          {lastUpdated && (
            <span className="flex items-center gap-1 text-xs text-muted px-2 py-1 bg-surface rounded-lg border border-line">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              Update: {lastUpdated.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}
            </span>
          )}
          {/* Navigator Bulan/Tahun */}
          <div className="inline-flex items-center rounded-control bg-surface border border-line p-1 shadow-xs">
            <button
              type="button"
              onClick={handlePrevPeriod}
              aria-label="Periode sebelumnya"
              className="inline-flex items-center justify-center h-10 w-10 lg:h-8 lg:w-8 rounded-lg text-muted hover:text-ink hover:bg-surface-container-low transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-1.5 px-3 text-sm font-semibold text-ink whitespace-nowrap">
              <Calendar className="h-4 w-4 text-primary-600" aria-hidden="true" />
              <span>{periodLabel}</span>
            </div>
            <button
              type="button"
              onClick={handleNextPeriod}
              aria-label="Periode berikutnya"
              className="inline-flex items-center justify-center h-10 w-10 lg:h-8 lg:w-8 rounded-lg text-muted hover:text-ink hover:bg-surface-container-low transition-colors cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <Select
            fullWidth={false}
            aria-label="Pilih rentang laporan"
            value={presetValue}
            onChange={handlePresetChange}
            className="min-w-[144px]"
          >
            <option value="current-month">Bulan Ini</option>
            <option value="month">Per Bulan</option>
            <option value="year">Tahun {selectedYear}</option>
          </Select>

          <Button
            variant="secondary"
            onClick={handleExportReport}
            className="w-full sm:w-auto"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Ekspor CSV (Excel)</span>
          </Button>

          <Button
            variant="primary"
            onClick={handleOpenExpenseModal}
            className="w-full sm:w-auto"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Catat Pengeluaran</span>
          </Button>
        </div>
      </div>

      {/* State Loading */}
      {loading && <ReportsSkeleton />}

      {/* State Error */}
      {!loading && error && (
        <Card className="py-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-status-late-bg text-status-late">
            <AlertCircle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-3 text-base font-bold text-ink">
            Gagal memuat data
          </h2>
          <p className="mt-1 text-sm text-muted max-w-md mx-auto">{error}</p>
          <div className="mt-5">
            <Button variant="primary" onClick={loadReports}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Coba Lagi</span>
            </Button>
          </div>
        </Card>
      )}

      {/* State Kosong - hanya tampil jika benar-benar tidak ada data sama sekali */}
      {isPeriodEmpty && (
        <Card className="py-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary-50 text-primary-600">
            <FileBarChart className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-3 text-base font-bold text-ink">
            Belum ada data sama sekali
          </h2>
          <p className="mt-1 text-sm text-muted max-w-md mx-auto">
            Belum ditemukan kamar, penghuni, maupun transaksi. Silakan tambahkan
            kamar dan penghuni terlebih dahulu.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <Button variant="secondary" onClick={() => navigate('/kamar')}>
              Kelola Kamar
            </Button>
            <Button variant="primary" onClick={() => navigate('/penghuni/baru')}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Tambah Penghuni</span>
            </Button>
          </div>
        </Card>
      )}

      {/* Konten Utama Laporan - selalu tampil jika ada summary (meski 0) */}
      {!loading && !error && summary && (
        <>
          {/* Baris 1: 4 Kartu Metrik Ringkasan */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <SummaryCard
              label="Total Pemasukan Sewa"
              value={formatRupiah(summary.totalPemasukan)}
              tone="success"
              icon={<ArrowDown className="h-4 w-4" aria-hidden="true" />}
              subtext={
                <span className="inline-flex flex-wrap items-center gap-1.5">
                  {summary.growthPercent !== null && (
                    <span
                      className={`inline-flex items-center px-1.5 py-0.5 rounded-md font-semibold text-[11px] ${
                        summary.growthPercent >= 0
                          ? 'bg-status-paid-bg text-status-paid'
                          : 'bg-status-late-bg text-status-late'
                      }`}
                    >
                      {summary.growthPercent >= 0 ? '+' : ''}
                      {summary.growthPercent}%
                    </span>
                  )}
                  <span>
                    {summary.prevPeriodLabel
                      ? summary.growthPercent === null
                        ? `Belum ada pemasukan di ${summary.prevPeriodLabel} · ${summary.paymentCount} pembayaran periode ini`
                        : `vs ${summary.prevPeriodLabel} (${formatRupiah(summary.prevPemasukan || 0)}) · ${summary.paymentCount} pembayaran periode ini`
                      : `${summary.paymentCount} pembayaran tercatat`}
                  </span>
                </span>
              }
            />

            <SummaryCard
              label="Total Pengeluaran"
              value={formatRupiah(summary.totalPengeluaran)}
              tone="default"
              icon={<ReceiptText className="h-4 w-4" aria-hidden="true" />}
              subtext={
                <span className="inline-flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-status-partial-bg text-status-partial font-semibold text-[11px]">
                    {summary.expenseCount} Transaksi
                  </span>
                  <span>Operasional &amp; perawatan</span>
                </span>
              }
            />

            <SummaryCard
              label="Arus Kas Bersih (Net Profit)"
              value={formatRupiah(summary.netProfit)}
              tone={summary.netProfit < 0 ? 'danger' : 'default'}
              icon={<Wallet className="h-4 w-4" aria-hidden="true" />}
              subtext={
                <span className="inline-flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center px-1.5 py-0.5 rounded-md font-semibold text-[11px] ${
                      summary.netProfit < 0
                        ? 'bg-status-late-bg text-status-late'
                        : 'bg-primary-50 text-primary-600'
                    }`}
                  >
                    Margin {summary.profitMargin}%
                  </span>
                  <span>
                    {summary.netProfit < 0
                      ? 'Arus kas defisit'
                      : 'Kondisi kas sehat'}
                  </span>
                </span>
              }
            />

            <SummaryCard
              label="Tingkat Hunian (Okupansi)"
              value={`${summary.occupancyPct}%`}
              tone="default"
              icon={<BedDouble className="h-4 w-4" aria-hidden="true" />}
              subtext={
                <span className="inline-flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-primary-100 text-primary-600 font-semibold text-[11px]">
                    {summary.occupiedRooms} / {summary.totalRooms} Terisi
                  </span>
                  <span>
                    {occupancy?.availableNumbers?.length
                      ? `Kmr ${occupancy.availableNumbers.join(', ')} Siap Sewa`
                      : summary.occupiedRooms >= summary.totalRooms && summary.totalRooms > 0 ? 'Seluruh unit terisi' : 'Tidak ada kamar siap sewa'}
                  </span>
                </span>
              }
            />
          </div>

          {/* Baris 2: Tren Arus Kas Bulanan & Ringkasan Okupansi Unit */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <Card className="lg:col-span-7 flex flex-col justify-between gap-4">
              <div>
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-ink">
                      Tren Arus Kas Bulanan
                    </h2>
                    <p className="text-xs text-muted mt-0.5">
                      {viewMode === 'year'
                        ? `Perbandingan pemasukan sewa dan pengeluaran sepanjang ${selectedYear}`
                        : 'Perbandingan pemasukan sewa dan pengeluaran 6 bulan terakhir'}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 text-xs font-medium text-muted shrink-0">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-primary-600" />
                      <span>Pemasukan</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-sm bg-disabled" />
                      <span>Pengeluaran</span>
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-control bg-surface-container-low px-3.5 py-2.5">
                  <div className="flex items-center gap-2 text-xs text-muted">
                    <TrendingUp
                      className="h-4 w-4 text-primary-600 shrink-0"
                      aria-hidden="true"
                    />
                    <span>Rata-rata pendapatan bulanan rentang ini:</span>
                  </div>
                  <span className="text-sm font-bold text-ink tabular-nums">
                    {formatRupiah(avgMonthlyIncome)} / bln
                  </span>
                </div>

                <div className="mt-4">
                  <BarChart
                    data={monthlySeries}
                    ariaLabel={`Grafik tren pemasukan dan pengeluaran periode ${periodLabel}`}
                  />
                </div>
              </div>

              <div className="border-t border-line pt-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-muted">
                  *Data diperbarui otomatis setiap pencatatan tagihan &amp;
                  kuitansi pengeluaran.
                </p>
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary-600 hover:underline min-h-[44px] lg:min-h-0 cursor-pointer"
                >
                  Unduh Rekap Periode Ini (CSV)
                </button>
              </div>
            </Card>

            <Card className="lg:col-span-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-ink">
                      Ringkasan Okupansi Unit
                    </h2>
                    <p className="text-xs text-muted mt-0.5">
                      Total kapasitas {occupancy?.totalRooms ?? 0} kamar tidur
                    </p>
                  </div>
                  {(() => {
                    // Satu sumber kebenaran: badge Tersedia hanya bila
                    // benar-benar ada kamar siap sewa.
                    const siapSewa = Math.min(
                      occupancy?.availableCount ?? 0,
                      occupancy?.availableNumbers?.length ?? occupancy?.availableCount ?? 0
                    );
                    const total = occupancy?.totalRooms ?? 0;
                    const badge = total === 0
                      ? { label: 'Belum ada kamar', className: 'bg-status-unpaid-bg text-status-unpaid' }
                      : siapSewa > 0
                        ? { label: (occupancy?.occupancyPct ?? 0) >= 80 ? 'Optimal' : 'Tersedia', className: 'bg-status-paid-bg text-status-paid' }
                        : (occupancy?.occupiedCount ?? 0) >= total
                          ? { label: 'Penuh', className: 'bg-primary-100 text-primary-700' }
                          : (occupancy?.reservedCount ?? 0) > 0
                            ? { label: 'Dipesan', className: 'bg-status-partial-bg text-status-partial' }
                            : { label: 'Perbaikan', className: 'bg-status-repair-bg text-status-repair' };
                    return (
                      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${badge.className}`}>
                        {badge.label}
                      </span>
                    );
                  })()}
                </div>

                <div className="mt-5 flex justify-center">
                  <DonutChart
                    centerValue={`${occupancy?.occupancyPct ?? 0}%`}
                    centerLabel="Terisi"
                    ariaLabel={`Okupansi unit: ${occupancy?.occupancyPct ?? 0}% terisi`}
                    segments={[
                      {
                        label: 'Terisi',
                        value: occupancy?.occupiedCount ?? 0,
                        colorVar: 'var(--color-primary-600)',
                      },
                      {
                        label: 'Siap Sewa',
                        value: occupancy?.availableCount ?? 0,
                        colorVar: 'var(--color-status-paid)',
                      },
                      {
                        label: 'Dipesan',
                        value: occupancy?.reservedCount ?? 0,
                        colorVar: 'var(--color-status-partial)',
                      },
                      {
                        label: 'Perbaikan',
                        value: occupancy?.repairCount ?? 0,
                        colorVar: 'var(--color-status-repair)',
                      },
                    ]}
                  />
                </div>

                <div className="mt-5 space-y-2.5">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-primary-600" />
                      <span className="font-medium text-ink">Terisi</span>
                    </div>
                    <div className="flex items-center gap-2 tabular-nums">
                      <span className="font-semibold text-ink">
                        {occupancy?.occupiedCount ?? 0} kamar
                      </span>
                      <span className="text-xs text-muted w-9 text-right">
                        {occupancy?.occupancyPct ?? 0}%
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-status-paid" />
                      <span className="font-medium text-ink">Siap Sewa</span>
                    </div>
                    <div className="flex items-center gap-2 tabular-nums">
                      <span className="font-semibold text-ink">
                        {occupancy?.availableCount ?? 0} kamar
                      </span>
                      <span className="text-xs text-muted w-9 text-right">
                        {occupancy?.availablePct ?? 0}%
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-status-partial" />
                      <span className="font-medium text-ink">Dipesan, menunggu bayar</span>
                    </div>
                    <div className="flex items-center gap-2 tabular-nums">
                      <span className="font-semibold text-ink">
                        {occupancy?.reservedCount ?? 0} kamar
                      </span>
                      <span className="text-xs text-muted w-9 text-right">
                        {(occupancy?.totalRooms ?? 0) > 0
                          ? Math.round(((occupancy?.reservedCount ?? 0) / occupancy.totalRooms) * 100)
                          : 0}%
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-status-repair" />
                      <span className="font-medium text-ink">Perbaikan</span>
                    </div>
                    <div className="flex items-center gap-2 tabular-nums">
                      <span className="font-semibold text-ink">
                        {occupancy?.repairCount ?? 0} kamar
                      </span>
                      <span className="text-xs text-muted w-9 text-right">
                        {occupancy?.repairPct ?? 0}%
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-control bg-primary-50 p-3.5">
                <p className="text-xs font-medium text-primary-700">
                  Proyeksi Pendapatan Penuh (100%)
                </p>
                <div className="mt-1 flex flex-wrap items-baseline justify-between gap-1">
                  <span className="text-base font-bold text-primary-700 tabular-nums">
                    {formatRupiah(occupancy?.fullRevenue ?? 0)}
                  </span>
                  <span className="text-xs font-medium text-primary-600 tabular-nums">
                    {(occupancy?.totalRooms ?? 0) > 0 &&
                    (occupancy?.occupiedCount ?? 0) >= occupancy.totalRooms
                      ? 'Kapasitas penuh tercapai'
                      : (occupancy?.availableCount ?? 0) > 0
                        ? (occupancy?.vacantPotential ?? 0) > 0
                          ? `+${formatRupiah(occupancy.vacantPotential)}/bln kamar kosong`
                          : `${occupancy.availableCount} kamar kosong siap sewa`
                        : (occupancy?.repairCount ?? 0) > 0
                          ? `${occupancy.repairCount} kamar kosong sedang perbaikan`
                          : 'Belum ada kamar terdaftar'}
                  </span>
                </div>
              </div>
            </Card>
          </div>

          {/* Baris 3: Rincian Pengeluaran Operasional & Kolektibilitas Tagihan */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <Card className="lg:col-span-7 flex flex-col justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-ink">
                      Rincian Pengeluaran Operasional
                    </h2>
                    <p className="text-xs text-muted mt-0.5">
                      Periode: {periodLabel}
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleOpenExpenseModal}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Tambah Biaya</span>
                  </Button>
                </div>

                {/* Ringkasan per kategori + persentase */}
                <div className="mt-4 grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {(expenses?.categories ?? []).map((cat) => (
                    <div
                      key={cat.kategori}
                      className="rounded-control bg-surface-container-low px-2.5 py-2 border border-line/60"
                    >
                      <div className="flex items-center justify-between gap-1 text-[11px] font-medium text-muted">
                        <span>{cat.kategori}</span>
                        <span className="tabular-nums font-semibold text-ink">
                          {cat.persentase}%
                        </span>
                      </div>
                      <p className="mt-1 text-xs font-bold text-ink tabular-nums truncate">
                        {formatRupiah(cat.jumlah)}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Daftar transaksi pengeluaran */}
                {expenses?.items?.length ? (
                  <div className="mt-4 divide-y divide-line">
                    {expenses.items.map((item) => {
                      const catVisual =
                        CATEGORY_ICON_MAP[item.kategori] ||
                        CATEGORY_ICON_MAP.Lainnya;
                      const CatIcon = catVisual.Icon;
                      return (
                        <div
                          key={item.id}
                          className="py-3 flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`h-9 w-9 rounded-control flex items-center justify-center shrink-0 ${catVisual.boxClass}`}
                            >
                              <CatIcon className="h-4 w-4" aria-hidden="true" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-ink truncate">
                                {item.keterangan}
                              </p>
                              <p className="text-xs text-muted mt-0.5">
                                {item.kategori} &bull;{' '}
                                {formatDate(item.tanggal)}
                              </p>
                            </div>
                          </div>
                          <span className="flex items-center gap-1 shrink-0">
                            <span className="text-sm font-bold text-status-late tabular-nums whitespace-nowrap">
                              -{formatRupiah(item.jumlah)}
                            </span>
                            <button
                              type="button"
                              aria-label={`Hapus pengeluaran ${item.keterangan}`}
                              title="Hapus pengeluaran"
                              onClick={() => { setExpenseDeleteError(''); setExpenseDeleteTarget(item); }}
                              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-muted transition-colors hover:bg-status-late-bg hover:text-status-late cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="mt-4 py-6 text-center text-sm text-muted border border-dashed border-line rounded-control">
                    Belum ada catatan pengeluaran pada periode ini.
                  </p>
                )}
              </div>

              <div className="border-t border-line pt-3 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-muted">
                  Total Rekapitulasi Pengeluaran
                </span>
                <span className="text-base font-bold text-status-late tabular-nums">
                  {formatRupiah(expenses?.total ?? 0)}
                </span>
              </div>
            </Card>

            <Card className="lg:col-span-5 flex flex-col justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-ink">
                  Kolektibilitas Tagihan Sewa
                </h2>
                <p className="text-xs text-muted mt-0.5">
                  Progres pelunasan tagihan periode {periodLabel}
                </p>

                {/* Progress Bar Bertingkat */}
                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-ink tabular-nums">
                      Tertagih: {formatRupiah(collectibility.tertagih)} (
                      {collectibility.persentaseTertagih}%)
                    </span>
                    <span className="text-muted tabular-nums">
                      Target: {formatRupiah(collectibility.targetTagihan)}
                    </span>
                  </div>
                  <div
                    className="h-3 w-full rounded-full bg-surface-container-high overflow-hidden flex"
                    role="progressbar"
                    aria-valuenow={collectibility.persentaseTertagih}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="Persentase kolektibilitas tagihan sewa"
                  >
                    {paidBarPct > 0 && (
                      <div
                        className="h-full bg-status-paid"
                        style={{ width: `${paidBarPct}%` }}
                      />
                    )}
                    {partialBarPct > 0 && (
                      <div
                        className="h-full bg-status-partial"
                        style={{ width: `${partialBarPct}%` }}
                      />
                    )}
                    {lateBarPct > 0 && (
                      <div
                        className="h-full bg-status-late"
                        style={{ width: `${lateBarPct}%` }}
                      />
                    )}
                  </div>
                  <p className="mt-1.5 text-xs text-muted tabular-nums">
                    Sisa Tertunggak:{' '}
                    <span className="font-semibold text-status-late">
                      {formatRupiah(collectibility.sisaTertunggak)}
                    </span>
                  </p>
                </div>

                {/* Daftar Status Tagihan */}
                <div className="mt-4 divide-y divide-line">
                  <div className="py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <StatusBadge status="lunas" />
                      <span className="text-xs text-muted tabular-nums">
                        {collectibility.buckets.lunas.count} tagihan
                      </span>
                    </div>
                    <span className="text-sm font-semibold text-ink tabular-nums">
                      {formatRupiah(collectibility.buckets.lunas.amount)}
                    </span>
                  </div>

                  <div className="py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <StatusBadge status="sebagian" />
                      <span className="text-xs text-muted tabular-nums">
                        {collectibility.buckets.sebagian.count} tagihan
                      </span>
                    </div>
                    <span className="text-sm font-semibold text-ink tabular-nums">
                      {formatRupiah(collectibility.buckets.sebagian.amount)}
                    </span>
                  </div>

                  <div className="py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <StatusBadge status="belum_bayar" />
                      <span className="text-xs text-muted tabular-nums">
                        {collectibility.buckets.belum_bayar.count} tagihan
                      </span>
                    </div>
                    <span className="text-sm font-semibold text-ink tabular-nums">
                      {formatRupiah(collectibility.buckets.belum_bayar.amount)}
                    </span>
                  </div>

                  <div className="py-2.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <StatusBadge status="telat" />
                      <span className="text-xs text-muted tabular-nums">
                        {collectibility.buckets.telat.count} tagihan
                      </span>
                    </div>
                    <span className="text-sm font-semibold text-status-late tabular-nums">
                      {formatRupiah(collectibility.buckets.telat.amount)}
                    </span>
                  </div>
                </div>
              </div>

              <Link
                to="/tagihan"
                className="inline-flex items-center justify-center gap-2 w-full min-h-[44px] px-4 py-2.5 rounded-control bg-primary-50 text-primary-600 text-sm font-semibold hover:bg-primary-100 transition-colors"
              >
                <span>Buka Kelola Tagihan &amp; Broadcast WA</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Card>
          </div>
        </>
      )}

      {expenseDeleteTarget && (
        <div className="fixed inset-0 z-[95] flex items-end justify-center bg-ink/50 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Konfirmasi hapus pengeluaran" onClick={() => !expenseDeleting && setExpenseDeleteTarget(null)}>
          <div className="w-full max-w-md rounded-t-3xl bg-surface p-5 shadow-xl sm:rounded-3xl sm:p-6" onClick={(event) => event.stopPropagation()}>
            <h2 className="text-lg font-bold text-ink">Hapus pengeluaran ini?</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {expenseDeleteTarget.keterangan} sebesar{' '}
              <strong className="text-ink">{formatRupiah(expenseDeleteTarget.jumlah)}</strong>{' '}
              akan dihapus permanen dari laporan. Gunakan untuk data tes atau salah input.
            </p>
            {expenseDeleteError && <p role="alert" className="mt-3 rounded-control bg-status-late-bg px-3 py-2 text-sm text-status-late">{expenseDeleteError}</p>}
            <div className="mt-5 grid grid-cols-2 gap-2">
              <Button type="button" variant="secondary" disabled={expenseDeleting} onClick={() => setExpenseDeleteTarget(null)}>Batal</Button>
              <Button type="button" variant="danger" disabled={expenseDeleting} onClick={confirmDeleteExpense}>
                {expenseDeleting ? 'Menghapus…' : 'Ya, Hapus'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {expenseModalOpen && (
        <div className="fixed inset-0 z-[90] flex items-end justify-center bg-ink/50 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Catat pengeluaran" onClick={() => setExpenseModalOpen(false)}>
          <form
            className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-surface p-5 shadow-xl sm:rounded-3xl sm:p-6"
            onClick={(event) => event.stopPropagation()}
            onSubmit={handleSubmitExpense}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-ink">Catat Pengeluaran</h2>
                <p className="mt-1 text-sm text-muted">Pengeluaran operasional kos pada periode laporan.</p>
              </div>
              <button type="button" aria-label="Tutup form pengeluaran" onClick={() => setExpenseModalOpen(false)} className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg text-muted hover:bg-surface-container-high">×</button>
            </div>

            <div className="mt-4 space-y-4">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-ink">Kategori</span>
                <select
                  value={expenseForm.kategori}
                  onChange={(event) => setExpenseForm((prev) => ({ ...prev, kategori: event.target.value }))}
                  className="min-h-[44px] w-full rounded-control border border-line bg-surface px-3 text-sm text-ink"
                >
                  {['Listrik', 'Air', 'Perbaikan', 'Kebersihan', 'Lainnya'].map((kategori) => (
                    <option key={kategori} value={kategori}>{kategori}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-ink">Nominal (Rp)</span>
                <input
                  inputMode="numeric"
                  value={expenseForm.nominal}
                  onChange={(event) => setExpenseForm((prev) => ({ ...prev, nominal: event.target.value.replace(/\D/g, '') }))}
                  placeholder="Contoh: 350000"
                  className="min-h-[44px] w-full rounded-control border border-line bg-surface px-3 text-sm text-ink"
                />
                {expenseForm.nominal && (
                  <span className="mt-1 block text-xs text-muted">{formatRupiah(Number(expenseForm.nominal))}</span>
                )}
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-ink">Tanggal</span>
                <input
                  type="date"
                  value={expenseForm.tanggal}
                  onChange={(event) => setExpenseForm((prev) => ({ ...prev, tanggal: event.target.value }))}
                  className="min-h-[44px] w-full rounded-control border border-line bg-surface px-3 text-sm text-ink"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-ink">Keterangan</span>
                <input
                  value={expenseForm.keterangan}
                  onChange={(event) => setExpenseForm((prev) => ({ ...prev, keterangan: event.target.value }))}
                  placeholder="Contoh: Token listrik area bersama"
                  className="min-h-[44px] w-full rounded-control border border-line bg-surface px-3 text-sm text-ink"
                />
              </label>
              {expenseError && <p role="alert" className="rounded-control bg-status-late-bg px-3 py-2 text-sm text-status-late">{expenseError}</p>}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2">
              <Button type="button" variant="secondary" onClick={() => setExpenseModalOpen(false)}>Batal</Button>
              <Button type="submit" variant="primary" disabled={expenseSaving}>
                {expenseSaving ? 'Menyimpan…' : 'Simpan'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
