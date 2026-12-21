/**
 * Komponen DonutChart SVG - Distribusi Persentase Okupansi / Kategori
 * Menggunakan stroke CSS variable dari @theme src/index.css tanpa warna hex.
 */
export default function DonutChart({
  segments = [],
  centerValue = '0%',
  centerLabel = '',
  size = 176,
  strokeWidth = 12,
  ariaLabel = 'Diagram donat ringkasan',
  className = '',
}) {
  const safeSegments = Array.isArray(segments) ? segments : [];
  const radius = 40;
  const circumference = 2 * Math.PI * radius;

  const total = safeSegments.reduce(
    (sum, seg) => sum + Math.max(Number(seg.value) || 0, 0),
    0
  );

  const arcs = safeSegments
    .map((seg, idx) => {
      const val = Math.max(Number(seg.value) || 0, 0);
      if (total <= 0 || val <= 0) return null;
      const ratio = val / total;
      const length = ratio * circumference;
      const dashArray = `${length} ${Math.max(circumference - length, 0)}`;
      const previousLength = safeSegments
        .slice(0, idx)
        .reduce((sum, item) => sum + (Math.max(Number(item.value) || 0, 0) / total) * circumference, 0);
      const dashOffset = -previousLength;

      return {
        key: seg.label || idx,
        label: seg.label,
        value: val,
        colorVar: seg.colorVar || 'var(--color-primary-600)',
        dashArray,
        dashOffset,
      };
    })
    .filter(Boolean);

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 ${className}`.trim()}
      style={{ width: `${size}px`, height: `${size}px` }}
    >
      <svg
        viewBox="0 0 100 100"
        className="w-full h-full -rotate-90"
        role="img"
        aria-label={ariaLabel}
      >
        {/* Lintasan dasar */}
        <circle
          cx="50"
          cy="50"
          r={radius}
          fill="transparent"
          stroke="var(--color-line)"
          strokeWidth={strokeWidth}
        />

        {/* Segmen data */}
        {arcs.map((arc) => (
          <circle
            key={arc.key}
            cx="50"
            cy="50"
            r={radius}
            fill="transparent"
            stroke={arc.colorVar}
            strokeWidth={strokeWidth}
            strokeDasharray={arc.dashArray}
            strokeDashoffset={arc.dashOffset}
            strokeLinecap={arcs.length === 1 ? 'round' : 'butt'}
          />
        ))}
      </svg>

      {/* Nilai tengah */}
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
        <span className="text-2xl font-bold tracking-tight text-ink tabular-nums leading-none">
          {centerValue}
        </span>
        {centerLabel && (
          <span className="mt-1 text-[11px] font-medium text-muted leading-none">
            {centerLabel}
          </span>
        )}
      </div>

      {/* Tabel tersembunyi untuk pembaca layar */}
      <table className="sr-only">
        <caption>{ariaLabel}</caption>
        <thead>
          <tr>
            <th>Kategori</th>
            <th>Jumlah</th>
          </tr>
        </thead>
        <tbody>
          {safeSegments.map((seg, idx) => (
            <tr key={seg.label || idx}>
              <td>{seg.label}</td>
              <td>{seg.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
