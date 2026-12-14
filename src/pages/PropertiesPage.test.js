import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import PropertiesPage from './PropertiesPage';
import { createProperty, getLocations, getMyProperties, setPropertyActive, updateProperty } from '../services/advisor';
import { registerClient, searchClients } from '../services/clients';
import { endRental, getAllProperties, getUsers } from '../services/admin';

jest.mock('../services/admin', () => ({ getAllProperties: jest.fn(), getUsers: jest.fn(), getProperty: jest.fn(), endRental: jest.fn() }));
jest.mock('../services/advisor', () => ({
  getMyProperties: jest.fn(),
  createProperty: jest.fn(),
  updateProperty: jest.fn(),
  setPropertyActive: jest.fn(),
  getLocations: jest.fn(),
  getComparables: async () => [],
}));

jest.mock('../services/clients', () => ({
  registerClient: jest.fn(),
  searchClients: jest.fn(),
}));

const OWNER = { id: 'o1', nombre: 'Pedro Ruiz', correo: 'pedro@gmail.com', telefono: null };

const type = (dialog, label, value) => fireEvent.change(within(dialog).getByLabelText(label), { target: { value } });

const HOUSE = {
  id: 7,
  id_asesor: 'a1',
  titulo: 'Casa en Unare',
  descripcion: 'Con piscina',
  tipo: 'Casa',
  ubicacion: 'Unare, Puerto Ordaz',
  metros_cuadrados: 200,
  habitaciones: 3,
  baños: 2,
  estatus_legal: 'Documentos en regla',
  propietario: OWNER,
  imagenes: ['/img/house.jpg'],
  foto: '/img/house.jpg',
  inmueble_modalidad: [{ id: 1, tipo_operacion: 'venta', precio: 120000, estado_comercial: 'Disponible' }],
  negociaciones: [],
};

beforeEach(() => {
  jest.clearAllMocks();
  registerClient.mockImplementation(async (owner) => ({ cliente: { id: 'nuevo', ...owner }, yaExistia: false }));
  searchClients.mockResolvedValue([OWNER]);
  getLocations.mockResolvedValue([]);
});

