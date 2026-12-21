import { ChevronLeft, ChevronRight } from 'lucide-react';

// Pagination sederhana yang benar-benar bekerja.
// page dimulai dari 1; onPageChange menerima nomor halaman baru.
export default function Pagination({ page, totalPages, totalItems, pageSize, onPageChange, label = 'data' }) {
  if (totalItems === 0) return null;
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(totalItems, page * pageSize);
  const pages = Array.from({ length: totalPages }, (_, index) => index + 1).filter(
    (item) => item === 1 || item === totalPages || Math.abs(item - page) <= 1
  );
  const buttonClass =
    'min-w-[44px] min-h-[44px] lg:min-w-9 lg:min-h-9 rounded-xl flex items-center justify-center text-sm font-semibold transition-colors';
  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-line/60 bg-surface px-4 py-3 sm:flex-row">
      <p className="text-xs text-muted">
        Menampilkan <span className="font-semibold text-ink">{from} - {to}</span> dari{' '}
        <span className="font-semibold text-ink">{totalItems}</span> {label}
      </p>
      {totalPages > 1 && (
        <nav className="flex items-center gap-1" aria-label="Navigasi halaman">
          <button
            type="button"
            aria-label="Halaman sebelumnya"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className={`${buttonClass} text-muted hover:bg-surface-container disabled:cursor-not-allowed disabled:text-disabled`}
          >
            <ChevronLeft className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
          {pages.map((item, index) => (
            <span key={item} className="flex items-center gap-1">
              {index > 0 && pages[index - 1] < item - 1 && <span className="px-1 text-muted">…</span>}
              <button
                type="button"
                aria-current={item === page ? 'page' : undefined}
                onClick={() => onPageChange(item)}
                className={`${buttonClass} ${item === page ? 'bg-primary-600 text-on-primary' : 'text-muted hover:bg-surface-container'}`}
              >
                {item}
              </button>
            </span>
          ))}
          <button
            type="button"
            aria-label="Halaman berikutnya"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className={`${buttonClass} text-muted hover:bg-surface-container disabled:cursor-not-allowed disabled:text-disabled`}
          >
            <ChevronRight className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </nav>
      )}
    </div>
  );
}
