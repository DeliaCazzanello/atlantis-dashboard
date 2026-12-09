import { useState } from 'react';
import Icon from './Icon';
import OwnerField from './OwnerField';
import SelectField from './SelectField';
import { formatMoney, splitCommission } from '../lib';
import './PropertyForm.css'; // mismas secciones, campos y selector segmentado
import './DealForm.css';

// Registrar una negociación (cerrada o apartado) o concretar un apartado (reserved). Va dentro de <Modal>.
// properties: inventario (getAllProperties); advisors: asesores activos.
// El cliente se busca o se registra ahí mismo (OwnerField); llega en el payload como `cliente` y, si es
// nuevo (sin id), quien guarda lo registra antes.
// El reparto de la comisión se calcula y se muestra mientras se llena (splitCommission).
// onSubmit(payload) recibe la forma de registrar_negociacion y devuelve una promesa.
const DEFAULT_RATE = { venta: '5', alquiler: '2' };
const RATE_LABEL = { venta: 'Comisión (% del precio)', alquiler: 'Comisión (cánones)' };
const PRICE_LABEL = { venta: 'Precio final', alquiler: 'Canon final (mensual)' };
const today = () => new Date().toISOString().slice(0, 10);
const decimal = (value) => value.replace(/\./g, ',').replace(/[^\d,]/g, '').match(/^\d*(,\d{0,2})?/)[0];
// Precio escrito o pegado: "350,50" y "350.50" son decimales; "1.250.000" (puntos de miles) se lee como 1250000.
const priceText = (value) => decimal(/^\d{1,3}(\.\d{3})+(,\d*)?$/.test(value) ? value.replace(/\./g, '') : value);
const toNumber = (value) => Number(String(value).replace(',', '.'));
// Precio con puntos de miles y hasta dos decimales con coma: "350.000,50". Mientras se escribe se ve tal cual (ver editing).
const money = (value) => {
  if (!value) return '';
  const [int, dec] = value.split(',');
  return Number(int || 0).toLocaleString('de-DE') + (dec === undefined ? '' : `,${dec}`);
};
const percent = (part, total) => (total ? Math.round((part / total) * 10000) / 100 : 0);

// Operaciones que se pueden negociar: las Disponibles, si el inmueble no está apartado ni vendido
// (mismas reglas que registrar_negociacion). Un alquiler se vuelve a negociar tras "Terminar alquiler".
const openOperations = (p) => (p.inmueble_modalidad.some((m) => ['Vendido', 'Apartado'].includes(m.estado_comercial))
  ? []
  : p.inmueble_modalidad.filter((m) => m.estado_comercial === 'Disponible').map((m) => m.tipo_operacion));

function initialForm(reserved, properties) {
  if (!reserved) {
    return {
      estado: 'cerrada', idInmueble: '', operacion: '', cliente: null, precio: '', fecha: today(), tasa: '', apartado: '',
      asesores: [], captador: '', otra: false, inmobiliaria: '', externos: [],
    };
  }
  const captador = reserved.participacion_asesor.find((p) => p.rol === 'captador')?.id_asesor ?? '';
  return {
    estado: 'cerrada',
    idInmueble: String(reserved.id_inmueble),
    operacion: reserved.tipo_operacion,
    cliente: reserved.cliente ?? null,
    precio: String(Number(reserved.precio_final)).replace('.', ','),
    fecha: today(),
    tasa: DEFAULT_RATE[reserved.tipo_operacion],
    apartado: '',
    asesores: reserved.participacion_asesor.filter((p) => p.id_asesor).map((p) => p.id_asesor),
    captador,
    otra: Boolean(reserved.inmobiliaria_adicional),
    inmobiliaria: reserved.inmobiliaria_adicional ?? '',
    externos: reserved.participacion_asesor.filter((p) => p.asesor_externo).map((p) => p.asesor_externo),
    property: properties.find((p) => p.id === reserved.id_inmueble),
  };
}

function validate(form, split) {
  if (!form.idInmueble) return 'Elige el inmueble.';
  if (!form.operacion) return 'Elige la operación.';
  if (!form.cliente) return 'Elige el cliente o registra uno nuevo.';
  if (!toNumber(form.precio)) return `Escribe el ${PRICE_LABEL[form.operacion].toLowerCase()}.`;
  if (!form.fecha) return 'Elige la fecha.';
  if (!form.asesores.length) return 'Agrega al menos un asesor de Atlantis.';
  if (!form.captador) return 'Elige quién es el asesor captador.';
  if (form.otra && !form.inmobiliaria.trim()) return 'Escribe el nombre de la otra inmobiliaria.';
  if (form.otra && form.externos.some((n) => !n.trim())) return 'Escribe el nombre de cada asesor externo o quítalo.';
  if (form.estado === 'apartado' && !toNumber(form.apartado)) return 'Escribe el monto del apartado.';
  if (form.estado === 'cerrada' && !(split?.total > 0)) return 'Revisa la comisión: debe ser mayor que 0.';
  return '';
}

