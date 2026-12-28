import api from './axios';
import { getInvoices } from './invoices';
import { getRooms } from './rooms';

import { USE_DUMMY } from './mode';

const EXPENSE_CATEGORIES = [
  'Listrik',
  'Air',
  'Perbaikan',
  'Kebersihan',
  'Lainnya',
];

const SHORT_MONTHS_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

const EXPENSES_SEED = [
  // Juni 2026
  {
    id: 'EXP-2026-06-01',
    tanggal: '2026-06-05',
    kategori: 'Listrik',
    jumlah: 1120000,
    keterangan: 'Token Listrik Area Umum & Pompa Air',
  },
  {
    id: 'EXP-2026-06-02',
    tanggal: '2026-06-10',
    kategori: 'Air',
    jumlah: 340000,
    keterangan: 'Tagihan PDAM',
  },
  {
    id: 'EXP-2026-06-14',
    tanggal: '2026-06-14',
    kategori: 'Kebersihan',
    jumlah: 250000,
    keterangan: 'Iuran Kebersihan & Angkut Sampah',
  },
  {
    id: 'EXP-2026-06-21',
    tanggal: '2026-06-21',
    kategori: 'Lainnya',
    jumlah: 320000,
    keterangan: 'Langganan WiFi Fiber 100 Mbps',
  },

  // Juli 2026
  {
    id: 'EXP-2026-07-04',
    tanggal: '2026-07-04',
    kategori: 'Listrik',
    jumlah: 1180000,
    keterangan: 'Token Listrik Area Umum & Koridor',
  },
  {
    id: 'EXP-2026-07-10',
    tanggal: '2026-07-10',
    kategori: 'Air',
    jumlah: 360000,
    keterangan: 'Tagihan PDAM',
  },
  {
    id: 'EXP-2026-07-18',
    tanggal: '2026-07-18',
    kategori: 'Perbaikan',
    jumlah: 550000,
    keterangan: 'Servis AC Ruang Bersama & Cek Pipa',
  },
  {
    id: 'EXP-2026-07-22',
    tanggal: '2026-07-22',
    kategori: 'Kebersihan',
    jumlah: 250000,
    keterangan: 'Iuran Kebersihan & Alat Pel Lantai',
  },
  {
    id: 'EXP-2026-07-25',
    tanggal: '2026-07-25',
    kategori: 'Lainnya',
    jumlah: 320000,
    keterangan: 'Langganan WiFi Fiber 100 Mbps',
  },

  // Agustus 2026
  {
    id: 'EXP-2026-08-05',
    tanggal: '2026-08-05',
    kategori: 'Listrik',
    jumlah: 1150000,
    keterangan: 'Token Listrik Area Umum & Pompa Air',
  },
  {
    id: 'EXP-2026-08-11',
    tanggal: '2026-08-11',
    kategori: 'Air',
    jumlah: 350000,
    keterangan: 'Tagihan PDAM',
  },
  {
    id: 'EXP-2026-08-16',
    tanggal: '2026-08-16',
    kategori: 'Kebersihan',
    jumlah: 250000,
    keterangan: 'Iuran Kebersihan & Disinfektan',
  },
  {
    id: 'EXP-2026-08-22',
    tanggal: '2026-08-22',
    kategori: 'Lainnya',
    jumlah: 320000,
    keterangan: 'Langganan WiFi Fiber 100 Mbps',
  },

  // September 2026
  {
    id: 'EXP-2026-09-04',
    tanggal: '2026-09-04',
    kategori: 'Listrik',
    jumlah: 1210000,
    keterangan: 'Token Listrik Area Umum & Lantai 1-2',
  },
  {
    id: 'EXP-2026-09-10',
    tanggal: '2026-09-10',
    kategori: 'Air',
    jumlah: 375000,
    keterangan: 'Tagihan PDAM',
  },
  {
    id: 'EXP-2026-09-15',
    tanggal: '2026-09-15',
    kategori: 'Perbaikan',
    jumlah: 420000,
    keterangan: 'Penggantian Kran & Lampu Lorong Lantai 2',
  },
  {
    id: 'EXP-2026-09-20',
    tanggal: '2026-09-20',
    kategori: 'Kebersihan',
    jumlah: 250000,
    keterangan: 'Iuran Kebersihan & Angkut Sampah',
  },
  {
    id: 'EXP-2026-09-24',
    tanggal: '2026-09-24',
    kategori: 'Lainnya',
    jumlah: 320000,
    keterangan: 'Langganan WiFi Fiber 100 Mbps',
  },

  // Oktober 2026
  {
    id: 'EXP-2026-10-05',
    tanggal: '2026-10-05',
    kategori: 'Listrik',
    jumlah: 1190000,
    keterangan: 'Token Listrik Area Umum & Pompa Air',
  },
  {
    id: 'EXP-2026-10-10',
    tanggal: '2026-10-10',
    kategori: 'Air',
    jumlah: 365000,
    keterangan: 'Tagihan PDAM',
  },
  {
    id: 'EXP-2026-10-17',
    tanggal: '2026-10-17',
    kategori: 'Perbaikan',
    jumlah: 285000,
    keterangan: 'Perbaikan Engsel Pintu Gerbang',
  },
  {
    id: 'EXP-2026-10-20',
    tanggal: '2026-10-20',
    kategori: 'Kebersihan',
    jumlah: 250000,
    keterangan: 'Iuran Kebersihan & Angkut Sampah',
  },
  {
    id: 'EXP-2026-10-25',
    tanggal: '2026-10-25',
    kategori: 'Lainnya',
    jumlah: 320000,
    keterangan: 'Langganan WiFi Fiber 100 Mbps',
  },

  // November 2026
  {
    id: 'EXP-2026-11-03',
    tanggal: '2026-11-03',
    kategori: 'Listrik',
    jumlah: 1180000,
    keterangan: 'Token Listrik Area Umum & Pompa Air',
  },
  {
    id: 'EXP-2026-11-08',
    tanggal: '2026-11-08',
    kategori: 'Air',
    jumlah: 350000,
    keterangan: 'Tagihan PDAM & Kebersihan Toren',
  },
  {
    id: 'EXP-2026-11-12',
    tanggal: '2026-11-12',
    kategori: 'Perbaikan',
    jumlah: 350000,
    keterangan: 'Cuci AC Rutin 2 Unit Kamar',
  },
  {
    id: 'EXP-2026-11-18',
    tanggal: '2026-11-18',
    kategori: 'Kebersihan',
    jumlah: 250000,
    keterangan: 'Iuran Kebersihan & Angkut Sampah',
  },
  {
    id: 'EXP-2026-11-22',
    tanggal: '2026-11-22',
    kategori: 'Lainnya',
    jumlah: 320000,
    keterangan: 'Langganan WiFi Fiber 100 Mbps',
  },
];

