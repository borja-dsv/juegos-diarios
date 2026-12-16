import { supabase } from './supabase.js';
import { madridToday } from './day.js';

const COLS = 'id, channel, day, user_id, kind, body, media, mentions, created_at, profiles(username)';

// General: los últimos 200 mensajes. Juego: solo los de hoy.
export async function loadMessages(channel) {
  let q = supabase.from('messages').select(COLS).eq('channel', channel);
  if (channel !== 'general') q = q.eq('day', madridToday());
  const { data, error } = await q.order('created_at', { ascending: false }).limit(200);
  if (error) throw error;
  return data.reverse();
}

export async function sendMessage(channel, body, media = null) {
  const { error } = await supabase.from('messages').insert({ channel, body, media });
  if (error) throw error;
}

// Avisa de cada mensaje nuevo del canal. Devuelve una función para dejar de escuchar.
export function subscribe(channel, onInsert) {
  const sub = supabase
    .channel('chat:' + channel)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `channel=eq.${channel}` },
      (payload) => onInsert(payload.new))
    .subscribe();
  return () => supabase.removeChannel(sub);
}

export async function usernameOf(id) {
  const { data } = await supabase.from('profiles').select('username').eq('id', id).maybeSingle();
  return data?.username ?? '?';
}

// Jugadores para las menciones con @.
export async function loadPlayers() {
  const { data, error } = await supabase.from('profiles').select('id, username').eq('status', 'approved').order('username');
  if (error) throw error;
  return data;
}

// Avisos de la pestaña Chat: { mentions, messages } sin leer en el chat general.
export async function loadUnread() {
  const { data, error } = await supabase.rpc('chat_unread');
  if (error) throw error;
  return data?.[0] ?? { mentions: 0, messages: 0 };
}
export const markChatRead = () => supabase.rpc('mark_chat_read').then(() => {}, () => {});

// Avisa de cualquier mensaje nuevo del chat general (para el punto de la pestaña).
export function onGeneralMessage(fn) {
  const sub = supabase.channel('badge')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: 'channel=eq.general' }, (p) => fn(p.new))
    .subscribe();
  return () => supabase.removeChannel(sub);
}
