import { useEffect, useRef, useState } from 'react';
import './Chart.css';

const H = 240;
const PAD = { top: 16, right: 12, bottom: 28, left: 48 };

// Paso "redondo" (1, 2, 5 × 10^n, mínimo 1) para 4 divisiones: marcas enteras y sin repetir.
function niceStep(max) {
  const raw = max / 4;
  if (raw <= 1) return 1;
  const pow = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].map((m) => m * pow).find((m) => m >= raw);
}

// Gráfico de una sola serie (sin leyenda: el título la nombra). variant: 'line' | 'bar'.
// data: [{ label, value }]; format da el texto del tooltip y del eje.
// Con series (nombres, máx. 2) dibuja barras agrupadas con leyenda: data: [{ label, values: [v1, v2] }].
// tone 'cash': las dos series en verde y rojo (ingresos y egresos).
export default function Chart({ data, variant = 'line', format = String, title, series, tone }) {
  const [active, setActive] = useState(null);
  // Se dibuja al ancho real del contenedor para que el texto no se escale con el SVG.
  const ref = useRef(null);
  const [W, setW] = useState(600);
  useEffect(() => {
    if (!window.ResizeObserver) return undefined;
    const observer = new ResizeObserver(([entry]) => setW(Math.max(280, entry.contentRect.width)));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  const valuesOf = (d) => (series ? d.values : [d.value]);
  const top = (d) => Math.max(...valuesOf(d));
  const max = niceStep(Math.max(...data.map(top))) * 4;
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const step = plotW / data.length;
  const x = (i) => PAD.left + step * i + step / 2;
  const y = (v) => PAD.top + plotH - (v / max) * plotH;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const barW = series ? Math.min(28, (step * 0.7) / series.length) : Math.min(44, step * 0.55);
  // Barra con esquinas superiores redondeadas (4px) y base recta sobre el eje.
  const bar = (left, v) => {
    const h = Math.max(y(0) - y(v), v ? 4 : 0);
    const r = Math.min(4, h);
    const t = y(0) - h;
    return `M${left},${y(0)} V${t + r} Q${left},${t} ${left + r},${t} H${left + barW - r} Q${left + barW},${t} ${left + barW},${t + r} V${y(0)} Z`;
  };
  const linePath = data.map((d, i) => `${i ? 'L' : 'M'}${x(i)},${y(d.value)}`).join(' ');
  const areaPath = `${linePath} L${x(data.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;

  return (
    <div className={`c-chart ${tone ? `c-chart--${tone}` : ''}`} ref={ref} onMouseLeave={() => setActive(null)}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} className="c-chart__svg" role="img" aria-label={title}>
        <defs>
          <linearGradient id="c-chart-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--chart-series)" stopOpacity="0.22" />
            <stop offset="1" stopColor="var(--chart-series)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {ticks.map((t) => (
          <g key={t}>
            <line className="c-chart__grid" x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} />
            <text className="c-chart__tick" x={PAD.left - 8} y={y(t)} textAnchor="end" dominantBaseline="middle">{format(t, true)}</text>
          </g>
        ))}

        {data.map((d, i) => (
          <text key={d.label} className="c-chart__tick" x={x(i)} y={H - 8} textAnchor="middle">{d.label}</text>
        ))}

        {variant === 'bar' && !series && data.map((d, i) => (
          <path key={d.label} className={`c-chart__bar ${active === i ? 'is-active' : ''}`} d={bar(x(i) - barW / 2, d.value)} />
        ))}

        {/* Agrupadas: 2px de separación entre las barras de un mismo mes. */}
        {series && data.map((d, i) => d.values.map((v, s) => (
          <path
            key={`${d.label}-${series[s]}`}
            className={`c-chart__bar c-chart__bar--s${s} ${active === i ? 'is-active' : ''}`}
            d={bar(x(i) - (series.length * (barW + 2)) / 2 + s * (barW + 2) + 1, v)}
          />
        )))}

        {variant === 'line' && !series && (
          <>
            <path d={areaPath} fill="url(#c-chart-fill)" />
            <path d={linePath} className="c-chart__line" />
            {data.map((d, i) => (
              <circle key={d.label} className={`c-chart__dot ${active === i ? 'is-active' : ''}`} cx={x(i)} cy={y(d.value)} r={active === i ? 6 : 4} />
            ))}
            {active !== null && <line className="c-chart__cross" x1={x(active)} x2={x(active)} y1={PAD.top} y2={y(0)} />}
          </>
        )}

        {/* Zonas de hover más grandes que la marca. */}
        {data.map((d, i) => (
          <rect key={d.label} x={PAD.left + step * i} y={PAD.top} width={step} height={plotH} fill="transparent" onMouseEnter={() => setActive(i)} />
        ))}
      </svg>

      {active !== null && (
        <div
          className="c-chart__tooltip"
          style={{ left: `${(x(active) / W) * 100}%`, top: `${(y(top(data[active])) / H) * 100}%` }}
        >
          <span className="c-chart__tooltip-label">{data[active].label}</span>
          {series
            ? series.map((name, s) => <span key={name}>{name}: <strong>{format(data[active].values[s])}</strong></span>)
            : <strong>{format(data[active].value)}</strong>}
        </div>
      )}

      {series && (
        <ul className="c-chart__legend">
          {series.map((name, s) => <li key={name}><span className={`c-chart__swatch c-chart__swatch--s${s}`} aria-hidden="true" />{name}</li>)}
        </ul>
      )}

      {/* Oculta en un div: una tabla ignora height y overflow, y su alto real estiraría la página. */}
      <div className="u-sr-only">
        <table>
          <caption>{title}</caption>
          <tbody>
            {series && <tr><td />{series.map((name) => <th key={name} scope="col">{name}</th>)}</tr>}
            {data.map((d) => (
              <tr key={d.label}><th scope="row">{d.label}</th>{valuesOf(d).map((v, s) => <td key={series?.[s] ?? s}>{format(v)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
