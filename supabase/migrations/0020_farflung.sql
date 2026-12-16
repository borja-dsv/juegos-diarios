-- Farflung (añadido desde la app): más km = mejor (las respuestas raras te llevan más lejos).
-- No se deja abrir dentro de la app (X-Frame-Options DENY). Imagen = su icono oficial.
update public.games set better = 'high', category = 'Geografía', url = 'https://farflung.game/',
  image_url = 'https://farflung.game/apple-touch-icon.png', emoji = '🧳'
where id = 'farflung';
