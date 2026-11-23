import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import PropertyForm from './PropertyForm';
import { getLocations } from '../services/advisor';

jest.mock('../services/clients', () => ({ searchClients: jest.fn() }));
jest.mock('../services/advisor', () => ({ getLocations: jest.fn() }));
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
