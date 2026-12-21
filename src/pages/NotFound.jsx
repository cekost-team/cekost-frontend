import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-app-bg px-4 text-center">
      <p className="text-5xl font-extrabold text-primary-600">404</p>
      <h1 className="text-lg font-bold text-ink">Halaman tidak ditemukan</h1>
      <p className="max-w-sm text-sm text-muted">
        Halaman yang Anda cari tidak tersedia atau sudah dipindahkan.
      </p>
      <Link
        to="/"
        className="mt-2 inline-flex min-h-[44px] items-center rounded-control bg-primary-600 px-5 text-sm font-semibold text-on-primary hover:bg-primary-700"
      >
        Kembali ke beranda
      </Link>
    </div>
  );
}
