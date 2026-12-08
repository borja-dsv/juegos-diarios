-- Jetish (https://jetish.com/play): 7 preguntas con un número objetivo; la puntuación es la altura del avión en metros.
-- No se deja abrir dentro de la app (frame-ancestors 'none') → se abre fuera. Más alto = mejor. Entra en T2.
insert into public.games (id, name, url, emoji, category, open_mode, better, max_value, tier, sort, image_url)
values ('jetish', 'Jetish', 'https://jetish.com/play', '✈️', 'Números', 'external', 'high', null, 2,
        (select coalesce(max(sort), 0) + 1 from public.games), 'https://jetish.com/icons/apple-touch-icon.png')
on conflict (id) do nothing;
