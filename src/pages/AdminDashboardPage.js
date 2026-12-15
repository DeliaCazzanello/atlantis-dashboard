import { Link } from 'react-router-dom';
import AsyncView from '../components/AsyncView';
import Chart from '../components/Chart';
import Icon from '../components/Icon';
import useAsync from '../hooks/useAsync';
import { advisorsPaid, dealCaptador, formatDate, formatMoney, monthKey, monthlySeries } from '../lib';
import { getAllProperties, getDeals, getMovements, getUsers } from '../services/admin';

// Dashboard operativo: equipo, inventario, negociaciones y últimos movimientos.
export default function AdminDashboardPage() {
  const state = useAsync(() => Promise.all([getDeals(), getAllProperties(), getUsers(), getMovements()]), []);

  return (
    <>
      <div className="o-page-head">
        <div>
          <p className="o-eyebrow">Dashboard operativo</p>
          <h1 className="o-title">Equipo, inventario y movimientos</h1>
        </div>
      </div>

      <AsyncView state={state}>
        {([deals, properties, users, movements]) => {
          const month = monthKey();
          const thisMonth = deals.filter((d) => d.estado !== 'cancelada' && d.fecha_operacion?.startsWith(month));
          const active = users.filter((u) => u.activo);
          const team = active.filter((u) => u.rol !== 1); // usuario también guarda clientes y propietarios (con o sin cuenta): no son del equipo
          const closed = deals.filter((d) => d.estado === 'cerrada').map((d) => ({ ...d, fecha: d.fecha_operacion }));
          const rentals = monthlySeries(closed.filter((d) => d.tipo_operacion === 'alquiler'), () => 1);
          const sales = monthlySeries(closed.filter((d) => d.tipo_operacion === 'venta'), () => 1);
          const chart = rentals.map((r, i) => ({ label: r.label, values: [r.value, sales[i].value] }));
          const property = (d) => properties.find((p) => p.id === d.id_inmueble);
          const name = (id) => users.find((u) => u.id === id)?.nombre ?? '—';

          return (
            <div className="o-stack">
              <section className="o-grid o-grid--kpi" aria-label="Resumen">
                <article className="o-card o-kpi">
                  <span className="o-kpi__icon"><Icon name="key" size={22} /></span>
                  <div>
                    <p className="o-kpi__label">Negociaciones totales</p>
                    <p className="o-kpi__value">{thisMonth.length}</p>
                    <p className="o-kpi__hint">Este mes</p>
                  </div>
                </article>
                <article className="o-card o-kpi">
                  <span className="o-kpi__icon"><Icon name="home" size={22} /></span>
                  <div>
                    <p className="o-kpi__label">Inventario global</p>
                    <p className="o-kpi__value">{properties.length}</p>
                    <p className="o-kpi__hint"><strong>{properties.filter((p) => p.activo !== false).length}</strong> activos en el catálogo</p>
                  </div>
                </article>
                <article className="o-card o-kpi">
                  <span className="o-kpi__icon"><Icon name="users" size={22} /></span>
                  <div>
                    <p className="o-kpi__label">Equipo activo</p>
                    <p className="o-kpi__value">{team.length}</p>
                    <p className="o-kpi__hint">
                      <strong>{team.filter((u) => u.rol === 2).length}</strong> asesores · <strong>{team.filter((u) => u.rol === 3).length}</strong> administradores · <strong>{team.filter((u) => u.rol === 4).length}</strong> CEO
                    </p>
                  </div>
                </article>
              </section>

              <section className="o-card">
                <div className="o-card__head">
                  <h2 className="o-card__title">Negociaciones cerradas</h2>
                  <span className="o-muted">Últimos 6 meses</span>
                </div>
                <Chart data={chart} series={['Alquileres', 'Ventas']} title="Negociaciones cerradas por mes" format={(v) => String(Math.round(v))} />
              </section>

              <div className="o-grid o-grid--split">
                <section className="o-card o-card--flush">
                  <div className="o-card__head">
                    <h2 className="o-card__title">Negociaciones recientes</h2>
                    <Link className="c-more" to="/negociaciones">Ver todas</Link>
                  </div>
                  {deals.length ? (
                    <div className="o-table-wrap">
                      <table className="o-table">
                        <thead>
                          <tr><th>Inmueble</th><th>Captador</th><th>Fecha</th><th className="is-num">Precio final</th><th className="is-num">Comisión</th></tr>
                        </thead>
                        <tbody>
                          {deals.slice(0, 5).map((d) => (
                            <tr key={d.id}>
                              <td>
                                <div className="o-thumb">
                                  <img className="o-thumb__img" src={property(d)?.foto ?? '/img/house.jpg'} alt="" />
                                  <p className="o-thumb__title">{property(d)?.titulo ?? 'Inmueble'}</p>
                                </div>
                              </td>
                              <td>{name(dealCaptador(d)?.id_asesor)}</td>
                              <td className="o-muted">{formatDate(d.fecha_operacion)}</td>
                              <td className="is-num">{formatMoney(d.precio_final)}</td>
                              <td className="is-num is-strong">
                                {d.estado === 'cerrada' ? formatMoney(Number(d.monto_comision_empresa) + advisorsPaid(d)) : <span className={`o-badge o-badge--${d.estado === 'apartado' ? 'apartado' : 'inactivo'}`}>{d.estado === 'apartado' ? 'Apartado' : 'Cancelada'}</span>}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : <p className="o-empty">Aún no hay negociaciones registradas.</p>}
                </section>

                <section className="o-card o-card--flush">
                  <div className="o-card__head">
                    <h2 className="o-card__title">Últimos movimientos financieros</h2>
                    <Link className="c-more" to="/movimientos">Ver todos</Link>
                  </div>
                  {movements.length ? (
                    <ul className="c-mini-list">
                      {movements.slice(0, 5).map((m) => (
                        <li key={m.id} className="c-mini-list__item">
                          <div>
                            <p className="o-thumb__title">{m.descripcion}</p>
                            <p className="o-thumb__meta">{formatDate(m.fecha)} · {formatMoney(m.monto)}</p>
                          </div>
                          <span className={`o-badge o-badge--${m.tipo}`}>{m.tipo === 'ingreso' ? 'Ingreso' : 'Egreso'}</span>
                        </li>
                      ))}
                    </ul>
                  ) : <p className="o-empty">Aún no hay movimientos.</p>}
                </section>
              </div>
            </div>
          );
        }}
      </AsyncView>
    </>
  );
}
