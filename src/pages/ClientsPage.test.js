import { fireEvent, render, screen, within } from '@testing-library/react';
import ClientsPage from './ClientsPage';
import { getMyClients, registerClient, removeClient, updateClient } from '../services/clients';
import { deleteUser, getUsers } from '../services/admin';

jest.mock('../services/admin', () => ({ getAllProperties: jest.fn(), getUsers: jest.fn(), getProperty: jest.fn(), deleteUser: jest.fn() }));
jest.mock('../services/clients', () => ({
  getMyClients: jest.fn(),
  registerClient: jest.fn(),
  updateClient: jest.fn(),
  removeClient: jest.fn(),
}));

const ANA = { id: 'a', nombre: 'Ana Martínez', correo: 'ana@gmail.com', telefono: '+58 414 111 2222', negociaciones: 2, enCartera: false };
const SOFIA = { id: 's', nombre: 'Sofía Linares', correo: 'sofia@gmail.com', telefono: null, negociaciones: 0, enCartera: true };
const type = (dialog, label, value) => fireEvent.change(within(dialog).getByLabelText(label), { target: { value } });

beforeEach(() => {
  jest.clearAllMocks();
  getMyClients.mockResolvedValue([ANA, SOFIA]);
});

test('el asesor no edita clientes: solo quita de su cartera a los que registró', async () => {
  render(<ClientsPage user={{ id: 'u1' }} />);
  await screen.findByText('Ana Martínez');
  expect(screen.queryByRole('columnheader', { name: 'Negociaciones' })).toBeNull();
  expect(screen.getByRole('columnheader', { name: 'Modificar' })).toBeInTheDocument();

  // Quien tiene negociaciones no se puede quitar de la cartera (y no hay nada más que hacer); quien registró el asesor sí.
  expect(screen.queryByRole('button', { name: 'Opciones de Ana Martínez' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Opciones de Sofía Linares' }));
  expect(screen.getAllByRole('menuitem').map((i) => i.textContent.trim())).toEqual(['Quitar de mi cartera']);
});

test('registrar cliente valida el correo, guarda y avisa que quedó en la cartera', async () => {
  registerClient.mockResolvedValue({ cliente: { nombre: 'Luis Rojas', correo: 'luis@gmail.com' }, yaExistia: false });
  render(<ClientsPage user={{ id: 'u1' }} />);

  fireEvent.click(await screen.findByRole('button', { name: /Registrar cliente/ }));
  const dialog = screen.getByRole('dialog', { name: 'Registrar cliente' });
  type(dialog, 'Nombre completo', 'Luis Rojas');
  type(dialog, 'Correo electrónico', 'luis@');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Registrar cliente' }));
  expect(within(dialog).getByRole('alert')).toHaveTextContent('correo válido');
  expect(registerClient).not.toHaveBeenCalled();

  type(dialog, 'Correo electrónico', 'luis@gmail.com');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Registrar cliente' }));
  fireEvent.click(within((await screen.findAllByRole('dialog')).at(-1)).getByRole('button', { name: 'Registrar cliente' })); // confirmación

  expect(await screen.findByRole('status')).toHaveTextContent('Luis Rojas se registró y se agregó a tu cartera');
  expect(registerClient).toHaveBeenCalledWith({ nombre: 'Luis Rojas', correo: 'luis@gmail.com', telefono: '' });
  expect(getMyClients).toHaveBeenCalledTimes(2);
});

test('el administrador edita: no deja cambiar el correo y guarda nombre y teléfono', async () => {
  updateClient.mockResolvedValue();
  getUsers.mockResolvedValue([{ ...ANA, rol: 1, activo: true }]);
  render(<ClientsPage user={{ id: 'admin', role: 'admin' }} />);

  fireEvent.click(await screen.findByRole('button', { name: 'Opciones de Ana Martínez' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Editar datos' }));
  const dialog = screen.getByRole('dialog', { name: 'Editar cliente' });
  expect(within(dialog).getByLabelText('Correo electrónico')).toBeDisabled();
  type(dialog, 'Teléfono (opcional)', '+58 412 000 1111');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar cambios' }));
  expect(updateClient).not.toHaveBeenCalled(); // primero pide confirmación
  fireEvent.click(within(await screen.findByRole('dialog', { name: 'Guardar cambios' })).getByRole('button', { name: 'Cancelar' }));
  expect(await within(dialog).findByRole('button', { name: 'Guardar cambios' })).toBeEnabled(); // el formulario sigue abierto
  expect(updateClient).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar cambios' }));
  fireEvent.click(within(await screen.findByRole('dialog', { name: 'Guardar cambios' })).getByRole('button', { name: 'Guardar cambios' }));

  expect(await screen.findByRole('status')).toHaveTextContent('Se guardaron los datos de Ana Martínez');
  expect(updateClient).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }), expect.objectContaining({ telefono: '+58 412 000 1111' }));
});

test('quitar de la cartera pide confirmación', async () => {
  removeClient.mockResolvedValue();
  render(<ClientsPage user={{ id: 'u1' }} />);

  fireEvent.click(await screen.findByRole('button', { name: 'Opciones de Sofía Linares' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Quitar de mi cartera' }));
  const dialog = screen.getByRole('dialog', { name: 'Quitar de mi cartera' });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Quitar de mi cartera' }));

  expect(await screen.findByRole('status')).toHaveTextContent('Sofía Linares se quitó de tu cartera');
  expect(removeClient).toHaveBeenCalledWith('u1', SOFIA);
});

test('el CEO elimina un cliente; si tiene negociaciones se desactiva', async () => {
  getUsers.mockResolvedValue([{ ...ANA, rol: 1, activo: true }]);
  deleteUser.mockResolvedValue('desactivado');
  render(<ClientsPage user={{ id: 'ceo', role: 'ceo' }} />);

  fireEvent.click(await screen.findByRole('button', { name: 'Opciones de Ana Martínez' }));
  expect(screen.getAllByRole('menuitem').map((i) => i.textContent.trim())).toEqual(['Editar datos', 'Eliminar cliente']);
  fireEvent.click(screen.getByRole('menuitem', { name: 'Eliminar cliente' }));
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Eliminar cliente' })).getByRole('button', { name: 'Eliminar cliente' }));

  expect(await screen.findByRole('status')).toHaveTextContent('Ana Martínez tiene negociaciones registradas: se desactivó');
  expect(deleteUser).toHaveBeenCalledWith('a');
  expect(removeClient).not.toHaveBeenCalled();
});

test('el CEO ve a todos los clientes registrados, también los desactivados', async () => {
  getUsers.mockResolvedValue([
    { ...ANA, rol: 1, activo: true },
    { ...SOFIA, rol: 1, activo: false },
    { id: 'x', nombre: 'Beto Asesor', correo: 'beto@atlantis.com', rol: 2, activo: true },
  ]);
  render(<ClientsPage user={{ id: 'ceo', role: 'ceo' }} />);

  expect(await screen.findByText('Ana Martínez')).toBeInTheDocument();
  expect(screen.getByRole('row', { name: /Sofía Linares/ })).toHaveTextContent('Inactivo');
  expect(screen.queryByText('Beto Asesor')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Opciones de Sofía Linares' }));
  expect(screen.getAllByRole('menuitem').map((i) => i.textContent.trim())).toEqual(['Editar datos']);
});

test('un cliente que el asesor registró y ya tiene negociaciones no muestra el menú', async () => {
  getMyClients.mockResolvedValue([{ ...SOFIA, negociaciones: 1 }]);
  render(<ClientsPage user={{ id: 'u1' }} />);
  await screen.findByText('Sofía Linares');
  expect(screen.queryByRole('button', { name: 'Opciones de Sofía Linares' })).toBeNull();
});