test('el asesor ve en "Todos los inmuebles" los de otros asesores, solo para consultar', async () => {
  const OTHER = { ...HOUSE, id: 8, id_asesor: 'a2', titulo: 'Quinta en Alta Vista' };
  getMyProperties.mockResolvedValue([HOUSE]);
  getAllProperties.mockResolvedValue([HOUSE, OTHER]);
  getUsers.mockResolvedValue([{ id: 'a1', nombre: 'Ana Asesora', rol: 2, activo: true }, { id: 'a2', nombre: 'Beto Asesor', rol: 2, activo: true }]);
  render(<MemoryRouter><PropertiesPage user={{ id: 'a1', role: 'asesor' }} /></MemoryRouter>);

  expect(await screen.findByRole('heading', { name: /Mis inmuebles/ })).toBeInTheDocument();
  expect(screen.queryByText('Quinta en Alta Vista')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Todos los inmuebles' }));

  expect(await screen.findByText('Quinta en Alta Vista')).toBeInTheDocument();
  expect(within(screen.getByText('Quinta en Alta Vista').closest('article')).getByText('Beto Asesor')).toBeInTheDocument(); // su captador
  expect(screen.getByRole('button', { name: 'Opciones de Casa en Unare' })).toBeInTheDocument(); // el propio se puede editar
  expect(screen.queryByRole('button', { name: 'Opciones de Quinta en Alta Vista' })).toBeNull(); // el ajeno no
});

test('un propietario puede registrarse solo con teléfono, sin correo', async () => {
  getMyProperties.mockResolvedValue([]);
  render(<MemoryRouter><PropertiesPage user={{ id: 'a1' }} /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button', { name: /Registrar inmueble/ }));
  const dialog = screen.getByRole('dialog', { name: 'Registrar inmueble' });
  type(dialog, 'Buscar propietario', 'Luis Pérez');
  fireEvent.click(within(dialog).getByRole('button', { name: /Registrar nuevo propietario/ }));
  type(dialog, 'Teléfono', '0414-5551234');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Usar este propietario' }));
  expect(within(dialog).getByText('Nuevo')).toBeInTheDocument();
  expect(within(dialog).getByText('0414-5551234')).toBeInTheDocument();
});

test('registrar inmueble valida, guarda con sus precios y recarga la lista', async () => {
  getMyProperties.mockResolvedValue([]);
  createProperty.mockResolvedValue();
  render(<MemoryRouter><PropertiesPage user={{ id: 'a1' }} /></MemoryRouter>);

  fireEvent.click(await screen.findByRole('button', { name: /Registrar inmueble/ }));
  const dialog = screen.getByRole('dialog', { name: 'Registrar inmueble' });

  fireEvent.click(within(dialog).getByRole('button', { name: 'Registrar inmueble' }));
  expect(within(dialog).getByRole('alert')).toHaveTextContent('título');
  expect(createProperty).not.toHaveBeenCalled();

  type(dialog, 'Título', 'Casa en Unare');
  fireEvent.click(within(dialog).getByLabelText('Venta y alquiler'));
  type(dialog, 'Precio de venta ($)', '120.000');
  type(dialog, 'Precio de alquiler ($/mes)', '700,50');
  type(dialog, 'Ubicación', 'Unare, Puerto Ordaz');
  type(dialog, 'Metros cuadrados (opcional)', '200.57'); // el punto se escribe como coma decimal
  expect(within(dialog).getByLabelText('Metros cuadrados (opcional)')).toHaveValue('200,57');
  expect(within(dialog).queryByLabelText('Estado del alquiler')).toBeNull(); // lo cambian las negociaciones

  // Fotos arrastradas: entran las JPG/PNG/WebP, un PDF no.
  URL.createObjectURL = jest.fn((f) => `blob:${f.name}`);
  URL.revokeObjectURL = jest.fn();
  const photo = new File(['x'], 'sala.jpg', { type: 'image/jpeg' });
  const pdf = new File(['x'], 'plano.pdf', { type: 'application/pdf' });
  fireEvent.drop(within(dialog).getByRole('list', { name: 'Fotos del inmueble' }), { dataTransfer: { files: [photo, pdf] } });
  expect(within(dialog).getByAltText('Foto 1')).toHaveAttribute('src', 'blob:sala.jpg');
  expect(within(dialog).queryByAltText('Foto 2')).toBeNull();
  // Pegar con Ctrl+V desde un campo de texto también la agrega.
  const pasted = new File(['x'], 'cocina.png', { type: 'image/png' });
  fireEvent.paste(within(dialog).getByLabelText('Título'), { clipboardData: { files: [pasted] } });
  expect(within(dialog).getByAltText('Foto 2')).toHaveAttribute('src', 'blob:cocina.png');

  // Sin propietario no se guarda.
  fireEvent.click(within(dialog).getByRole('button', { name: 'Registrar inmueble' }));
  expect(within(dialog).getByRole('alert')).toHaveTextContent('propietario');

  // Propietario nuevo, escrito en el mismo formulario.
  type(dialog, 'Buscar propietario', 'Marta Gil');
  fireEvent.click(within(dialog).getByRole('button', { name: /Registrar nuevo propietario/ }));
  expect(within(dialog).getByLabelText('Nombre del propietario')).toHaveValue('Marta Gil');
  // El correo es opcional, pero el teléfono es obligatorio.
  fireEvent.click(within(dialog).getByRole('button', { name: 'Usar este propietario' }));
  expect(within(dialog).getByText('Escribe el teléfono del propietario.')).toBeInTheDocument();
  type(dialog, 'Teléfono', '+58 414 123 4567');
  type(dialog, 'Correo del propietario (opcional)', 'Marta@Gmail.com');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Usar este propietario' }));
  expect(within(dialog).getByText('Nuevo')).toBeInTheDocument();

  fireEvent.click(within(dialog).getByRole('button', { name: 'Registrar inmueble' }));
  fireEvent.click(within((await screen.findAllByRole('dialog')).at(-1)).getByRole('button', { name: 'Registrar inmueble' })); // confirmación

  expect(await screen.findByRole('status')).toHaveTextContent('"Casa en Unare" se registró');
  expect(registerClient).toHaveBeenCalledWith({ nombre: 'Marta Gil', correo: 'marta@gmail.com', telefono: '+58 414 123 4567' });
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(createProperty).toHaveBeenCalledWith('a1', expect.objectContaining({
    titulo: 'Casa en Unare',
    metros_cuadrados: 200.57,
    habitaciones: null,
    estatus_legal: 'Documentos en regla',
    propietario: { id: 'nuevo', nombre: 'Marta Gil', correo: 'marta@gmail.com', telefono: '+58 414 123 4567' },
    fotos: [photo, pasted],
    modalidades: [
      { tipo_operacion: 'venta', precio: 120000, estado_comercial: 'Disponible' },
      { tipo_operacion: 'alquiler', precio: 700.5, estado_comercial: 'Disponible' },
    ],
  }));
  expect(getMyProperties).toHaveBeenCalledTimes(2);
});

test('si falla el guardado el modal sigue abierto con el error', async () => {
  getMyProperties.mockResolvedValue([]);
  createProperty.mockRejectedValue({ userMessage: 'No se pudo subir "x.heic".' });
  render(<MemoryRouter><PropertiesPage user={{ id: 'a1' }} /></MemoryRouter>);

  fireEvent.click(await screen.findByRole('button', { name: /Registrar inmueble/ }));
  const dialog = screen.getByRole('dialog');
  type(dialog, 'Título', 'Local');
  type(dialog, 'Precio de venta ($)', '90000');
  type(dialog, 'Ubicación', 'Unare');
  type(dialog, 'Metros cuadrados (opcional)', '80');
  type(dialog, 'Buscar propietario', 'pedro');
  fireEvent.click(await within(dialog).findByRole('button', { name: /Pedro Ruiz/ }));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Registrar inmueble' }));

  const confirm = (await screen.findAllByRole('dialog')).at(-1);
  fireEvent.click(within(confirm).getByRole('button', { name: 'Registrar inmueble' }));
  expect(await within(confirm).findByRole('alert')).toHaveTextContent('x.heic'); // el error se ve en la confirmación
  fireEvent.click(within(confirm).getByRole('button', { name: 'Cancelar' }));
  expect(await within(dialog).findByRole('button', { name: 'Registrar inmueble' })).toBeEnabled(); // el formulario sigue abierto
});

test('editar abre el formulario con los datos del inmueble y guarda los cambios', async () => {
  getMyProperties.mockResolvedValue([HOUSE]);
  updateProperty.mockResolvedValue();
  render(<MemoryRouter><PropertiesPage user={{ id: 'a1' }} /></MemoryRouter>);

  fireEvent.click(await screen.findByRole('button', { name: 'Opciones de Casa en Unare' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Editar' }));
  const dialog = screen.getByRole('dialog', { name: 'Editar inmueble' });

  expect(within(dialog).getByLabelText('Título')).toHaveValue('Casa en Unare');
  expect(within(dialog).getByLabelText('Precio de venta ($)')).toHaveValue('120.000');
  expect(within(dialog).getByLabelText('Venta')).toBeChecked();
  expect(within(dialog).getByAltText('Foto 1')).toHaveAttribute('src', '/img/house.jpg');
  expect(within(dialog).getByLabelText('Estatus legal')).toHaveValue('Documentos en regla');
  expect(within(dialog).getByText('Pedro Ruiz')).toBeInTheDocument();

  type(dialog, 'Precio de venta ($)', '110000');
  fireEvent.change(within(dialog).getByLabelText('Estado comercial (venta)'), { target: { value: 'Vendido' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Guardar cambios' }));
  fireEvent.click(within(await screen.findByRole('dialog', { name: 'Guardar cambios' })).getByRole('button', { name: 'Guardar cambios' }));

  expect(await screen.findByRole('status')).toHaveTextContent('Se guardaron los cambios');
  expect(updateProperty).toHaveBeenCalledWith('a1', HOUSE, expect.objectContaining({
    fotos: ['/img/house.jpg'],
    propietario: expect.objectContaining({ correo: 'pedro@gmail.com' }),
    modalidades: [{ tipo_operacion: 'venta', precio: 110000, estado_comercial: 'Vendido' }], // el estado se elige en el formulario
  }));
});

test('desactivar pide confirmación y un inactivo se puede reactivar sin confirmar', async () => {
  const archived = { ...HOUSE, id: 8, titulo: 'Casa archivada', activo: false };
  getMyProperties.mockResolvedValue([HOUSE, archived]);
  setPropertyActive.mockResolvedValue();
  render(<MemoryRouter><PropertiesPage user={{ id: 'a1' }} /></MemoryRouter>);

  await screen.findByText('Casa archivada');
  expect(screen.getByText('Inactivo', { selector: '.o-badge' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Opciones de Casa en Unare' }));
  expect(screen.queryByRole('menuitem', { name: /Eliminar/ })).toBeNull();
  fireEvent.click(screen.getByRole('menuitem', { name: 'Desactivar' }));
  const dialog = screen.getByRole('dialog', { name: 'Desactivar inmueble' });
  expect(dialog).toHaveTextContent('se conservan');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Desactivar inmueble' }));
  expect(await screen.findByRole('status')).toHaveTextContent('"Casa en Unare" se desactivó');
  expect(setPropertyActive).toHaveBeenLastCalledWith(HOUSE, false);

  fireEvent.click(await screen.findByRole('button', { name: 'Opciones de Casa archivada' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Reactivar' }));
  fireEvent.click(within(await screen.findByRole('dialog', { name: 'Reactivar inmueble' })).getByRole('button', { name: 'Reactivar inmueble' }));
  expect(await screen.findByText(/"Casa archivada" está activo de nuevo/)).toBeInTheDocument();
  expect(setPropertyActive).toHaveBeenLastCalledWith(archived, true);
});

test('el administrador ve el inventario global y termina un alquiler', async () => {
  const rented = { ...HOUSE, id_asesor: 'a1', inmueble_modalidad: [{ id: 2, tipo_operacion: 'alquiler', precio: 700, estado_comercial: 'Alquilado' }] };
  getAllProperties.mockResolvedValue([rented]);
  getUsers.mockResolvedValue([{ id: 'a1', nombre: 'Ana Asesora', rol: 2, activo: true }]);
  endRental.mockResolvedValue();
  render(<MemoryRouter><PropertiesPage user={{ id: 'admin', role: 'admin' }} /></MemoryRouter>);

  expect(await screen.findByRole('heading', { name: /Inventario global/ })).toBeInTheDocument();
  expect(screen.getByText('Ana Asesora', { selector: 'p' })).toBeInTheDocument(); // asesor captador en la tarjeta
  fireEvent.click(screen.getByRole('button', { name: 'Opciones de Casa en Unare' }));
  fireEvent.click(screen.getByRole('menuitem', { name: /Terminar alquiler/ }));
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Terminar alquiler' }));
  expect(await screen.findByRole('status')).toHaveTextContent('vuelve al catálogo en alquiler');
  expect(endRental).toHaveBeenCalledWith(7);
});

test('el asesor no ve la opción de terminar alquiler', async () => {
  getMyProperties.mockResolvedValue([{ ...HOUSE, inmueble_modalidad: [{ id: 2, tipo_operacion: 'alquiler', precio: 700, estado_comercial: 'Alquilado' }] }]);
  render(<MemoryRouter><PropertiesPage user={{ id: 'a1', role: 'asesor' }} /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button', { name: 'Opciones de Casa en Unare' }));
  expect(screen.queryByRole('menuitem', { name: /Terminar alquiler/ })).toBeNull();
});

test('"Concretar apartado" solo sale en un inmueble apartado y lleva a Negociaciones', async () => {
  const reserved = { ...HOUSE, id_asesor: 'a1', inmueble_modalidad: [{ id: 1, tipo_operacion: 'venta', precio: 120000, estado_comercial: 'Apartado' }] };
  getAllProperties.mockResolvedValue([reserved]);
  getUsers.mockResolvedValue([{ id: 'a1', nombre: 'Ana Asesora', rol: 2, activo: true }]);
  render(
    <MemoryRouter>
      <PropertiesPage user={{ id: 'admin', role: 'admin' }} />
      <Routes><Route path="/negociaciones" element={<p>Pantalla de negociaciones</p>} /></Routes>
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Opciones de Casa en Unare' }));
  fireEvent.click(screen.getByRole('menuitem', { name: /Concretar apartado/ }));
  expect(await screen.findByText('Pantalla de negociaciones')).toBeInTheDocument();
});

test('un inmueble apartado ofrece "Cancelar apartado" y lleva a Negociaciones', async () => {
  getAllProperties.mockResolvedValue([{ ...HOUSE, id_asesor: 'a1', inmueble_modalidad: [{ id: 1, tipo_operacion: 'venta', precio: 120000, estado_comercial: 'Apartado' }] }]);
  getUsers.mockResolvedValue([]);
  render(
    <MemoryRouter>
      <PropertiesPage user={{ id: 'admin', role: 'admin' }} />
      <Routes><Route path="/negociaciones" element={<p>Pantalla de negociaciones</p>} /></Routes>
    </MemoryRouter>,
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Opciones de Casa en Unare' }));
  fireEvent.click(screen.getByRole('menuitem', { name: /Cancelar apartado/ }));
  expect(await screen.findByText('Pantalla de negociaciones')).toBeInTheDocument();
});

test('un inmueble disponible no ofrece "Concretar apartado"', async () => {
  getAllProperties.mockResolvedValue([{ ...HOUSE, id_asesor: 'a1' }]);
  getUsers.mockResolvedValue([]);
  render(<MemoryRouter><PropertiesPage user={{ id: 'admin', role: 'admin' }} /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button', { name: 'Opciones de Casa en Unare' }));
  expect(screen.queryByRole('menuitem', { name: /Concretar apartado/ })).toBeNull();
});
