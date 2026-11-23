-- Módulo de administrador (rol 3): ve y gestiona todo, registra negociaciones y movimientos financieros.
-- Se puede ejecutar más de una vez. Requiere todas las migraciones anteriores (incluida 20261103120000).
-- Copia también este archivo a atlantis-web/supabase/migrations para que ambos repos queden iguales.
-- Roles en public.usuario.rol: 1 = cliente, 2 = asesor, 3 = administrador.
--
-- Negociaciones:
--   - estado 'apartado': el inmueble pasa a Apartado y entra un ingreso por el monto del apartado. Sin comisiones.
--   - estado 'cerrada': el inmueble pasa a Vendido o Alquilado; entra un ingreso por la parte de la comisión
--     que va para Atlantis y sale un egreso por lo que se paga a sus asesores.
--   - un apartado se concreta (pasa a 'cerrada', el dinero del apartado queda como movimiento aparte)
--     o se cancela (pasa a 'cancelada', sale un egreso por el mismo monto: la devolución).
--   - solo se negocia una operación Disponible; un inmueble apartado o vendido no se negocia más.
--     Al terminar un alquiler (terminar_alquiler) la operación vuelve a Disponible.
-- El reparto lo calcula el panel (splitCommission en src/lib.js) y llega ya calculado; solo el
-- administrador puede registrar. shortcut: la base no recalcula los montos, si algún día registra
-- otro rol o un sistema externo, mover el cálculo aquí.

-- ---------------------------------------------------------------------------
-- 1. Rol administrador
-- ---------------------------------------------------------------------------
create or replace function private.es_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.usuario where id = (select auth.uid()) and rol = 3 and activo
  );
$$;

grant execute on function private.es_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Columnas y reglas de las tablas financieras
-- ---------------------------------------------------------------------------
-- Las negociaciones que ya existían quedan cerradas.
alter table public.negociacion add column if not exists estado varchar not null default 'cerrada';
-- Venta: porcentaje del precio final (5 por defecto). Alquiler: cánones del canon final (2 por defecto).
alter table public.negociacion add column if not exists tasa_comision numeric;
alter table public.negociacion add column if not exists monto_apartado numeric;

-- NOT VALID: no revisa las filas viejas (podrían tener otros textos), sí las nuevas.
alter table public.negociacion drop constraint if exists negociacion_estado_check;
alter table public.negociacion
  add constraint negociacion_estado_check check (estado in ('apartado', 'cerrada', 'cancelada')) not valid;
alter table public.negociacion drop constraint if exists negociacion_tipo_operacion_check;
alter table public.negociacion
  add constraint negociacion_tipo_operacion_check check (tipo_operacion in ('venta', 'alquiler')) not valid;

-- id_asesor tenía por defecto un uuid aleatorio: un asesor externo (sin cuenta) quedaba con un id inventado.
alter table public.participacion_asesor alter column id_asesor drop default;
alter table public.participacion_asesor drop constraint if exists participacion_asesor_id_asesor_fkey;
alter table public.participacion_asesor
  add constraint participacion_asesor_id_asesor_fkey
  foreign key (id_asesor) references public.usuario (id) on update cascade not valid;
-- Cada participación es de un asesor de Atlantis (id_asesor) o de uno de la otra inmobiliaria (asesor_externo).
alter table public.participacion_asesor drop constraint if exists participacion_asesor_quien_check;
alter table public.participacion_asesor
  add constraint participacion_asesor_quien_check
  check ((id_asesor is null) <> (nullif(trim(asesor_externo), '') is null)) not valid;
alter table public.participacion_asesor drop constraint if exists participacion_asesor_rol_check;
alter table public.participacion_asesor
  add constraint participacion_asesor_rol_check check (rol in ('captador', 'cerrador', 'externo')) not valid;

alter table public.movimiento_financiero drop constraint if exists movimiento_financiero_tipo_check;
alter table public.movimiento_financiero
  add constraint movimiento_financiero_tipo_check check (tipo in ('ingreso', 'egreso')) not valid;
alter table public.movimiento_financiero drop constraint if exists movimiento_financiero_monto_check;
alter table public.movimiento_financiero
  add constraint movimiento_financiero_monto_check check (monto > 0) not valid;

create index if not exists movimiento_financiero_fecha_idx on public.movimiento_financiero (fecha desc);
create index if not exists negociacion_fecha_idx on public.negociacion (fecha_operacion desc);

