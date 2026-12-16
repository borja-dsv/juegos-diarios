// Stickers (pack animado + los que sube cada uno) y GIFs de GIPHY.
import { supabase } from './supabase.js';

// Pack: emojis animados Noto de Google (licencia CC BY 4.0). En el selector va la versión fija
// (7 KB), y en el mensaje la animada.
const NOTO = 'https://fonts.gstatic.com/s/e/notoemoji/latest/';
const CODES = ['1f602', '1f923', '1f62d', '1f60e', '1f913', '1f914', '1f644', '1f60f', '1f631', '1f92f', '1f973', '1f97a',
  '1f921', '1f480', '1f4a9', '1f525', '1f44f', '1f64f', '1f4aa', '1f389', '1f3c6', '1f947', '1f440', '1f648',
  '1f92a', '1f974', '1f62c', '1f911', '1f92e', '1f634', '2764_fe0f', '1f44d', '1f44e', '1f918', '1fae1', '1f9e0'];
export const PACK = CODES.map((c) => ({ thumb: `${NOTO}${c}/emoji.svg`, url: `${NOTO}${c}/512.webp` }));

const BUCKET = 'stickers';

export async function loadStickers() {
  const { data, error } = await supabase.from('stickers').select('id, owner, url').order('created_at', { ascending: false }).limit(300);
  if (error) throw error;
  return data;
}

// Las fotos se pasan a webp de 320 px: pesan poco y se les quitan los datos ocultos (como el lugar
// donde se hicieron). Los GIF se dejan tal cual para que sigan animados, si pesan 1 MB o menos.
async function prepare(file) {
  if (file.type === 'image/gif') {
    if (file.size > 1048576) throw new Error('Ese GIF pesa más de 1 MB. Prueba con uno más pequeño.');
    return { blob: file, ext: 'gif', type: 'image/gif' };
  }
  if (!/^image\//.test(file.type)) throw new Error('Eso no es una imagen.');
  const img = await createImageBitmap(file);
  const k = Math.min(1, 320 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  let blob = await new Promise((r) => c.toBlob(r, 'image/webp', 0.85));
  if (!blob || blob.type !== 'image/webp') blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  return { blob, ext: blob.type === 'image/webp' ? 'webp' : 'png', type: blob.type };
}

export async function uploadSticker(file, userId) {
  const { blob, ext, type } = await prepare(file);
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const up = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: type, upsert: false });
  if (up.error) throw up.error;
  const url = supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  const { data, error } = await supabase.from('stickers').insert({ url }).select('id, owner, url').single();
  if (error) { await supabase.storage.from(BUCKET).remove([path]); throw error; }
  return data;
}

export async function deleteSticker(s) {
  const path = s.url.split(`/object/public/${BUCKET}/`)[1];
  const { error } = await supabase.from('stickers').delete().eq('id', s.id);
  if (error) throw error;
  if (path) await supabase.storage.from(BUCKET).remove([path]);
}

// ── GIPHY ──
export async function loadGiphyKey() {
  const { data } = await supabase.from('app_settings').select('giphy_key').eq('id', 1).maybeSingle();
  return data?.giphy_key || null;
}
export async function setGiphyKey(key) {
  const { error } = await supabase.from('app_settings').update({ giphy_key: key || null }).eq('id', 1);
  if (error) throw error;
}

// Busca GIFs (o los populares si no escribes nada). Solo contenido apto (rating pg-13).
export async function searchGifs(key, q) {
  const base = 'https://api.giphy.com/v1/gifs/';
  const params = new URLSearchParams({ api_key: key, limit: '24', rating: 'pg-13', lang: 'es' });
  if (q.trim()) params.set('q', q.trim());
  const res = await fetch(base + (q.trim() ? 'search?' : 'trending?') + params);
  if (!res.ok) throw new Error(res.status === 401 || res.status === 403 ? 'La clave de GIPHY no funciona. Revísala en Ajustes.' : 'GIPHY no responde ahora mismo.');
  const { data } = await res.json();
  return data.map((g) => {
    const small = g.images.fixed_height_small || g.images.fixed_height;
    const big = g.images.fixed_height;
    return { id: g.id, title: g.title, thumb: small.webp || small.url, url: (big.webp || big.url).split('?')[0] };
  });
}
