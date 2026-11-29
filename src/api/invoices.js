import axios from './axios'
import { getMyTenant } from './tenants'

const USE_DUMMY =
  import.meta.env.VITE_USE_DUMMY === 'true' ||
  import.meta.env.VITE_USE_DUMMY === undefined

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function getTodayIso() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function computeInvoice(inv) {
  const jumlah = Number(inv.jumlah) || 0
  const terbayar = Number(inv.terbayar) || 0
  const sisa = Math.max(0, jumlah - terbayar)
  const todayIso = getTodayIso()

  let status = 'belum_bayar'
  if (sisa === 0) {
    status = 'lunas'
  } else if (inv.jatuhTempo && inv.jatuhTempo < todayIso) {
    status = 'telat'
  } else if (terbayar > 0) {
    status = 'sebagian'
  }

  return {
    ...inv,
    jumlah,
    terbayar,
    sisa,
    status,
  }
}

// Seed 3 bulan terakhir hingga November 2026 untuk 10 penghuni aktif (selaras dengan tenants.js & rooms.js)
let invoicesStore = [
  // ── Periode 2026-11 (November 2026) ───────────────────────────────────────
  {
    id: 'INV-2026-11-001',
    tenantId: 't-04',
    tenantNama: 'Rian Pratama',
    kamarNomor: '04',
    lantai: 1,
    kamarTipe: 'Tunggal Fan',
    periode: '2026-11',
    tanggalTerbit: '2026-11-01',
    jumlah: 1200000,
    jatuhTempo: '2026-11-01',
    terbayar: 0,
    sisa: 1200000,
    status: 'telat',
    jenis: 'otomatis',
    keterangan: '-',
    pembayaran: [],
  },
  {
    id: 'INV-2026-11-002',
    tenantId: 't-08',
    tenantNama: 'Siti Rahmawati',
    kamarNomor: '08',
    lantai: 2,
    kamarTipe: 'Tunggal',
    periode: '2026-11',
    tanggalTerbit: '2026-11-01',
    jumlah: 1000000,
    jatuhTempo: '2026-11-30',
    terbayar: 0,
    sisa: 1000000,
    status: 'belum_bayar',
    jenis: 'otomatis',
    keterangan: 'Menunggu Transfer',
    pembayaran: [],
  },
  {
    id: 'INV-2026-11-003',
    tenantId: 't-02',
    tenantNama: 'Dimas Setiawan',
    kamarNomor: '02',
    lantai: 1,
    kamarTipe: 'Tunggal AC',
    periode: '2026-11',
    tanggalTerbit: '2026-11-01',
    jumlah: 1500000,
    jatuhTempo: '2026-11-30',
    terbayar: 1000000,
    sisa: 500000,
    status: 'sebagian',
    jenis: 'otomatis',
    keterangan: 'DP Cicilan 1',
    pembayaran: [
      { tanggal: '2026-11-02T10:15:00', jumlah: 1000000, metode: 'Transfer BCA' },
    ],
  },
  {
    id: 'INV-2026-11-004',
    tenantId: 't-01',
    tenantNama: 'Andi Saputra',
    kamarNomor: '01',
    lantai: 1,
    kamarTipe: 'Tunggal AC',
    periode: '2026-11',
    tanggalTerbit: '2026-11-01',
    jumlah: 1500000,
    jatuhTempo: '2026-11-05',
    terbayar: 1500000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '4 Nov 2026, 14:15',
    pembayaran: [
      { tanggal: '2026-11-04T14:15:00', jumlah: 1500000, metode: 'Transfer BCA' },
    ],
  },
  {
    id: 'INV-2026-11-005',
    tenantId: 't-07',
    tenantNama: 'Nadia Putri',
    kamarNomor: '07',
    lantai: 2,
    kamarTipe: 'Balkon AC',
    periode: '2026-11',
    tanggalTerbit: '2026-11-01',
    jumlah: 1200000,
    jatuhTempo: '2026-11-05',
    terbayar: 1200000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '3 Nov 2026, 09:30',
    pembayaran: [
      { tanggal: '2026-11-03T09:30:00', jumlah: 1200000, metode: 'Tunai' },
    ],
  },
  {
    id: 'INV-2026-11-006',
    tenantId: 't-05',
    tenantNama: 'Budi Santoso',
    kamarNomor: '05',
    lantai: 1,
    kamarTipe: 'Ganda AC',
    periode: '2026-11',
    tanggalTerbit: '2026-11-01',
    jumlah: 1800000,
    jatuhTempo: '2026-11-03',
    terbayar: 1800000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '2 Nov 2026, 18:40',
    pembayaran: [
      { tanggal: '2026-11-02T18:40:00', jumlah: 1800000, metode: 'QRIS CeKost' },
    ],
  },
  {
    id: 'INV-2026-11-007',
    tenantId: 't-03',
    tenantNama: 'Reza F.',
    kamarNomor: '03',
    lantai: 1,
    kamarTipe: 'Tunggal AC',
    periode: '2026-11',
    tanggalTerbit: '2026-11-01',
    jumlah: 1500000,
    jatuhTempo: '2026-11-05',
    terbayar: 1500000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '1 Nov 2026, 08:00',
    pembayaran: [
      { tanggal: '2026-11-01T08:00:00', jumlah: 1500000, metode: 'Transfer BCA' },
    ],
  },
  {
    id: 'INV-2026-11-008',
    tenantId: 't-09',
    tenantNama: 'Farhan H.',
    kamarNomor: '09',
    lantai: 2,
    kamarTipe: 'Tunggal AC',
    periode: '2026-11',
    tanggalTerbit: '2026-11-01',
    jumlah: 1000000,
    jatuhTempo: '2026-11-06',
    terbayar: 1000000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '3 Nov 2026, 20:10',
    pembayaran: [
      { tanggal: '2026-11-03T20:10:00', jumlah: 1000000, metode: 'QRIS CeKost' },
    ],
  },
  {
    id: 'INV-2026-11-009',
    tenantId: 't-10',
    tenantNama: 'Agus T.',
    kamarNomor: '10',
    lantai: 2,
    kamarTipe: 'Tunggal AC',
    periode: '2026-11',
    tanggalTerbit: '2026-11-01',
    jumlah: 1400000,
    jatuhTempo: '2026-11-05',
    terbayar: 1400000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '4 Nov 2026, 17:00',
    pembayaran: [
      { tanggal: '2026-11-04T17:00:00', jumlah: 1400000, metode: 'Tunai' },
    ],
  },
  {
    id: 'INV-2026-11-010',
    tenantId: 't-12',
    tenantNama: 'Dewi A.',
    kamarNomor: '12',
    lantai: 2,
    kamarTipe: 'Balkon',
    periode: '2026-11',
    tanggalTerbit: '2026-11-01',
    jumlah: 1300000,
    jatuhTempo: '2026-11-02',
    terbayar: 1300000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '2 Nov 2026, 11:25',
    pembayaran: [
      { tanggal: '2026-11-02T11:25:00', jumlah: 1300000, metode: 'Transfer BCA' },
    ],
  },

  // ── Periode 2026-10 (Oktober 2026) ────────────────────────────────────────
  {
    id: 'INV-2026-10-001',
    tenantId: 't-01',
    tenantNama: 'Andi Saputra',
    kamarNomor: '01',
    lantai: 1,
    kamarTipe: 'Tunggal AC',
    periode: '2026-10',
    tanggalTerbit: '2026-10-01',
    jumlah: 1500000,
    jatuhTempo: '2026-10-05',
    terbayar: 1500000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '3 Okt 2026, 10:10',
    pembayaran: [
      { tanggal: '2026-10-03T10:10:00', jumlah: 1500000, metode: 'Transfer BCA' },
    ],
  },
  {
    id: 'INV-2026-10-002',
    tenantId: 't-02',
    tenantNama: 'Dimas Setiawan',
    kamarNomor: '02',
    lantai: 1,
    kamarTipe: 'Tunggal AC',
    periode: '2026-10',
    tanggalTerbit: '2026-10-01',
    jumlah: 1500000,
    jatuhTempo: '2026-10-05',
    terbayar: 1500000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '4 Okt 2026, 15:20',
    pembayaran: [
      { tanggal: '2026-10-04T15:20:00', jumlah: 1500000, metode: 'QRIS CeKost' },
    ],
  },
  {
    id: 'INV-2026-10-003',
    tenantId: 't-03',
    tenantNama: 'Reza F.',
    kamarNomor: '03',
    lantai: 1,
    kamarTipe: 'Tunggal AC',
    periode: '2026-10',
    tanggalTerbit: '2026-10-01',
    jumlah: 1500000,
    jatuhTempo: '2026-10-15',
    terbayar: 1500000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '14 Okt 2026, 09:00',
    pembayaran: [
      { tanggal: '2026-10-14T09:00:00', jumlah: 1500000, metode: 'Transfer BCA' },
    ],
  },
  {
    id: 'INV-2026-10-004',
    tenantId: 't-04',
    tenantNama: 'Rian Pratama',
    kamarNomor: '04',
    lantai: 1,
    kamarTipe: 'Tunggal Fan',
    periode: '2026-10',
    tanggalTerbit: '2026-10-01',
    jumlah: 1200000,
    jatuhTempo: '2026-10-01',
    terbayar: 1200000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '2 Okt 2026, 16:40',
    pembayaran: [
      { tanggal: '2026-10-02T16:40:00', jumlah: 1200000, metode: 'Tunai' },
    ],
  },
  {
    id: 'INV-2026-10-005',
    tenantId: 't-05',
    tenantNama: 'Budi Santoso',
    kamarNomor: '05',
    lantai: 1,
    kamarTipe: 'Ganda AC',
    periode: '2026-10',
    tanggalTerbit: '2026-10-01',
    jumlah: 1800000,
    jatuhTempo: '2026-10-10',
    terbayar: 1800000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '9 Okt 2026, 11:15',
    pembayaran: [
      { tanggal: '2026-10-09T11:15:00', jumlah: 1800000, metode: 'QRIS CeKost' },
    ],
  },
  {
    id: 'INV-2026-10-006',
    tenantId: 't-07',
    tenantNama: 'Nadia Putri',
    kamarNomor: '07',
    lantai: 2,
    kamarTipe: 'Balkon AC',
    periode: '2026-10',
    tanggalTerbit: '2026-10-01',
    jumlah: 1200000,
    jatuhTempo: '2026-10-05',
    terbayar: 1200000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '5 Okt 2026, 13:05',
    pembayaran: [
      { tanggal: '2026-10-05T13:05:00', jumlah: 1200000, metode: 'Tunai' },
    ],
  },
  {
    id: 'INV-2026-10-007',
    tenantId: 't-08',
    tenantNama: 'Siti Rahmawati',
    kamarNomor: '08',
    lantai: 2,
    kamarTipe: 'Tunggal',
    periode: '2026-10',
    tanggalTerbit: '2026-10-01',
    jumlah: 1000000,
    jatuhTempo: '2026-10-05',
    terbayar: 1000000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '4 Okt 2026, 19:20',
    pembayaran: [
      { tanggal: '2026-10-04T19:20:00', jumlah: 1000000, metode: 'Transfer BCA' },
    ],
  },
  {
    id: 'INV-2026-10-008',
    tenantId: 't-09',
    tenantNama: 'Farhan H.',
    kamarNomor: '09',
    lantai: 2,
    kamarTipe: 'Tunggal AC',
    periode: '2026-10',
    tanggalTerbit: '2026-10-01',
    jumlah: 1000000,
    jatuhTempo: '2026-10-20',
    terbayar: 1000000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '19 Okt 2026, 14:30',
    pembayaran: [
      { tanggal: '2026-10-19T14:30:00', jumlah: 1000000, metode: 'QRIS CeKost' },
    ],
  },
  {
    id: 'INV-2026-10-009',
    tenantId: 't-10',
    tenantNama: 'Agus T.',
    kamarNomor: '10',
    lantai: 2,
    kamarTipe: 'Tunggal AC',
    periode: '2026-10',
    tanggalTerbit: '2026-10-01',
    jumlah: 1400000,
    jatuhTempo: '2026-10-12',
    terbayar: 1400000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '11 Okt 2026, 10:00',
    pembayaran: [
      { tanggal: '2026-10-11T10:00:00', jumlah: 1400000, metode: 'Tunai' },
    ],
  },
  {
    id: 'INV-2026-10-010',
    tenantId: 't-12',
    tenantNama: 'Dewi A.',
    kamarNomor: '12',
    lantai: 2,
    kamarTipe: 'Balkon',
    periode: '2026-10',
    tanggalTerbit: '2026-10-01',
    jumlah: 1300000,
    jatuhTempo: '2026-10-18',
    terbayar: 1300000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '17 Okt 2026, 11:45',
    pembayaran: [
      { tanggal: '2026-10-17T11:45:00', jumlah: 1300000, metode: 'Transfer BCA' },
    ],
  },

  // ── Periode 2026-09 (September 2026) ──────────────────────────────────────
  {
    id: 'INV-2026-09-001',
    tenantId: 't-01',
    tenantNama: 'Andi Saputra',
    kamarNomor: '01',
    lantai: 1,
    kamarTipe: 'Tunggal AC',
    periode: '2026-09',
    tanggalTerbit: '2026-09-01',
    jumlah: 1500000,
    jatuhTempo: '2026-09-05',
    terbayar: 1500000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '3 Sep 2026, 09:30',
    pembayaran: [
      { tanggal: '2026-09-03T09:30:00', jumlah: 1500000, metode: 'Transfer BCA' },
    ],
  },
  {
    id: 'INV-2026-09-002',
    tenantId: 't-02',
    tenantNama: 'Dimas Setiawan',
    kamarNomor: '02',
    lantai: 1,
    kamarTipe: 'Tunggal AC',
    periode: '2026-09',
    tanggalTerbit: '2026-09-01',
    jumlah: 1500000,
    jatuhTempo: '2026-09-05',
    terbayar: 1500000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '4 Sep 2026, 11:00',
    pembayaran: [
      { tanggal: '2026-09-04T11:00:00', jumlah: 1500000, metode: 'Transfer BCA' },
    ],
  },
  {
    id: 'INV-2026-09-003',
    tenantId: 't-03',
    tenantNama: 'Reza F.',
    kamarNomor: '03',
    lantai: 1,
    kamarTipe: 'Tunggal AC',
    periode: '2026-09',
    tanggalTerbit: '2026-09-01',
    jumlah: 1500000,
    jatuhTempo: '2026-09-15',
    terbayar: 1500000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '13 Sep 2026, 15:10',
    pembayaran: [
      { tanggal: '2026-09-13T15:10:00', jumlah: 1500000, metode: 'QRIS CeKost' },
    ],
  },
  {
    id: 'INV-2026-09-004',
    tenantId: 't-04',
    tenantNama: 'Rian Pratama',
    kamarNomor: '04',
    lantai: 1,
    kamarTipe: 'Tunggal Fan',
    periode: '2026-09',
    tanggalTerbit: '2026-09-01',
    jumlah: 1200000,
    jatuhTempo: '2026-09-01',
    terbayar: 1200000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '1 Sep 2026, 17:00',
    pembayaran: [
      { tanggal: '2026-09-01T17:00:00', jumlah: 1200000, metode: 'Tunai' },
    ],
  },
  {
    id: 'INV-2026-09-005',
    tenantId: 't-05',
    tenantNama: 'Budi Santoso',
    kamarNomor: '05',
    lantai: 1,
    kamarTipe: 'Ganda AC',
    periode: '2026-09',
    tanggalTerbit: '2026-09-01',
    jumlah: 1800000,
    jatuhTempo: '2026-09-10',
    terbayar: 1800000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '8 Sep 2026, 10:45',
    pembayaran: [
      { tanggal: '2026-09-08T10:45:00', jumlah: 1800000, metode: 'QRIS CeKost' },
    ],
  },
  {
    id: 'INV-2026-09-006',
    tenantId: 't-07',
    tenantNama: 'Nadia Putri',
    kamarNomor: '07',
    lantai: 2,
    kamarTipe: 'Balkon AC',
    periode: '2026-09',
    tanggalTerbit: '2026-09-01',
    jumlah: 1200000,
    jatuhTempo: '2026-09-05',
    terbayar: 1200000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '5 Sep 2026, 12:30',
    pembayaran: [
      { tanggal: '2026-09-05T12:30:00', jumlah: 1200000, metode: 'Tunai' },
    ],
  },
  {
    id: 'INV-2026-09-007',
    tenantId: 't-08',
    tenantNama: 'Siti Rahmawati',
    kamarNomor: '08',
    lantai: 2,
    kamarTipe: 'Tunggal',
    periode: '2026-09',
    tanggalTerbit: '2026-09-01',
    jumlah: 1000000,
    jatuhTempo: '2026-09-05',
    terbayar: 1000000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '5 Sep 2026, 18:10',
    pembayaran: [
      { tanggal: '2026-09-05T18:10:00', jumlah: 1000000, metode: 'Transfer BCA' },
    ],
  },
  {
    id: 'INV-2026-09-008',
    tenantId: 't-09',
    tenantNama: 'Farhan H.',
    kamarNomor: '09',
    lantai: 2,
    kamarTipe: 'Tunggal AC',
    periode: '2026-09',
    tanggalTerbit: '2026-09-01',
    jumlah: 1000000,
    jatuhTempo: '2026-09-20',
    terbayar: 1000000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '19 Sep 2026, 16:00',
    pembayaran: [
      { tanggal: '2026-09-19T16:00:00', jumlah: 1000000, metode: 'QRIS CeKost' },
    ],
  },
  {
    id: 'INV-2026-09-009',
    tenantId: 't-10',
    tenantNama: 'Agus T.',
    kamarNomor: '10',
    lantai: 2,
    kamarTipe: 'Tunggal AC',
    periode: '2026-09',
    tanggalTerbit: '2026-09-01',
    jumlah: 1400000,
    jatuhTempo: '2026-09-12',
    terbayar: 1400000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '12 Sep 2026, 09:50',
    pembayaran: [
      { tanggal: '2026-09-12T09:50:00', jumlah: 1400000, metode: 'Tunai' },
    ],
  },
  {
    id: 'INV-2026-09-010',
    tenantId: 't-12',
    tenantNama: 'Dewi A.',
    kamarNomor: '12',
    lantai: 2,
    kamarTipe: 'Balkon',
    periode: '2026-09',
    tanggalTerbit: '2026-09-01',
    jumlah: 1300000,
    jatuhTempo: '2026-09-18',
    terbayar: 1300000,
    sisa: 0,
    status: 'lunas',
    jenis: 'otomatis',
    keterangan: '18 Sep 2026, 13:20',
    pembayaran: [
      { tanggal: '2026-09-18T13:20:00', jumlah: 1300000, metode: 'Transfer BCA' },
    ],
  },
]