export default function DealForm({ reserved, properties, advisors, onSubmit, onCancel }) {
  const [form, setForm] = useState(() => initialForm(reserved, properties));
  const [editing, setEditing] = useState(false); // precio que se está escribiendo
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const set = (name, value) => setForm((f) => ({ ...f, [name]: value }));
  const advisorName = (id) => advisors.find(([v]) => v === id)?.[1] ?? 'Asesor';

  const property = properties.find((p) => String(p.id) === form.idInmueble);
  const operations = reserved ? [reserved.tipo_operacion] : (property ? openOperations(property) : []);
  const externos = form.otra ? form.externos.filter((n) => n.trim()) : [];
  const split = form.estado === 'cerrada' && form.operacion && toNumber(form.precio) && toNumber(form.tasa)
    ? splitCommission({
      operacion: form.operacion,
      precio: toNumber(form.precio),
      tasa: toNumber(form.tasa),
      asesores: form.asesores.length,
      otraInmobiliaria: form.otra,
      asesoresExternos: externos.length,
    })
    : null;

  // Al elegir el inmueble: su primera operación libre, su precio publicado y su asesor captador.
  function chooseProperty(id) {
    const p = properties.find((item) => String(item.id) === id);
    const op = p ? openOperations(p)[0] ?? '' : '';
    chooseOperation(op, p, { idInmueble: id });
    if (p?.id_asesor && advisors.some(([v]) => v === p.id_asesor)) {
      setForm((f) => ({ ...f, asesores: f.asesores.includes(p.id_asesor) ? f.asesores : [p.id_asesor, ...f.asesores], captador: p.id_asesor }));
    }
  }

  function chooseOperation(op, p = property, extra = {}) {
    const price = p?.inmueble_modalidad.find((m) => m.tipo_operacion === op)?.precio;
    setForm((f) => ({ ...f, ...extra, operacion: op, precio: price ? String(Number(price)).replace('.', ',') : '', tasa: DEFAULT_RATE[op] ?? '' }));
  }

  function addAdvisor(id) {
    if (!id) return;
    setForm((f) => ({ ...f, asesores: [...f.asesores, id], captador: f.captador || id }));
  }

  function removeAdvisor(id) {
    setForm((f) => {
      const asesores = f.asesores.filter((a) => a !== id);
      return { ...f, asesores, captador: f.captador === id ? asesores[0] ?? '' : f.captador };
    });
  }

  function toPayload() {
    const closed = form.estado === 'cerrada';
    const atlantis = form.asesores.map((id) => ({
      id_asesor: id,
      rol: id === form.captador ? 'captador' : 'cerrador',
      monto_comision: closed ? split.porAsesor : 0,
      porcentaje_comision: closed ? percent(split.porAsesor, split.total) : 0,
    }));
    const outside = externos.map((name) => ({
      asesor_externo: name.trim(),
      rol: 'externo',
      monto_comision: closed ? split.porAsesorExterno : 0,
      porcentaje_comision: closed ? percent(split.porAsesorExterno, split.total) : 0,
    }));
    return {
      ...(reserved && { id: reserved.id }),
      id_inmueble: Number(form.idInmueble),
      cliente: form.cliente,
      tipo_operacion: form.operacion,
      estado: form.estado,
      precio_final: toNumber(form.precio),
      fecha_operacion: form.fecha,
      inmobiliaria_adicional: form.otra ? form.inmobiliaria.trim() : null,
      tasa_comision: closed ? toNumber(form.tasa) : null,
      porcentaje_comision_empresa: closed ? percent(split.atlantis, split.total) : 0,
      porcentaje_comision_asesores: closed ? percent(split.asesores, split.total) : 0,
      monto_comision_empresa: closed ? split.atlantis : 0,
      monto_apartado: closed ? null : toNumber(form.apartado),
      participaciones: [...atlantis, ...outside],
    };
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const problem = validate(form, split);
    setError(problem);
    if (problem) return;
    setSending(true);
    try {
      await onSubmit(toPayload());
    } catch (err) {
      setError(err.userMessage ?? 'No se pudo registrar la negociación. Revisa tu conexión e intenta de nuevo.');
    }
    setSending(false); // también si se canceló la confirmación
  }

  const segmented = (name, label, options) => (
    <div className="o-field c-property-form__wide">
      <span className="o-field__label" id={`deal-${name}-label`}>{label}</span>
      <div className="c-segmented" role="radiogroup" aria-labelledby={`deal-${name}-label`}>
        {options.map(([value, text]) => (
          <label key={value} className={`c-segmented__option ${form[name] === value ? 'is-active' : ''}`}>
            <input
              type="radio"
              name={name}
              className="u-sr-only"
              value={value}
              checked={form[name] === value}
              onChange={() => (name === 'operacion' ? chooseOperation(value) : set(name, value))}
            />
            {text}
          </label>
        ))}
      </div>
    </div>
  );

  const available = properties.filter((p) => p.activo !== false && openOperations(p).length);
  const free = advisors.filter(([id]) => !form.asesores.includes(id));

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="c-modal__body c-property-form">
        <fieldset className="c-property-form__section">
          <legend className="c-property-form__legend"><Icon name="handshake" size={15} /> Negociación</legend>
          <div className="c-property-form__grid">
            {!reserved && segmented('estado', 'Tipo de registro', [['cerrada', 'Negociación cerrada'], ['apartado', 'Apartado']])}
            {reserved ? (
              <p className="c-property-form__wide c-deal-form__fixed">
                <Icon name="home" size={15} /> {form.property?.titulo ?? 'Inmueble'} · {reserved.tipo_operacion === 'alquiler' ? 'Alquiler' : 'Venta'}
              </p>
            ) : (
              <div className="c-property-form__wide">
                <SelectField
                  id="deal-inmueble"
                  label="Inmueble"
                  options={available.map((p) => [String(p.id), `${p.titulo} · ${p.ubicacion}`])}
                  placeholder="Elige un inmueble"
                  value={form.idInmueble}
                  onChange={chooseProperty}
                />
              </div>
            )}
            {!reserved && operations.length > 1 && segmented('operacion', 'Operación', operations.map((op) => [op, op === 'venta' ? 'Venta' : 'Alquiler']))}
            <div className="c-property-form__wide">
              <OwnerField role="cliente" id="deal-cliente" value={form.cliente} onChange={(c) => set('cliente', c)} />
            </div>
            <div className="o-field">
              <label className="o-field__label" htmlFor="deal-fecha">Fecha</label>
              <input id="deal-fecha" type="date" className="o-field__input" value={form.fecha} onChange={(e) => set('fecha', e.target.value)} />
            </div>
            {form.operacion && (
              <div className="o-field">
                <label className="o-field__label" htmlFor="deal-precio">{PRICE_LABEL[form.operacion]}</label>
                <div className="o-field__control">
                  <span className="c-property-form__prefix" aria-hidden="true">$</span>
                  <input
                    id="deal-precio"
                    className="o-field__input c-property-form__money"
                    inputMode="decimal"
                    value={editing ? form.precio : money(form.precio)}
                    onChange={(e) => set('precio', priceText(e.target.value))}
                    onFocus={() => setEditing(true)}
                    onBlur={() => setEditing(false)}
                  />
                </div>
              </div>
            )}
            {form.operacion && form.estado === 'apartado' && (
              <div className="o-field">
                <label className="o-field__label" htmlFor="deal-apartado">Monto del apartado</label>
                <div className="o-field__control">
                  <span className="c-property-form__prefix" aria-hidden="true">$</span>
                  <input
                    id="deal-apartado"
                    className="o-field__input c-property-form__money"
                    inputMode="decimal"
                    value={form.apartado}
                    onChange={(e) => set('apartado', decimal(e.target.value))}
                  />
                </div>
              </div>
            )}
            {form.operacion && form.estado === 'cerrada' && (
              <div className="o-field">
                <label className="o-field__label" htmlFor="deal-tasa">{RATE_LABEL[form.operacion]}</label>
                <input
                  id="deal-tasa"
                  className="o-field__input"
                  inputMode="decimal"
                  value={form.tasa}
                  onChange={(e) => set('tasa', decimal(e.target.value))}
                />
              </div>
            )}
          </div>
          {form.estado === 'apartado' && (
            <p className="c-property-form__hint">
              El inmueble pasa a Apartado y el monto entra como ingreso. Las comisiones se calculan cuando el apartado se concrete.
            </p>
          )}
        </fieldset>

        <fieldset className="c-property-form__section">
          <legend className="c-property-form__legend"><Icon name="users" size={15} /> Asesores de Atlantis</legend>
          {form.asesores.length > 0 && (
            <ul className="c-deal-form__people" aria-label="Asesores de Atlantis">
              {form.asesores.map((id) => (
                <li key={id} className="c-deal-form__person">
                  <span className="c-deal-form__name">{advisorName(id)}</span>
                  <span className={`o-badge ${id === form.captador ? 'o-badge--venta' : 'o-badge--inactivo'}`}>
                    {form.asesores.length === 1 ? 'Captador y cerrador' : (id === form.captador ? 'Captador' : 'Cerrador')}
                  </span>
                  {form.asesores.length > 1 && id !== form.captador && (
                    <button type="button" className="c-deal-form__link" onClick={() => set('captador', id)}>Hacer captador</button>
                  )}
                  <button type="button" className="c-deal-form__remove" aria-label={`Quitar a ${advisorName(id)}`} onClick={() => removeAdvisor(id)}>
                    <Icon name="close" size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {free.length > 0 ? (
            <SelectField id="deal-asesor" label="Agregar asesor" options={free} placeholder="Elige un asesor" value="" onChange={addAdvisor} />
          ) : (
            <p className="c-property-form__hint">
              {advisors.length ? 'Ya agregaste a todos los asesores activos.' : 'No hay asesores activos. Regístralos en Perfiles.'}
            </p>
          )}
          <p className="c-property-form__hint">Un solo asesor es captador y cerrador. Con varios, uno es el captador y los demás son cerradores.</p>
        </fieldset>

        <fieldset className="c-property-form__section">
          <legend className="c-property-form__legend"><Icon name="key" size={15} /> Otra inmobiliaria</legend>
          <label className="c-deal-form__switch">
            <input type="checkbox" checked={form.otra} onChange={(e) => set('otra', e.target.checked)} />
            Se trabajó con otra inmobiliaria
          </label>
          {form.otra && (
            <div className="c-property-form__grid">
              <div className="o-field c-property-form__wide">
                <label className="o-field__label" htmlFor="deal-inmobiliaria">Nombre de la inmobiliaria</label>
                <input id="deal-inmobiliaria" className="o-field__input" value={form.inmobiliaria} onChange={(e) => set('inmobiliaria', e.target.value)} />
              </div>
              {form.externos.map((name, i) => (
                // Filas sin id propio: la clave es su posición.
                <div key={i} className="o-field c-property-form__wide c-deal-form__external">
                  <label className="o-field__label" htmlFor={`deal-externo-${i}`}>{`Asesor externo ${i + 1}`}</label>
                  <div className="c-deal-form__row">
                    <input
                      id={`deal-externo-${i}`}
                      className="o-field__input"
                      value={name}
                      onChange={(e) => set('externos', form.externos.map((n, j) => (j === i ? e.target.value : n)))}
                    />
                    <button
                      type="button"
                      className="c-deal-form__remove"
                      aria-label={`Quitar asesor externo ${i + 1}`}
                      onClick={() => set('externos', form.externos.filter((_, j) => j !== i))}
                    >
                      <Icon name="close" size={14} />
                    </button>
                  </div>
                </div>
              ))}
              <button type="button" className="o-btn o-btn--ghost c-property-form__wide" onClick={() => set('externos', [...form.externos, ''])}>
                <Icon name="plus" size={15} /> Agregar asesor externo
              </button>
            </div>
          )}
        </fieldset>

        {split && (
          <section className="c-split" aria-label="Reparto de la comisión">
            <p className="c-split__total">Comisión total <strong>{formatMoney(split.total)}</strong></p>
            <dl className="c-split__list">
              <div><dt>Atlantis</dt><dd>{formatMoney(split.atlantis)}</dd></div>
              <div>
                <dt>{`Cada asesor de Atlantis (${form.asesores.length})`}</dt>
                <dd>{formatMoney(split.porAsesor)}</dd>
              </div>
              {form.otra && (
                <div><dt>{form.inmobiliaria.trim() || 'Otra inmobiliaria'}</dt><dd>{formatMoney(split.otraInmobiliaria)}</dd></div>
              )}
              {form.otra && externos.length > 0 && (
                <div><dt>{`Cada asesor externo (${externos.length})`}</dt><dd>{formatMoney(split.porAsesorExterno)}</dd></div>
              )}
            </dl>
            <p className="c-split__moves">
              Se registra un ingreso de <strong>{formatMoney(split.ladoAtlantis)}</strong> y un egreso de{' '}
              <strong>{formatMoney(split.asesores)}</strong> por el pago a los asesores de Atlantis.
            </p>
          </section>
        )}

        {error && <p className="o-error" role="alert">{error}</p>}
      </div>

      <div className="c-modal__foot">
        <button type="button" className="o-btn o-btn--ghost" onClick={onCancel}>Cancelar</button>
        <button type="submit" className="o-btn o-btn--lime" disabled={sending}>
          {sending ? 'Guardando…' : (reserved ? 'Concretar negociación' : 'Registrar negociación')}
        </button>
      </div>
    </form>
  );
}
