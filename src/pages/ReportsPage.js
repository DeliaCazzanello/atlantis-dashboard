import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AsyncView from '../components/AsyncView';
import { CashCharts, ChangeHint } from '../components/Finance';
import Icon from '../components/Icon';
import SelectField from '../components/SelectField';
import useAsync from '../hooks/useAsync';
import {
  advisorsPaid, cashFlow, formatDate, formatMoney, initials, monthKey, monthLabel, percentChange, plural, previousMonth, recentMonths,
} from '../lib';
import { getAiSummary, getDeals, getMovements, getUsers } from '../services/admin';
import './ReportsPage.css';

const sum = (list, value) => list.reduce((total, item) => total + Number(value(item) ?? 0), 0);
const money = (n) => formatMoney(Math.round(n));
const signed = (n) => (n === null ? 'sin datos del mes anterior para comparar' : `${n >= 0 ? '+' : ''}${n}% respecto al mes anterior`);

// Resumen automático con las mismas cifras que recibe la IA: se muestra mientras ella responde o si no está disponible.
export function localSummary(f) {
  const parts = [
    `En ${f.mes} el balance fue de ${money(f.balance)} (${signed(f.variacionBalance)}), con ingresos brutos de ${money(f.ingresos)} y egresos de ${money(f.egresos)}`
      + (f.margenPorcentaje === null ? '.' : `, un margen de ${f.margenPorcentaje}%.`),
    f.cierres
      ? `${f.cierres === 1 ? 'Se cerró' : 'Se cerraron'} ${plural(f.cierres, 'negociación', 'negociaciones')} (${plural(f.ventas, 'venta', 'ventas')} y ${plural(f.alquileres, 'alquiler', 'alquileres')}), que ${f.cierres === 1 ? 'dejó' : 'dejaron'} ${money(f.comisionEmpresa)} de comisión a Atlantis y ${money(f.comisionesAsesores)} a ${plural(f.asesoresConCierres, 'asesor', 'asesores')}.`
      : 'No se cerraron negociaciones en el mes.',
  ];
  if (f.apartadosPendientes) parts.push(`Hay ${plural(f.apartadosPendientes, 'apartado pendiente', 'apartados pendientes')} por concretar.`);
  return parts.join(' ');
}

// Reportes inteligentes e indicadores gerenciales del CEO para el mes elegido.
export default function ReportsPage() {
  const [month, setMonth] = useState(monthKey());
  const state = useAsync(() => Promise.all([getMovements(), getDeals(), getUsers()]), []);

  return (
    <>
      <div className="o-page-head">
        <div>
          <p className="o-eyebrow">Gerencia</p>
          <h1 className="o-title">Reportes e indicadores</h1>
        </div>
        <div className="c-head-actions">
          <SelectField id="f-mes" label="Mes" value={month} onChange={setMonth} options={recentMonths()} />
        </div>
      </div>
      <AsyncView state={state}>
        {([movements, deals, users]) => <Report movements={movements} deals={deals} users={users} month={month} />}
      </AsyncView>
    </>
  );
}