function normalizePeriodPrefix(period) {
  if (!period) {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }
  return String(period);
}

function getPreviousMonthPeriod(period) {
  const [yStr, mStr] = period.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (!year || !month) return null;
  if (month === 1) return `${year - 1}-12`;
  return `${year}-${String(month - 1).padStart(2, '0')}`;
}

function sumPaymentsByPrefix(invoices, prefix) {
  let total = 0;
  let paymentCount = 0;
  for (const inv of invoices) {
    if (!Array.isArray(inv.pembayaran)) continue;
    for (const p of inv.pembayaran) {
      if (typeof p.tanggal === 'string' && p.tanggal.startsWith(prefix)) {
        total += Number(p.jumlah) || 0;
        paymentCount += 1;
      }
    }
  }
  return { total, paymentCount };
}

function buildCollectibility(invoices, prefix) {
  const periodInvoices = invoices.filter(
    (inv) => typeof inv.periode === 'string' && inv.periode.startsWith(prefix)
  );

  const buckets = {
    lunas: { count: 0, amount: 0 },
    sebagian: { count: 0, amount: 0 },
    belum_bayar: { count: 0, amount: 0 },
    telat: { count: 0, amount: 0 },
  };

  let targetTagihan = 0;
  let tertagih = 0;
  let sisaTertunggak = 0;

  for (const inv of periodInvoices) {
    const jumlah = Number(inv.jumlah) || 0;
    const terbayar = Number(inv.terbayar) || 0;
    const sisa = Number(inv.sisa) || 0;
    targetTagihan += jumlah;
    tertagih += terbayar;
    sisaTertunggak += sisa;

    const status = inv.status;
    if (status === 'lunas') {
      buckets.lunas.count += 1;
      buckets.lunas.amount += terbayar;
    } else if (status === 'sebagian') {
      buckets.sebagian.count += 1;
      buckets.sebagian.amount += terbayar;
    } else if (status === 'telat') {
      buckets.telat.count += 1;
      buckets.telat.amount += sisa;
    } else {
      buckets.belum_bayar.count += 1;
      buckets.belum_bayar.amount += sisa;
    }
  }

  const persentaseTertagih =
    targetTagihan > 0 ? Math.round((tertagih / targetTagihan) * 100) : 0;

  return {
    totalCount: periodInvoices.length,
    targetTagihan,
    tertagih,
    sisaTertunggak,
    persentaseTertagih,
    buckets,
  };
}