-- ---------------------------------------------------------------------------
-- 3. Lo que ve y edita el administrador
-- ---------------------------------------------------------------------------
drop policy if exists "usuario: el admin ve a todos" on public.usuario;
create policy "usuario: el admin ve a todos"
  on public.usuario for select
  to authenticated
  using ((select private.es_admin()));

-- Corrige nombre y teléfono de los clientes (los permisos de columna ya impiden tocar rol y correo).
drop policy if exists "usuario: el admin edita a los clientes" on public.usuario;
create policy "usuario: el admin edita a los clientes"
  on public.usuario for update
  to authenticated
  using (rol = 1 and (select private.es_admin()))
  with check (rol = 1);

drop policy if exists "inmueble: el admin ve todos" on public.inmueble;
create policy "inmueble: el admin ve todos"
  on public.inmueble for select
  to authenticated
  using ((select private.es_admin()));

-- Registra a nombre del asesor captador (inmueble.id_asesor), nunca a su propio nombre.
drop policy if exists "inmueble: el admin registra" on public.inmueble;
create policy "inmueble: el admin registra"
  on public.inmueble for insert
  to authenticated
  with check ((select private.es_admin()) and id_asesor <> (select auth.uid()));

drop policy if exists "inmueble: el admin edita" on public.inmueble;
create policy "inmueble: el admin edita"
  on public.inmueble for update
  to authenticated
  using ((select private.es_admin()))
  with check (id_asesor <> (select auth.uid()));

drop policy if exists "modalidad: el admin pone precios" on public.inmueble_modalidad;
create policy "modalidad: el admin pone precios"
  on public.inmueble_modalidad for insert
  to authenticated
  with check ((select private.es_admin()));

drop policy if exists "modalidad: el admin cambia precios" on public.inmueble_modalidad;
create policy "modalidad: el admin cambia precios"
  on public.inmueble_modalidad for update
  to authenticated
  using ((select private.es_admin()))
  with check ((select private.es_admin()));

drop policy if exists "modalidad: el admin quita precios" on public.inmueble_modalidad;
create policy "modalidad: el admin quita precios"
  on public.inmueble_modalidad for delete
  to authenticated
  using ((select private.es_admin()));

drop policy if exists "negociacion: el admin ve todas" on public.negociacion;
create policy "negociacion: el admin ve todas"
  on public.negociacion for select
  to authenticated
  using ((select private.es_admin()));

drop policy if exists "participacion: el admin ve todas" on public.participacion_asesor;
create policy "participacion: el admin ve todas"
  on public.participacion_asesor for select
  to authenticated
  using ((select private.es_admin()));

drop policy if exists "movimiento: el admin ve todos" on public.movimiento_financiero;
create policy "movimiento: el admin ve todos"
  on public.movimiento_financiero for select
  to authenticated
  using ((select private.es_admin()));

-- Movimientos sueltos (servicios, insumos…). Los de una negociación los crea registrar_negociacion.
drop policy if exists "movimiento: el admin registra" on public.movimiento_financiero;
create policy "movimiento: el admin registra"
  on public.movimiento_financiero for insert
  to authenticated
  with check ((select private.es_admin()) and id_negociacion is null);

-- Fotos: el admin sube a la carpeta del asesor captador.
drop policy if exists "fotos: el admin sube" on storage.objects;
create policy "fotos: el admin sube"
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'inmuebles' and (select private.es_admin()));

drop policy if exists "fotos: el admin borra" on storage.objects;
create policy "fotos: el admin borra"
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'inmuebles' and (select private.es_admin()));

