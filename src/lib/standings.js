import { rank } from './results.js';

export const POINTS = { 1: 3, 2: 2, 3: 1 };

// Clasificación de un periodo. rows: resultados {user_id, game_id, day, value, failed, profiles:{username}}.
// Cada juego y día se ordena por separado; 1º = 3 pts, 2º = 2, 3º = 1 (los empates comparten puesto y puntos).
// Orden final: puntos, luego victorias, luego nombre.
export function standings(rows, betterOf) {
  const groups = new Map();
  for (const r of rows) {
    const k = r.game_id + '|' + r.day;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  const table = new Map();
  for (const [k, list] of groups) {
    const ranked = rank(list, betterOf(k.split('|')[0]));
    for (const r of ranked) {
      const t = table.get(r.user_id) || { user_id: r.user_id, name: r.profiles?.username ?? '?', points: 0, wins: 0, played: 0 };
      t.played++;
      t.points += POINTS[r.pos] || 0;
      if (r.pos === 1) t.wins++;
      table.set(r.user_id, t);
    }
  }
  const sorted = [...table.values()].sort((a, b) => b.points - a.points || b.wins - a.wins || a.name.localeCompare(b.name));
  let pos = 0;
  return sorted.map((t, i) => {
    const prev = sorted[i - 1];
    if (!prev || prev.points !== t.points || prev.wins !== t.wins) pos = i + 1;
    return { ...t, pos };
  });
}

// Primer día del periodo (fechas YYYY-MM-DD en hora de España).
export function periodStart(period, today) {
  if (period === 'all') return '2000-01-01';
  if (period === 'day') return today;
  const d = new Date(today + 'T12:00:00Z');
  if (period === 'month') d.setUTCDate(1);
  else d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); // lunes
  return d.toISOString().slice(0, 10);
}

// Días seguidos con al menos un resultado, contando hasta hoy (o hasta ayer si hoy aún no hay).
export function streak(days, today) {
  const set = new Set(days);
  const d = new Date(today + 'T12:00:00Z');
  if (!set.has(today)) d.setUTCDate(d.getUTCDate() - 1);
  let n = 0;
  while (set.has(d.toISOString().slice(0, 10))) { n++; d.setUTCDate(d.getUTCDate() - 1); }
  return n;
}

// Ordena una tabla {user_id, username, points, wins, played} y le pone puesto (empates = mismo puesto).
export function placeTable(rows) {
  const sorted = rows.map((r) => ({ ...r, name: r.username ?? r.name ?? '?' }))
    .sort((a, b) => b.points - a.points || b.wins - a.wins || a.name.localeCompare(b.name));
  let pos = 0;
  return sorted.map((t, i) => {
    const prev = sorted[i - 1];
    if (!prev || prev.points !== t.points || prev.wins !== t.wins) pos = i + 1;
    return { ...t, pos };
  });
}

// Tabla «1º · 2º · 3º · media»: una fila por grupo (juego, o día si se mira un solo juego).
// Cada día se ordena por separado; con un solo día se muestran los resultados tal cual,
// con varios, la media de lo que sacó quien quedó 1º, 2º y 3º cada día.
// La media final es de todos los que tienen número (sin fallos ni «hecho sin resultado»).
export function placesTable(rows, betterOf, keyOf, meId = null) {
  const groups = new Map();
  for (const r of rows) {
    const k = keyOf(r);
    if (!groups.has(k)) groups.set(k, new Map());
    const days = groups.get(k);
    const dk = r.game_id + '|' + r.day;
    if (!days.has(dk)) days.set(dk, []);
    days.get(dk).push(r);
  }
  const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
  return [...groups].map(([key, days]) => {
    const at = { 1: [], 2: [], 3: [] };
    const all = [];
    const mine = [];   // mis resultados en este grupo, con mi puesto de ese día
    for (const list of days.values()) {
      const ranked = rankRows(list, betterOf(list[0].game_id));
      for (const p of [1, 2, 3]) {
        const here = ranked.filter((r) => r.pos === p);
        if (here.length) at[p].push(here);
      }
      for (const r of list) if (!r.failed && r.value != null) all.push(Number(r.value));
      const m = meId && list.find((r) => r.user_id === meId);
      if (m) mine.push({ ...m, pos: ranked.find((r) => r.id === m.id)?.pos ?? null });
    }
    const single = days.size === 1;
    const cell = (p) => {
      if (!at[p].length) return null;
      if (single) { const h = at[p][0]; return { text: h[0].display, who: h.map((r) => r.name) }; }
      return { value: avg(at[p].map((h) => Number(h[0].value))), days: at[p].length };
    };
    let me = null;
    if (mine.length) {
      const ok = mine.filter((r) => !r.failed && r.value != null);
      me = single
        ? { text: mine[0].display, pos: mine[0].pos }
        : { value: avg(ok.map((r) => Number(r.value))), days: mine.length };
    }
    return { key, single, p1: cell(1), p2: cell(2), p3: cell(3), me, avg: avg(all), n: all.length };
  });
}

function rankRows(rows, better) {
  const ok = rows.filter((r) => !r.failed && r.value != null)
    .sort((a, b) => (better === 'low' ? a.value - b.value : b.value - a.value));
  let pos = 0;
  return ok.map((r, i) => { if (!i || ok[i - 1].value !== r.value) pos = i + 1; return { ...r, pos }; });
}

// Número corto para medias: 4,3 · 862 · 1,25
export function shortNum(v) {
  if (v == null) return '—';
  const a = Math.abs(v);
  return v.toLocaleString('es-ES', { maximumFractionDigits: a >= 100 ? 0 : a >= 10 ? 1 : 2 });
}
