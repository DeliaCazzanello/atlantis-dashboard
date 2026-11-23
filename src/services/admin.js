import supabase from '../supabase/client';
import { authError } from './auth';
import { PROPERTY_FIELDS, toProperty } from './advisor';

// Datos del módulo de administrador (rol 3) y del CEO (rol 4, ve lo mismo). Las políticas de
// supabase/migrations/*_modulo_administrador.sql le dejan ver todo; lo que cambia rol, estado o dinero
// pasa por funciones de la base (rpc) o por la Edge Function invitar-usuario.

export const ROLE_LABELS = { 1: 'Cliente', 2: 'Asesor', 3: 'Administrador', 4: 'CEO' };

// Errores de las funciones de la base (raise exception → P0001) ya vienen con un mensaje para mostrar.
function check(error) {
  if (error?.code === 'P0001') throw authError(error.message);
  if (error) throw error;
}

// Todas las fichas de public.usuario: clientes, asesores y administradores, activos e inactivos.
export async function getUsers() {
  const { data, error } = await supabase
    .from('usuario')
    .select('id, nombre, correo, telefono, whatsapp, rol, activo')
    .order('nombre');
  check(error);
  return data;
}

// Invita a un asesor, administrador o CEO por correo (crea su cuenta; él elige su contraseña desde el enlace).
export async function inviteUser({ nombre, correo, telefono, rol }) {
  const { error } = await supabase.functions.invoke('invitar-usuario', {
    body: { nombre, correo, telefono, rol, redirectTo: `${window.location.origin}/crear-contrasena` },
  });
  if (!error) return;
  // La función responde { error: 'mensaje' } con el motivo; sin respuesta (no desplegada, sin red), uno genérico.
  const body = await error.context?.json?.().catch(() => null);
  throw authError(body?.error ?? 'No se pudo enviar la invitación. Revisa tu conexión e intenta de nuevo.');
}

export async function changeRole(userId, rol) {
  check((await supabase.rpc('cambiar_rol', { p_id: userId, p_rol: rol })).error);
}

// Elimina el perfil con su cuenta. Si tiene historial (negociaciones) no se borra: se desactiva.
// Devuelve 'eliminado' o 'desactivado' (ver eliminar_usuario en *_eliminar_usuarios.sql).
export async function deleteUser(userId) {
  const { data, error } = await supabase.rpc('eliminar_usuario', { p_id: userId });
  check(error);
  return data;
}

// Desactivar o reactivar el perfil: bloquea su cuenta y desactiva sus inmuebles (ver 20261103120000).
export async function setUserActive(userId, activo) {
  check((await supabase.rpc('cambiar_activo_usuario', { p_id: userId, p_activo: activo })).error);
}

// Inventario global: todos los inmuebles, activos e inactivos.
export async function getAllProperties() {
  const { data, error } = await supabase.from('inmueble').select(PROPERTY_FIELDS).order('id', { ascending: false });
  check(error);
  return data.map(toProperty);
}

export async function getProperty(id) {
  const { data, error } = await supabase.from('inmueble').select(PROPERTY_FIELDS).eq('id', id).maybeSingle();
  check(error);
  return data && toProperty(data);
}

// Negociaciones con sus asesores y cliente, de la más reciente a la más vieja.
// shortcut: trae todas y la página filtra por mes; con miles de filas, filtrar por fecha en la consulta.
// negociacion.id_inmueble no tiene llave foránea: el inmueble se busca en la lista que ya cargó la página.
export async function getDeals() {
  const { data, error } = await supabase
    .from('negociacion')
    .select('id, id_inmueble, tipo_operacion, estado, precio_final, fecha_operacion, inmobiliaria_adicional, '
      + 'tasa_comision, monto_comision_empresa, monto_apartado, cliente:id_cliente(id, nombre, correo), '
      + 'participacion_asesor(id_asesor, asesor_externo, rol, monto_comision)')
    .order('fecha_operacion', { ascending: false })
    .order('id', { ascending: false }); // misma fecha: el último registrado primero
  check(error);
  return data;
}

// payload: ver registrar_negociacion en la migración. Con id concreta ese apartado.
export async function registerDeal(payload) {
  const { data, error } = await supabase.rpc('registrar_negociacion', { p: payload });
  check(error);
  return data;
}

export async function cancelReservation(dealId) {
  check((await supabase.rpc('cancelar_apartado', { p_id: dealId })).error);
}

// shortcut: trae todos y la página filtra por mes; con miles de filas, filtrar por fecha en la consulta.
// La operación de alquiler vuelve a Disponible (y al catálogo). No mueve dinero.
export async function endRental(propertyId) {
  check((await supabase.rpc('terminar_alquiler', { p_id_inmueble: propertyId })).error);
}

export async function getMovements() {
  const { data, error } = await supabase
    .from('movimiento_financiero')
    .select('id, tipo, monto, descripcion, fecha, id_negociacion')
    .order('fecha', { ascending: false })
    .order('id', { ascending: false }); // misma fecha (sin hora): el último registrado primero
  check(error);
  return data;
}

// Movimiento suelto (servicios, insumos…); los de una negociación los crea registerDeal.
export async function createMovement({ tipo, monto, descripcion, fecha }) {
  const { error } = await supabase.from('movimiento_financiero').insert({ tipo, monto, descripcion: descripcion.trim(), fecha });
  check(error);
}

// Solo CEO: resumen del mes escrito por IA (Edge Function resumen-ia → Gemini) con las cifras ya calculadas.
// Falla si la función no está desplegada o no tiene clave; la página muestra entonces un resumen automático.
export async function getAiSummary(figures) {
  const { data, error } = await supabase.functions.invoke('resumen-ia', { body: figures });
  if (data?.texto) return data.texto;
  // La función responde { error: 'motivo' }; sin respuesta (no desplegada, sin red), un motivo genérico.
  const body = await error?.context?.json?.().catch(() => null);
  const status = error?.context?.status;
  throw authError(body?.error ?? `no se pudo contactar al servicio de IA${status ? ` (código ${status})` : ''}`);
}
