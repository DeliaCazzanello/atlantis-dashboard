-- Precios con centavos (350,50): el precio de cada modalidad y el precio final de una negociación.
-- Los valores enteros que ya existen se conservan tal cual (si la columna ya es numérica, no cambia nada).
alter table public.inmueble_modalidad
  alter column precio type numeric(14, 2);
alter table public.negociacion
  alter column precio_final type numeric(14, 2);