-- ---------------------------------------------------------------------------
-- 4. Clientes: el admin también registra y busca (reemplaza las de 20261101170000)
-- ---------------------------------------------------------------------------
create or replace function public.registrar_cliente(p_nombre text, p_correo text, p_telefono text default null)
returns table (id uuid, nombre varchar, correo varchar, telefono varchar, ya_existia boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_correo text := lower(trim(coalesce(p_correo, '')));
  v_id uuid;
  v_rol smallint;
begin
  if not (private.es_asesor() or private.es_admin()) then
    raise exception 'Solo los asesores y el administrador pueden registrar clientes.';
  end if;
  if trim(coalesce(p_nombre, '')) = '' then
    raise exception 'Escribe el nombre del cliente.';
  end if;
  if v_correo !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' then
    raise exception 'Escribe un correo válido.';
  end if;

  select u.id, u.rol into v_id, v_rol from public.usuario u where lower(u.correo) = v_correo limit 1;
  if v_rol in (2, 3) then
    raise exception 'Ese correo pertenece a un asesor o administrador, no a un cliente.';
  end if;

  if v_id is null then
    insert into public.usuario (nombre, correo, telefono, rol)
    values (trim(p_nombre), v_correo, nullif(trim(coalesce(p_telefono, '')), ''), 1)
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

create or replace function public.buscar_clientes(p_texto text)
returns table (id uuid, nombre varchar, correo varchar, telefono varchar)
language sql
stable
security definer
set search_path = ''
as $$
  with q as (
    select replace(replace(replace(trim(coalesce(p_texto, '')), '\', '\\'), '%', '\%'), '_', '\_') as t
  )
  select u.id, u.nombre, u.correo, u.telefono
  from public.usuario u, q
  where (private.es_asesor() or private.es_admin())
    and u.rol = 1
    and u.activo
    and length(q.t) >= 2
    and (u.nombre ilike '%' || q.t || '%' or u.correo ilike '%' || q.t || '%')
  order by u.nombre
  limit 8;
$$;

-- ---------------------------------------------------------------------------
-- 5. Usuarios: cambiar rol y desactivar (rol y activo no se pueden editar desde la API)
-- ---------------------------------------------------------------------------
create or replace function public.cambiar_rol(p_id uuid, p_rol smallint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.es_admin() then
    raise exception 'Solo el administrador puede cambiar roles.';
  end if;
  if p_id = (select auth.uid()) then
    raise exception 'No puedes cambiar tu propio rol.';
  end if;
  if p_rol not in (1, 2, 3) then
    raise exception 'Rol inválido.';
  end if;
  update public.usuario set rol = p_rol where id = p_id;
end;
$$;

-- Desactivar dispara la cadena de 20261103120000 (bloquea la cuenta, desactiva sus inmuebles…).
create or replace function public.cambiar_activo_usuario(p_id uuid, p_activo boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.es_admin() then
    raise exception 'Solo el administrador puede desactivar usuarios.';
  end if;
  if p_id = (select auth.uid()) then
    raise exception 'No puedes desactivar tu propio perfil.';
  end if;
  update public.usuario set activo = p_activo where id = p_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. Registrar negociaciones
-- ---------------------------------------------------------------------------
-- p: { id?, id_inmueble, id_cliente, tipo_operacion, estado, precio_final, fecha_operacion?,
--      inmobiliaria_adicional?, tasa_comision, porcentaje_comision_empresa, porcentaje_comision_asesores,
--      monto_comision_empresa, monto_apartado?,
--      participaciones: [{ id_asesor? | asesor_externo?, rol, monto_comision, porcentaje_comision }] }
-- Con id, concreta ese apartado (lo pasa a 'cerrada'). Devuelve el id de la negociación.
create or replace function public.registrar_negociacion(p jsonb)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id bigint := (p ->> 'id')::bigint;
  v_estado text := p ->> 'estado';
  v_op text := p ->> 'tipo_operacion';
  v_inmueble bigint := (p ->> 'id_inmueble')::bigint;
  v_otra text := nullif(trim(coalesce(p ->> 'inmobiliaria_adicional', '')), '');
  v_fecha timestamp := coalesce((p ->> 'fecha_operacion')::timestamp, now()::timestamp);
  v_parts jsonb := coalesce(p -> 'participaciones', '[]'::jsonb);
  v_empresa numeric := coalesce((p ->> 'monto_comision_empresa')::numeric, 0);
  v_apartado numeric := (p ->> 'monto_apartado')::numeric;
  v_titulo text;
  v_asesores numeric;
  v_etiqueta text := case p ->> 'tipo_operacion' when 'alquiler' then 'alquiler' else 'venta' end;
begin
  if not private.es_admin() then
    raise exception 'Solo el administrador registra negociaciones.';
  end if;
  if v_estado not in ('apartado', 'cerrada') then
    raise exception 'Elige si es un apartado o una negociación cerrada.';
  end if;
  if v_op not in ('venta', 'alquiler') then
    raise exception 'Elige venta o alquiler.';
  end if;
  if coalesce((p ->> 'precio_final')::numeric, 0) <= 0 then
    raise exception 'Escribe el precio final.';
  end if;

  select i.titulo into v_titulo from public.inmueble i where i.id = v_inmueble;
  if v_titulo is null then
    raise exception 'El inmueble no existe.';
  end if;
  if not exists (select 1 from public.inmueble_modalidad m where m.id_inmueble = v_inmueble and m.tipo_operacion = v_op) then
    raise exception 'Ese inmueble no está publicado en %.', v_op;
  end if;
  -- Un apartado pendiente se concreta o se cancela antes de registrar otra negociación.
  if v_id is null and exists (
    select 1 from public.inmueble_modalidad m
    where m.id_inmueble = v_inmueble and m.estado_comercial in ('Apartado', 'Vendido')
  ) then
    raise exception 'Ese inmueble ya está apartado o vendido.';
  end if;
  if v_id is null and not exists (
    select 1 from public.inmueble_modalidad m
    where m.id_inmueble = v_inmueble and m.tipo_operacion = v_op and m.estado_comercial = 'Disponible'
  ) then
    raise exception 'Ese inmueble no está disponible para %.', v_op;
  end if;
  if not exists (select 1 from public.usuario u where u.id = (p ->> 'id_cliente')::uuid and u.rol = 1) then
    raise exception 'Elige el cliente.';
  end if;

  -- Asesores: uno o más de Atlantis con un solo captador; externos solo con otra inmobiliaria.
  if (select count(*) from jsonb_array_elements(v_parts) x where x ->> 'rol' = 'captador' and x ->> 'id_asesor' is not null) <> 1 then
    raise exception 'Elige un asesor captador de Atlantis.';
  end if;
  if exists (select 1 from jsonb_array_elements(v_parts) x where x ->> 'id_asesor' is null)
     and v_otra is null then
    raise exception 'Solo hay asesores externos cuando se trabaja con otra inmobiliaria.';
  end if;
  if exists (
    select 1 from jsonb_array_elements(v_parts) x
    where x ->> 'id_asesor' is not null
      and not exists (select 1 from public.usuario u where u.id = (x ->> 'id_asesor')::uuid and u.rol = 2 and u.activo)
  ) then
    raise exception 'Uno de los asesores ya no está activo.';
  end if;

  if v_estado = 'apartado' and coalesce(v_apartado, 0) <= 0 then
    raise exception 'Escribe el monto del apartado.';
  end if;

  if v_id is null then
    insert into public.negociacion (
      id_inmueble, id_cliente, tipo_operacion, estado, precio_final, fecha_operacion, inmobiliaria_adicional,
      tasa_comision, porcentaje_comision_empresa, porcentaje_comision_asesores, monto_comision_empresa, monto_apartado
    ) values (
      v_inmueble, (p ->> 'id_cliente')::uuid, v_op, v_estado, (p ->> 'precio_final')::numeric, v_fecha, v_otra,
      (p ->> 'tasa_comision')::numeric, coalesce((p ->> 'porcentaje_comision_empresa')::numeric, 0),
      coalesce((p ->> 'porcentaje_comision_asesores')::numeric, 0), v_empresa, v_apartado
    )
    returning id into v_id;
  else
    if v_estado <> 'cerrada' then
      raise exception 'Un apartado solo se puede concretar como negociación cerrada.';
    end if;
    update public.negociacion set
      id_cliente = (p ->> 'id_cliente')::uuid, tipo_operacion = v_op, estado = 'cerrada',
      precio_final = (p ->> 'precio_final')::numeric, fecha_operacion = v_fecha, inmobiliaria_adicional = v_otra,
      tasa_comision = (p ->> 'tasa_comision')::numeric,
      porcentaje_comision_empresa = coalesce((p ->> 'porcentaje_comision_empresa')::numeric, 0),
      porcentaje_comision_asesores = coalesce((p ->> 'porcentaje_comision_asesores')::numeric, 0),
      monto_comision_empresa = v_empresa
    where id = v_id and estado = 'apartado' and id_inmueble = v_inmueble;
    if not found then
      raise exception 'Ese apartado ya no está pendiente.';
    end if;
    delete from public.participacion_asesor where id_negociacion = v_id;
  end if;

  insert into public.participacion_asesor (id_negociacion, id_asesor, asesor_externo, rol, monto_comision, porcentaje_comision)
  select v_id,
         (x ->> 'id_asesor')::uuid,
         nullif(trim(coalesce(x ->> 'asesor_externo', '')), ''),
         x ->> 'rol',
         case when v_estado = 'cerrada' then coalesce((x ->> 'monto_comision')::numeric, 0) else 0 end,
         case when v_estado = 'cerrada' then coalesce((x ->> 'porcentaje_comision')::numeric, 0) else 0 end
  from jsonb_array_elements(v_parts) x;

  if v_estado = 'apartado' then
    insert into public.movimiento_financiero (tipo, monto, descripcion, fecha, id_negociacion)
    values ('ingreso', v_apartado, 'Apartado de ' || v_titulo, v_fecha, v_id);
  else
    select coalesce(sum(monto_comision), 0) into v_asesores
    from public.participacion_asesor where id_negociacion = v_id and id_asesor is not null;
    if v_empresa + v_asesores <= 0 then
      raise exception 'La comisión debe ser mayor que 0.';
    end if;
    insert into public.movimiento_financiero (tipo, monto, descripcion, fecha, id_negociacion)
    values ('ingreso', v_empresa + v_asesores, 'Comisión por ' || v_etiqueta || ' de ' || v_titulo, v_fecha, v_id);
    if v_asesores > 0 then
      insert into public.movimiento_financiero (tipo, monto, descripcion, fecha, id_negociacion)
      values ('egreso', v_asesores, 'Pago de comisiones a asesores por ' || v_titulo, v_fecha, v_id);
    end if;
  end if;

  update public.inmueble_modalidad
  set estado_comercial = case
    when v_estado = 'apartado' then 'Apartado'
    when v_op = 'venta' then 'Vendido'
    else 'Alquilado'
  end
  where id_inmueble = v_inmueble and tipo_operacion = v_op;

  return v_id;
end;
$$;

-- Cancela un apartado: el inmueble vuelve a Disponible y sale un egreso por el mismo monto (la devolución).
create or replace function public.cancelar_apartado(p_id bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  n public.negociacion;
  v_titulo text;
begin
  if not private.es_admin() then
    raise exception 'Solo el administrador cancela apartados.';
  end if;
  update public.negociacion set estado = 'cancelada'
  where id = p_id and estado = 'apartado'
  returning * into n;
  if n.id is null then
    raise exception 'Ese apartado ya no está pendiente.';
  end if;

  select titulo into v_titulo from public.inmueble where id = n.id_inmueble;
  insert into public.movimiento_financiero (tipo, monto, descripcion, fecha, id_negociacion)
  values ('egreso', n.monto_apartado, 'Devolución del apartado de ' || coalesce(v_titulo, 'inmueble'), now()::timestamp, n.id);
  update public.inmueble_modalidad set estado_comercial = 'Disponible'
  where id_inmueble = n.id_inmueble and tipo_operacion = n.tipo_operacion;
end;
$$;

-- Termina el alquiler: la operación vuelve a Disponible y el inmueble regresa al catálogo en alquiler.
-- La negociación cerrada queda como historial; no mueve dinero.
create or replace function public.terminar_alquiler(p_id_inmueble bigint)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.es_admin() then
    raise exception 'Solo el administrador termina alquileres.';
  end if;
  update public.inmueble_modalidad set estado_comercial = 'Disponible'
  where id_inmueble = p_id_inmueble and tipo_operacion = 'alquiler' and estado_comercial = 'Alquilado';
  if not found then
    raise exception 'Ese inmueble no está alquilado.';
  end if;
end;
$$;

revoke all on function public.terminar_alquiler(bigint) from public, anon;
grant execute on function public.terminar_alquiler(bigint) to authenticated;
revoke all on function public.cambiar_rol(uuid, smallint) from public, anon;
revoke all on function public.cambiar_activo_usuario(uuid, boolean) from public, anon;
revoke all on function public.registrar_negociacion(jsonb) from public, anon;
revoke all on function public.cancelar_apartado(bigint) from public, anon;
grant execute on function public.cambiar_rol(uuid, smallint) to authenticated;
grant execute on function public.cambiar_activo_usuario(uuid, boolean) to authenticated;
grant execute on function public.registrar_negociacion(jsonb) to authenticated;
grant execute on function public.cancelar_apartado(bigint) to authenticated;
