import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DealsPage from './DealsPage';
import { monthKey } from '../lib';
import { cancelReservation, getAllProperties, getDeals, getUsers, registerDeal } from '../services/admin';
import { registerClient, searchClients } from '../services/clients';

jest.mock('../services/clients', () => ({ registerClient: jest.fn(), searchClients: jest.fn() }));
jest.mock('../services/admin', () => ({
  getDeals: jest.fn(),
  getAllProperties: jest.fn(),
  getUsers: jest.fn(),
  registerDeal: jest.fn(),
  cancelReservation: jest.fn(),
}));

const HOUSE = {
  id: 7,
  id_asesor: 'a1',
  titulo: 'Casa en Unare',
  ubicacion: 'Unare',
  activo: true,
  foto: '/a.jpg',
  inmueble_modalidad: [{ tipo_operacion: 'venta', precio: 100000, estado_comercial: 'Disponible' }],
};
const USERS = [
  { id: 'a1', nombre: 'Ana Asesora', rol: 2, activo: true },
  { id: 'a2', nombre: 'Beto Asesor', rol: 2, activo: true },
  { id: 'c1', nombre: 'Carla Cliente', correo: 'carla@gmail.com', rol: 1, activo: true },
];
const today = `${monthKey()}-05T10:00:00`;

const change = (container, label, value) => fireEvent.change(within(container).getByLabelText(label), { target: { value } });

beforeEach(() => {
  jest.clearAllMocks();
  getAllProperties.mockResolvedValue([HOUSE]);
  getUsers.mockResolvedValue(USERS);
  registerDeal.mockResolvedValue(1);
  searchClients.mockResolvedValue([{ id: 'c1', nombre: 'Carla Cliente', correo: 'carla@gmail.com' }]);
});

