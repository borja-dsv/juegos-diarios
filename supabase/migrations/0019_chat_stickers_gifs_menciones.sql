-- Chat: stickers, GIFs y menciones con @.

-- ───────────── Mensajes con imagen ─────────────
-- media = enlace a la imagen (sticker o GIF). Solo de sitios conocidos: así nadie puede
-- meter una imagen de un servidor suyo para saber quién abre el chat (y desde qué IP).
alter table public.messages add column media text
  check (media is null or (char_length(media) <= 500 and media ~ ('^(https://swwmqdmbhogsccicxfki\.supabase\.co/storage/v1/object/public/stickers/'
                                                                    '|https://media[0-9]?\.giphy\.com/'
                                                                    '|https://i\.giphy\.com/'
                                                                    '|https://fonts\.gstatic\.com/s/e/notoemoji/)')));
-- Un sticker o GIF puede ir sin texto.
alter table public.messages drop constraint messages_body_check;
alter table public.messages add constraint messages_body_check
  check (char_length(body) <= 500 and (char_length(body) >= 1 or media is not null));

-- ───────────── Menciones ─────────────
alter table public.messages add column mentions uuid[] not null default '{}';

-- Se calculan en el servidor a partir del texto (@nombre), solo en el chat general.
create or replace function public.messages_mentions() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'user' and new.channel = 'general' and new.body like '%@%' then
    select coalesce(array_agg(distinct p.id), '{}') into new.mentions
    from regexp_matches(new.body, '@([A-Za-z0-9_.áéíóúñÁÉÍÓÚÑ-]{2,20})', 'g') m
    join profiles p on lower(p.username) = lower(rtrim(m[1], '.-')) and p.status = 'approved'
    where p.id <> new.user_id;
  else
    new.mentions := '{}';
  end if;
  return new;
end $$;
create trigger messages_mentions before insert on public.messages
  for each row execute function public.messages_mentions();

-- Hasta cuándo ha leído cada uno el chat general.
alter table public.profiles add column chat_read_at timestamptz not null default now();

create or replace function public.mark_chat_read() returns void
language sql security definer set search_path = public as $$
  update profiles set chat_read_at = now() where id = auth.uid()
$$;

-- Avisos para la pestaña Chat: menciones sin leer y mensajes nuevos de otros.
create or replace function public.chat_unread() returns table (mentions int, messages int)
language sql stable security definer set search_path = public as $$
  select count(*) filter (where auth.uid() = any(m.mentions))::int,
         count(*)::int
  from messages m
  where public.is_approved() and m.channel = 'general' and m.kind = 'user'
    and m.user_id <> auth.uid()
    and m.created_at > (select chat_read_at from profiles where id = auth.uid())
$$;
grant execute on function public.mark_chat_read(), public.chat_unread() to authenticated;

-- ───────────── Stickers subidos ─────────────
create table public.stickers (
  id         bigint generated always as identity primary key,
  owner      uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  url        text not null check (url ~ '^https://swwmqdmbhogsccicxfki\.supabase\.co/storage/v1/object/public/stickers/'),
  created_at timestamptz not null default now()
);
alter table public.stickers enable row level security;
create policy "ver stickers" on public.stickers for select to authenticated using (public.is_approved());
create policy "subir stickers" on public.stickers for insert to authenticated
  with check (public.is_approved() and owner = auth.uid()
              and (select count(*) from public.stickers s where s.owner = auth.uid()) < 60);
create policy "borrar stickers" on public.stickers for delete to authenticated
  using (owner = auth.uid() or public.is_admin());
grant select, insert, delete on public.stickers to authenticated;
revoke all on public.stickers from anon;

-- Carpeta de archivos: pública para poder verlos, máx. 1 MB, solo imágenes.
-- Cada uno sube solo a su carpeta (su id) y borra lo suyo; los admins pueden borrar cualquiera.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('stickers', 'stickers', true, 1048576, array['image/webp', 'image/png', 'image/jpeg', 'image/gif'])
on conflict (id) do nothing;

create policy "stickers: subir a mi carpeta" on storage.objects for insert to authenticated
  with check (bucket_id = 'stickers' and public.is_approved() and (storage.foldername(name))[1] = auth.uid()::text);
create policy "stickers: borrar" on storage.objects for delete to authenticated
  using (bucket_id = 'stickers' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- ───────────── GIFs ─────────────
-- Clave de GIPHY: la pone un admin en Ajustes. No va en el código (el repositorio es público).
alter table public.app_settings add column giphy_key text check (giphy_key is null or giphy_key ~ '^[A-Za-z0-9]{10,64}$');
