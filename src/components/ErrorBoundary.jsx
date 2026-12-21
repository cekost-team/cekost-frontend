import { Component } from "react";

// Pengaman terakhir: kalau ada error render, tampilkan pesan dan tombol
// muat ulang, bukan layar putih kosong.
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    console.error("CeKost error:", error);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="mx-auto flex min-h-[60vh] w-full max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="text-xl font-bold text-ink">Halaman gagal dimuat</h1>
        <p className="text-sm leading-6 text-muted">
          Terjadi kesalahan saat menampilkan halaman ini. Coba muat ulang;
          kalau masih gagal, keluar lalu masuk kembali.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="min-h-[44px] rounded-xl bg-primary-600 px-5 text-sm font-semibold text-white hover:bg-primary-700"
        >
          Muat Ulang Halaman
        </button>
      </div>
    );
  }
}