test('el precio final acepta centavos con coma o con punto y se guarda como número', async () => {
  getDeals.mockResolvedValue([]);
  render(<MemoryRouter><DealsPage /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button', { name: /Registrar negociación/ }));
  const dialog = screen.getByRole('dialog', { name: 'Registrar negociación' });
  change(dialog, 'Inmueble', '7');
  change(dialog, 'Precio final', '350,50');
  expect(within(dialog).getByLabelText('Precio final')).toHaveValue('350,50');
  expect(within(dialog).getByLabelText('Reparto de la comisión')).toHaveTextContent('$17,53'); // 5 % de 350,5
  change(dialog, 'Precio final', '350.5');
  expect(within(dialog).getByLabelText('Precio final')).toHaveValue('350,5');
  change(dialog, 'Precio final', '1.250.000');
  expect(within(dialog).getByLabelText('Precio final')).toHaveValue('1.250.000'); // puntos de miles
});

test('registra una venta con otra inmobiliaria y muestra el reparto antes de guardar', async () => {
  getDeals.mockResolvedValue([]);
  render(<MemoryRouter><DealsPage /></MemoryRouter>);

  fireEvent.click(await screen.findByRole('button', { name: /Registrar negociación/ }));
  const dialog = screen.getByRole('dialog', { name: 'Registrar negociación' });

  // Al elegir el inmueble se toma su precio y su asesor como captador.
  change(dialog, 'Inmueble', '7');
  expect(within(dialog).getByLabelText('Precio final')).toHaveValue('100.000');
  expect(within(dialog).getByText('Captador y cerrador')).toBeInTheDocument();
  // Cliente ya registrado: se busca y se elige.
  change(dialog, 'Buscar cliente', 'carla');
  fireEvent.click(await within(dialog).findByRole('button', { name: /Carla Cliente/ }));
  change(dialog, 'Agregar asesor', 'a2');
  expect(within(dialog).getByText('Cerrador')).toBeInTheDocument();

  fireEvent.click(within(dialog).getByLabelText('Se trabajó con otra inmobiliaria'));
  change(dialog, 'Nombre de la inmobiliaria', 'Casas del Sur');
  fireEvent.click(within(dialog).getByRole('button', { name: /Agregar asesor externo/ }));
  change(dialog, 'Asesor externo 1', 'Pedro Externo');

  // 5% de 100.000 = 5.000: 2.500 la otra (1.250 + 1.250 su asesor), 1.250 Atlantis, 625 cada asesor.
  const split = within(dialog).getByRole('region', { name: 'Reparto de la comisión' });
  expect(split).toHaveTextContent('Comisión total $5.000');
  expect(split).toHaveTextContent('Cada asesor de Atlantis (2)$625');
  expect(split).toHaveTextContent('Casas del Sur$1.250');
  expect(split).toHaveTextContent('ingreso de $2.500');

  fireEvent.click(within(dialog).getByRole('button', { name: 'Registrar negociación' }));
  fireEvent.click(within((await screen.findAllByRole('dialog')).at(-1)).getByRole('button', { name: 'Registrar negociación' })); // confirmación

  expect(await screen.findByRole('status')).toHaveTextContent('Se registró la negociación de "Casa en Unare"');
  expect(registerDeal).toHaveBeenCalledWith(expect.objectContaining({
    id_inmueble: 7,
    id_cliente: 'c1',
    tipo_operacion: 'venta',
    estado: 'cerrada',
    precio_final: 100000,
    inmobiliaria_adicional: 'Casas del Sur',
    tasa_comision: 5,
    monto_comision_empresa: 1250,
    participaciones: [
      { id_asesor: 'a1', rol: 'captador', monto_comision: 625, porcentaje_comision: 12.5 },
      { id_asesor: 'a2', rol: 'cerrador', monto_comision: 625, porcentaje_comision: 12.5 },
      { asesor_externo: 'Pedro Externo', rol: 'externo', monto_comision: 1250, porcentaje_comision: 25 },
    ],
  }));
});

test('un apartado pide su monto y no calcula comisiones', async () => {
  getDeals.mockResolvedValue([]);
  render(<MemoryRouter><DealsPage /></MemoryRouter>);

  fireEvent.click(await screen.findByRole('button', { name: /Registrar negociación/ }));
  const dialog = screen.getByRole('dialog');
  fireEvent.click(within(dialog).getByLabelText('Apartado'));
  change(dialog, 'Inmueble', '7');
  // Cliente nuevo, escrito en el mismo formulario: se registra antes de guardar la negociación.
  change(dialog, 'Buscar cliente', 'Diego Nuevo');
  fireEvent.click(within(dialog).getByRole('button', { name: /Registrar nuevo cliente/ }));
  change(dialog, 'Correo del cliente', 'Diego@Gmail.com');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Usar este cliente' }));
  registerClient.mockResolvedValue({ cliente: { id: 'c9', nombre: 'Diego Nuevo' }, yaExistia: false });
  expect(within(dialog).queryByRole('region', { name: 'Reparto de la comisión' })).toBeNull();

  fireEvent.click(within(dialog).getByRole('button', { name: 'Registrar negociación' }));
  expect(within(dialog).getByRole('alert')).toHaveTextContent('monto del apartado');

  change(dialog, 'Monto del apartado', '1000');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Registrar negociación' }));
  fireEvent.click(within((await screen.findAllByRole('dialog')).at(-1)).getByRole('button', { name: 'Registrar apartado' })); // confirmación

  expect(await screen.findByRole('status')).toHaveTextContent('quedó apartado');
  expect(registerClient).toHaveBeenCalledWith({ nombre: 'Diego Nuevo', correo: 'diego@gmail.com', telefono: '' });
  expect(registerDeal).toHaveBeenCalledWith(expect.objectContaining({
    id_cliente: 'c9',
    estado: 'apartado',
    monto_apartado: 1000,
    monto_comision_empresa: 0,
    participaciones: [{ id_asesor: 'a1', rol: 'captador', monto_comision: 0, porcentaje_comision: 0 }],
  }));
});

test('un apartado se cancela con su devolución y cuenta en las cifras del mes', async () => {
  getDeals.mockResolvedValue([{
    id: 3,
    id_inmueble: 7,
    tipo_operacion: 'venta',
    estado: 'apartado',
    precio_final: 100000,
    fecha_operacion: today,
    monto_apartado: 1000,
    cliente: { id: 'c1', nombre: 'Carla Cliente' },
    participacion_asesor: [{ id_asesor: 'a1', rol: 'captador', monto_comision: 0 }],
  }]);
  cancelReservation.mockResolvedValue();
  render(<MemoryRouter><DealsPage /></MemoryRouter>);

  const summary = await screen.findByRole('region', { name: 'Resumen del mes' });
  expect(within(summary).getByText('1')).toBeInTheDocument();
  expect(screen.getByRole('cell', { name: 'Ana Asesora' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /Casa en Unare/ }));
  fireEvent.click(screen.getByRole('menuitem', { name: /Cancelar apartado/ }));
  const dialog = screen.getByRole('dialog', { name: 'Cancelar apartado' });
  expect(dialog).toHaveTextContent('egreso de $1.000');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Sí, cancelar apartado' }));

  expect(await screen.findByRole('status')).toHaveTextContent('se registró la devolución');
  expect(cancelReservation).toHaveBeenCalledWith(3);
});
