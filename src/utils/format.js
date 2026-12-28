// Format uang standar CeKost: 1500000 -> "Rp 1.500.000".
// String Indonesia "1.500.000" juga diterima.
export function formatRupiah(amount) {
  let numericValue = 0;
  if (typeof amount === 'number') numericValue = amount;
  else if (typeof amount === 'string') {
    const cleaned = amount.replace(/[^\d,-]/g, '').replace(/\./g, '').replace(',', '.');
    numericValue = parseFloat(cleaned) || 0;
  }
  const formatted = new Intl.NumberFormat('id-ID', {
    style: 'decimal',
    maximumFractionDigits: 0,
  }).format(numericValue);
  return `Rp ${formatted}`;
}

// Parse "YYYY-MM-DD" sebagai tanggal lokal (bukan UTC) supaya hari tidak bergeser.
function parseDate(dateInput) {
  if (!dateInput) return null;
  if (dateInput instanceof Date) return Number.isNaN(dateInput.getTime()) ? null : dateInput;
  const text = String(dateInput);
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (match && !text.includes('T')) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date;
}

// "2026-11-05" -> "5 Nov 2026" (short) atau "5 November 2026" (long)
export function formatDate(dateInput, style = 'short') {
  const date = parseDate(dateInput);
  if (!date) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: style === 'long' ? 'long' : 'short',
    year: 'numeric',
  }).format(date);
}

// "2026-11-05" / "2026-11" -> "November 2026"
export function formatMonthYear(dateInput) {
  if (typeof dateInput === 'string' && /^\d{4}-\d{2}$/.test(dateInput)) {
    dateInput = `${dateInput}-01`;
  }
  const date = parseDate(dateInput);
  if (!date) return '-';
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(date);
}

// "6281234567890" -> "0812-3456-7890"
export function formatPhone(phone) {
  if (!phone) return '-';
  const digits = String(phone).replace(/\D/g, '');
  const local = digits.startsWith('62') ? `0${digits.slice(2)}` : digits;
  if (local.length >= 10) {
    // Kelompok seimbang: 10 digit 4-3-3, 11 digit 4-4-3, 12 digit 4-4-4.
    const rest = local.slice(4);
    const midLength = Math.ceil(rest.length / 2);
    return `${local.slice(0, 4)}-${rest.slice(0, midLength)}-${rest.slice(midLength)}`;
  }
  return local || '-';
}

// Nomor tagihan yang enak dibaca: ObjectId hex mentah tidak ditampilkan.
// "507f1f77bcf86cd799439011" -> "INV-439011"
export function formatInvoiceNumber(id) {
  const text = String(id || '').trim();
  if (!text) return '-';
  if (/^INV-/i.test(text)) return text.toUpperCase();
  return `INV-${text.slice(-6).toUpperCase()}`;
}

// Jam selalu WIB (Asia/Jakarta), apa pun zona waktu perangkat/browser,
// supaya jam notifikasi dan pembayaran tidak meleset.
export function formatTimeWib(dateInput) {
  const date = parseDate(dateInput);
  if (!date) return '-';
  const time = new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Jakarta',
  }).format(date).replace('.', ':');
  return `${time} WIB`;
}

export function formatDateTimeWib(dateInput) {
  const date = parseDate(dateInput);
  if (!date) return '-';
  const datePart = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Jakarta',
  }).format(date);
  return `${datePart}, ${formatTimeWib(date)}`;
}
