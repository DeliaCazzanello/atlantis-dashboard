import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ReportsPage, { localSummary } from './ReportsPage';
import { monthKey } from '../lib';
import { getAiSummary, getDeals, getMovements, getUsers } from '../services/admin';

jest.mock('../services/admin', () => ({
  getAiSummary: jest.fn(), getDeals: jest.fn(), getMovements: jest.fn(), getUsers: jest.fn(),
}));

const month = monthKey();
const deal = (id, op, empresa, asesores) => ({
  id, tipo_operacion: op, estado: 'cerrada', fecha_operacion: `${month}-10`, monto_comision_empresa: empresa,
  participacion_asesor: asesores.map(([idAsesor, monto]) => ({ id_asesor: idAsesor, rol: 'cerrador', monto_comision: monto })),
});

beforeEach(() => {
  jest.clearAllMocks();
  getMovements.mockResolvedValue([
    { id: 1, tipo: 'ingreso', monto: 10000, descripcion: 'Comisión por venta', fecha: `${month}-10` },
    { id: 2, tipo: 'egreso', monto: 2500, descripcion: 'Pago de servicios', fecha: `${month}-12` },
  ]);
  getDeals.mockResolvedValue([deal(1, 'venta', 2500, [['a1', 1250], ['a2', 1250]]), deal(2, 'alquiler', 300, [['a1', 300]])]);
  getUsers.mockResolvedValue([
    { id: 'a1', nombre: 'Ana Asesora', rol: 2, activo: true },
    { id: 'a2', nombre: 'Beto Asesor', rol: 2, activo: true },
    { id: 'c1', nombre: 'Carla Cliente', rol: 1, activo: true },
  ]);
});

test('muestra balance, cierres y rendimiento; sin IA usa el resumen automático', async () => {
  getAiSummary.mockRejectedValue(Object.assign(new Error('x'), { userMessage: 'Falta configurar GEMINI_API_KEY.' }));
  render(<MemoryRouter><ReportsPage /></MemoryRouter>);

  expect(await screen.findByText('$7.500')).toBeInTheDocument(); // balance = 10.000 − 2.500
  expect(screen.getByText('2 cierres')).toBeInTheDocument();
  expect(screen.getByText('1 alquiler / 1 venta')).toBeInTheDocument();
  // Ana participó en las dos (empresa 2.800, su comisión 1.550); Beto en una.
  expect(screen.getByRole('row', { name: /Ana Asesora/ })).toHaveTextContent('2$2.800$1.550');
  expect(screen.queryByText('Carla Cliente')).toBeNull();

  expect(await screen.findByText('Resumen generado automáticamente con las cifras del mes porque el servicio de inteligencia artificial no respondió. Intenta de nuevo más tarde.')).toBeInTheDocument();
  expect(screen.getByText(/el balance fue de \$7\.500/)).toBeInTheDocument();
  // A la IA solo viajan cifras, nunca nombres.
  expect(JSON.stringify(getAiSummary.mock.calls[0][0])).not.toMatch(/Ana|Beto/);
});

test('con IA disponible muestra su texto', async () => {
  getAiSummary.mockResolvedValue('El mes cerró con un balance positivo.');
  render(<MemoryRouter><ReportsPage /></MemoryRouter>);
  expect(await screen.findByText('El mes cerró con un balance positivo.')).toBeInTheDocument();
  expect(screen.getByText(/Escrito por IA \(Gemini\)/)).toBeInTheDocument();
});

test('el resumen automático se adapta a un mes sin cierres ni comparación', () => {
  const text = localSummary({
    mes: 'Enero 2026', ingresos: 0, egresos: 100, balance: -100, margenPorcentaje: null, variacionBalance: null,
    cierres: 0, apartadosPendientes: 2,
  });
  expect(text).toContain('sin datos del mes anterior');
  expect(text).toContain('No se cerraron negociaciones');
  expect(text).toContain('2 apartados pendientes');
});

test('con un solo cierre el resumen usa el singular', () => {
  const text = localSummary({
    mes: 'Noviembre 2026', ingresos: 3375, egresos: 1687.5, balance: 1687.5, margenPorcentaje: 50, variacionBalance: null,
    cierres: 1, ventas: 1, alquileres: 0, comisionEmpresa: 1687.5, comisionesAsesores: 1687.5, asesoresConCierres: 1, apartadosPendientes: 0,
  });
  expect(text).toContain('Se cerró 1 negociación (1 venta y 0 alquileres), que dejó $1.688');
});
