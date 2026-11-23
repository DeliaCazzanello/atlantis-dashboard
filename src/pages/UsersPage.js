import { useCallback, useState } from 'react';
import ActionMenu from '../components/ActionMenu';
import AsyncView from '../components/AsyncView';
import ConfirmDialog from '../components/ConfirmDialog';
import Icon from '../components/Icon';
import Modal from '../components/Modal';
import SelectField from '../components/SelectField';
import UserForm from '../components/UserForm';
import useAsync from '../hooks/useAsync';
import useConfirm from '../hooks/useConfirm';
import { initials } from '../lib';
import { changeRole, deleteUser, getUsers, inviteUser, ROLE_LABELS, setUserActive } from '../services/admin';

// Perfiles: el administrador invita asesores y administradores, cambia roles y elimina perfiles.
// Eliminar borra al usuario; si tiene negociaciones solo lo desactiva, para conservar el historial.
// Los perfiles de CEO solo los toca un CEO (cambiar rol) y nadie los elimina desde aquí.
export default function UsersPage({ user }) {
  const [version, setVersion] = useState(0);
  const state = useAsync(getUsers, [version]);
  const [rol, setRol] = useState('');
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toggling, setToggling] = useState(null);
  const [notice, setNotice] = useState('');
  const [ask, confirmDialog] = useConfirm();
  const closeCreate = useCallback(() => setCreating(false), []);
  const closeEdit = useCallback(() => setEditing(null), []);
  const closeToggle = useCallback(() => setToggling(null), []);

  function done(message) {
    setCreating(false);
    setEditing(null);
    setToggling(null);
    setNotice(message);
    setVersion((v) => v + 1);
  }

  const start = (open) => { setNotice(''); open(); };

  const handleInvite = (values) => ask({
    title: 'Enviar invitación',
    icon: 'mail',
    message: `${values.nombre.trim()} recibirá en ${values.correo} un enlace para crear su contraseña y entrará como ${ROLE_LABELS[values.rol].toLowerCase()}.`,
    confirmLabel: 'Enviar invitación',
    busyLabel: 'Enviando…',
    action: async () => {
      await inviteUser(values);
      done(`Se envió la invitación a ${values.correo}.`);
    },
  });

  const summary = (u) => (
    <div className="o-thumb">
      <span className="o-avatar" aria-hidden="true">{initials(u.nombre)}</span>
      <div>
        <p className="o-thumb__title">{u.nombre}</p>
        <p className="o-thumb__meta">{u.correo}</p>
      </div>
    </div>
  );

  const handleRole = ({ rol: next }) => ask({
    title: 'Cambiar rol',
    icon: 'shield',
    summary: summary(editing),
    message: `${editing.nombre} pasará a ser ${ROLE_LABELS[next].toLowerCase()} y verá el panel de ese rol la próxima vez que entre.`,
    confirmLabel: 'Cambiar rol',
    busyLabel: 'Cambiando…',
    action: async () => {
      await changeRole(editing.id, next);
      done(`${editing.nombre} ahora es ${ROLE_LABELS[next].toLowerCase()}.`);
    },
  });

  async function handleDelete() {
    const result = await deleteUser(toggling.id);
    done(result === 'eliminado'
      ? `Se eliminó el perfil de ${toggling.nombre}.`
      : `${toggling.nombre} tiene negociaciones registradas: su perfil se desactivó para conservar el historial.`);
  }

  const reactivate = (u) => start(() => ask({
    title: 'Reactivar perfil',
    icon: 'eye',
    summary: summary(u),
    message: 'Podrá iniciar sesión de nuevo. Sus inmuebles siguen desactivados hasta que los reactives.',
    confirmLabel: 'Reactivar perfil',
    busyLabel: 'Reactivando…',
    action: async () => {
      await setUserActive(u.id, true);
      done(`${u.nombre} está activo de nuevo. Sus inmuebles siguen desactivados hasta que los reactives.`);
    },
  }));

  const ceo = user.role === 'ceo';
  const menuItems = (u) => {
    if (u.rol === 4 && !ceo) return [];
    const role = { label: 'Cambiar rol', icon: 'shield', onSelect: () => start(() => setEditing(u)) };
    if (!u.activo) return [role, { label: 'Reactivar perfil', icon: 'eye', onSelect: () => reactivate(u) }];
    return u.rol === 4 ? [role] : [role, { label: 'Eliminar perfil', icon: 'trash', danger: true, onSelect: () => start(() => setToggling(u)) }];
  };

  return (
    <>
      <AsyncView state={state}>
        {(users) => {
          const visible = users.filter((u) => !rol || String(u.rol) === rol);
          return (
            <>
              <div className="o-page-head">
                <div>
                  <p className="o-eyebrow">Equipo</p>
                  <h1 className="o-title">Perfiles<span className="o-count">{users.filter((u) => u.activo).length}</span></h1>
                </div>
                <div className="c-head-actions">
                  <SelectField id="f-rol" label="Rol" value={rol} onChange={setRol} options={Object.entries(ROLE_LABELS)} placeholder="Todos" />
                  <button type="button" className="o-btn o-btn--lime" onClick={() => start(() => setCreating(true))}>
                    <Icon name="plus" size={16} strokeWidth={2.5} /> Registrar usuario
                  </button>
                </div>
              </div>
              {notice && <p className="o-notice" role="status">{notice}</p>}

              <section className="o-card o-card--flush">
                <div className="o-table-wrap">
                  <table className="o-table">
                    <thead>
                      <tr>
                        <th>Usuario</th>
                        <th>Correo</th>
                        <th>Teléfono</th>
                        <th>Rol</th>
                        <th className="is-actions"><span className="u-sr-only">Modificar</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {visible.map((u) => (
                        <tr key={u.id} className={u.activo ? '' : 'is-inactive'}>
                          <td>
                            <div className="o-thumb">
                              <span className="o-avatar" aria-hidden="true">{initials(u.nombre)}</span>
                              <div>
                                <p className="o-thumb__title">{u.nombre}</p>
                                {!u.activo && <p className="o-thumb__meta">Inactivo</p>}
                              </div>
                            </div>
                          </td>
                          <td>{u.correo}</td>
                          <td>{u.telefono || <span className="o-muted">—</span>}</td>
                          <td><span className={`o-badge o-badge--${u.activo ? 'disponible' : 'inactivo'}`}>{ROLE_LABELS[u.rol] ?? u.rol}</span></td>
                          <td className="is-actions">
                            {u.id !== user.id && menuItems(u).length > 0 && <ActionMenu label={u.nombre} items={menuItems(u)} />}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          );
        }}
      </AsyncView>

      {creating && (
        <Modal title="Registrar usuario" subtitle={ceo ? 'Asesor, administrador o CEO' : 'Asesor o administrador'} icon="shield" onClose={closeCreate}>
          <UserForm ceo={ceo} onSubmit={handleInvite} onCancel={closeCreate} />
        </Modal>
      )}
      {editing && (
        <Modal title="Cambiar rol" subtitle={editing.nombre} icon="shield" size="sm" onClose={closeEdit}>
          <UserForm ceo={ceo} initial={editing} onSubmit={handleRole} onCancel={closeEdit} />
        </Modal>
      )}
      {toggling && (
        <Modal title="Eliminar perfil" subtitle="Revisa antes de confirmar" icon="alert" size="sm" onClose={closeToggle}>
          <ConfirmDialog
            summary={summary(toggling)}
            message="Se borra su cuenta y lo que solo era suyo (inmuebles sin negociaciones, favoritos). Sus clientes no se borran: siguen registrados en Atlantis. Si tiene negociaciones, no se borra: se desactiva para conservar el historial y las comisiones."
            confirmLabel="Eliminar perfil"
            busyLabel="Eliminando…"
            onConfirm={handleDelete}
            onCancel={closeToggle}
          />
        </Modal>
      )}
      {confirmDialog}
    </>
  );
}
