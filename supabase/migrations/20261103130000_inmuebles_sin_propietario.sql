-- atlantis-web registra inmuebles sin propietario ni estatus legal (los completa el panel del asesor).
-- Se puede ejecutar más de una vez.

alter table public.inmueble alter column id_propietario drop not null;
alter table public.inmueble alter column estatus_legal drop not null;
