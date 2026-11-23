-- Rol CEO (usuario.rol = 4) y ajustes de la matriz de permisos.
-- * El CEO puede todo lo del administrador (es_admin lo incluye) y además ve balances y reportes
--   (eso lo muestra el panel con los mismos datos que el administrador ya puede leer).
-- * Solo el CEO asigna, quita o cambia el rol de CEO. Ningún perfil de CEO se elimina ni se desactiva
--   desde el panel (la matriz solo permite eliminar administradores y asesores).
-- * El asesor ya no edita los datos de sus clientes; el administrador y el CEO sí.
-- Se puede ejecutar más de una vez. Requiere 20261113120000 y 20261113140000.
-- Copia también este archivo a atlantis-web/supabase/migrations para que ambos repos queden iguales.
-- Primer CEO: update public.usuario set rol = 4 where correo = '...';

create or replace function private.es_ceo()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.usuario where id = (select auth.uid()) and rol = 4 and activo
  );
$$;

grant execute on function private.es_ceo() to authenticated;

-- Todas las políticas y funciones del administrador valen también para el CEO.
create or replace function private.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.usuario where id = (select auth.uid()) and rol in (3, 4) and activo
  );
$$;

create or replace function public.cambiar_rol(p_id uuid, p_rol smallint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.es_admin() then
    raise exception 'Solo el administrador o el CEO pueden cambiar roles.';
  end if;
  if p_id = (select auth.uid()) then
    raise exception 'No puedes cambiar tu propio rol.';
  end if;
  if p_rol not in (1, 2, 3, 4) then
    raise exception 'Rol inválido.';
  end if;
  if not private.es_ceo() and (p_rol = 4 or exists (select 1 from public.usuario where id = p_id and rol = 4)) then
    raise exception 'Solo el CEO puede asignar o cambiar el rol de CEO.';
  end if;
  update public.usuario set rol = p_rol where id = p_id;
end;
$$;

create or replace function public.cambiar_activo_usuario(p_id uuid, p_activo boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.es_admin() then
    raise exception 'Solo el administrador o el CEO pueden desactivar usuarios.';
  end if;
  if p_id = (select auth.uid()) then
    raise exception 'No puedes desactivar tu propio perfil.';
  end if;
  if not p_activo and exists (select 1 from public.usuario where id = p_id and rol = 4) then
    raise exception 'Los perfiles de CEO no se desactivan desde el panel.';
  end if;
  update public.usuario set activo = p_activo where id = p_id;
end;
$$;

-- "Eliminar perfil" (y "Eliminar cliente"): igual que en 20261113140000, sin tocar a un CEO.
create or replace function public.eliminar_usuario(p_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.es_admin() then
    raise exception 'Solo el administrador o el CEO pueden eliminar perfiles.';
  end if;
  if p_id = (select auth.uid()) then
    raise exception 'No puedes eliminar tu propio perfil.';
  end if;
  if exists (select 1 from public.usuario where id = p_id and rol = 4) then
    raise exception 'Los perfiles de CEO no se eliminan desde el panel.';
  end if;
  delete from public.usuario where id = p_id;
  return case when exists (select 1 from public.usuario where id = p_id) then 'desactivado' else 'eliminado' end;
end;
$$;

-- El asesor solo consulta a sus clientes y los registra; editarlos queda para el administrador y el CEO.
drop policy if exists "usuario: el asesor edita a sus clientes" on public.usuario;
