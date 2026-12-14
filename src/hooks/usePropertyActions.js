import { useCallback, useState } from 'react';
import ConfirmDialog from '../components/ConfirmDialog';
import Modal from '../components/Modal';
import useConfirm from './useConfirm';
import PropertyForm, { propertyToForm } from '../components/PropertyForm';
import { createProperty, setPropertyActive, updateProperty } from '../services/advisor';
import { registerClient } from '../services/clients';
import { endRental } from '../services/admin';

// Registrar, editar, desactivar y reactivar inmuebles, con sus modales. Lo usan la lista y el detalle.
// onSaved: se llama tras cada cambio guardado (para volver a cargar los datos).
// Devuelve las acciones, el aviso de la última y `modals`, que la página dibuja.
// Cada registro, modificación (editar, reactivar) y eliminación (desactivar, terminar alquiler) pide confirmación.
// advisors: [[id, nombre]] solo para el administrador: elige el asesor captador y el inmueble queda a su nombre.
// Foto, título y ubicación del inmueble en los diálogos de confirmación.
const thumb = (p) => (
  <div className="o-thumb">
    <img className="o-thumb__img" src={p.foto} alt="" />
    <div>
      <p className="o-thumb__title">{p.titulo}</p>
      <p className="o-thumb__meta">{p.ubicacion}</p>
    </div>
  </div>
);

export default function usePropertyActions(userId, onSaved, advisors) {
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(null); // inmueble en edición
  const [deactivating, setDeactivating] = useState(null); // inmueble por desactivar
  const [ending, setEnding] = useState(null); // inmueble cuyo alquiler termina (solo admin)
  const [notice, setNotice] = useState('');
  const [ask, confirmDialog] = useConfirm();
  const closeCreate = useCallback(() => setCreating(false), []);
  const closeEdit = useCallback(() => setEditing(null), []);
  const closeDeactivate = useCallback(() => setDeactivating(null), []);
  const closeEnding = useCallback(() => setEnding(null), []);

  function done(message) {
    setCreating(false);
    setEditing(null);
    setDeactivating(null);
    setEnding(null);
    setNotice(message);
    onSaved();
  }

  // Al empezar otra acción se borra el aviso de la anterior.
  const start = (open) => (arg) => {
    setNotice('');
    open(arg);
  };

  // El propietario se registra (o se toma el existente por su correo) y queda en la cartera del asesor.
  async function withOwner(payload) {
    const { cliente } = await registerClient(payload.propietario);
    return { ...payload, propietario: cliente };
  }

  const handleCreate = (payload) => ask({
    title: 'Registrar inmueble',
    icon: 'home',
    message: `"${payload.titulo}" se publicará en el catálogo de Atlantis con sus modalidades disponibles.`,
    confirmLabel: 'Registrar inmueble',
    action: async () => {
      await createProperty(payload.id_asesor ?? userId, await withOwner(payload));
      done(`"${payload.titulo}" se registró correctamente.`);
    },
  });

  const handleEdit = (payload) => ask({
    title: 'Guardar cambios',
    summary: thumb(editing),
    message: `Se actualizarán los datos de "${payload.titulo}" en el catálogo de Atlantis.`,
    confirmLabel: 'Guardar cambios',
    action: async () => {
      await updateProperty(payload.id_asesor ?? userId, editing, await withOwner(payload));
      done(`Se guardaron los cambios de "${payload.titulo}".`);
    },
  });

  async function handleDeactivate() {
    await setPropertyActive(deactivating, false);
    done(`"${deactivating.titulo}" se desactivó y ya no aparece en el catálogo.`);
  }

  async function handleEndRental() {
    await endRental(ending.id);
    done(`Terminó el alquiler de "${ending.titulo}": vuelve al catálogo en alquiler.`);
  }

  const reactivate = start((p) => ask({
    title: 'Reactivar inmueble',
    icon: 'eye',
    summary: thumb(p),
    message: 'Volverá a aparecer en el catálogo de Atlantis con sus modalidades disponibles.',
    confirmLabel: 'Reactivar inmueble',
    busyLabel: 'Reactivando…',
    action: async () => {
      await setPropertyActive(p, true);
      done(`"${p.titulo}" está activo de nuevo en el catálogo.`);
    },
  }));

  const modals = (
    <>
      {creating && (
        <Modal title="Registrar inmueble" subtitle="Publícalo en el catálogo de Atlantis" icon="home" onClose={closeCreate}>
          <PropertyForm advisors={advisors} onSubmit={handleCreate} onCancel={closeCreate} />
        </Modal>
      )}
      {editing && (
        <Modal title="Editar inmueble" subtitle={editing.titulo} icon="edit" onClose={closeEdit}>
          <PropertyForm advisors={advisors} excludeId={editing.id} initial={propertyToForm(editing)} submitLabel="Guardar cambios" onSubmit={handleEdit} onCancel={closeEdit} />
        </Modal>
      )}
      {deactivating && (
        <Modal title="Desactivar inmueble" subtitle="Revisa antes de confirmar" icon="eyeOff" size="sm" onClose={closeDeactivate}>
          <ConfirmDialog
            summary={thumb(deactivating)}
            message={'Dejará de aparecer en el catálogo de Atlantis. Sus negociaciones, comisiones y fotos se conservan, y puedes reactivarlo cuando quieras.'
              + (deactivating.inmueble_modalidad.some((m) => m.estado_comercial === 'Apartado')
                ? ' Está apartado: el apartado se cancela y se registra un egreso por la devolución del monto apartado.'
                : '')}
            confirmLabel="Desactivar inmueble"
            busyLabel="Desactivando…"
            onConfirm={handleDeactivate}
            onCancel={closeDeactivate}
          />
        </Modal>
      )}
      {ending && (
        <Modal title="Terminar alquiler" subtitle="Revisa antes de confirmar" icon="key" size="sm" onClose={closeEnding}>
          <ConfirmDialog
            summary={thumb(ending)}
            message="El alquiler vuelve a estar Disponible: el inmueble regresa al catálogo y se puede registrar un nuevo alquiler. La negociación anterior queda en el historial."
            confirmLabel="Terminar alquiler"
            busyLabel="Terminando…"
            onConfirm={handleEndRental}
            onCancel={closeEnding}
          />
        </Modal>
      )}
      {confirmDialog}
    </>
  );

  return {
    notice,
    create: start(() => setCreating(true)),
    edit: start(setEditing),
    deactivate: start(setDeactivating),
    reactivate,
    endRental: start(setEnding),
    modals,
  };
}
