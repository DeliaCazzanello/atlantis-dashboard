-- Propietarios (y clientes) registrados sin correo: basta el teléfono.
-- * usuario.correo pasa a ser opcional (si ya lo era, no cambia nada). Varias filas sin correo conviven con el índice único.
-- * registrar_cliente acepta p_correo vacío si hay un teléfono de al menos 7 dígitos. Sin correo, evita duplicados
--   comparando el teléfono (solo dígitos) con las fichas de clientes que tampoco tienen correo ni cuenta.
-- * Una ficha sin correo no se une sola a una cuenta nueva: esa unión se hace por correo CONFIRMADO (private.ficha_sin_cuenta);
--   por teléfono cualquiera podría quedarse con la ficha de otra persona.
-- Parte de la versión de 20261113120000_modulo_administrador.sql (asesor o administrador; el rol 3 no es cliente).
-- Se puede ejecutar más de una vez. Copia este archivo a supabase/migrations del otro repo.
alter table public.usuario alter column correo drop not null;

create or replace function public.registrar_cliente(p_nombre text, p_correo text, p_telefono text default null)
returns table (id uuid, nombre varchar, correo varchar, telefono varchar, ya_existia boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_correo text := lower(trim(coalesce(p_correo, '')));
  v_telefono text := nullif(trim(coalesce(p_telefono, '')), '');
  v_digitos text := regexp_replace(coalesce(p_telefono, ''), '\D', '', 'g');
  v_id uuid;
  v_rol smallint;
begin
  if not (private.es_asesor() or private.es_admin()) then
    raise exception 'Solo los asesores y el administrador pueden registrar clientes.';
  end if;
  if trim(coalesce(p_nombre, '')) = '' then
    raise exception 'Escribe el nombre del cliente.';
  end if;
  if v_correo = '' then
    if length(v_digitos) < 7 then
      raise exception 'Escribe un teléfono válido o un correo.';
    end if;
  elsif v_correo !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    raise exception 'Escribe un correo válido.';
  end if;

  if v_correo <> '' then
    select u.id, u.rol into v_id, v_rol from public.usuario u where lower(u.correo) = v_correo limit 1;
  else
    select u.id, u.rol into v_id, v_rol from public.usuario u
    where u.rol = 1 and u.correo is null and regexp_replace(coalesce(u.telefono, ''), '\D', '', 'g') = v_digitos
    limit 1;
  end if;
  if v_rol in (2, 3) then
    raise exception 'Ese correo pertenece a un asesor o administrador, no a un cliente.';
  end if;

  if v_id is null then
    insert into public.usuario (nombre, correo, telefono, rol)
    values (trim(p_nombre), nullif(v_correo, ''), v_telefono, 1)
    returning usuario.id into v_id;
    ya_existia := false;
  else
    ya_existia := true;
  end if;

  -- La cartera es del asesor; el admin ve a todos los clientes sin necesitarla.
  if private.es_asesor() then
    insert into public.asesor_cliente (id_asesor, id_cliente)
    values ((select auth.uid()), v_id)
    on conflict do nothing;
  end if;

  return query
    select u.id, u.nombre, u.correo, u.telefono, ya_existia from public.usuario u where u.id = v_id;
end;
$$;

revoke all on function public.registrar_cliente(text, text, text) from public, anon;
grant execute on function public.registrar_cliente(text, text, text) to authenticated;
