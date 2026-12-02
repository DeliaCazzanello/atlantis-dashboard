import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import ActionMenu from '../components/ActionMenu';
import AsyncView from '../components/AsyncView';
import ConfirmDialog from '../components/ConfirmDialog';
import DealForm from '../components/DealForm';
import Icon from '../components/Icon';
import Modal from '../components/Modal';
import SelectField from '../components/SelectField';
import useAsync from '../hooks/useAsync';
import useConfirm from '../hooks/useConfirm';
import { advisorsPaid, dealCaptador, formatDate, formatMoney, monthKey, recentMonths } from '../lib';
import { cancelReservation, getAllProperties, getDeals, getUsers, registerDeal } from '../services/admin';
import { registerClient } from '../services/clients';

const STATE_LABELS = { cerrada: 'Cerrada', apartado: 'Apartado', cancelada: 'Cancelada' };
const STATE_BADGES = { cerrada: 'vendido', apartado: 'apartado', cancelada: 'inactivo' };

// Negociaciones del administrador: registra, concreta o cancela apartados y ve las del mes con sus comisiones.
export default function DealsPage() {
  const [version, setVersion] = useState(0); // sube tras guardar para volver a cargar la lista
  const state = useAsync(() => Promise.all([getDeals(), getAllProperties(), getUsers()]), [version]);
  const [filters, setFilters] = useState({ mes: monthKey(), operacion: '', asesor: '', q: '' });
  const set = (key) => (value) => setFilters((f) => ({ ...f, [key]: value }));
  const [creating, setCreating] = useState(false);
  const [closing, setClosing] = useState(null); // apartado que se concreta
  const [cancelling, setCancelling] = useState(null);
  const [notice, setNotice] = useState('');
  const [ask, confirmDialog] = useConfirm();
  const location = useLocation();
  const navigate = useNavigate();
  const closeCreate = useCallback(() => setCreating(false), []);
  const closeClosing = useCallback(() => setClosing(null), []);
  const closeCancel = useCallback(() => setCancelling(null), []);

  // Desde Inventario ("Concretar apartado" / "Cancelar apartado"): abre el apartado pendiente de ese inmueble.
  const { concretar, cancelar } = location.state ?? {};
  useEffect(() => {
    const id = concretar ?? cancelar;
    if (!id || !state.data) return;
    const deal = state.data[0].find((d) => d.estado === 'apartado' && d.id_inmueble === id);
    if (deal) (concretar ? setClosing : setCancelling)(deal);
    navigate('.', { replace: true, state: null }); // para que recargar la página no lo reabra
  }, [concretar, cancelar, state.data]); // eslint-disable-line react-hooks/exhaustive-deps

  function done(message) {
    setCreating(false);
    setClosing(null);
    setCancelling(null);
    setNotice(message);
    setVersion((v) => v + 1);
  }

  const start = (open) => { setNotice(''); open(); };

  return (
    <AsyncView state={state}>
      {([deals, properties, users]) => {
        const property = (d) => properties.find((p) => p.id === d.id_inmueble);
        const name = (id) => users.find((u) => u.id === id)?.nombre ?? '—';
        const advisors = users.filter((u) => u.rol === 2 && u.activo).map((u) => [u.id, u.nombre]);

        // Las cifras del mes cuentan las negociaciones registradas (apartados y cerradas), no las canceladas.
        const ofMonth = (key) => deals.filter((d) => d.estado !== 'cancelada' && d.fecha_operacion?.startsWith(key));
        const month = filters.mes || monthKey();
        const previous = monthKey(new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 2, 1));
        const count = ofMonth(month).length;
        const before = ofMonth(previous).length;
        const commissions = ofMonth(month).filter((d) => d.estado === 'cerrada').reduce((sum, d) => sum + advisorsPaid(d), 0);

        const q = filters.q.trim().toLowerCase();
        const visible = deals.filter((d) =>
          (!filters.mes || d.fecha_operacion?.startsWith(filters.mes)) &&
          (!filters.operacion || d.tipo_operacion === filters.operacion) &&
          (!filters.asesor || d.participacion_asesor.some((p) => p.id_asesor === filters.asesor)) &&
          (!q || `${property(d)?.titulo ?? ''} ${d.cliente?.nombre ?? ''}`.toLowerCase().includes(q)));

        // El cliente nuevo (escrito en el formulario) se registra primero y la negociación usa su id.
        async function withClient({ cliente, ...payload }) {
          const id = cliente.id ?? (await registerClient(cliente)).cliente.id;
          return { ...payload, id_cliente: id };
        }

        const handleCreate = (payload) => {
          const title = properties.find((p) => p.id === payload.id_inmueble)?.titulo;
          const reserve = payload.estado === 'apartado';
          return ask({
            title: reserve ? 'Registrar apartado' : 'Registrar negociación',
            icon: 'handshake',
            message: reserve
              ? `"${title}" pasará a Apartado y se registrará un ingreso de ${formatMoney(payload.monto_apartado)}.`
              : `"${title}" pasará a ${payload.tipo_operacion === 'alquiler' ? 'Alquilado' : 'Vendido'} y se registrarán las comisiones con sus movimientos. No se puede deshacer desde el panel.`,
            confirmLabel: reserve ? 'Registrar apartado' : 'Registrar negociación',
            action: async () => {
              await registerDeal(await withClient(payload));
              done(reserve ? `"${title}" quedó apartado.` : `Se registró la negociación de "${title}".`);
            },
          });
        };

        const handleClose = (payload) => ask({
          title: 'Concretar apartado',
          icon: 'handshake',
          message: `"${property(closing)?.titulo}" pasará a ${payload.tipo_operacion === 'alquiler' ? 'Alquilado' : 'Vendido'} y se registrarán las comisiones con sus movimientos. No se puede deshacer desde el panel.`,
          confirmLabel: 'Concretar negociación',
          action: async () => {
            await registerDeal(await withClient(payload));
            done(`Se concretó el apartado de "${property(closing)?.titulo}".`);
          },
        });

        async function handleCancel() {
          await cancelReservation(cancelling.id);
          done(`Se canceló el apartado de "${property(cancelling)?.titulo}" y se registró la devolución.`);
        }

        return (
          <>
            <div className="o-page-head">
              <div>
                <p className="o-eyebrow">Operaciones</p>
                <h1 className="o-title">Negociaciones</h1>
              </div>
              <button type="button" className="o-btn o-btn--lime" onClick={() => start(() => setCreating(true))}>
                <Icon name="plus" size={16} strokeWidth={2.5} /> Registrar negociación
              </button>
            </div>
            {notice && <p className="o-notice" role="status">{notice}</p>}

            <div className="o-filters">
              <SelectField id="f-mes" label="Mes" value={filters.mes} onChange={set('mes')} options={recentMonths()} placeholder="Todos" />
              <SelectField id="f-op" label="Operación" value={filters.operacion} onChange={set('operacion')} options={[['venta', 'Venta'], ['alquiler', 'Alquiler']]} placeholder="Todas" />
              <SelectField id="f-asesor" label="Asesor" value={filters.asesor} onChange={set('asesor')} options={users.filter((u) => u.rol === 2).map((u) => [u.id, u.nombre])} placeholder="Todos" />
              <div className="o-field">
                <label className="o-field__label" htmlFor="f-q">Buscar</label>
                <div className="o-field__control">
                  <input id="f-q" type="search" className="o-field__input" placeholder="Buscar inmueble o cliente" value={filters.q} onChange={(e) => set('q')(e.target.value)} />
                  <span className="o-field__icon"><Icon name="search" size={16} /></span>
                </div>
              </div>
            </div>

            <div className="o-stack">
            <section className="o-grid o-grid--pair" aria-label="Resumen del mes">
              <article className="o-card o-kpi o-kpi--hero">
                <span className="o-kpi__icon"><Icon name="handshake" size={22} /></span>
                <div>
                  <p className="o-kpi__label">Negociaciones del mes</p>
                  <p className="o-kpi__value">{count}</p>
                  <p className="o-kpi__hint">
                    {before ? <><strong>{count >= before ? '+' : ''}{Math.round(((count - before) / before) * 100)}%</strong> desde el mes pasado</> : 'Sin negociaciones el mes pasado'}
                  </p>
                </div>
              </article>
              <article className="o-card o-kpi">
                <span className="o-kpi__icon"><Icon name="coins" size={22} /></span>
                <div>
                  <p className="o-kpi__label">Comisiones generadas (asesores)</p>
                  <p className="o-kpi__value">{formatMoney(commissions)}</p>
                  <p className="o-kpi__hint">{recentMonths().find(([k]) => k === month)?.[1] ?? month}</p>
                </div>
              </article>
            </section>

            <section className="o-card o-card--flush">
              <div className="o-card__head">
                <h2 className="o-card__title">Desglose de negociaciones</h2>
              </div>
              {visible.length ? (
                <div className="o-table-wrap">
                  <table className="o-table">
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Inmueble</th>
                        <th>Tipo</th>
                        <th>Estado</th>
                        <th>Asesor captador</th>
                        <th>Cliente</th>
                        <th className="is-num">Precio final</th>
                        <th className="is-actions"><span className="u-sr-only">Acciones</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {visible.map((d) => {
                        const p = property(d);
                        return (
                          <tr key={d.id}>
                            <td className="o-muted">{formatDate(d.fecha_operacion)}</td>
                            <td>
                              <div className="o-thumb">
                                <img className="o-thumb__img" src={p?.foto ?? '/img/house.jpg'} alt="" />
                                <div>
                                  <p className="o-thumb__title">{p?.titulo ?? 'Inmueble'}</p>
                                  {d.inmobiliaria_adicional && <p className="o-thumb__meta">Con {d.inmobiliaria_adicional}</p>}
                                </div>
                              </div>
                            </td>
                            <td><span className={`o-badge o-badge--${d.tipo_operacion}`}>{d.tipo_operacion === 'alquiler' ? 'Alquiler' : 'Venta'}</span></td>
                            <td><span className={`o-badge o-badge--${STATE_BADGES[d.estado] ?? 'inactivo'}`}>{STATE_LABELS[d.estado] ?? d.estado}</span></td>
                            <td>{name(dealCaptador(d)?.id_asesor)}</td>
                            <td>{d.cliente?.nombre ?? '—'}</td>
                            <td className="is-num is-strong">{formatMoney(d.precio_final)}</td>
                            <td className="is-actions">
                              {d.estado === 'apartado' && (
                                <ActionMenu
                                  label={p?.titulo ?? 'Apartado'}
                                  items={[
                                    { label: 'Concretar', icon: 'handshake', onSelect: () => start(() => setClosing(d)) },
                                    { label: 'Cancelar apartado', icon: 'close', danger: true, onSelect: () => start(() => setCancelling(d)) },
                                  ]}
                                />
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : <p className="o-empty">{deals.length ? 'Ninguna negociación coincide con los filtros.' : 'Aún no hay negociaciones registradas.'}</p>}
            </section>
            </div>

            {creating && (
              <Modal title="Registrar negociación" subtitle="Calcula el reparto de la comisión" icon="handshake" onClose={closeCreate}>
                <DealForm properties={properties} advisors={advisors} onSubmit={handleCreate} onCancel={closeCreate} />
              </Modal>
            )}
            {closing && (
              <Modal title="Concretar apartado" subtitle={property(closing)?.titulo} icon="handshake" onClose={closeClosing}>
                <DealForm reserved={closing} properties={properties} advisors={advisors} onSubmit={handleClose} onCancel={closeClosing} />
              </Modal>
            )}
            {cancelling && (
              <Modal title="Cancelar apartado" subtitle="Revisa antes de confirmar" icon="alert" size="sm" onClose={closeCancel}>
                <ConfirmDialog
                  summary={(
                    <div className="o-thumb">
                      <img className="o-thumb__img" src={property(cancelling)?.foto ?? '/img/house.jpg'} alt="" />
                      <div>
                        <p className="o-thumb__title">{property(cancelling)?.titulo ?? 'Inmueble'}</p>
                        <p className="o-thumb__meta">{cancelling.cliente?.nombre}</p>
                      </div>
                    </div>
                  )}
                  message={`El inmueble vuelve a estar disponible y se registra un egreso de ${formatMoney(cancelling.monto_apartado)} por la devolución.`}
                  confirmLabel="Sí, cancelar apartado"
                  busyLabel="Cancelando…"
                  onConfirm={handleCancel}
                  onCancel={closeCancel}
                />
              </Modal>
            )}
            {confirmDialog}
          </>
        );
      }}
    </AsyncView>
  );
}
