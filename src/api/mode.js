// Satu-satunya penentu mode dummy untuk seluruh aplikasi.
// Default: backend asli. Mode dummy hanya aktif bila VITE_USE_DUMMY=true
// ditulis eksplisit di .env (untuk demo tanpa backend).
export const USE_DUMMY = import.meta.env.VITE_USE_DUMMY === 'true';
