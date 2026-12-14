// Lógica de negocio pura: no conoce la fuente de datos ni React.

export const formatMoney = (n) => `$${Number(n ?? 0).toLocaleString('de-DE', { maximumFractionDigits: 2 })}`;
// Monto corto para ejes de gráficos: $1,5 M, $500 mil, $900.
export const formatMoneyShort = (n) => (n >= 1e6 ? `$${(n / 1e6).toLocaleString('de-DE', { maximumFractionDigits: 1 })} M`
  : n >= 1e3 ? `$${(n / 1e3).toLocaleString('de-DE', { maximumFractionDigits: 1 })} mil` : formatMoney(n));
// "1 venta", "2 ventas".
export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
export const formatArea = (n) => `${Number(n ?? 0).toLocaleString('de-DE', { maximumFractionDigits: 2 })} m²`;

// Opciones del formulario de inmuebles (el valor guardado es el mismo texto que se muestra), como en atlantis-web.
export const PROPERTY_TYPES = ['Apartamento', 'Casa', 'Town House', 'Local', 'Galpón', 'Terreno'];
// Sugerencias para inmueble.estatus_legal; el asesor también puede escribir otro.
export const LEGAL_STATUSES = ['Documentos en regla', 'En trámite', 'Con hipoteca', 'En sucesión'];
export const ZONES = ['Villa Bolivia', 'Alta Vista', 'Terrazas del Caroní', 'Castillito', 'Villa Betania', 'Unare'];

// Para comparar textos escritos a mano: sin tildes, sin mayúsculas y con espacios simples.
export const normalizeText = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();

// Una sola escritura por ubicación: "Las peonias" y "Las Peonías" son la misma y queda la más usada
// (en empate, la primera de la lista). Ordenadas alfabéticamente.
export function uniqueLocations(list) {
  const groups = new Map(); // texto normalizado → { escritura: usos }
  list.forEach((raw) => {
    const text = raw?.trim().replace(/\s+/g, ' ');
    if (!text) return;
    const counts = groups.get(normalizeText(text)) ?? {};
    counts[text] = (counts[text] ?? 0) + 1;
    groups.set(normalizeText(text), counts);
  });
  return [...groups.values()]
    .map((counts) => Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0])
    .sort((a, b) => a.localeCompare(b, 'es'));
}

// La ubicación ya registrada que equivale a lo escrito, o undefined.
export const findLocation = (locations, text) => locations.find((l) => normalizeText(l) === normalizeText(text));

const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

// "2026-06-15" → "15 Jun 2026". Se lee como fecha local para no correr un día por la zona horaria.
export function formatDate(iso) {
  if (!iso) return 'En curso';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

// Estados comerciales de inmueble_modalidad.estado_comercial (se guarda el mismo texto que se muestra).
// Los cambian las negociaciones (registrar_negociacion) y también se eligen en el formulario del inmueble.
// "En negociación" queda de cuando el asesor lo elegía a mano.
const STATUS_KEYS = {
  Vendido: 'vendido', Alquilado: 'alquilado', Apartado: 'apartado', 'En negociación': 'negociacion', Disponible: 'disponible',
};

// Estado de la tarjeta: Inactivo si salió del catálogo; si no, el estado más avanzado de sus operaciones
// (un inmueble vendido se muestra vendido aunque su alquiler siga disponible). Sin coincidencias, Disponible.
export function propertyStatus({ activo = true, inmueble_modalidad: modalidades = [] }) {
  if (activo === false) return { key: 'inactivo', label: 'Inactivo' };
  const estados = modalidades.map((m) => (m.estado_comercial ?? '').trim().toLowerCase());
  const label = ['Vendido', 'Alquilado', 'Apartado', 'En negociación'].find((e) => estados.includes(e.toLowerCase())) ?? 'Disponible';
  return { key: STATUS_KEYS[label], label };
}

// ¿Tiene un alquiler en curso? (el administrador puede terminarlo para volver a ofrecerlo).
export const isRented = (p) => p.inmueble_modalidad.some((m) => m.tipo_operacion === 'alquiler' && m.estado_comercial === 'Alquilado');

// ¿Tiene una operación apartada? (el administrador puede concretar el apartado desde Negociaciones).
export const isReserved = (p) => p.inmueble_modalidad.some((m) => m.estado_comercial === 'Apartado');

// Suma value(deal) por mes de cierre en los últimos `count` meses hasta `now` (incluido).
export function monthlySeries(deals, value, { count = 6, now = new Date() } = {}) {
  const buckets = Array.from({ length: count }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth() - (count - 1 - i), 1);
    return { key: monthKey(date), label: MONTHS[date.getMonth()], value: 0 };
  });
  for (const deal of deals) {
    const bucket = deal.fecha && buckets.find((b) => deal.fecha.startsWith(b.key));
    if (bucket) bucket.value += value(deal);
  }
  return buckets;
}

