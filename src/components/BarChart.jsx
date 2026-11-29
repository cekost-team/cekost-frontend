function formatCompactRupiah(value) {
  const num = Number(value) || 0;
  if (num === 0) return '0';
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    const jt = abs / 1_000_000;
    const formatted = Number.isInteger(jt) ? String(jt) : jt.toFixed(1).replace(/\.0$/, '');
    return `${sign}${formatted}jt`;
  }
  if (abs >= 1_000) {
    const rb = Math.round(abs / 1_000);
    return `${sign}${rb}rb`;
  }
  return `${sign}${abs}`;
}

/**
 * Komponen BarChart SVG - Perbandingan Pemasukan & Pengeluaran Bulanan
 * Menggunakan token warna @theme dari src/index.css tanpa dependensi eksternal.
 */
export default function BarChart({
  data = [],
  primaryLabel = 'Pemasukan',
  secondaryLabel = 'Pengeluaran',
  ariaLabel = 'Grafik batang tren arus kas bulanan',
  className = '',
}) {
  const items = Array.isArray(data) ? data : [];

  const maxRaw = items.reduce((max, item) => {
    const p = Number(item.pemasukan) || 0;
    const s = Number(item.pengeluaran) || 0;
    return Math.max(max, p, s);
  }, 0);

  const maxVal = maxRaw > 0 ? maxRaw : 1;

  // Dimensi internal SVG dalam koordinat CSS pixel (skala responsif)
  const slotWidth = 92;
  const paddingLeft = 16;
  const paddingRight = 16;
  const paddingTop = 26;
  const plotHeight = 148;
  const baselineY = paddingTop + plotHeight;
  const svgHeight = baselineY + 52;
  const svgWidth = Math.max(
    items.length * slotWidth + paddingLeft + paddingRight,
    360
  );

  const barWidth = 22;
  const barGap = 6;
  const gridRatios = [0.25, 0.5, 0.75, 1];

  return (
    <div className={`w-full overflow-x-auto ${className}`.trim()}>
      <div className="min-w-[480px]">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-auto block select-none"
          role="img"
          aria-label={ariaLabel}
        >
          {/* Garis kisi horizontal */}
          {gridRatios.map((ratio) => {
            const y = baselineY - plotHeight * ratio;
            return (
              <line
                key={ratio}
                x1={paddingLeft}
                x2={svgWidth - paddingRight}
                y1={y}
                y2={y}
                stroke="var(--color-line)"
                strokeWidth="1"
                strokeDasharray="3 3"
              />
            );
          })}

          {/* Garis dasar sumbu X */}
          <line
            x1={paddingLeft}
            x2={svgWidth - paddingRight}
            y1={baselineY}
            y2={baselineY}
            stroke="var(--color-line)"
            strokeWidth="1.5"
          />

          {/* Grup batang per periode */}
          {items.map((item, idx) => {
            const pemasukan = Math.max(Number(item.pemasukan) || 0, 0);
            const pengeluaran = Math.max(Number(item.pengeluaran) || 0, 0);

            const pHeight =
              maxRaw > 0 && pemasukan > 0
                ? Math.max((pemasukan / maxVal) * plotHeight, 4)
                : 0;
            const sHeight =
              maxRaw > 0 && pengeluaran > 0
                ? Math.max((pengeluaran / maxVal) * plotHeight, 4)
                : 0;

            const centerX = paddingLeft + idx * slotWidth + slotWidth / 2;
            const groupWidth = barWidth * 2 + barGap;
            const primaryX = centerX - groupWidth / 2;
            const secondaryX = primaryX + barWidth + barGap;

            const primaryY = baselineY - pHeight;
            const secondaryY = baselineY - sHeight;

            const primaryFill = item.isCurrent
              ? 'var(--color-primary-600)'
              : 'var(--color-primary-500)';

            return (
              <g key={item.period || item.label || idx}>
                {/* Label nilai di atas batang pemasukan */}
                <text
                  x={primaryX + barWidth / 2}
                  y={Math.max(primaryY - 6, 12)}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight={item.isCurrent ? '700' : '600'}
                  fill={
                    item.isCurrent
                      ? 'var(--color-primary-600)'
                      : 'var(--color-ink)'
                  }
                >
                  {formatCompactRupiah(pemasukan)}
                </text>

                {/* Label nilai di atas batang pengeluaran */}
                <text
                  x={secondaryX + barWidth / 2}
                  y={Math.max(secondaryY - 6, 12)}
                  textAnchor="middle"
                  fontSize="9.5"
                  fontWeight="500"
                  fill="var(--color-muted)"
                >
                  {formatCompactRupiah(pengeluaran)}
                </text>

                {/* Batang Pemasukan */}
                {pHeight > 0 ? (
                  <rect
                    x={primaryX}
                    y={primaryY}
                    width={barWidth}
                    height={pHeight}
                    rx="4"
                    fill={primaryFill}
                  />
                ) : (
                  <rect
                    x={primaryX}
                    y={baselineY - 2}
                    width={barWidth}
                    height="2"
                    rx="1"
                    fill="var(--color-line)"
                  />
                )}

                {/* Batang Pengeluaran */}
                {sHeight > 0 ? (
                  <rect
                    x={secondaryX}
                    y={secondaryY}
                    width={barWidth}
                    height={sHeight}
                    rx="4"
                    fill="var(--color-disabled)"
                  />
                ) : (
                  <rect
                    x={secondaryX}
                    y={baselineY - 2}
                    width={barWidth}
                    height="2"
                    rx="1"
                    fill="var(--color-line)"
                  />
                )}

                {/* Label bulan sumbu X */}
                <text
                  x={centerX}
                  y={baselineY + 18}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight={item.isCurrent ? '700' : '500'}
                  fill={
                    item.isCurrent
                      ? 'var(--color-primary-600)'
                      : 'var(--color-muted)'
                  }
                >
                  {item.label}
                </text>

                {/* Pill status bulan berjalan */}
                {item.isCurrent && (
                  <g>
                    <rect
                      x={centerX - 27}
                      y={baselineY + 25}
                      width="54"
                      height="18"
                      rx="9"
                      fill="var(--color-primary-50)"
                    />
                    <text
                      x={centerX}
                      y={baselineY + 37}
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="600"
                      fill="var(--color-primary-600)"
                    >
                      Berjalan
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        {/* Tabel tersembunyi untuk pembaca layar */}
        <table className="sr-only">
          <caption>{ariaLabel}</caption>
          <thead>
            <tr>
              <th>Periode</th>
              <th>{primaryLabel}</th>
              <th>{secondaryLabel}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, idx) => (
              <tr key={item.period || item.label || idx}>
                <td>{item.label}</td>
                <td>{item.pemasukan}</td>
                <td>{item.pengeluaran}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
