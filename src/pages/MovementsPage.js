import { useCallback, useState } from 'react';
import AsyncView from '../components/AsyncView';
import { CashCharts, ChangeHint } from '../components/Finance';
import Icon from '../components/Icon';
import Modal from '../components/Modal';
import MovementForm from '../components/MovementForm';
import SelectField from '../components/SelectField';
import useAsync from '../hooks/useAsync';
import useConfirm from '../hooks/useConfirm';
import { cashFlow, formatDate, formatMoney, monthKey, monthLabel, percentChange, previousMonth, recentMonths } from '../lib';
import { createMovement, getDeals, getMovements } from '../services/admin';

const TABS = [['resumen', 'Resumen de flujo de caja'], ['libro', 'Libro mayor (transacciones)']];

// Movimientos financieros del mes elegido. El administrador los registra y los ve uno por uno,
// sin totales ni balances (esos reportes no son de su rol). El CEO además ve el resumen de flujo de caja.
export default function MovementsPage({ ceo = false }) {
  const [version, setVersion] = useState(0);
  const state = useAsync(() => Promise.all([getMovements(), ceo ? getDeals() : []]), [version, ceo]);
  const [month, setMonth] = useState(monthKey());
  const [tab, setTab] = useState(ceo ? 'resumen' : 'libro');
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState('');
  const [ask, confirmDialog] = useConfirm();
  const close = useCallback(() => setCreating(false), []);

  const handleCreate = (values) => ask({
    title: 'Registrar movimiento',
    icon: 'wallet',
    message: `Se registrará un ${values.tipo} de ${formatMoney(values.monto)}: "${values.descripcion.trim()}".`,
    confirmLabel: 'Registrar movimiento',
    action: async () => {
      await createMovement(values);
      setCreating(false);
      setNotice(`Se registró el ${values.tipo} "${values.descripcion.trim()}".`);
      setVersion((v) => v + 1);
    },
  });

  return (
    <>
      <div className="o-page-head">
        <div>
          <p className="o-eyebrow">Finanzas</p>
          <h1 className="o-title">Movimientos financieros</h1>
        </div>
        <div className="c-head-actions">
          <SelectField id="f-mes" label="Mes" value={month} onChange={setMonth} options={recentMonths()} />
          <button type="button" className="o-btn o-btn--lime" onClick={() => { setNotice(''); setCreating(true); }}>
            <Icon name="plus" size={16} strokeWidth={2.5} /> Registrar movimiento
          </button>
        </div>
      </div>
      {notice && <p className="o-notice" role="status">{notice}</p>}
      {ceo && (
        <div className="c-tabs" role="group" aria-label="Vista">
          {TABS.map(([key, label]) => (
            <button key={key} type="button" className="c-tabs__tab" aria-pressed={tab === key} onClick={() => setTab(key)}>{label}</button>
          ))}
        </div>
      )}

      <AsyncView state={state}>
        {([movements, deals]) => (tab === 'resumen'
          ? <CashSummary movements={movements} deals={deals} month={month} />
          : <Ledger movements={movements.filter((m) => m.fecha?.startsWith(month))} />)}
      </AsyncView>

      {creating && (
        <Modal title="Registrar movimiento" subtitle="Ingreso o egreso de Atlantis" icon="wallet" onClose={close}>
          <MovementForm onSubmit={handleCreate} onCancel={close} />
        </Modal>
      )}
      {confirmDialog}
    </>
  );
}

// Solo CEO: balance, egresos, ingresos brutos y margen del mes, con sus gráficos.
function CashSummary({ movements, deals, month }) {
  const flow = cashFlow(movements, month);
  const before = cashFlow(movements, previousMonth(month));
  const hint = monthLabel(month);
  return (
    <div className="o-stack">
      <section className="o-grid o-grid--kpi4" aria-label="Flujo de caja del mes">
        <article className="o-card o-kpi o-kpi--hero">
          <div>
            <p className="o-kpi__label">Balance</p>
            <p className="o-kpi__value">{formatMoney(flow.balance)}</p>
            <p className="o-kpi__hint"><ChangeHint value={percentChange(flow.balance, before.balance)} /></p>
          </div>
        </article>
        <article className="o-card o-kpi">
          <div>
            <p className="o-kpi__label">Gastos operativos (egresos)</p>
            <p className="o-kpi__value">{formatMoney(flow.egresos)}</p>
            <p className="o-kpi__hint">{hint}</p>
          </div>
        </article>
        <article className="o-card o-kpi">
          <div>
            <p className="o-kpi__label">Ingresos brutos</p>
            <p className="o-kpi__value">{formatMoney(flow.ingresos)}</p>
            <p className="o-kpi__hint">{hint}</p>
          </div>
        </article>
        <article className="o-card o-kpi">
          <div>
            <p className="o-kpi__label">Margen de ganancia</p>
            <p className="o-kpi__value">{flow.margen === null ? '—' : `${(flow.margen * 100).toLocaleString('de-DE', { maximumFractionDigits: 1 })}%`}</p>
            <p className="o-kpi__hint">{hint}</p>
          </div>
        </article>
      </section>
      <CashCharts movements={movements} deals={deals} month={month} />
    </div>
  );
}

// Libro mayor: cada movimiento del mes con su salida o entrada.
function Ledger({ movements }) {
  const none = <span className="o-muted">—</span>;
  return (
    <section className="o-card o-card--flush">
      <div className="o-card__head">
        <h2 className="o-card__title">Desglose de movimientos</h2>
      </div>
      {movements.length ? (
        <div className="o-table-wrap">
          <table className="o-table">
            <thead>
              <tr><th>Fecha</th><th>Tipo</th><th>Descripción</th><th className="is-num">Salidas (−)</th><th className="is-num">Entradas (+)</th></tr>
            </thead>
            <tbody>
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className="o-muted">{formatDate(m.fecha)}</td>
                  <td><span className={`o-badge o-badge--${m.tipo}`}>{m.tipo === 'ingreso' ? 'Ingreso' : 'Egreso'}</span></td>
                  <td>{m.descripcion}</td>
                  <td className="is-num is-strong c-money--out">{m.tipo === 'egreso' ? `−${formatMoney(m.monto)}` : none}</td>
                  <td className="is-num is-strong c-money--in">{m.tipo === 'ingreso' ? `+${formatMoney(m.monto)}` : none}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="o-empty">No hay movimientos en este mes.</p>}
    </section>
  );
}
