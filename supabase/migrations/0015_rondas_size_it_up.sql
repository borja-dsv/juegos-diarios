-- Size it up: guardar la puntuación de cada una de las 5 rondas (r1..r5), sacada del texto de Compartir ya guardado.
update public.results r set details = x.d
from (
  select id, jsonb_object_agg('r' || ord, (m[1])::int) as d
  from public.results, regexp_matches(raw, '[🟥⬜🟩🟨🟧]+\s+(\d+)', 'g') with ordinality as t(m, ord)
  where game_id = 'size-it-up' and raw is not null
  group by id
  having count(*) = 5
) x
where r.id = x.id;
