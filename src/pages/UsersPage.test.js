import { fireEvent, render, screen, within } from '@testing-library/react';
import UsersPage from './UsersPage';
import { changeRole, deleteUser, getUsers, inviteUser } from '../services/admin';

jest.mock('../services/admin', () => ({
  ROLE_LABELS: { 1: 'Cliente', 2: 'Asesor', 3: 'Administrador', 4: 'CEO' },
  getUsers: jest.fn(),
  inviteUser: jest.fn(),
  changeRole: jest.fn(),
  setUserActive: jest.fn(),
  deleteUser: jest.fn(),
}));

const ME = { id: 'admin', nombre: 'Admin Atlantis', correo: 'admin@atlantis.com', rol: 3, activo: true };
const ANA = { id: 'a1', nombre: 'Ana Asesora', correo: 'ana@atlantis.com', telefono: null, rol: 2, activo: true };

beforeEach(() => {
  jest.clearAllMocks();
  getUsers.mockResolvedValue([ME, ANA]);
});

test('invita, cambia el rol y elimina perfiles, pero no el propio', async () => {
  inviteUser.mockResolvedValue();
  changeRole.mockResolvedValue();
  deleteUser.mockResolvedValue('eliminado');
  render(<UsersPage user={{ id: 'admin' }} />);

  expect(await screen.findByRole('button', { name: 'Opciones de Ana Asesora' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Opciones de Admin Atlantis' })).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: /Registrar usuario/ }));
  let dialog = screen.getByRole('dialog', { name: 'Registrar usuario' });
  expect(within(dialog).queryByRole('option', { name: 'Cliente' })).toBeNull(); // los clientes no se invitan aquí
  fireEvent.change(within(dialog).getByLabelText('Nombre completo'), { target: { value: 'Beto' } });
  fireEvent.change(within(dialog).getByLabelText('Correo electrónico'), { target: { value: 'Beto@Atlantis.com' } });
  fireEvent.change(within(dialog).getByLabelText('Rol'), { target: { value: '3' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Enviar invitación' }));
  fireEvent.click(within((await screen.findAllByRole('dialog')).at(-1)).getByRole('button', { name: 'Enviar invitación' })); // confirmación
  expect(await screen.findByRole('status')).toHaveTextContent('Se envió la invitación a beto@atlantis.com');
  expect(inviteUser).toHaveBeenCalledWith(expect.objectContaining({ nombre: 'Beto', correo: 'beto@atlantis.com', rol: 3 }));

  fireEvent.click(screen.getByRole('button', { name: 'Opciones de Ana Asesora' }));
  fireEvent.click(screen.getByRole('menuitem', { name: /Cambiar rol/ }));
  dialog = screen.getByRole('dialog', { name: 'Cambiar rol' });
  fireEvent.change(within(dialog).getByLabelText('Rol'), { target: { value: '3' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cambiar rol' }));
  const confirm = await screen.findAllByRole('dialog', { name: 'Cambiar rol' }); // formulario y confirmación
  expect(confirm[1]).toHaveTextContent('pasará a ser administrador');
  fireEvent.click(within(confirm[1]).getByRole('button', { name: 'Cambiar rol' }));
  expect(await screen.findByText('Ana Asesora ahora es administrador.')).toBeInTheDocument();
  expect(changeRole).toHaveBeenCalledWith('a1', 3);

  fireEvent.click(await screen.findByRole('button', { name: 'Opciones de Ana Asesora' }));
  fireEvent.click(screen.getByRole('menuitem', { name: /Eliminar perfil/ }));
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Eliminar perfil' }));
  expect(await screen.findByText('Se eliminó el perfil de Ana Asesora.')).toBeInTheDocument();
  expect(deleteUser).toHaveBeenCalledWith('a1');
});

test('el administrador no toca perfiles de CEO; el CEO cambia su rol pero no lo elimina', async () => {
  const BOSS = { id: 'c1', nombre: 'Carlos CEO', correo: 'ceo@atlantis.com', telefono: null, rol: 4, activo: true };
  getUsers.mockResolvedValue([ME, ANA, BOSS]);
  const { unmount } = render(<UsersPage user={{ id: 'admin', role: 'admin' }} />);

  expect(await screen.findByRole('button', { name: 'Opciones de Ana Asesora' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Opciones de Carlos CEO' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /Registrar usuario/ }));
  expect(within(screen.getByRole('dialog')).queryByRole('option', { name: 'CEO' })).toBeNull();
  unmount();

  render(<UsersPage user={{ id: 'otro-ceo', role: 'ceo' }} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Opciones de Carlos CEO' }));
  expect(screen.getAllByRole('menuitem').map((i) => i.textContent.trim())).toEqual(['Cambiar rol']);
  fireEvent.keyDown(document, { key: 'Escape' });
  fireEvent.click(screen.getByRole('button', { name: /Registrar usuario/ }));
  expect(within(screen.getByRole('dialog')).getByRole('option', { name: 'CEO' })).toBeInTheDocument();
});
