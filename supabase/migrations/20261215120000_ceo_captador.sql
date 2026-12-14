-- El CEO también puede ser el captador de un inmueble (inmueble.id_asesor = su propio id).
-- Antes, administrador y CEO solo podían registrar a nombre de otro usuario; ahora la restricción
-- "no a su propio nombre" aplica solo al administrador (gestor), no al CEO.
-- Se puede ejecutar más de una vez. Requiere 20261113120000 y 20261116120000.
-- Copia también este archivo a atlantis-dashboard/supabase/migrations.

drop policy if exists "inmueble: el admin registra" on public.inmueble;
create policy "inmueble: el admin registra"
  on public.inmueble for insert
  to authenticated
  with check ((select private.es_admin()) and (id_asesor <> (select auth.uid()) or (select private.es_ceo())));

drop policy if exists "inmueble: el admin edita" on public.inmueble;
create policy "inmueble: el admin edita"
  on public.inmueble for update
  to authenticated
  using ((select private.es_admin()))
  with check (id_asesor <> (select auth.uid()) or (select private.es_ceo()));
