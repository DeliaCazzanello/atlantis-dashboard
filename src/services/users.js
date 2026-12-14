import supabase from '../supabase/client';
import { authError, isRateLimited, TOO_MANY_EMAILS } from './auth';
import { compressAvatar } from './images';

// Datos de contacto del usuario con sesión desde public.usuario (la RLS solo deja leer la fila propia).
export async function getMyProfile(userId) {
  const { data, error } = await supabase
    .from('usuario')
    .select('nombre, correo, telefono, whatsapp, foto')
    .eq('id', userId)
    .single();
  if (error) throw error;
  return { name: data.nombre, email: data.correo, phone: data.telefono, whatsapp: data.whatsapp, photo: data.foto };
}

// Edita nombre, teléfono y, si se envía (solo asesores), whatsapp.
// La base solo deja actualizar esas columnas de la fila propia.
export async function updateMyProfile(userId, { name, phone, whatsapp }) {
  const changes = { nombre: name.trim(), telefono: phone.trim() || null };
  if (whatsapp !== undefined) changes.whatsapp = whatsapp.trim() || null;
  const { data, error } = await supabase
    .from('usuario')
    .update(changes)
    .eq('id', userId)
    .select('nombre, correo, telefono, whatsapp, foto')
    .single();
  if (error) throw error;
  return { name: data.nombre, email: data.correo, phone: data.telefono, whatsapp: data.whatsapp, photo: data.foto };
}

// Pide el cambio de correo a Supabase Auth, que envía un enlace de confirmación.
// Al confirmarlo, el trigger de la base copia el nuevo correo a public.usuario.
export async function requestEmailChange(email) {
  const { error } = await supabase.auth.updateUser({ email: email.trim().toLowerCase() });
  if (error?.code === 'email_exists') throw authError('Ese correo ya está registrado en otra cuenta.');
  if (isRateLimited(error)) throw authError(TOO_MANY_EMAILS);
  if (error) throw error;
}

// Foto de perfil (todos los roles; la política del bucket "perfiles" solo exige subir a la carpeta propia). Una sola por persona:
// se sube la nueva con nombre distinto (así el navegador no muestra la vieja en caché) y se borra la anterior.
const AVATAR_BUCKET = 'perfiles';
const AVATAR_MARKER = `/object/public/${AVATAR_BUCKET}/`;

// La anterior solo sobra como archivo si falla el borrado: no se interrumpe a la persona.
async function removeAvatarFile(url) {
  if (!url?.includes(AVATAR_MARKER)) return;
  await supabase.storage.from(AVATAR_BUCKET).remove([decodeURIComponent(url.split(AVATAR_MARKER)[1])]).catch(() => {});
}

// file: imagen elegida (cualquier tamaño); se reduce a un cuadrado de 320 px antes de subirla. Devuelve la nueva dirección.
export async function updateMyPhoto(userId, file, previousUrl) {
  if (!file.type.startsWith('image/')) throw authError('Elige una imagen (JPG, PNG o WebP).');
  let avatar;
  try {
    avatar = await compressAvatar(file);
  } catch {
    throw authError('No pudimos leer esa imagen. Prueba con otra en formato JPG, PNG o WebP.');
  }
  const path = `${userId}/${Date.now()}.jpg`;
  const { error: uploadError } = await supabase.storage.from(AVATAR_BUCKET).upload(path, avatar, { contentType: 'image/jpeg' });
  if (uploadError) throw authError('No se pudo subir la foto. Revisa tu conexión e intenta de nuevo.');
  const url = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path).data.publicUrl;
  const { error } = await supabase.from('usuario').update({ foto: url }).eq('id', userId);
  if (error) {
    await removeAvatarFile(url); // sin enlace en la ficha, el archivo quedaría huérfano
    throw error;
  }
  await removeAvatarFile(previousUrl);
  return url;
}

export async function removeMyPhoto(userId, previousUrl) {
  const { error } = await supabase.from('usuario').update({ foto: null }).eq('id', userId);
  if (error) throw error;
  await removeAvatarFile(previousUrl);
}
