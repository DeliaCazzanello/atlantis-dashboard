-- Borrar un usuario SIN historial lo elimina de verdad; CON historial lo desactiva (como en 20261103120000).
-- Historial = negociaciones como cliente o asesor, o negociaciones de inmuebles que captó o de los que es propietario.
-- Vale igual al borrar desde Perfiles (eliminar_usuario), desde el Table Editor o desde Authentication → Users.
-- Se puede ejecutar más de una vez. Requiere 20261103120000 y 20261113120000.
-- Copia también este archivo a atlantis-web/supabase/migrations para que ambos repos queden iguales.

-- Desactivar a un asesor ya no vacía su cartera: los clientes siguen vinculados a él y la recupera si se
-- reactiva. Un cliente desactivado sí sale de las carteras. (Reemplaza la función de 20261103120000.)
create or replace function private.desactivar_usuario_en_cadena()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.activo then
    update auth.users set banned_until = null where id = new.id;
    return new;
  end if;

  -- Fecha lejana y no 'infinity': Auth no sabe leer 'infinity' y fallaría al listar usuarios.
  update auth.users set banned_until = '2999-12-31' where id = new.id;
  update public.inmueble set activo = false
  where activo and (id_asesor = new.id or id_propietario = new.id);
  delete from public.asesor_cliente where id_cliente = new.id;
  return new;
end;
$$;

-- inmueble.id_asesor apuntaba a auth.users sin ON DELETE: borrar la cuenta de un asesor con inmuebles
-- (aunque estuvieran inactivos) fallaba. Ahora apunta a su ficha (mismo id), como id_propietario.
alter table public.inmueble drop constraint if exists inmueble_id_asesor_fkey;
alter table public.inmueble
  add constraint inmueble_id_asesor_fkey
  foreign key (id_asesor) references public.usuario (id) on update cascade not valid;

create or replace function private.tiene_historial(p_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.negociacion n where n.id_cliente = p_id)
      or exists (select 1 from public.participacion_asesor pa where pa.id_asesor = p_id)
      or exists (
        select 1 from public.negociacion n
        join public.inmueble i on i.id = n.id_inmueble
        where i.id_asesor = p_id or i.id_propietario = p_id
      );
$$;

-- Antes de borrar la ficha: con historial se desactiva y se cancela el borrado; sin historial se borra
-- junto con lo que solo era suyo (cartera, favoritos, búsquedas, preferencias e inmuebles sin negociaciones).
-- shortcut: las fotos de esos inmuebles quedan en Storage; borrarlas requiere la API de Storage, no SQL.
create or replace function private.borrar_o_desactivar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.tiene_historial(old.id) then
    update public.usuario set activo = false where id = old.id;
    return null; -- cancela el borrado
  end if;

  -- Solo el vínculo de cartera: las fichas de sus clientes no se tocan.
  delete from public.asesor_cliente where id_asesor = old.id or id_cliente = old.id;
  delete from public.favorito where id_cliente = old.id;
  delete from public.busqueda where id_cliente = old.id;
  delete from public.preferencias where id_cliente = old.id;
  delete from public.favorito where id_inmueble in (select id from public.inmueble where id_asesor = old.id);
  delete from public.inmueble_modalidad where id_inmueble in (select id from public.inmueble where id_asesor = old.id);
  delete from public.inmueble where id_asesor = old.id;
  update public.inmueble set id_propietario = null where id_propietario = old.id;
  return old;
end;
$$;

drop trigger if exists al_borrar_usuario on public.usuario;
create trigger al_borrar_usuario
  before delete on public.usuario
  for each row execute function private.borrar_o_desactivar();

drop function if exists private.desactivar_en_vez_de_borrar();

-- Ficha borrada → se borra también su cuenta de Auth (si la tenía).
create or replace function private.borrar_cuenta_del_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from auth.users where id = old.id;
  return old;
end;
$$;

drop trigger if exists al_borrar_usuario_cuenta on public.usuario;
create trigger al_borrar_usuario_cuenta
  after delete on public.usuario
  for each row execute function private.borrar_cuenta_del_usuario();

-- Cuenta borrada en Authentication → Users → se intenta borrar la ficha (con historial, se desactiva).
-- Si la ficha ya se borró (vino de arriba), no hace nada.
create or replace function private.desactivar_al_borrar_cuenta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.usuario where id = old.id;
  return old;
end;
$$;

-- "Eliminar perfil" en el panel. Devuelve 'eliminado' o 'desactivado' (si tenía historial).
create or replace function public.eliminar_usuario(p_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.es_admin() then
    raise exception 'Solo el administrador puede eliminar perfiles.';
  end if;
  if p_id = (select auth.uid()) then
    raise exception 'No puedes eliminar tu propio perfil.';
  end if;
  delete from public.usuario where id = p_id;
  return case when exists (select 1 from public.usuario where id = p_id) then 'desactivado' else 'eliminado' end;
end;
$$;

revoke all on function public.eliminar_usuario(uuid) from public, anon;
grant execute on function public.eliminar_usuario(uuid) to authenticated;
