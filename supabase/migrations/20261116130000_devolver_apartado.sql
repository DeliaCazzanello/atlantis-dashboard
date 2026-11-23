-- Si el estado comercial de una operación Apartada se cambia a mano (formulario del inmueble, Table Editor…)
-- o se quita la operación, o se desactiva el inmueble, el apartado pendiente se cancela y sale un egreso por el
-- mismo monto (la devolución),
-- como en cancelar_apartado.
-- No se dispara al concretar ni al cancelar desde Negociaciones: esas funciones cambian la negociación antes
-- que el estado, así que al llegar aquí ya no hay apartado pendiente.
-- Se puede ejecutar más de una vez. Requiere 20261113120000.
-- Copia también este archivo a atlantis-web/supabase/migrations para que ambos repos queden iguales.

create or replace function private.devolver_apartado_al_cambiar_estado()
returns trigger
language plpgsql
security definer -- el asesor no puede escribir negociaciones ni movimientos; el trigger sí
set search_path = ''
as $$
begin
  with cancelado as (
    update public.negociacion
    set estado = 'cancelada'
    where id_inmueble = old.id_inmueble and tipo_operacion = old.tipo_operacion and estado = 'apartado'
    returning id, monto_apartado
  )
  insert into public.movimiento_financiero (tipo, monto, descripcion, fecha, id_negociacion)
  select 'egreso', c.monto_apartado,
         'Devolución del apartado de ' || coalesce((select titulo from public.inmueble where id = old.id_inmueble), 'inmueble')
           || ' (cambio de estado a ' || coalesce(new.estado_comercial, 'operación quitada') || ')',
         now()::timestamp, c.id
  from cancelado c
  where coalesce(c.monto_apartado, 0) > 0;
  return coalesce(new, old);
end;
$$;

drop trigger if exists al_salir_de_apartado on public.inmueble_modalidad;
create trigger al_salir_de_apartado
  after update of estado_comercial on public.inmueble_modalidad
  for each row
  when (old.estado_comercial = 'Apartado' and new.estado_comercial is distinct from 'Apartado')
  execute function private.devolver_apartado_al_cambiar_estado();

drop trigger if exists al_quitar_operacion_apartada on public.inmueble_modalidad;
create trigger al_quitar_operacion_apartada
  after delete on public.inmueble_modalidad
  for each row
  when (old.estado_comercial = 'Apartado')
  execute function private.devolver_apartado_al_cambiar_estado();

-- Al desactivar un inmueble (desde el panel o en cadena al desactivar a su asesor) sus apartados pendientes
-- se cancelan con su devolución, y esas operaciones vuelven a Disponible para no quedar "Apartado" sin apartado.
-- Primero se cancela y después se cambia el estado: así el trigger de arriba ya no encuentra nada y no duplica.
create or replace function private.devolver_apartados_al_desactivar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  with cancelado as (
    update public.negociacion
    set estado = 'cancelada'
    where id_inmueble = new.id and estado = 'apartado'
    returning id, monto_apartado
  )
  insert into public.movimiento_financiero (tipo, monto, descripcion, fecha, id_negociacion)
  select 'egreso', c.monto_apartado, 'Devolución del apartado de ' || new.titulo || ' (inmueble desactivado)', now()::timestamp, c.id
  from cancelado c
  where coalesce(c.monto_apartado, 0) > 0;

  update public.inmueble_modalidad set estado_comercial = 'Disponible'
  where id_inmueble = new.id and estado_comercial = 'Apartado';
  return new;
end;
$$;

drop trigger if exists al_desactivar_inmueble_apartado on public.inmueble;
create trigger al_desactivar_inmueble_apartado
  after update of activo on public.inmueble
  for each row
  when (old.activo and not new.activo)
  execute function private.devolver_apartados_al_desactivar();
