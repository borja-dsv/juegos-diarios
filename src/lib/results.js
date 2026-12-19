import { supabase } from './supabase.js';
import { madridToday } from './day.js';

// Mis resultados de hoy, como { game_id: resultado }.
export async function loadMyToday(userId) {
  const { data, error } = await supabase.from('results').select('*')
    .eq('user_id', userId).eq('day', madridToday());
  if (error) throw error;
  return Object.fromEntries(data.map((r) => [r.game_id, r]));
}

// Resultados de hoy de un juego, con el nombre de cada jugador.
// Las reglas de la base de datos solo los dejan ver si ya has registrado el tuyo.
export async function loadGameDay(gameId, day = madridToday()) {
  const { data, error } = await supabase.from('results')
    .select('id, user_id, value, failed, display, source, created_at, profiles!results_user_id_fkey(username)')
    .eq('game_id', gameId).eq('day', day);
  if (error) throw error;
  return data;
}

export async function saveResult(r) {
  const { data, error } = await supabase.from('results').insert(r).select().single();
  if (error) throw error;
  return data;
}

// Ordena y pone puesto (los empates comparten puesto).
// Primero los que tienen número (según si gana el más bajo o el más alto),
// después los fallos y al final los "hecho, sin resultado".
export function rank(rows, better) {
  const group = (r) => (r.failed ? 1 : r.value == null ? 2 : 0);
  const sorted = [...rows].sort((a, b) =>
    group(a) - group(b) || (group(a) === 0 ? (better === 'low' ? a.value - b.value : b.value - a.value) : 0));
  let pos = 0;
  return sorted.map((r, i) => {
    const prev = sorted[i - 1];
    const tie = prev && group(prev) === group(r) && (group(r) !== 0 || prev.value === r.value);
    if (!tie) pos = i + 1;
    return { ...r, pos: group(r) === 0 ? pos : null };
  });
}

// Recuerda qué juego abriste y cuándo, para pedirte el resultado al volver.
const KEY = 'jd.playing';
export function markPlaying(gameId) {
  try { localStorage.setItem(KEY, JSON.stringify({ gameId, t: Date.now(), day: madridToday() })); } catch {}
}
export function getPlaying() {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (p && p.day === madridToday() && Date.now() - p.t < 6 * 3600e3) return p;
  } catch {}
  return null;
}
export function clearPlaying() {
  try { localStorage.removeItem(KEY); } catch {}
}

const COLS = 'id, user_id, game_id, day, value, failed, display, source, created_at, corrected_by, details, profiles!results_user_id_fkey(username)';

// Resultados de todos (visibles para mí) desde un día hasta ayer.
// Hoy no cuenta en los rankings de periodo: cada uno ve hoy distinto según lo que ha jugado.
export async function loadResultsBetween(from, toExclusive) {
  const { data, error } = await supabase.from('results').select(COLS)
    .gte('day', from).lt('day', toExclusive).limit(10000);
  if (error) throw error;
  return data;
}

// Todos los resultados visibles de un juego.
export async function loadGameHistory(gameId) {
  const { data, error } = await supabase.from('results').select(COLS).eq('game_id', gameId).limit(10000);
  if (error) throw error;
  return data;
}

// Días en los que he registrado algo (para la racha).
export async function loadMyDays(userId) {
  const { data, error } = await supabase.from('results').select('day').eq('user_id', userId)
    .order('day', { ascending: false }).limit(2000);
  if (error) throw error;
  return [...new Set(data.map((r) => r.day))];
}

// Resultados de hoy que puedo ver (los de los juegos que ya he jugado).
export async function loadTodayVisible() {
  const { data, error } = await supabase.from('results').select(COLS).eq('day', madridToday());
  if (error) throw error;
  return data;
}

// Ranking de un periodo calculado en la base de datos (incluye hoy; solo totales).
export async function loadStandings(from, gameId = null, tier = null) {
  const { data, error } = await supabase.rpc('standings', { p_from: from, p_game: gameId, p_tier: tier });
  if (error) throw error;
  return data;
}

// Admins: corregir o anular un resultado. La base de datos apunta quién lo corrigió y lo avisa en el chat.
// Con texto pegado también se guardan el texto, los detalles y si está verificado.
export async function correctResult(id, { value, failed, display, raw, details, source }) {
  const patch = { value, failed, display };
  if (raw !== undefined) Object.assign(patch, { raw, details: details ?? null, source });
  const { error } = await supabase.from('results').update(patch).eq('id', id);
  if (error) throw error;
}
export async function voidResult(id) {
  const { error } = await supabase.from('results').delete().eq('id', id);
  if (error) throw error;
}

// Juego del día (×2). La base de datos lo elige la primera vez que se pide cada día.
export async function loadGameOfDay() {
  const { data, error } = await supabase.rpc('game_of_day');
  if (error) throw error;
  return data;
}
// Juegos del día de un periodo: { 'YYYY-MM-DD': game_id }
export async function loadPicks(from) {
  const { data, error } = await supabase.from('daily_pick').select('day, game_id').gte('day', from);
  if (error) throw error;
  return Object.fromEntries(data.map((p) => [p.day, p.game_id]));
}

// Ranking de hoy de un juego visible antes de jugar: nombres y puestos; la puntuación llega vacía
// hasta que registras la tuya (lo decide la base de datos).
export async function loadGameBoard(gameId) {
  const { data, error } = await supabase.rpc('game_day_board', { p_game: gameId });
  if (error) throw error;
  return data;
}

// Mis textos de «Compartir» de los últimos días en un juego (para no apuntar el mismo reto dos veces).
export async function loadMyRecentShares(gameId, fromDay, userId = null) {
  if (!userId) userId = (await supabase.auth.getUser()).data.user.id;
  const { data, error } = await supabase.from('results').select('id, day, raw')
    .eq('game_id', gameId).eq('user_id', userId).gte('day', fromDay).not('raw', 'is', null);
  if (error) throw error;
  return data;
}
