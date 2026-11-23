-- Los usuarios se desactivan, no se borran, y con ellos lo que depende de ellos.
-- Borrar no sirve: negociacion y participacion_asesor apuntan al usuario (y a sus inmuebles), y perderlo
-- dejaría comisiones e historial sin su cliente o asesor. Igual que con los inmuebles (20261102120000).
-- Se puede ejecutar más de una vez. Requiere 20261101170000 y 20261102120000.
--
-- Al desactivar un usuario (update usuario set activo = false, borrar su fila o borrar su cuenta de Auth):
--   - su cuenta de Auth queda bloqueada: no puede iniciar sesión ni renovar la sesión abierta;
--   - se desactivan los inmuebles que lleva como asesor y los que tiene como propietario;
--   - sale de las carteras de clientes (asesor_cliente), como asesor y como cliente.
-- Se conservan sus negociaciones y participaciones, y sus favoritos, búsquedas y preferencias
-- (privados: nadie más los ve).
-- Reactivar (activo = true) desbloquea la cuenta; los inmuebles y las carteras no vuelven solos.

alter table public.usuario add column if not exists activo boolean not null default true;

-- ---------------------------------------------------------------------------
-- 1. Desactivar en cadena
-- ---------------------------------------------------------------------------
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
  delete from public.asesor_cliente where id_asesor = new.id or id_cliente = new.id;
  return new;
end;
$$;

drop trigger if exists al_cambiar_activo_usuario on public.usuario;
create trigger al_cambiar_activo_usuario
  after update of activo on public.usuario
  for each row
  when (old.activo is distinct from new.activo)
  execute function private.desactivar_usuario_en_cadena();

-- ---------------------------------------------------------------------------
-- 2. Borrar = desactivar
-- ---------------------------------------------------------------------------
-- Borrar la fila de public.usuario (p. ej. desde el Table Editor) la desactiva en su lugar.
-- Para borrar de verdad una ficha sin historial: alter table public.usuario disable trigger al_borrar_usuario.
create or replace function private.desactivar_en_vez_de_borrar()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.usuario set activo = false where id = old.id;
  return null; -- cancela el borrado
end;
$$;

drop trigger if exists al_borrar_usuario on public.usuario;
create trigger al_borrar_usuario
  before delete on public.usuario
  for each row execute function private.desactivar_en_vez_de_borrar();

-- Borrar la cuenta en Authentication → Users desactiva su ficha (usuario no depende de auth.users).
create or replace function private.desactivar_al_borrar_cuenta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.usuario set activo = false where id = old.id;
  return old;
end;
$$;

drop trigger if exists al_borrar_cuenta on auth.users;
create trigger al_borrar_cuenta
  after delete on auth.users
  for each row execute function private.desactivar_al_borrar_cuenta();
