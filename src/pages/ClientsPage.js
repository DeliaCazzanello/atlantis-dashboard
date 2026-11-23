import { useCallback, useState } from 'react';
import ActionMenu from '../components/ActionMenu';
import AsyncView from '../components/AsyncView';
import ClientForm from '../components/ClientForm';
import ConfirmDialog from '../components/ConfirmDialog';
import Icon from '../components/Icon';
import Modal from '../components/Modal';
import useAsync from '../hooks/useAsync';
import useConfirm from '../hooks/useConfirm';
import { initials } from '../lib';
import { getMyClients, registerClient, removeClient, updateClient } from '../services/clients';
import { deleteUser, getUsers } from '../services/admin';

// Cartera = clientes con los que el asesor tiene negociaciones más los que registró él mismo.
// El asesor los consulta, registra y quita de su cartera; no edita sus datos.
// El administrador y el CEO ven a TODOS los clientes registrados (los desactivados, marcados), los registran,
// corrigen sus datos y los eliminan.
export default function ClientsPage({ user }) {
  const admin = ['admin', 'ceo'].includes(user.role); // administrador o CEO
  const [version, setVersion] = useState(0); // sube tras guardar para volver a cargar la lista
  const state = useAsync(
    () => (admin ? getUsers().then((users) => users.filter((u) => u.rol === 1)) : getMyClients(user.id)),
    [user.id, admin, version],
  );
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [notice, setNotice] = useState('');
  const [ask, confirmDialog] = useConfirm();
  const closeCreate = useCallback(() => setCreating(false), []);
  const closeEdit = useCallback(() => setEditing(null), []);
  const closeRemove = useCallback(() => setRemoving(null), []);

  function done(message) {
    setCreating(false);
    setEditing(null);
    setRemoving(null);
    setNotice(message);
    setVersion((v) => v + 1);
  }

  const handleCreate = (values) => ask({
    title: 'Registrar cliente',
    icon: 'users',
    message: `${values.nombre.trim()} quedará registrado en Atlantis${admin ? '' : ' y en tu cartera'}. Si ya existe alguien con ese correo, se usa ese registro.`,
    confirmLabel: 'Registrar cliente',
    action: async () => {
      const { cliente, yaExistia } = await registerClient(values);
      if (admin) done(yaExistia ? `${cliente.nombre} ya estaba registrado con ese correo.` : `${cliente.nombre} se registró.`);
      else done(yaExistia
        ? `${cliente.nombre} ya estaba registrado con ese correo y se agregó a tu cartera.`
        : `${cliente.nombre} se registró y se agregó a tu cartera.`);
    },
  });

  const handleEdit = (values) => ask({
    title: 'Guardar cambios',
    summary: (
      <div className="o-thumb">
        <span className="o-avatar" aria-hidden="true">{initials(editing.nombre)}</span>
        <div>
          <p className="o-thumb__title">{editing.nombre}</p>
          <p className="o-thumb__meta">{editing.correo}</p>
        </div>
      </div>
    ),
    message: `Se actualizarán los datos de ${values.nombre.trim()} para todos los asesores que lo atienden.`,
    confirmLabel: 'Guardar cambios',
    action: async () => {
      await updateClient(editing, values);
      done(`Se guardaron los datos de ${values.nombre.trim()}.`);
    },
  });

  // Asesor: lo quita de su cartera. Administrador o CEO: lo elimina (con negociaciones solo se desactiva).
  async function handleRemove() {
    if (!admin) {
      await removeClient(user.id, removing);
      done(`${removing.nombre} se quitó de tu cartera.`);
      return;
    }
    const result = await deleteUser(removing.id);
    done(result === 'eliminado'
      ? `Se eliminó a ${removing.nombre}.`
      : `${removing.nombre} tiene negociaciones registradas: se desactivó para conservar el historial.`);
  }

  // "Quitar" solo aplica a quien el asesor registró: un cliente con negociaciones sigue en la cartera por ellas.
  const open = (setter, c) => () => { setNotice(''); setter(c); };
  const menuItems = (c) => (admin
    ? [
      { label: 'Editar datos', icon: 'edit', onSelect: open(setEditing, c) },
      // Uno desactivado ya tiene historial (por eso no se borró): eliminarlo de nuevo no cambiaría nada.
      ...(c.activo === false ? [] : [{ label: 'Eliminar cliente', icon: 'trash', danger: true, onSelect: open(setRemoving, c) }]),
    ]
    : (c.enCartera ? [{ label: 'Quitar de mi cartera', icon: 'trash', danger: true, onSelect: open(setRemoving, c) }] : []));

  return (
    <>
      <AsyncView state={state}>
        {(clients) => (
          <>
            <div className="o-page-head">
              <div>
                <p className="o-eyebrow">Relaciones</p>
                <h1 className="o-title">{admin ? 'Clientes' : 'Cartera de clientes'}<span className="o-count">{clients.length}</span></h1>
              </div>
              <button type="button" className="o-btn o-btn--lime" onClick={() => { setNotice(''); setCreating(true); }}>
                <Icon name="plus" size={16} strokeWidth={2.5} /> Registrar cliente
              </button>
            </div>
            {notice && <p className="o-notice" role="status">{notice}</p>}

            <section className="o-card o-card--flush">
              {clients.length ? (
                <div className="o-table-wrap">
                  <table className="o-table">
                    <thead>
                      <tr>
                        <th>Cliente</th>
                        <th>Correo</th>
                        <th>Teléfono</th>
                        <th className="is-actions"><span className="u-sr-only">Modificar</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {clients.map((c) => (
                        <tr key={c.id} className={c.activo === false ? 'is-inactive' : ''}>
                          <td>
                            <div className="o-thumb">
                              <span className="o-avatar" aria-hidden="true">{initials(c.nombre)}</span>
                              <div>
                                <p className="o-thumb__title">{c.nombre}</p>
                                {c.activo === false && <p className="o-thumb__meta">Inactivo</p>}
                              </div>
                            </div>
                          </td>
                          <td>
                            <a className="c-contact" href={`mailto:${c.correo}`}><Icon name="mail" size={14} /> {c.correo}</a>
                          </td>
                          <td>
                            {c.telefono
                              ? <a className="c-contact" href={`tel:${c.telefono.replace(/\s/g, '')}`}><Icon name="phone" size={14} /> {c.telefono}</a>
                              : <span className="o-muted">—</span>}
                          </td>
                          <td className="is-actions">
                            {menuItems(c).length > 0 && <ActionMenu label={c.nombre} items={menuItems(c)} />}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : <p className="o-empty">{admin ? 'Aún no hay clientes registrados.' : 'Aún no tienes clientes. Registra el primero con el botón de arriba.'}</p>}
            </section>
          </>
        )}
      </AsyncView>

      {creating && (
        <Modal title="Registrar cliente" subtitle={admin ? 'Queda registrado en Atlantis' : 'Agrégalo a tu cartera'} icon="users" onClose={closeCreate}>
          <ClientForm onSubmit={handleCreate} onCancel={closeCreate} />
        </Modal>
      )}
      {editing && (
        <Modal title="Editar cliente" subtitle={editing.nombre} icon="edit" onClose={closeEdit}>
          <ClientForm initial={editing} submitLabel="Guardar cambios" onSubmit={handleEdit} onCancel={closeEdit} />
        </Modal>
      )}
      {removing && (
        <Modal title={admin ? 'Eliminar cliente' : 'Quitar de mi cartera'} subtitle="Revisa antes de confirmar" icon={admin ? 'trash' : 'users'} size="sm" onClose={closeRemove}>
          <ConfirmDialog
            summary={(
              <div className="o-thumb">
                <span className="o-avatar" aria-hidden="true">{initials(removing.nombre)}</span>
                <div>
                  <p className="o-thumb__title">{removing.nombre}</p>
                  <p className="o-thumb__meta">{removing.correo}</p>
                </div>
              </div>
            )}
            message={admin
              ? 'Se borra su ficha, su cuenta y lo que solo era suyo (favoritos, búsquedas). Si tiene negociaciones no se borra: se desactiva para conservar el historial.'
              : (removing.negociaciones
                ? 'Tiene negociaciones contigo, así que seguirá apareciendo en tu cartera por ellas.'
                : 'Dejará de aparecer en tu cartera. Su cuenta no se borra y puedes volver a agregarlo con su correo.')}
            confirmLabel={admin ? 'Eliminar cliente' : 'Quitar de mi cartera'}
            busyLabel={admin ? 'Eliminando…' : 'Quitando…'}
            onConfirm={handleRemove}
            onCancel={closeRemove}
          />
        </Modal>
      )}
      {confirmDialog}
    </>
  );
}
