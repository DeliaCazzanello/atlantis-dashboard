import { useState } from 'react';
import Icon from './Icon';
import './PropertyForm.css'; // mismas secciones, campos y selector segmentado

const TYPES = [['ingreso', 'Ingreso'], ['egreso', 'Egreso']];
const decimal = (value) => value.replace(/\./g, ',').replace(/[^\d,]/g, '').match(/^\d*(,\d{0,2})?/)[0];

// Movimiento financiero suelto (servicios, insumos…). Los de las negociaciones se registran solos.
// onSubmit({ tipo, monto, descripcion, fecha }) devuelve una promesa. Va dentro de <Modal>.
export default function MovementForm({ onSubmit, onCancel }) {
  const [form, setForm] = useState({ tipo: 'egreso', monto: '', descripcion: '', fecha: new Date().toISOString().slice(0, 10) });
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const set = (name, value) => setForm((f) => ({ ...f, [name]: value }));

  async function handleSubmit(e) {
    e.preventDefault();
    const monto = Number(form.monto.replace(',', '.'));
    const problem = (!monto && 'Escribe el monto.') || (!form.descripcion.trim() && 'Escribe una descripción.') || (!form.fecha && 'Elige la fecha.') || '';
    setError(problem);
    if (problem) return;
    setSending(true);
    try {
      await onSubmit({ ...form, monto });
    } catch (err) {
      setError(err.userMessage ?? 'No se pudo registrar el movimiento. Revisa tu conexión e intenta de nuevo.');
    }
    setSending(false); // también si se canceló la confirmación
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="c-modal__body c-property-form">
        <fieldset className="c-property-form__section">
          <legend className="c-property-form__legend"><Icon name="wallet" size={15} /> Movimiento</legend>
          <div className="c-property-form__grid">
            <div className="o-field c-property-form__wide">
              <span className="o-field__label" id="movement-tipo-label">Tipo</span>
              <div className="c-segmented" role="radiogroup" aria-labelledby="movement-tipo-label">
                {TYPES.map(([value, label]) => (
                  <label key={value} className={`c-segmented__option ${form.tipo === value ? 'is-active' : ''}`}>
                    <input type="radio" name="tipo" className="u-sr-only" value={value} checked={form.tipo === value} onChange={() => set('tipo', value)} />
                    {label}
                  </label>
                ))}
              </div>
            </div>
            <div className="o-field">
              <label className="o-field__label" htmlFor="movement-monto">Monto</label>
              <div className="o-field__control">
                <span className="c-property-form__prefix" aria-hidden="true">$</span>
                <input id="movement-monto" className="o-field__input c-property-form__money" inputMode="decimal" value={form.monto} onChange={(e) => set('monto', decimal(e.target.value))} />
              </div>
            </div>
            <div className="o-field">
              <label className="o-field__label" htmlFor="movement-fecha">Fecha</label>
              <input id="movement-fecha" type="date" className="o-field__input" value={form.fecha} onChange={(e) => set('fecha', e.target.value)} />
            </div>
            <div className="o-field c-property-form__wide">
              <label className="o-field__label" htmlFor="movement-descripcion">Descripción</label>
              <input id="movement-descripcion" className="o-field__input" placeholder="Pago de servicios" value={form.descripcion} onChange={(e) => set('descripcion', e.target.value)} />
            </div>
          </div>
          <p className="c-property-form__hint">Las comisiones, apartados y devoluciones se registran solos al guardar la negociación.</p>
        </fieldset>
        {error && <p className="o-error" role="alert">{error}</p>}
      </div>
      <div className="c-modal__foot">
        <button type="button" className="o-btn o-btn--ghost" onClick={onCancel}>Cancelar</button>
        <button type="submit" className="o-btn o-btn--lime" disabled={sending}>{sending ? 'Guardando…' : 'Registrar movimiento'}</button>
      </div>
    </form>
  );
}
