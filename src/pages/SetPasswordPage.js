import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { setPassword } from '../services/auth';
import './LoginPage.css';

// Destino del correo de invitación (redirectTo de inviteUser): la persona elige su contraseña y entra al panel.
export default function SetPasswordPage({ user }) {
  const navigate = useNavigate();
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    const problem = (form.password.length < 6 && 'Usa al menos 6 caracteres.')
      || (form.password !== form.confirm && 'Las contraseñas no coinciden.') || '';
    setError(problem);
    if (problem) return;
    setSending(true);
    try {
      await setPassword(form.password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.userMessage ?? 'No se pudo guardar la contraseña. Revisa tu conexión e intenta de nuevo.');
      setSending(false);
    }
  }

  return (
    <main className="c-login">
      <section className="c-login__brand" style={{ '--login-photo': 'url(/img/house.jpg)' }}>
        <img className="c-login__logo" src="/img/logo.png" alt="Atlantis Bienes Raíces" />
        <div>
          <h1 className="c-login__headline">Bienvenido al equipo de Atlantis.</h1>
          <p className="c-login__lead">Panel interno · Atlantis Bienes Raíces</p>
        </div>
      </section>

      <section className="c-login__panel">
        <form className="c-login__form" onSubmit={handleSubmit} noValidate>
          <div>
            <h2 className="o-title">Crea tu contraseña</h2>
            <p className="o-muted">Hola, {user.name.split(' ')[0]}. Con ella entrarás al panel desde ahora.</p>
          </div>
          <div className="o-field">
            <label className="o-field__label" htmlFor="password-new">Contraseña</label>
            <input id="password-new" type="password" autoComplete="new-password" className="o-field__input" value={form.password} onChange={set('password')} />
          </div>
          <div className="o-field">
            <label className="o-field__label" htmlFor="password-confirm">Repite la contraseña</label>
            <input id="password-confirm" type="password" autoComplete="new-password" className="o-field__input" value={form.confirm} onChange={set('confirm')} />
          </div>
          {error && <p className="c-login__error" role="alert">{error}</p>}
          <button type="submit" className="o-btn o-btn--lime" disabled={sending}>
            {sending ? 'Guardando…' : 'Guardar y entrar'}
          </button>
        </form>
      </section>
    </main>
  );
}
