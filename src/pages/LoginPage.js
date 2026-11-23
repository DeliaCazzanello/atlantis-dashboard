import { useState } from 'react';
import { login, signUp } from '../services/auth';
import './LoginPage.css';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 6; // mínimo por defecto de Supabase Auth

// Iniciar sesión o crear una cuenta de asesor (quien se registra aquí entra como asesor).
export default function LoginPage({ onLogin }) {
  const [mode, setMode] = useState('login');

  return (
    <main className="c-login">
      <section className="c-login__brand" style={{ '--login-photo': 'url(/img/house.jpg)' }}>
        <img className="c-login__logo" src="/img/logo.png" alt="Atlantis Bienes Raíces" />
        <div>
          <h1 className="c-login__headline">Tu cartera, tus cierres y tus comisiones en un solo lugar.</h1>
          <p className="c-login__lead">Panel del asesor · Atlantis Bienes Raíces</p>
        </div>
      </section>

      <section className="c-login__panel">
        {mode === 'login'
          ? <LoginForm onLogin={onLogin} onSwitch={() => setMode('signup')} />
          : <SignUpForm onLogin={onLogin} onSwitch={() => setMode('login')} />}
      </section>
    </main>
  );
}

function Field({ id, label, ...props }) {
  return (
    <div className="o-field">
      <label className="o-field__label" htmlFor={id}>{label}</label>
      <input id={id} className="o-field__input" {...props} />
    </div>
  );
}

function LoginForm({ onLogin, onSwitch }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setSending(true);
    setError('');
    try {
      return onLogin(await login(email, password));
    } catch (err) {
      setError(err.userMessage ?? 'No se pudo iniciar sesión. Revisa tu conexión e intenta de nuevo.');
    }
    setSending(false);
  }

  return (
    <form className="c-login__form" onSubmit={handleSubmit} noValidate>
      <div>
        <h2 className="o-title">Iniciar sesión</h2>
        <p className="o-muted">Ingresa con tu cuenta de asesor.</p>
      </div>
      <Field id="login-email" label="Correo electrónico" type="email" autoComplete="username" placeholder="correo@atlantis.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <Field id="login-password" label="Contraseña" type="password" autoComplete="current-password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required />
      {error && <p className="c-login__error" role="alert">{error}</p>}
      <button type="submit" className="o-btn o-btn--lime" disabled={sending}>
        {sending ? 'Ingresando…' : 'Ingresar'}
      </button>
      <p className="c-login__switch">¿No tienes cuenta? <button type="button" onClick={onSwitch}>Crear cuenta de asesor</button></p>
    </form>
  );
}

function validate(form) {
  if (!form.nombre.trim()) return 'Escribe tu nombre.';
  if (!EMAIL.test(form.correo.trim())) return 'Escribe un correo válido.';
  if (form.password.length < MIN_PASSWORD) return `La contraseña debe tener al menos ${MIN_PASSWORD} caracteres.`;
  if (form.password !== form.confirm) return 'Las contraseñas no coinciden.';
  return '';
}

function SignUpForm({ onLogin, onSwitch }) {
  const [form, setForm] = useState({ nombre: '', telefono: '', correo: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    const problem = validate(form);
    setError(problem);
    if (problem) return;
    setSending(true);
    try {
      const user = await signUp(form);
      if (user) return onLogin(user); // sin confirmación de correo: entra directo
      setSent(true);
    } catch (err) {
      setError(err.userMessage ?? 'No se pudo crear la cuenta. Revisa tu conexión e intenta de nuevo.');
    }
    setSending(false);
  }

  if (sent) {
    return (
      <div className="c-login__form" role="status">
        <div>
          <h2 className="o-title">Revisa tu correo</h2>
          <p className="o-muted">
            Te enviamos un enlace a <strong>{form.correo.trim().toLowerCase()}</strong> para confirmar tu cuenta.
            Después de confirmarla, inicia sesión con tu correo y contraseña.
          </p>
        </div>
        <button type="button" className="o-btn o-btn--lime" onClick={onSwitch}>Ir a iniciar sesión</button>
      </div>
    );
  }

  return (
    <form className="c-login__form" onSubmit={handleSubmit} noValidate>
      <div>
        <h2 className="o-title">Crear cuenta</h2>
        <p className="o-muted">Tu cuenta será de asesor inmobiliario de Atlantis.</p>
      </div>
      <Field id="signup-nombre" label="Nombre completo" autoComplete="name" value={form.nombre} onChange={set('nombre')} />
      <Field id="signup-telefono" label="Teléfono (opcional)" type="tel" autoComplete="tel" placeholder="+58 414 000 0000" value={form.telefono} onChange={set('telefono')} />
      <Field id="signup-correo" label="Correo electrónico" type="email" autoComplete="email" placeholder="correo@atlantis.com" value={form.correo} onChange={set('correo')} />
      <Field id="signup-password" label="Contraseña" type="password" autoComplete="new-password" placeholder="Mínimo 6 caracteres" value={form.password} onChange={set('password')} />
      <Field id="signup-confirm" label="Repite la contraseña" type="password" autoComplete="new-password" value={form.confirm} onChange={set('confirm')} />
      {error && <p className="c-login__error" role="alert">{error}</p>}
      <button type="submit" className="o-btn o-btn--lime" disabled={sending}>
        {sending ? 'Creando cuenta…' : 'Crear cuenta'}
      </button>
      <p className="c-login__switch">¿Ya tienes cuenta? <button type="button" onClick={onSwitch}>Inicia sesión</button></p>
    </form>
  );
}
