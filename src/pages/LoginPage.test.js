import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import LoginPage from './LoginPage';
import { signUp } from '../services/auth';

jest.mock('../services/auth', () => ({ login: jest.fn(), signUp: jest.fn() }));

const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

test('crear cuenta de asesor valida, se registra y pide confirmar el correo', async () => {
  signUp.mockResolvedValue(null); // Supabase pide confirmar el correo
  const onLogin = jest.fn();
  render(<LoginPage onLogin={onLogin} />);

  fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta de asesor' }));
  type('Nombre completo', 'Laura Pérez');
  type('Correo electrónico', 'Laura@Atlantis.com');
  type('Contraseña', 'secreta1');
  type('Repite la contraseña', 'otra123');
  fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
  expect(screen.getByRole('alert')).toHaveTextContent('no coinciden');
  expect(signUp).not.toHaveBeenCalled();

  type('Repite la contraseña', 'secreta1');
  fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
  expect(await screen.findByRole('status')).toHaveTextContent('laura@atlantis.com');
  expect(signUp).toHaveBeenCalledWith(expect.objectContaining({ nombre: 'Laura Pérez', password: 'secreta1' }));
  expect(onLogin).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole('button', { name: 'Ir a iniciar sesión' }));
  expect(screen.getByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument();
});

test('sin confirmación de correo entra directo al panel', async () => {
  const user = { id: 'u1', name: 'Laura', role: 'asesor' };
  signUp.mockResolvedValue(user);
  const onLogin = jest.fn();
  render(<LoginPage onLogin={onLogin} />);

  fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta de asesor' }));
  type('Nombre completo', 'Laura');
  type('Correo electrónico', 'laura@atlantis.com');
  type('Contraseña', 'secreta1');
  type('Repite la contraseña', 'secreta1');
  fireEvent.click(screen.getByRole('button', { name: 'Crear cuenta' }));
  await waitFor(() => expect(onLogin).toHaveBeenCalledWith(user));
});
