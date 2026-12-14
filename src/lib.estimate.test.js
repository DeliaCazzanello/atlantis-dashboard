import { estimatePrice, priceVerdict } from './lib';

const comp = (id, precio, extra = {}) => ({ id, tipo: 'Casa', ubicacion: 'Unare', metros_cuadrados: 100, inmueble_modalidad: [{ tipo_operacion: 'venta', precio }], ...extra });
const base = { tipo: 'Casa', ubicacion: 'unare', metros: 200, operacion: 'venta' };

test('estima con la mediana del precio por m² y el rango intercuartil', () => {
  const r = estimatePrice(base, [comp(1, 90000), comp(2, 100000), comp(3, 110000), comp(4, 120000)]);
  expect(r).toEqual({ estimate: 210000, low: 195000, high: 225000, count: 4, basis: 'zona' });
});

test('sin suficientes de la zona usa el mismo tipo; sin comparables o sin metros devuelve null', () => {
  const others = [comp(1, 90000, { ubicacion: 'A' }), comp(2, 100000, { ubicacion: 'B' }), comp(3, 110000, { ubicacion: 'C' })];
  expect(estimatePrice(base, others).basis).toBe('tipo');
  expect(estimatePrice(base, others.slice(0, 2))).toBeNull();
  expect(estimatePrice({ ...base, metros: 0 }, others)).toBeNull();
});

test('excluye el propio inmueble, otros tipos y operaciones', () => {
  const list = [comp(1, 90000), comp(2, 100000), comp(3, 110000), comp(4, 999999, { tipo: 'Apartamento' })];
  expect(estimatePrice({ ...base, excludeId: 3 }, list)).toBeNull();
  expect(estimatePrice({ ...base, operacion: 'alquiler' }, list)).toBeNull();
});

test('priceVerdict compara con el rango', () => {
  const r = { low: 10, high: 20 };
  expect([priceVerdict(5, r), priceVerdict(15, r), priceVerdict(25, r)]).toEqual(['bajo', 'dentro', 'alto']);
});
