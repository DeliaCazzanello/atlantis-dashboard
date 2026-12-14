import { Link, NavLink, Outlet } from 'react-router-dom';
import Icon from './Icon';
import { initials } from '../lib';
import './Layout.css';

const NAV = {
  asesor: [
    { label: 'Dashboard', to: '/dashboard', icon: 'grid' },
    { label: 'Mis inmuebles', to: '/inmuebles', icon: 'home' },
    { label: 'Mis clientes', to: '/clientes', icon: 'users' },
    { label: 'Comisiones', to: '/comisiones', icon: 'coins' },
  ],
  admin: [
    { label: 'Dashboard', to: '/dashboard', icon: 'grid' },
    { label: 'Inmuebles', to: '/inmuebles', icon: 'home' },
    { label: 'Clientes', to: '/clientes', icon: 'users' },
    { label: 'Perfiles', to: '/perfiles', icon: 'shield' },
    { label: 'Negociaciones', to: '/negociaciones', icon: 'handshake' },
    { label: 'Movimientos', to: '/movimientos', icon: 'wallet' },
  ],
};
// El CEO ve lo mismo que el administrador más los reportes gerenciales.
NAV.ceo = [...NAV.admin, { label: 'Reportes', to: '/reportes', icon: 'trend' }];
export const ROLE_NAMES = { asesor: 'Asesor inmobiliario', admin: 'Administrador', ceo: 'CEO' };

export default function Layout({ user, onLogout }) {
  return (
    <div className="c-shell">
      <aside className="c-sidebar">
        <img className="c-sidebar__logo" src="/img/logo.png" alt="Atlantis Bienes Raíces" />
        <nav className="c-sidebar__nav" aria-label="Principal">
          {NAV[user.role].map((item) => (
            <NavLink key={item.to} to={item.to} className="c-sidebar__link">
              <Icon name={item.icon} size={18} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <button type="button" className="c-sidebar__logout" onClick={onLogout}>
          <Icon name="logout" size={18} />
          <span>Cerrar sesión</span>
        </button>
      </aside>

      <div className="c-shell__main">
        <header className="c-topbar">
          <p className="c-topbar__hello">Hola, <strong>{user.name.split(' ')[0]}</strong> 👋</p>
          <Link className="c-topbar__user" to="/perfil" aria-label={`Editar perfil de ${user.name}`}>
            {user.photo
              ? <img className="c-topbar__avatar c-topbar__avatar--photo" src={user.photo} alt="" />
              : <span className="c-topbar__avatar" aria-hidden="true">{initials(user.name)}</span>}
            <span className="c-topbar__meta">
              <strong>{user.name}</strong>
              <span>{ROLE_NAMES[user.role]}</span>
            </span>
            <Icon name="edit" size={14} />
          </Link>
        </header>
        <main className="c-shell__content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
