import './Chart.css';

const R = 52;
const C = 2 * Math.PI * R;

// Reparto de un total en dos partes (p. ej. alquileres y ventas) como dona, con el total al centro,
// leyenda con cantidad y porcentaje, y tabla para lectores de pantalla.
// data: [{ label, value }]; colores como las barras agrupadas de Chart (s0 violeta, s1 verde).
export default function Donut({ data, title }) {
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const parts = data.filter((d) => d.value > 0).length;
  const pct = (v) => (total ? Math.round((v / total) * 100) : 0);
  let offset = 0;

  return (
    <div className="c-donut">
      <div className="c-donut__plot">
        <svg viewBox="0 0 140 140" width="160" height="160" role="img" aria-label={title}>
          <circle className="c-donut__track" cx="70" cy="70" r={R} />
          <g transform="rotate(-90 70 70)">
            {total > 0 && data.map((d, i) => {
              const len = (d.value / total) * C;
              const arc = (
                <circle
                  key={d.label}
                  className={`c-donut__arc c-donut__arc--s${i}`}
                  cx="70"
                  cy="70"
                  r={R}
                  // 2px de separación entre las partes, como las barras agrupadas.
                  strokeDasharray={`${Math.max(len - (parts > 1 ? 2 : 0), 0)} ${C}`}
                  strokeDashoffset={-offset}
                />
              );
              offset += len;
              return arc;
            })}
          </g>
          <text className="c-donut__total" x="70" y="70" textAnchor="middle" dominantBaseline="middle">{total}</text>
        </svg>
      </div>
      <ul className="c-chart__legend">
        {data.map((d, i) => (
          <li key={d.label}>
            <span className={`c-chart__swatch c-chart__swatch--s${i}`} aria-hidden="true" />
            {d.label} <strong>{d.value}</strong> ({pct(d.value)}%)
          </li>
        ))}
      </ul>
      {/* Oculta en un div: una tabla ignora height y overflow, y su alto real estiraría la página. */}
      <div className="u-sr-only">
        <table>
          <caption>{title}</caption>
          <tbody>
            {data.map((d) => <tr key={d.label}><th scope="row">{d.label}</th><td>{d.value} ({pct(d.value)}%)</td></tr>)}
          </tbody>
        </table>
      </div>
    </div>
  );
}
