// Normalisasi nomor Indonesia ke format internasional untuk wa.me.
export function normalizeWhatsAppNumber(phone) {
  let digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) digits = `62${digits.slice(1)}`;
  else if (digits.startsWith('8')) digits = `62${digits}`;
  return digits;
}

export function whatsAppLink(phone, message = '') {
  const number = normalizeWhatsAppNumber(phone);
  if (!number) return '';
  const query = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${number}${query}`;
}

// Buka WhatsApp; kembalikan false kalau nomor tujuan belum tersedia
// supaya halaman bisa menampilkan pesan yang jelas ke pengguna.
export function openWhatsApp(phone, message = '') {
  const link = whatsAppLink(phone, message);
  if (!link) return false;
  window.open(link, '_blank', 'noopener,noreferrer');
  return true;
}