export async function getInvoices(period) {
  if (USE_DUMMY) {
    await wait(250)
    const list = invoicesStore
      .filter((inv) => (!period ? true : inv.periode === period))
      .map(computeInvoice)
    return {
      success: true,
      message: 'Daftar tagihan berhasil dimuat',
      data: list,
    }
  }
  const { data } = await axios.get('/invoices', {
    params: period ? { period } : undefined,
  })
  return data
}

export async function getInvoice(id) {
  if (USE_DUMMY) {
    await wait(200)
    const found = invoicesStore.find((inv) => inv.id === id)
    if (!found) {
      throw new Error('Tagihan tidak ditemukan.')
    }
    return {
      success: true,
      message: 'Detail tagihan berhasil dimuat',
      data: computeInvoice(found),
    }
  }
  const { data } = await axios.get(`/invoices/${id}`)
  return data
}

export async function createPayment(invoiceId, payload) {
  if (USE_DUMMY) {
    await wait(250)
    const idx = invoicesStore.findIndex((inv) => inv.id === invoiceId)
    if (idx === -1) {
      throw new Error('Tagihan tidak ditemukan.')
    }

    const existing = computeInvoice(invoicesStore[idx])
    if (existing.status === 'lunas' || existing.sisa <= 0) {
      throw new Error('Tagihan ini sudah lunas.')
    }

    const bayar = Number(payload?.jumlah) || 0
    if (bayar <= 0) {
      throw new Error('Nominal pembayaran harus lebih dari Rp 0.')
    }
    if (bayar > existing.sisa) {
      throw new Error('Nominal pembayaran tidak boleh melebihi sisa tagihan.')
    }

    const newPayment = {
      tanggal: payload.tanggal || getTodayIso(),
      jumlah: bayar,
      metode: payload.metode || 'transfer',
      ...(payload.catatan ? { catatan: payload.catatan } : {}),
      ...(payload.buktiNama ? { buktiNama: payload.buktiNama } : {}),
    }

    const updatedTerbayar = existing.terbayar + bayar
    const updatedSisa = Math.max(0, existing.jumlah - updatedTerbayar)
    const updatedStatus = updatedSisa === 0 ? 'lunas' : 'sebagian'

    const updatedInvoice = {
      ...existing,
      terbayar: updatedTerbayar,
      sisa: updatedSisa,
      status: updatedStatus,
      keterangan: payload.catatan || existing.keterangan,
      pembayaran: [...(existing.pembayaran || []), newPayment],
    }

    invoicesStore = invoicesStore.map((inv) =>
      inv.id === invoiceId ? updatedInvoice : inv
    )

    return {
      success: true,
      message: 'Pembayaran berhasil dicatat',
      data: updatedInvoice,
    }
  }
  const { data } = await axios.post(`/invoices/${invoiceId}/payments`, payload)
  return data
}

