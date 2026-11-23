-- Quien crea su cuenta desde el dashboard ("Crear cuenta" en el login) queda como asesor (rol 2) al instante,
-- sin aprobación (decisión del negocio). Quien se registra en atlantis-web sigue entrando como cliente.
-- El dashboard lo marca con raw_user_meta_data.origen = 'dashboard'.
-- Riesgo aceptado: ese dato lo escribe el navegador, así que cualquiera que conozca la API también puede
-- registrarse como asesor; es lo mismo que ya permite el formulario abierto del dashboard.
-- Reemplaza la función de 20261101170000 (mismo comportamiento para clientes y fichas sin cuenta).
-- Se puede ejecutar más de una vez.
-- Copia también este archivo a atlantis-web/supabase/migrations para que ambos repos queden iguales.

create or replace function private.crear_usuario_cliente()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  pendiente uuid := private.ficha_sin_cuenta(new.email);
  v_rol smallint := case when new.raw_user_meta_data ->> 'origen' = 'dashboard' then 2 else 1 end;
begin
  if pendiente is not null then
    if new.email_confirmed_at is null then
      return new; -- espera la confirmación; el trigger al_confirmar_correo vuelve a llamar aquí
    end if;
    -- El nombre y teléfono que escribió la persona al registrarse mandan sobre los del asesor.
    -- Una ficha de cliente que se registra en el dashboard pasa a ser asesor.
    update public.usuario
    set id = new.id,
        nombre = coalesce(nullif(trim(new.raw_user_meta_data ->> 'nombre'), ''), nombre),
        telefono = coalesce(nullif(trim(new.raw_user_meta_data ->> 'telefono'), ''), telefono),
        rol = greatest(rol, v_rol)
    where id = pendiente;
    return new;
  end if;

  insert into public.usuario (id, nombre, correo, telefono, whatsapp, rol)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'nombre'), ''), new.email),
    new.email,
    nullif(trim(new.raw_user_meta_data ->> 'telefono'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'whatsapp'), ''),
    v_rol
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
