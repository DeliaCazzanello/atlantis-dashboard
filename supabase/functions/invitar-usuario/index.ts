// Invita a un asesor, administrador o CEO: Supabase le envía un correo para crear su contraseña.
// Crear cuentas de otras personas requiere la clave de servicio, que nunca va al navegador: por eso
// vive aquí. Solo la puede llamar un administrador o CEO activo (se revisa con su sesión); invitar
// a otro CEO solo lo puede hacer un CEO.
// Desplegar: npx supabase functions deploy invitar-usuario
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const token = req.headers.get('Authorization')?.replace('Bearer ', '') ?? '';
  const { data: caller } = await admin.auth.getUser(token);
  if (!caller.user) return reply({ error: 'Tu sesión expiró. Inicia sesión de nuevo.' }, 401);
  const { data: me } = await admin.from('usuario').select('rol, activo').eq('id', caller.user.id).maybeSingle();
  if (![3, 4].includes(me?.rol) || !me?.activo) return reply({ error: 'Solo el administrador o el CEO pueden registrar usuarios.' }, 403);

  const { nombre, correo, telefono, rol, redirectTo } = await req.json();
  const email = String(correo ?? '').trim().toLowerCase();
  if (!String(nombre ?? '').trim()) return reply({ error: 'Escribe el nombre.' }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply({ error: 'Escribe un correo válido.' }, 400);
  if (![2, 3, 4].includes(rol)) return reply({ error: 'Elige el rol: asesor, administrador o CEO.' }, 400);
  if (rol === 4 && me.rol !== 4) return reply({ error: 'Solo el CEO puede registrar otro CEO.' }, 403);

  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, { data: { nombre }, redirectTo });
  if (error?.code === 'email_exists' || error?.status === 422) return reply({ error: 'Ese correo ya tiene una cuenta en Atlantis.' }, 409);
  if (error?.status === 429) return reply({ error: 'Enviamos demasiados correos en poco tiempo. Espera unos minutos.' }, 429);
  if (error) return reply({ error: 'No se pudo enviar la invitación. Intenta de nuevo.' }, 500);

  // El trigger de registro ya creó la ficha (como cliente), o existe una ficha sin cuenta con ese correo
  // que creó un asesor: en ese caso la ficha pasa a usar el id de esta cuenta (ON UPDATE CASCADE).
  const fields = { nombre: String(nombre).trim(), telefono: String(telefono ?? '').trim() || null, rol };
  const own = await admin.from('usuario').update(fields).eq('id', data.user.id).select('id');
  const result = own.data?.length
    ? own
    : await admin.from('usuario').update({ ...fields, id: data.user.id }).eq('correo', email).select('id');
  if (result.error || !result.data?.length) {
    return reply({ error: 'La invitación se envió, pero no se pudo guardar el perfil. Revísalo en Perfiles.' }, 500);
  }
  return reply({ id: data.user.id });
});
