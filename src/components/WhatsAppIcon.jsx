import whatsappLogo from '../assets/whatsapp.png';

/**
 * Komponen ikon logo resmi WhatsApp berbasis aset PNG.
 *
 * @param {Object} props
 * @param {number} [props.size=20] - Lebar dan tinggi ikon dalam piksel
 * @param {string} [props.className=''] - Kelas Tailwind tambahan (tanpa warna/hex)
 * @param {string} [props.title] - Teks alternatif aksesibilitas jika ikon berdiri sendiri
 */
export default function WhatsAppIcon({ size = 20, className = '', title }) {
  const hasTitle = Boolean(title);

  return (
    <img
      src={whatsappLogo}
      width={size}
      height={size}
      draggable={false}
      alt={hasTitle ? title : ''}
      aria-hidden={hasTitle ? undefined : 'true'}
      className={`inline-block shrink-0 object-contain select-none ${className}`.trim()}
    />
  );
}