export async function getReportSummary(period) {
  if (!USE_DUMMY) {
    const { data } = await api.get('/reports/summary', { params: { period } });
    return data;
  }

  const prefix = normalizePeriodPrefix(period);
  const isMonth = /^\d{4}-\d{2}$/.test(prefix);

  const [invRes, roomsRes] = await Promise.all([getInvoices(), getRooms()]);
  const allInvoices = invRes?.data ?? [];
  const rooms = roomsRes?.data ?? [];

  const { total: totalPemasukan, paymentCount } = sumPaymentsByPrefix(
    allInvoices,
    prefix
  );

  const periodExpenses = EXPENSES_SEED.filter((e) =>
    e.tanggal.startsWith(prefix)
  );
  const totalPengeluaran = periodExpenses.reduce(
    (sum, item) => sum + item.jumlah,
    0
  );

  let prevPemasukan = 0;
  let prevPeriodLabel = '';
  if (isMonth) {
    const prev = getPreviousMonthPeriod(prefix);
    if (prev) {
      prevPemasukan = sumPaymentsByPrefix(allInvoices, prev).total;
      const [, prevM] = prev.split('-');
      prevPeriodLabel = SHORT_MONTHS_ID[Number(prevM) - 1] || '';
    }
  } else {
    const prevYear = String(Number(prefix) - 1);
    prevPemasukan = sumPaymentsByPrefix(allInvoices, prevYear).total;
    prevPeriodLabel = `Tahun ${prevYear}`;
  }

  const growthPercent =
    prevPemasukan > 0
      ? Math.round(((totalPemasukan - prevPemasukan) / prevPemasukan) * 1000) /
        10
      : null;

  const netProfit = totalPemasukan - totalPengeluaran;
  const profitMargin =
    totalPemasukan > 0
      ? Math.round((netProfit / totalPemasukan) * 1000) / 10
      : 0;

  const totalRooms = rooms.length;
  const occupiedRooms = rooms.filter((r) => r.status === 'terisi').length;
  const occupancyPct =
    totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0;

  const collectibility = buildCollectibility(allInvoices, prefix);

  return {
    success: true,
    message: 'Ringkasan laporan berhasil dimuat.',
    data: {
      period: prefix,
      totalPemasukan,
      paymentCount,
      prevPemasukan,
      prevPeriodLabel,
      growthPercent,
      totalPengeluaran,
      expenseCount: periodExpenses.length,
      netProfit,
      profitMargin,
      occupancyPct,
      occupiedRooms,
      totalRooms,
      collectibility,
    },
  };
}

