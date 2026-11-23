import Chart from './Chart';
import Donut from './Donut';
import { formatMoney, formatMoneyShort, monthDate, monthLabel, monthlySeries } from '../lib';

// Piezas financieras del CEO, compartidas por Movimientos (resumen de flujo de caja) y Reportes.

// "+7% desde el mes pasado" (en verde) o un aviso si no hay con qué comparar.
export function ChangeHint({ value }) {
  if (value === null) return 'Sin datos del mes pasado';
  return <><strong>{value >= 0 ? '+' : ''}{value}%</strong> desde el mes pasado</>;
}

// Ingresos vs egresos de los 6 meses que terminan en `month`, y tipo de operación de los cierres del mes.
export function CashCharts({ movements, deals, month }) {
  const now = monthDate(month);
  const ingresos = monthlySeries(movements.filter((m) => m.tipo === 'ingreso'), (m) => Number(m.monto), { now });
  const egresos = monthlySeries(movements.filter((m) => m.tipo === 'egreso'), (m) => Number(m.monto), { now });
  const cash = ingresos.map((m, i) => ({ label: m.label, values: [m.value, egresos[i].value] }));
  const closed = deals.filter((d) => d.estado === 'cerrada' && d.fecha_operacion?.startsWith(month));
  const count = (op) => closed.filter((d) => d.tipo_operacion === op).length;

  return (
    <div className="o-grid o-grid--charts">
      <section className="o-card">
        <div className="o-card__head">
          <h2 className="o-card__title">Ingresos vs egresos</h2>
          <span className="o-muted">Últimos 6 meses</span>
        </div>
        <Chart data={cash} series={['Ingresos', 'Egresos']} tone="cash" title="Ingresos y egresos por mes" format={(v, tick) => (tick ? formatMoneyShort(v) : formatMoney(Math.round(v)))} />
      </section>
      <section className="o-card">
        <div className="o-card__head">
          <h2 className="o-card__title">Tipo de operación</h2>
          <span className="o-muted">{monthLabel(month)}</span>
        </div>
        {closed.length
          ? <Donut data={[{ label: 'Alquiler', value: count('alquiler') }, { label: 'Venta', value: count('venta') }]} title={`Cierres de ${monthLabel(month)} por tipo de operación`} />
          : <p className="o-empty">No hubo cierres este mes.</p>}
      </section>
    </div>
  );
}
