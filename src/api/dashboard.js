import api from './axios'
import { getInvoices } from './invoices'

const USE_DUMMY =
  import.meta.env.VITE_USE_DUMMY === 'true' ||
  import.meta.env.VITE_USE_DUMMY === undefined

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const dummyOwnerSummary = {
  occupancy: {
    occupied: 10,
    total: 12,
    percentage: 83.3,
    emptyRooms: ['06', '11'],
  },
  incomeThisMonth: 14500000,
  incomeGrowth: '+8%',
  totalOverdue: 3200000,
  overdueCount: 3,
  urgentInvoices: [
    {
      id: 'inv-04',
      tenantName: 'Rian Pratama',
      roomNumber: '04',
      roomType: 'Standard Lt 1',
      amount: 1200000,
      dueDate: '2026-11-01',
      daysLate: 4,
      status: 'telat',
      note: 'Jatuh tempo 1 Nov (Telat 4 hari)',
    },
    {
      id: 'inv-08',
      tenantName: 'Siti Rahmawati',
      roomNumber: '08',
      roomType: 'Deluks Lt 2',
      amount: 1000000,
      dueDate: '2026-11-05',
      daysLate: 0,
      status: 'belum_bayar',
      note: 'Jatuh tempo hari ini (5 Nov 2026)',
    },
    {
      id: 'inv-02',
      tenantName: 'Dimas Setiawan',
      roomNumber: '02',
      roomType: 'VIP Lt 1',
      amount: 500000,
      totalAmount: 1500000,
      dueDate: '2026-11-03',
      daysLate: 2,
      status: 'sebagian',
      note: 'Sisa dari Rp 1.500.000 • JT 3 Nov 2026',
    },
  ],
  recentPayments: [
    {
      id: 'pay-01',
      tenantName: 'Andi Saputra',
      roomNumber: '01',
      roomFloor: 1,
      amount: 1500000,
      method: 'BCA',
      date: '2026-11-04T14:20:00',
      status: 'lunas',
    },
    {
      id: 'pay-02',
      tenantName: 'Nadia Putri',
      roomNumber: '07',
      roomFloor: 2,
      amount: 1200000,
      method: 'Tunai',
      date: '2026-11-03T09:15:00',
      status: 'lunas',
    },
    {
      id: 'pay-03',
      tenantName: 'Budi Santoso',
      roomNumber: '05',
      roomFloor: 1,
      amount: 1800000,
      method: 'QRIS',
      date: '2026-11-02T19:40:00',
      status: 'lunas',
    },
  ],
  roomMosaic: [
    { number: '01', tenant: 'Andi S.', floor: 1, type: 'AC', price: 1500000, status: 'terisi' },
    { number: '02', tenant: 'Dimas S.', floor: 1, type: 'AC', price: 1500000, status: 'sebagian', note: 'Sisa 500rb' },
    { number: '03', tenant: 'Reza F.', floor: 1, type: 'AC', price: 1500000, status: 'terisi' },
    { number: '04', tenant: 'Rian P.', floor: 1, type: 'Fan', price: 1200000, status: 'telat' },
    { number: '05', tenant: 'Budi S.', floor: 1, type: 'AC VIP', price: 1800000, status: 'terisi' },
    { number: '06', tenant: 'Siap Huni', floor: 1, type: 'Non-AC', price: 1100000, status: 'tersedia' },
    { number: '07', tenant: 'Nadia P.', floor: 2, type: 'Balkon', price: 1200000, status: 'terisi' },
    { number: '08', tenant: 'Siti R.', floor: 2, type: 'Standard', price: 1000000, status: 'belum_bayar' },
    { number: '09', tenant: 'Farhan H.', floor: 2, type: 'Standard', price: 1000000, status: 'terisi' },
    { number: '10', tenant: 'Agus T.', floor: 2, type: 'AC', price: 1400000, status: 'terisi' },
    { number: '11', tenant: 'Siap Huni', floor: 2, type: 'AC Corner', price: 1400000, status: 'tersedia' },
    { number: '12', tenant: 'Dewi A.', floor: 2, type: 'Balkon', price: 1300000, status: 'terisi' },
  ],
}

const dummyTenantSummary = {
  room: {
    number: '04',
    type: 'Standard AC • Lantai 1',
    pricePerMonth: 1200000,
    billingCycle: 'Tiap tanggal 1',
    entryDate: '2026-01-01',
    status: 'aktif',
    facilities: [
      'AC 0.5 PK',
      'Kamar Mandi Dalam',
      'Kasur Spring Bed',
      'Wi-Fi 50 Mbps',
      'Lemari Pakaian',
    ],
  },
  activeInvoice: {
    id: 'inv-tenant-04',
    period: 'November 2026',
    dueDate: '2026-11-01',
    amount: 1200000,
    status: 'telat',
    daysLate: 4,
    includes: 'Air Bersih, Sampah & Wi-Fi',
  },
  lastPayment: {
    amount: 1200000,
    date: '2026-10-01T09:30:00',
    method: 'Transfer BCA',
    status: 'lunas',
  },
}

/**
 * Mengambil ringkasan data dashboard pemilik kos (okupansi, finansial, penagihan, riwayat transaksi)
 * Menyesuaikan dengan respons GET /reports/summary
 */
export async function getOwnerSummary() {
  if (USE_DUMMY) {
    await wait(400)
    const invoiceResponse = await getInvoices()
    const invoices = invoiceResponse?.data || []
    const recentPayments = invoices
      .flatMap((invoice) =>
        (invoice.pembayaran || []).map((payment, index) => ({
          id: `${invoice.id}-payment-${index + 1}`,
          tenantName: invoice.tenantNama || 'Penghuni',
          roomNumber: invoice.kamarNomor || '-',
          roomFloor: invoice.lantai || 1,
          amount: Number(payment.jumlah) || 0,
          method: payment.metode || 'Transfer',
          date: payment.tanggal,
          status: 'lunas',
        }))
      )
      .sort((first, second) => new Date(second.date) - new Date(first.date))
      .slice(0, 5)
    return { ...dummyOwnerSummary, recentPayments }
  }

  const res = await api.get('/dashboard/summary')
  return res.data.data
}

/**
 * Mengambil ringkasan data portal penghuni kos (kamar, tagihan berjalan, info transfer)
 */
export async function getTenantSummary() {
  if (USE_DUMMY) {
    await wait(400)
    let ownerPaymentMethods = {
      bankAccounts: [],
      qrCode: null,
      propertyName: '',
      ownerName: '',
      ownerPhone: '',
    }
    try {
      const savedProfile = JSON.parse(
        localStorage.getItem('cekost_dummy_profile') || 'null'
      )
      if (savedProfile) {
        ownerPaymentMethods = {
          bankAccounts: savedProfile.rekeningPembayaran || [],
          qrCode: savedProfile.qrisPembayaran || null,
          propertyName: savedProfile.namaKos || '',
          ownerName: savedProfile.name || '',
          ownerPhone: savedProfile.phone || '',
        }
      }
    } catch {
      throw new Error('Pengaturan metode pembayaran pemilik tidak dapat dibaca.')
    }
    return {
      ...dummyTenantSummary,
      ...ownerPaymentMethods,
      paymentMethods: ownerPaymentMethods,
    }
  }

  const res = await api.get('/tenant/dashboard')
  return res.data.data
}
