import { render } from '@testing-library/react';
import Modal from './Modal';

const close = () => {};
const Stack = ({ open }) => (open ? (
  <>
    <Modal title="Formulario" onClose={close}><input /></Modal>
    <Modal title="Confirmación" onClose={close}><button type="button">Sí</button></Modal>
  </>
) : null);

test('al cerrarse dos modales a la vez el fondo vuelve a tener scroll', () => {
  const { rerender } = render(<Stack open />);
  expect(document.body.style.overflow).toBe('hidden');
  rerender(<Stack open={false} />);
  expect(document.body.style.overflow).toBe('');
});
