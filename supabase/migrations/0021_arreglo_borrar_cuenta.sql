-- Arreglo: al eliminar una cuenta se borran sus resultados y, por cada uno, se intentaba anunciar
-- «X ha anulado el resultado de …» con el perfil ya borrado → nombre vacío → mensaje vacío → error,
-- y no se podía eliminar la cuenta. Ahora, si el jugador ya no existe, no se anuncia nada
-- (la eliminación de la cuenta ya se anuncia aparte en el chat del grupo).
create or replace function public.results_correction_announce() returns trigger
language plpgsql security definer set search_path = public as $$
declare admin_name text; player text;
begin
  select username into admin_name from profiles where id = auth.uid();
  select username into player from profiles where id = coalesce(new.user_id, old.user_id);
  if player is null then
    return coalesce(new, old);
  end if;
  if tg_op = 'UPDATE' then
    if new.display is distinct from old.display or new.failed is distinct from old.failed then
      insert into messages (channel, day, user_id, kind, body)
      values (new.game_id, new.day, auth.uid(), 'system',
              coalesce(admin_name, 'Un admin') || ' ha corregido el resultado de ' || player || ': ' || old.display || ' → ' || new.display);
    end if;
    return new;
  else
    insert into messages (channel, day, user_id, kind, body)
    values (old.game_id, old.day, auth.uid(), 'system',
            coalesce(admin_name, 'Un admin') || ' ha anulado el resultado de ' || player || ' (' || old.display || ')');
    return old;
  end if;
end $$;
