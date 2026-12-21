import { formatDate, formatMonthYear, formatRupiah } from './format';

function dueInfo(invoice) {
  const raw = invoice.jatuhTempo || invoice.dueDate;
  const due = raw ? new Date(`${String(raw).slice(0, 10)}T23:59:59`) : null;
  const now = new Date();
  const daysLate = due && due < now ? Math.ceil((now - due) / 86400000) : invoice.daysLate || 0;
  const isDueToday = due
    ? due.toDateString() === now.toDateString()
    : false;
  return { due, daysLate, isDueToday, dueLabel: raw ? formatDate(raw, 'long') : '-' };
}

// Pesan pengingat WhatsApp untuk satu penghuni.
export function generateReminderMessage(invoice, options = {}) {
  const {
    propertyName = 'Kos Anda',
    ownerName = 'Manajemen Kos',
    bankAccounts = [],
    includeBankInfo = true,
    tone = 'formal',
    customMessage = '',
  } = options;
  if (!invoice) return '';

  const tenantName = invoice.tenantNama || invoice.tenantName || 'Penghuni';
  const roomNumber = invoice.kamarNomor || invoice.roomNumber || '-';
  const period = invoice.periode ? formatMonthYear(invoice.periode) : 'bulan ini';
  const totalAmount = invoice.jumlah || invoice.totalAmount || 0;
  const paidAmount = invoice.terbayar || 0;
  const remainingAmount = invoice.sisa ?? invoice.amount ?? Math.max(0, totalAmount - paidAmount);
  const { daysLate, isDueToday, dueLabel } = dueInfo(invoice);
  const isLate = invoice.status === 'telat' || daysLate > 0;
  const isPartial = paidAmount > 0 && remainingAmount > 0;

  const greeting = tone === 'friendly' ? `Halo ${tenantName},` : `Yth. ${tenantName},`;
  const statusText = isLate
    ? `Tagihan Anda telah melewati jatuh tempo ${dueLabel} (${daysLate} hari yang lalu).`
    : isPartial
      ? `Tagihan Anda sudah dibayar sebagian sebesar ${formatRupiah(paidAmount)} dan belum lunas.`
      : isDueToday
        ? `Tagihan Anda jatuh tempo hari ini, ${dueLabel}.`
        : `Tagihan Anda akan jatuh tempo pada ${dueLabel}.`;

  const amountText = isPartial
    ? `Total sewa: ${formatRupiah(totalAmount)}\nSudah dibayar: ${formatRupiah(paidAmount)}\nSisa tagihan: ${formatRupiah(remainingAmount)}`
    : `Jumlah tagihan: ${formatRupiah(remainingAmount)}`;

  const bankInfoText = includeBankInfo && bankAccounts.length > 0
    ? `\n\nRekening pembayaran:\n${bankAccounts.map((acc, i) => `${i + 1}. ${acc.bankName} - ${acc.accountNumber} a.n. ${acc.accountHolder}`).join('\n')}`
    : '';
  const customPart = customMessage ? `\n\nCatatan: ${customMessage}` : '';
  const closing = tone === 'friendly'
    ? `\n\nSilakan bayar dan kirim bukti transfer ya. Kalau ada kendala, boleh chat kami langsung. Terima kasih!\n\nSalam,\n${ownerName}\n${propertyName}`
    : `\n\nMohon segera menyelesaikan pembayaran dan mengirimkan bukti transfer melalui WhatsApp ini untuk verifikasi. Terima kasih atas perhatian dan kerja samanya.\n\nHormat kami,\n${ownerName}\n${propertyName}`;

  return `${greeting}\n\nKami dari ${propertyName} mengingatkan tagihan sewa Kamar ${roomNumber} periode ${period}. ${statusText}\n\n${amountText}${bankInfoText}${customPart}${closing}`;
}

// Pesan broadcast untuk grup: TANPA nama dan nominal per penghuni,
// supaya tunggakan seseorang tidak tersebar ke penghuni lain.
export function generateBroadcastMessage(invoices = [], options = {}) {
  const { propertyName = 'Kos Anda', ownerName = 'Manajemen Kos', bankAccounts = [] } = options;
  const unpaid = invoices.filter((inv) => inv.status !== 'lunas');
  const bankInfoText = bankAccounts.length > 0
    ? `\n\nRekening pembayaran:\n${bankAccounts.map((acc, i) => `${i + 1}. ${acc.bankName} - ${acc.accountNumber} a.n. ${acc.accountHolder}`).join('\n')}`
    : '';
  return `Pengingat tagihan ${propertyName}\n\nYth. seluruh penghuni,\n\nKami mengingatkan tagihan sewa bulan ini bagi yang belum melunasi (${unpaid.length} kamar). Mohon periksa tagihan masing-masing di CeKost atau hubungi pengelola secara pribadi untuk rincian nominal dan jatuh tempo.${bankInfoText}\n\nSetelah membayar, kirim bukti transfer ke WhatsApp pengelola untuk verifikasi. Terima kasih.\n\n${ownerName}\n${propertyName}`;
}
