-- Recomendación por comportamiento de otros clientes (filtrado colaborativo basado en ítems).
-- "Los clientes que guardaron este inmueble también guardaron…"
--
-- Para cada par de inmuebles (i, j) cuenta los clientes que guardaron los dos (public.favorito) y lo normaliza con la
-- similitud del coseno:  similitud(i, j) = clientes_en_comun(i, j) / raiz(guardados(i) * guardados(j))
-- Normalizar evita que un inmueble muy guardado aparezca en todas las recomendaciones solo por ser popular.
-- p_ids son los inmuebles de partida: uno (el que se está viendo) o todos los que el cliente tiene guardados; con varios,
-- el puntaje de cada candidato es la suma de sus similitudes con cada uno. Los de partida nunca se devuelven.
--
-- Privacidad: favorito solo deja ver al cliente los suyos, por eso esta función es security definer, pero solo devuelve
-- ids y puntajes agregados (nunca quién guardó qué) y descarta candidatos con menos de p_min_clientes clientes en común,
-- para que una recomendación no delate lo que guardó un único cliente. Con pocos datos (p. ej. pruebas) bájalo a 1.
-- Solo devuelve inmuebles activos. Se puede ejecutar más de una vez.
create or replace function public.inmuebles_similares(p_ids bigint[], p_limite int default 8, p_min_clientes int default 2)
returns table (id_inmueble bigint, puntaje double precision)
language sql
stable
security definer
set search_path = public
as $$
  with guardados as (
    select f.id_inmueble, count(*)::double precision as total
    from public.favorito f
    group by f.id_inmueble
  ),
  coincidencias as (
    select f2.id_inmueble as origen, f1.id_inmueble as destino, f1.id_cliente
    from public.favorito f1
    join public.favorito f2 on f2.id_cliente = f1.id_cliente and f2.id_inmueble <> f1.id_inmueble
    where f2.id_inmueble = any(p_ids)
      and not (f1.id_inmueble = any(p_ids))
  ),
  pares as (
    select c.origen, c.destino, count(*) as en_comun
    from coincidencias c
    group by c.origen, c.destino
  ),
  clientes as (
    select c.destino, count(distinct c.id_cliente) as total
    from coincidencias c
    group by c.destino
  )
  select p.destino, sum(p.en_comun / sqrt(go.total * gd.total)) as puntaje
  from pares p
  join guardados go on go.id_inmueble = p.origen
  join guardados gd on gd.id_inmueble = p.destino
  join clientes cl on cl.destino = p.destino and cl.total >= p_min_clientes
  join public.inmueble i on i.id = p.destino and i.activo
  group by p.destino
  order by puntaje desc, p.destino
  limit least(coalesce(p_limite, 8), 24);
$$;

grant execute on function public.inmuebles_similares(bigint[], int, int) to anon, authenticated;