// Cartera del asesor: clientes de sus negociaciones (con cuántas tiene cada uno) más los que
// registró él mismo (enCartera), sin repetirse.
export function clientsFromDeals(deals, cartera = []) {
  const byId = new Map(cartera.map((c) => [c.id, { ...c, negociaciones: 0, enCartera: true }]));
  for (const deal of deals) {
    if (!deal.cliente) continue;
    const current = byId.get(deal.cliente.id) ?? { ...deal.cliente, negociaciones: 0, enCartera: false };
    current.negociaciones += 1;
    byId.set(deal.cliente.id, current);
  }
  return [...byId.values()].sort((a, b) => a.nombre.localeCompare(b.nombre));
}

export const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

// Reparto de la comisión de una negociación cerrada (reglas de Atlantis):
// - Base: venta → porcentaje del precio final (5% por defecto); alquiler → cánones del canon final (2 por defecto).
// - Con otra inmobiliaria, la comisión se parte a la mitad: una para Atlantis y otra para la otra empresa.
// - Cada lado reparte su parte: la mitad para la empresa y la otra mitad, en partes iguales, para sus asesores.
//   (Sin otra inmobiliaria, Atlantis recibe todo y reparte igual: 50% Atlantis, 50% sus asesores.)
// Se calcula en céntimos; lo que no divide exacto entre los asesores queda para su empresa.
// Movimientos: ingreso = parte de Atlantis (ladoAtlantis); egreso = lo pagado a sus asesores.
export function splitCommission({ operacion, precio, tasa, asesores, otraInmobiliaria = false, asesoresExternos = 0 }) {
  const cents = Math.round(operacion === 'venta' ? precio * tasa : precio * tasa * 100);
  const otraCents = otraInmobiliaria ? Math.floor(cents / 2) : 0;
  const side = (total, count) => {
    const each = count ? Math.floor(total / 2 / count) : 0;
    return { empresa: (total - each * count) / 100, porAsesor: each / 100 };
  };
  const atlantis = side(cents - otraCents, asesores);
  const otra = side(otraCents, asesoresExternos);
  return {
    total: cents / 100,
    ladoAtlantis: (cents - otraCents) / 100,
    atlantis: atlantis.empresa,
    porAsesor: atlantis.porAsesor,
    asesores: Math.round(atlantis.porAsesor * 100 * asesores) / 100,
    otraInmobiliaria: otra.empresa,
    porAsesorExterno: otra.porAsesor,
  };
}

