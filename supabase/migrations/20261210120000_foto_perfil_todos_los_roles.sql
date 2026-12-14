-- Foto de perfil para todos los roles (cliente, asesor, gestor, administrador y CEO).
-- La política de 20261126120000_foto_de_perfil.sql solo dejaba subir a clientes y asesores: la base rechazaba
-- la foto del administrador y del CEO (la app mostraba "No se pudo subir la foto").
-- Cada persona sigue subiendo solo a su carpeta <id>/ del bucket "perfiles". Se puede ejecutar más de una vez.
-- Copia también este archivo a la carpeta supabase/migrations del otro repo (atlantis-web y atlantis-dashboard).
drop policy if exists "perfiles: cliente o asesor sube a su carpeta" on storage.objects;
drop policy if exists "perfiles: cada quien sube a su carpeta" on storage.objects;
create policy "perfiles: cada quien sube a su carpeta"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'perfiles'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
