-- Ranking de hoy de un juego visible ANTES de jugar: nombres y puestos sí, puntuación no
-- (se ve al registrar la tuya). Así se ve la competición sin dar la cifra que hay que batir.
create or replace function public.game_day_board(p_game text)
returns table (id bigint, user_id uuid, username text, pos int, display text, source text, corrected boolean, details jsonb)
language sql stable security definer set search_path = public as $$
  with r as (
    select res.*, g.better from results res join games g on g.id = res.game_id
    where public.is_approved() and res.game_id = p_game and res.day = public.madrid_today()
  ),
  ranked as (
    select r.*, case when not r.failed and r.value is not null then
             rank() over (partition by (not r.failed and r.value is not null)
                          order by case when r.better = 'low' then r.value end asc,
                                   case when r.better = 'high' then r.value end desc)::int
           end as p
    from r
  ),
  me as (select public.played(p_game, public.madrid_today()) or public.is_admin() as can_see)
  select k.id, k.user_id, pr.username, k.p,
         case when (select can_see from me) or k.user_id = auth.uid() then k.display end,
         k.source, k.corrected_by is not null,
         case when (select can_see from me) or k.user_id = auth.uid() then k.details end
  from ranked k join profiles pr on pr.id = k.user_id
  order by k.p nulls last, pr.username
$$;
revoke all on function public.game_day_board(text) from public, anon;
grant execute on function public.game_day_board(text) to authenticated;
