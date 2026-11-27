-- Foto de perfil para clientes (usuario.rol = 1) y asesores (usuario.rol = 2). Gestor, administrador y CEO no la tienen.
-- * usuario.foto guarda la dirección pública de la imagen (una sola por persona).
-- * El navegador la reduce a un cuadrado de 320 px en JPEG (unos 15–40 KB) antes de subirla; el bucket además
--   rechaza archivos de más de 512 KB, así que ni un cliente modificado llena el almacenamiento.
-- * Cada persona sube y borra solo en su carpeta <id>/ del bucket "perfiles" (público: las fotos se ven en el catálogo).
-- Se puede ejecutar más de una vez. Requiere private.es_cliente() y private.es_asesor() (migraciones de clientes y asesores).
-- Copia también este archivo a la carpeta supabase/migrations del otro repo (atlantis-web y atlantis-dashboard).

alter table public.usuario add column if not exists foto text;

-- La foto solo puede apuntar al bucket de perfiles (no a enlaces de otros sitios).
alter table public.usuario drop constraint if exists usuario_foto_check;
alter table public.usuario
  add constraint usuario_foto_check check (foto is null or foto like '%/storage/v1/object/public/perfiles/%');

-- Cada quien cambia su foto con la misma política que ya le deja editar su propia fila.
grant update (foto) on public.usuario to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('perfiles', 'perfiles', true, 524288, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "perfiles: cliente o asesor sube a su carpeta" on storage.objects;
create policy "perfiles: cliente o asesor sube a su carpeta"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'perfiles'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and ((select private.es_cliente()) or (select private.es_asesor()))
  );

drop policy if exists "perfiles: cada quien borra de su carpeta" on storage.objects;
create policy "perfiles: cada quien borra de su carpeta"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'perfiles'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