function Report({ movements, deals, users, month }) {
  const flow = cashFlow(movements, month);
  const before = cashFlow(movements, previousMonth(month));
  const closed = deals.filter((d) => d.estado === 'cerrada' && d.fecha_operacion?.startsWith(month));
  const count = (op) => closed.filter((d) => d.tipo_operacion === op).length;

  // Rendimiento: negociaciones cerradas del mes donde participó cada asesor, lo que dejaron a la empresa y su comisión.
  const ranking = users
    .filter((u) => u.rol === 2)
    .map((u) => {
      const mine = closed.filter((d) => d.participacion_asesor.some((p) => p.id_asesor === u.id));
      return {
        ...u,
        cierres: mine.length,
        empresa: sum(mine, (d) => d.monto_comision_empresa),
        propia: sum(mine.flatMap((d) => d.participacion_asesor.filter((p) => p.id_asesor === u.id)), (p) => p.monto_comision),
      };
    })
    .filter((r) => r.cierres)
    .sort((a, b) => b.cierres - a.cierres || b.empresa - a.empresa);

  // Solo cifras, sin nombres de personas: es lo que viaja a la IA.
  const figures = {
    mes: monthLabel(month),
    ingresos: flow.ingresos,
    egresos: flow.egresos,
    balance: flow.balance,
    margenPorcentaje: flow.margen === null ? null : Math.round(flow.margen * 1000) / 10,
    variacionBalance: percentChange(flow.balance, before.balance),
    variacionIngresos: percentChange(flow.ingresos, before.ingresos),
    cierres: closed.length,
    ventas: count('venta'),
    alquileres: count('alquiler'),
    comisionEmpresa: sum(closed, (d) => d.monto_comision_empresa),
    comisionesAsesores: sum(closed, advisorsPaid),
    asesoresConCierres: ranking.length,
    apartadosPendientes: deals.filter((d) => d.estado === 'apartado').length,
  };
  const latest = movements.filter((m) => m.fecha?.startsWith(month)).slice(0, 5);

  return (
    <div className="o-stack">
      <AiSummary figures={figures} />

      <section className="o-grid o-grid--kpi" aria-label="Indicadores del mes">
        <article className="o-card o-kpi o-kpi--hero">
          <span className="o-kpi__icon"><Icon name="wallet" size={22} /></span>
          <div>
            <p className="o-kpi__label">Balance mensual</p>
            <p className="o-kpi__value">{formatMoney(flow.balance)}</p>
            <p className="o-kpi__hint"><ChangeHint value={figures.variacionBalance} /></p>
          </div>
        </article>
        <article className="o-card o-kpi">
          <span className="o-kpi__icon"><Icon name="coins" size={22} /></span>
          <div>
            <p className="o-kpi__label">Ingresos brutos</p>
            <p className="o-kpi__value">{formatMoney(flow.ingresos)}</p>
            <p className="o-kpi__hint"><ChangeHint value={figures.variacionIngresos} /></p>
          </div>
        </article>
        <article className="o-card o-kpi">
          <span className="o-kpi__icon"><Icon name="handshake" size={22} /></span>
          <div>
            <p className="o-kpi__label">Negociaciones</p>
            <p className="o-kpi__value">{plural(closed.length, 'cierre', 'cierres')}</p>
            <p className="o-kpi__hint">{plural(figures.alquileres, 'alquiler', 'alquileres')} / {plural(figures.ventas, 'venta', 'ventas')}</p>
          </div>
        </article>
      </section>

      <CashCharts movements={movements} deals={deals} month={month} />

      <div className="o-grid o-grid--split">
        <section className="o-card o-card--flush">
          <div className="o-card__head">
            <h2 className="o-card__title">Rendimiento de asesores</h2>
            <span className="o-muted">{figures.mes}</span>
          </div>
          {ranking.length ? (
            <div className="o-table-wrap">
              <table className="o-table">
                <thead>
                  <tr><th>Asesor</th><th className="is-num">Negociaciones</th><th className="is-num">Comisión empresa</th><th className="is-num">Comisión asesor</th></tr>
                </thead>
                <tbody>
                  {ranking.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <div className="o-thumb">
                          <span className="o-avatar" aria-hidden="true">{initials(r.nombre)}</span>
                          <p className="o-thumb__title">{r.nombre}</p>
                        </div>
                      </td>
                      <td className="is-num">{r.cierres}</td>
                      <td className="is-num is-strong">{formatMoney(r.empresa)}</td>
                      <td className="is-num">{formatMoney(r.propia)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="o-empty">Ningún asesor cerró negociaciones este mes.</p>}
        </section>

        <section className="o-card o-card--flush">
          <div className="o-card__head">
            <h2 className="o-card__title">Últimos movimientos financieros</h2>
            <Link className="c-more" to="/movimientos">Ver todos</Link>
          </div>
          {latest.length ? (
            <ul className="c-mini-list">
              {latest.map((m) => (
                <li key={m.id} className="c-mini-list__item">
                  <div>
                    <p className="o-thumb__title">{m.descripcion}</p>
                    <p className="o-thumb__meta">{formatDate(m.fecha)} · {formatMoney(m.monto)}</p>
                  </div>
                  <span className={`o-badge o-badge--${m.tipo}`}>{m.tipo === 'ingreso' ? 'Ingreso' : 'Egreso'}</span>
                </li>
              ))}
            </ul>
          ) : <p className="o-empty">No hay movimientos en este mes.</p>}
        </section>
      </div>
    </div>
  );
}

// Resumen del mes: lo escribe la IA si está configurada; mientras tanto (o si falla) se ve el automático.
function AiSummary({ figures }) {
  const key = JSON.stringify(figures);
  const ai = useAsync(() => getAiSummary(figures), [key]);
  const [open, setOpen] = useState(false);
  useEffect(() => { if (ai.error) console.error('Resumen IA:', ai.error); }, [ai.error]); // el detalle técnico solo para depurar
  const source = (ai.loading && 'Generando el resumen con IA…')
    || (ai.data && 'Escrito por IA (Gemini) con las cifras del mes. Revísalo antes de compartirlo.')
    || (ai.error ? 'Resumen generado automáticamente con las cifras del mes porque el servicio de inteligencia artificial no respondió. Intenta de nuevo más tarde.' : 'Resumen automático con las cifras del mes.');

  return (
    <section className="o-card c-ai" aria-labelledby="ai-title">
      <div className="o-card__head">
        <h2 className="o-card__title" id="ai-title"><Icon name="trend" size={16} /> Resumen inteligente</h2>
        <button type="button" className="c-ai__more" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? 'Ver menos' : 'Ver más'}
        </button>
      </div>
      <p className={`c-ai__text ${open ? 'is-open' : ''}`}>{ai.data ?? localSummary(figures)}</p>
      <p className="c-ai__source">{source}</p>
    </section>
  );
}
