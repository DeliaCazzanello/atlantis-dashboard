import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import PropertyForm from './PropertyForm';
import { getLocations } from '../services/advisor';

jest.mock('../services/clients', () => ({ searchClients: jest.fn() }));
const mockComparables = { list: [] };
jest.mock('../services/advisor', () => ({ getLocations: jest.fn(), getComparables: async () => mockComparables.list }));
beforeEach(() => getLocations.mockResolvedValue([]));

const initial = {
  values: {
    titulo: 'Casa', tipo: 'Casa', operacion: 'venta', precioVenta: '1000', precioAlquiler: '', estatusLegal: 'Documentos en regla',
    propietario: null, idAsesor: '', estadoVenta: 'Apartado', estadoAlquiler: 'Disponible',
    metros: '', habitaciones: '', banos: '', ubicacion: 'Unare', descripcion: '',
  },
  images: [],
};

test('avisa que quitar el Apartado registra la devolución', async () => {
  render(<PropertyForm initial={initial} onSubmit={jest.fn()} onCancel={jest.fn()} />);
  expect(screen.queryByRole('note')).toBeNull();
  fireEvent.change(screen.getByLabelText('Estado comercial (venta)'), { target: { value: 'Disponible' } });
  expect(screen.getByRole('note')).toHaveTextContent('se registra un egreso por el monto apartado');
  await waitFor(() => expect(getLocations).toHaveBeenCalled()); // deja terminar la carga de ubicaciones
});

test('muestra el precio estimado según inmuebles comparables y lo compara con el escrito', async () => {
  const comp = (id, precio) => ({ id, tipo: 'Casa', ubicacion: 'Unare', metros_cuadrados: 100, inmueble_modalidad: [{ tipo_operacion: 'venta', precio }] });
  mockComparables.list = [comp(1, 90000), comp(2, 100000), comp(3, 110000)];
  render(<PropertyForm initial={{ ...initial, values: { ...initial.values, metros: '100', precioVenta: '150000' } }} onSubmit={jest.fn()} onCancel={jest.fn()} />);
  const note = await screen.findByText(/Precio estimado de mercado: \$100\.000/);
  expect(note).toHaveTextContent('rango $95.000 – $105.000');
  expect(note).toHaveTextContent('por encima del rango');
  mockComparables.list = [];
});