export async function getMonthlyIncome(year) {
  if (!USE_DUMMY) {
    const { data } = await api.get('/reports/monthly-income', {
      params: { year },
    });
    return data;
  }

  const targetYear = String(year || new Date().getFullYear());
  const invRes = await getInvoices();
  const allInvoices = invRes?.data ?? [];

  const months = SHORT_MONTHS_ID.map((label, idx) => {
    const monthNum = String(idx + 1).padStart(2, '0');
    const prefix = `${targetYear}-${monthNum}`;
    const pemasukan = sumPaymentsByPrefix(allInvoices, prefix).total;
    const pengeluaran = EXPENSES_SEED.filter((e) =>
      e.tanggal.startsWith(prefix)
    ).reduce((sum, item) => sum + item.jumlah, 0);

    return {
      month: idx + 1,
      period: prefix,
      label,
      pemasukan,
      pengeluaran,
    };
  });

  return {
    success: true,
    message: 'Tren arus kas bulanan berhasil dimuat.',
    data: months,
  };
}

export async function getOccupancy(period) {
  if (!USE_DUMMY) {
    const { data } = await api.get('/reports/occupancy', {
      params: { period },
    });
    return data;
  }

  const roomsRes = await getRooms();
  const rooms = roomsRes?.data ?? [];

  const totalRooms = rooms.length;
  const occupied = rooms.filter((r) => r.status === 'terisi');
  const available = rooms.filter((r) => r.status === 'tersedia');
  const repair = rooms.filter((r) => r.status === 'perbaikan');

  const occupancyPct =
    totalRooms > 0 ? Math.round((occupied.length / totalRooms) * 100) : 0;
  const availablePct =
    totalRooms > 0 ? Math.round((available.length / totalRooms) * 100) : 0;
  const repairPct =
    totalRooms > 0 ? Math.round((repair.length / totalRooms) * 100) : 0;

  const fullRevenue = rooms.reduce((sum, r) => sum + (Number(r.harga) || 0), 0);
  const vacantPotential = available.reduce(
    (sum, r) => sum + (Number(r.harga) || 0),
    0
  );

  return {
    success: true,
    message: 'Ringkasan okupansi berhasil dimuat.',
    data: {
      period: normalizePeriodPrefix(period),
      totalRooms,
      occupiedCount: occupied.length,
      availableCount: available.length,
      repairCount: repair.length,
      occupancyPct,
      availablePct,
      repairPct,
      availableNumbers: available.map((r) => r.nomor),
      fullRevenue,
      vacantPotential,
    },
  };
}

export async function getExpenseBreakdown(period) {
  if (!USE_DUMMY) {
    const { data } = await api.get('/reports/expenses', { params: { period } });
    return data;
  }

  const prefix = normalizePeriodPrefix(period);
  const items = EXPENSES_SEED.filter((e) =>
    e.tanggal.startsWith(prefix)
  ).sort((a, b) => b.tanggal.localeCompare(a.tanggal));

  const total = items.reduce((sum, item) => sum + item.jumlah, 0);

  const byCategoryMap = new Map();
  for (const cat of EXPENSE_CATEGORIES) {
    byCategoryMap.set(cat, 0);
  }
  for (const item of items) {
    const key = EXPENSE_CATEGORIES.includes(item.kategori)
      ? item.kategori
      : 'Lainnya';
    byCategoryMap.set(key, (byCategoryMap.get(key) || 0) + item.jumlah);
  }

  const categories = EXPENSE_CATEGORIES.map((kategori) => {
    const jumlah = byCategoryMap.get(kategori) || 0;
    const persentase = total > 0 ? Math.round((jumlah / total) * 100) : 0;
    return { kategori, jumlah, persentase };
  });

  return {
    success: true,
    message: 'Rincian pengeluaran berhasil dimuat.',
    data: {
      period: prefix,
      total,
      items,
      categories,
    },
  };
}

export async function createExpense(payload) {
  if (!USE_DUMMY) {
    const { data } = await api.post('/reports/expenses', payload);
    return data;
  }
  return {
    success: true,
    message: 'Pengeluaran berhasil dicatat',
    data: payload,
  };
}

export async function deleteExpense(id) {
  if (!USE_DUMMY) {
    const { data } = await api.delete(`/reports/expenses/${id}`);
    return data;
  }
  const index = EXPENSES_SEED.findIndex((expense) => String(expense.id) === String(id));
  if (index === -1) throw new Error('Pengeluaran tidak ditemukan.');
  EXPENSES_SEED.splice(index, 1);
  return { success: true, message: 'Pengeluaran berhasil dihapus' };
}