// Meses como "2026-11" (el mismo prefijo de las fechas ISO de la base).
export const monthKey = (date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
const MONTH_NAMES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
export const monthLabel = (key) => `${MONTH_NAMES[Number(key.slice(5, 7)) - 1]} ${key.slice(0, 4)}`;
// Los últimos `count` meses, del actual hacia atrás: [[clave, "Noviembre 2026"]] para un selector.
export const recentMonths = (count = 12, now = new Date()) => Array.from({ length: count }, (_, i) => {
  const key = monthKey(new Date(now.getFullYear(), now.getMonth() - i, 1));
  return [key, monthLabel(key)];
});

// Negociación de getDeals (admin): su captador y lo pagado a los asesores de Atlantis.
export const dealCaptador = (deal) => deal.participacion_asesor.find((p) => p.rol === 'captador' && p.id_asesor);
export const advisorsPaid = (deal) => deal.participacion_asesor
  .filter((p) => p.id_asesor)
  .reduce((sum, p) => sum + Number(p.monto_comision ?? 0), 0);

// Primer día del mes "2026-11" (para monthlySeries y para el mes anterior).
export const monthDate = (key) => new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, 1);
export const previousMonth = (key) => monthKey(new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 2, 1));
// Variación porcentual entera; null si antes era 0 (no hay base para comparar).
export const percentChange = (now, before) => (before ? Math.round(((now - before) / Math.abs(before)) * 100) : null);

// Flujo de caja de un mes con los movimientos financieros: ingresos brutos, egresos, balance y margen.
export function cashFlow(movements, key) {
  const sum = (tipo) => movements
    .filter((m) => m.tipo === tipo && m.fecha?.startsWith(key))
    .reduce((total, m) => total + Number(m.monto), 0);
  const ingresos = sum('ingreso');
  const egresos = sum('egreso');
  const balance = ingresos - egresos;
  return { ingresos, egresos, balance, margen: ingresos ? balance / ingresos : null };
}

// Precio estimado de mercado: precio por m² de inmuebles comparables (mismo tipo y operación, preferiblemente
// de la misma ubicación) multiplicado por los metros del inmueble. Rango = cuartiles 25–75, no un mínimo/máximo.
// shortcut: no pondera habitaciones, baños ni estado, y usa precios de oferta (no de cierre); mejorar con regresión si hay >200 inmuebles.
export const MIN_COMPARABLES = 3;

const quantile = (sorted, q) => {
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  return sorted[lo] + (sorted[Math.ceil(pos)] - sorted[lo]) * (pos - lo);
};

// comparables: filas de inmueble con inmueble_modalidad. Devuelve null si faltan datos o comparables.
export function estimatePrice({ tipo, ubicacion, metros, operacion, excludeId }, comparables) {
  if (!(metros > 0)) return null;
  const perM2 = (list) => list.flatMap((c) => {
    const price = Number((c.inmueble_modalidad ?? []).find((m) => m.tipo_operacion === operacion)?.precio);
    return c.id !== excludeId && c.tipo === tipo && c.metros_cuadrados > 0 && price > 0
      ? [{ ubicacion: c.ubicacion, value: price / c.metros_cuadrados }] : [];
  });
  const all = perM2(comparables);
  const zone = normalizeText(ubicacion ?? '');
  const sameZone = zone ? all.filter((c) => normalizeText(c.ubicacion ?? '') === zone) : [];
  const basis = sameZone.length >= MIN_COMPARABLES ? 'zona' : 'tipo';
  const used = (basis === 'zona' ? sameZone : all).map((c) => c.value).sort((a, b) => a - b);
  if (used.length < MIN_COMPARABLES) return null;
  const at = (q) => Math.round(quantile(used, q) * metros);
  return { estimate: at(0.5), low: at(0.25), high: at(0.75), count: used.length, basis };
}

// Compara el precio escrito con el rango estimado: 'bajo' | 'dentro' | 'alto'.
export const priceVerdict = (price, { low, high }) => (price < low ? 'bajo' : price > high ? 'alto' : 'dentro');

// Captadores posibles de un inmueble: los asesores y el CEO (que también capta); el CEO se distingue en el nombre.
export const isCaptador = (u) => u.rol === 2 || u.rol === 4;
export const captadorName = (u) => (u.rol === 4 ? `${u.nombre} (CEO)` : u.nombre);
export const captadorOf = (users, id) => { const u = users.find((x) => x.id === id); return u ? captadorName(u) : 'Sin asesor'; };
