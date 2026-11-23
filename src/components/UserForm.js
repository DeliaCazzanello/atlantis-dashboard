import { useState } from 'react';
import Icon from './Icon';
import SelectField from './SelectField';
import { ROLE_LABELS } from '../services/admin';
import './PropertyForm.css'; // mismas secciones y campos

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Invitar un usuario (sin initial) o cambiar el rol de uno existente (initial = usuario). Va dentro de <Modal>.
// Las cuentas nuevas son de asesores, administradores o (solo si quien invita es CEO) CEOs: los clientes se
// registran en Clientes o en atlantis-web. ceo: quien usa el formulario es CEO.
// onSubmit(values) devuelve una promesa; si falla, el formulario muestra el error y sigue abierto.
export default function UserForm({ initial, ceo, onSubmit, onCancel }) {
  const editing = Boolean(initial);
  const [form, setForm] = useState({
    nombre: initial?.nombre ?? '',
    correo: initial?.correo ?? '',
    telefono: initial?.telefono ?? '',
    rol: String(initial?.rol ?? 2),
  });
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const set = (name) => (value) => setForm((f) => ({ ...f, [name]: value }));
  const roles = Object.entries(ROLE_LABELS).filter(([value]) => (editing || value !== '1') && (ceo || value !== '4'));

  async function handleSubmit(e) {
    e.preventDefault();
    const problem = editing ? ''
      : (!form.nombre.trim() && 'Escribe el nombre.') || (!EMAIL.test(form.correo.trim()) && 'Escribe un correo válido.') || '';
    setError(problem);
    if (problem) return;
    setSending(true);
    try {
      await onSubmit({ ...form, correo: form.correo.trim().toLowerCase(), rol: Number(form.rol) });
    } catch (err) {
      setError(err.userMessage ?? 'No se pudo guardar. Revisa tu conexión e intenta de nuevo.');
    }
    setSending(false); // también si se canceló la confirmación
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="c-modal__body c-property-form">
        <fieldset className="c-property-form__section">
          <legend className="c-property-form__legend"><Icon name="shield" size={15} /> {editing ? 'Rol' : 'Datos del usuario'}</legend>
          <div className="c-property-form__grid">
            {!editing && (
              <>
                <div className="o-field c-property-form__wide">
                  <label className="o-field__label" htmlFor="user-nombre">Nombre completo</label>
                  <input id="user-nombre" className="o-field__input" autoComplete="off" value={form.nombre} onChange={(e) => set('nombre')(e.target.value)} />
                </div>
                <div className="o-field">
                  <label className="o-field__label" htmlFor="user-correo">Correo electrónico</label>
                  <input id="user-correo" type="email" className="o-field__input" autoComplete="off" value={form.correo} onChange={(e) => set('correo')(e.target.value)} />
                </div>
                <div className="o-field">
                  <label className="o-field__label" htmlFor="user-telefono">Teléfono (opcional)</label>
                  <input id="user-telefono" type="tel" className="o-field__input" autoComplete="off" value={form.telefono} onChange={(e) => set('telefono')(e.target.value)} />
                </div>
              </>
            )}
            <SelectField id="user-rol" label="Rol" value={form.rol} onChange={set('rol')} options={roles} />
          </div>
          <p className="c-property-form__hint">
            {editing
              ? 'El cambio aplica la próxima vez que la persona abra el panel.'
              : 'Le llegará un correo para crear su contraseña y entrar al panel.'}
          </p>
        </fieldset>
        {error && <p className="o-error" role="alert">{error}</p>}
      </div>
      <div className="c-modal__foot">
        <button type="button" className="o-btn o-btn--ghost" onClick={onCancel}>Cancelar</button>
        <button type="submit" className="o-btn o-btn--lime" disabled={sending}>
          {sending ? 'Guardando…' : (editing ? 'Cambiar rol' : 'Enviar invitación')}
        </button>
      </div>
    </form>
  );
}
