import { useCallback, useRef, useState } from 'react';
import ConfirmDialog from '../components/ConfirmDialog';
import Modal from '../components/Modal';

// Confirmación antes de modificar datos. ask({ title, icon, summary, message, confirmLabel, busyLabel, action })
// abre el diálogo y devuelve una promesa: el resultado de action() al confirmar, o undefined si se cancela.
// Si action falla, el error se ve en el diálogo y sigue abierto. `dialog` se dibuja al final de la página,
// para quedar encima del formulario que lo pidió.
export default function useConfirm() {
  const [request, setRequest] = useState(null);
  const current = useRef(null);
  current.current = request;

  const ask = useCallback((options) => new Promise((resolve) => setRequest({ ...options, resolve })), []);
  const cancel = useCallback(() => {
    current.current?.resolve(undefined);
    setRequest(null);
  }, []);

  async function confirm() {
    const result = await request.action();
    setRequest(null);
    request.resolve(result);
  }

  const dialog = request && (
    <Modal title={request.title} subtitle="Revisa antes de confirmar" icon={request.icon ?? 'edit'} size="sm" onClose={cancel}>
      <ConfirmDialog
        tone="info"
        summary={request.summary}
        message={request.message}
        confirmLabel={request.confirmLabel}
        busyLabel={request.busyLabel ?? 'Guardando…'}
        onConfirm={confirm}
        onCancel={cancel}
      />
    </Modal>
  );

  return [ask, dialog];
}