export async function getMyInvoices(userId) {
  if (USE_DUMMY) {
    await wait(200)
    const tenantRes = await getMyTenant(userId)
    const tenantId = tenantRes?.data?.id
    const list = invoicesStore
      .filter((inv) => inv.tenantId === tenantId)
      .map(computeInvoice)
      .sort((a, b) => b.periode.localeCompare(a.periode))
    return {
      success: true,
      message: 'Daftar tagihan penghuni berhasil dimuat',
      data: list,
    }
  }
  const { data } = await axios.get('/invoices/me')
  return data
}

export async function getMyPayments(userId) {
  if (USE_DUMMY) {
    const invRes = await getMyInvoices(userId)
    const invoices = invRes?.data || []
    const payments = invoices
      .flatMap((inv) =>
        (inv.pembayaran || []).map((p, idx) => ({
          id: `${inv.id}-pay-${idx + 1}`,
          invoiceId: inv.id,
          periode: inv.periode,
          tanggal: p.tanggal,
          jumlah: Number(p.jumlah) || 0,
          metode: p.metode || 'Transfer Bank',
          status: inv.status,
        }))
      )
      .sort((a, b) => String(b.tanggal).localeCompare(String(a.tanggal)))
    return {
      success: true,
      message: 'Riwayat pembayaran berhasil dimuat',
      data: payments,
    }
  }
  const { data } = await axios.get('/payments/me')
  return data
}
