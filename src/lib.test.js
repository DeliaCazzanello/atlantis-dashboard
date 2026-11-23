import { cashFlow, clientsFromDeals, splitCommission, findLocation, formatDate, monthlySeries, percentChange, previousMonth, propertyStatus, uniqueLocations } from './lib';

test('las ubicaciones escritas de distinta forma cuentan como una sola', () => {
  const list = uniqueLocations(['Unare', ' las peonias ', 'Las Peonías', 'Las Peonías', null, '', 'Alta  Vista']);
  expect(list).toEqual(['Alta Vista', 'Las Peonías', 'Unare']);
  expect(findLocation(list, 'LAS PEONIAS')).toBe('Las Peonías');
  expect(findLocation(list, 'Los Olivos')).toBeUndefined();
});

test('el estado del inmueble sale del estado comercial de sus operaciones', () => {
  const ops = (...estados) => ({ inmueble_modalidad: estados.map((estado_comercial) => ({ estado_comercial })) });
  expect(propertyStatus(ops()).key).toBe('disponible');
  expect(propertyStatus(ops('Disponible')).key).toBe('disponible');
  expect(propertyStatus(ops('Disponible', 'En negociación')).key).toBe('negociacion');
  expect(propertyStatus(ops('Alquilado', 'Disponible')).label).toBe('Alquilado');
  expect(propertyStatus(ops('Alquilado', 'vendido')).key).toBe('vendido'); // sin importar mayúsculas
  expect(propertyStatus(ops('algo raro')).key).toBe('disponible');
});

test('un inmueble inactivo se muestra inactivo aunque esté vendido', () => {
  expect(propertyStatus({ activo: false, inmueble_modalidad: [{ estado_comercial: 'Vendido' }] }))
    .toEqual({ key: 'inactivo', label: 'Inactivo' });
});

test('la serie mensual suma por mes de cierre e ignora lo viejo y lo abierto', () => {
  const deals = [
    { fecha: '2026-06-15', comision: 5000 },
    { fecha: '2026-06-02', comision: 1000 },
    { fecha: '2026-01-10', comision: 999 }, // fuera de los 6 meses
    { fecha: null, comision: 777 }, // en curso
  ];
  const series = monthlySeries(deals, (d) => d.comision, { now: new Date(2026, 6, 20) });
  expect(series.map((b) => b.label)).toEqual(['Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul']);
  expect(series.find((b) => b.label === 'Jun').value).toBe(6000);
  expect(series.reduce((s, b) => s + b.value, 0)).toBe(6000);
});

test('los clientes se agrupan sin repetirse', () => {
  const ana = { id: 'a', nombre: 'Ana' };
  const clients = clientsFromDeals([{ cliente: ana }, { cliente: ana }, { cliente: null }, { cliente: { id: 'b', nombre: 'Beto' } }]);
  expect(clients).toEqual([
    { ...ana, negociaciones: 2, enCartera: false },
    { id: 'b', nombre: 'Beto', negociaciones: 1, enCartera: false },
  ]);
});

test('la cartera suma los clientes registrados por el asesor aunque no tengan negociaciones', () => {
  const ana = { id: 'a', nombre: 'Ana' };
  const clients = clientsFromDeals([{ cliente: ana }], [ana, { id: 'c', nombre: 'Carla' }]);
  expect(clients).toEqual([
    { ...ana, negociaciones: 1, enCartera: true },
    { id: 'c', nombre: 'Carla', negociaciones: 0, enCartera: true },
  ]);
});

test('formatDate no corre el día por zona horaria', () => {
  expect(formatDate('2026-06-15')).toBe('15 Jun 2026');
  expect(formatDate(null)).toBe('En curso');
});

test('reparto de comisiones según las reglas de venta y alquiler', () => {
  // Venta solo Atlantis: 5% de 100.000 = 5.000 → 2.500 Atlantis, 2.500 entre 2 asesores.
  expect(splitCommission({ operacion: 'venta', precio: 100000, tasa: 5, asesores: 2 })).toMatchObject({
    total: 5000, ladoAtlantis: 5000, atlantis: 2500, porAsesor: 1250, asesores: 2500, otraInmobiliaria: 0,
  });
  // Venta con otra inmobiliaria: 2.500 otra (1.250 empresa + 1.250 su asesor), 1.250 Atlantis, 1.250 asesores.
  expect(splitCommission({
    operacion: 'venta', precio: 100000, tasa: 5, asesores: 1, otraInmobiliaria: true, asesoresExternos: 1,
  })).toMatchObject({ ladoAtlantis: 2500, atlantis: 1250, porAsesor: 1250, otraInmobiliaria: 1250, porAsesorExterno: 1250 });
  // Alquiler con otra inmobiliaria: 2 cánones de 700 → 1 canon para cada empresa; sin asesores externos la otra se queda todo.
  expect(splitCommission({
    operacion: 'alquiler', precio: 700, tasa: 2, asesores: 3, otraInmobiliaria: true,
  })).toMatchObject({ total: 1400, ladoAtlantis: 700, porAsesor: 116.66, atlantis: 350.02, otraInmobiliaria: 700 });
});

test('flujo de caja del mes: ingresos, egresos, balance y margen', () => {
  const movements = [
    { tipo: 'ingreso', monto: '1000', fecha: '2026-11-03' },
    { tipo: 'ingreso', monto: 500, fecha: '2026-11-20' },
    { tipo: 'egreso', monto: 300, fecha: '2026-11-21' },
    { tipo: 'ingreso', monto: 9999, fecha: '2026-10-31' }, // otro mes
  ];
  expect(cashFlow(movements, '2026-11')).toEqual({ ingresos: 1500, egresos: 300, balance: 1200, margen: 0.8 });
  expect(cashFlow(movements, '2026-09')).toEqual({ ingresos: 0, egresos: 0, balance: 0, margen: null });
  expect(previousMonth('2026-01')).toBe('2025-12');
  expect(percentChange(118, 100)).toBe(18);
  expect(percentChange(-50, -100)).toBe(50); // de -100 a -50 mejora
  expect(percentChange(5, 0)).toBeNull();
});
