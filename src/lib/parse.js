// Lectores de los textos de "Compartir" de cada juego.
// Cada lector devuelve { value, failed, display, puzzle?, date? } o null si el texto no es de ese juego.
// Formatos sacados de ejemplos reales (18-nov-2026). Si un juego cambia su formato, se toca aquí y en parse.test.js.

import { madridToday } from './day.js';

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const num = (s) => Number(String(s).replace(',', '.'));

// Número de partida conocido en una fecha: sirve para saber qué número toca "hoy".
const ANCHORS = {
  poople: [461, '2026-11-18'],
  fermi: [115, '2026-11-18'],
  krillion: [126, '2026-11-18'],
  travle: [1435, '2026-11-18'],
  perceptle: [124, '2026-11-18'],
  'size-it-up': [101, '2026-11-18'],
  'enclosed-horse': [343, '2026-12-07'],
  jetish: [52, '2026-12-08'], // su nº = días desde el 18-oct-2026 + 1
  farflung: [73, '2026-12-16'], // empezó el 5-oct-2026 (#1)
  'wordle-es': [353, '2026-12-19'],
  flagle: [1771, '2026-12-28'],
  timeguessr: [1308, '2026-12-29']
};

export const PARSERS = {
  'wordle-es'(t) {
    // "Wordle Español #353 4/6 💡" (o X/6 si no se saca)
    const m = t.match(/Wordle\s+Espa(?:ñ|n)ol\s*#(\d+)\s+(\d|X)\s*\/\s*(\d+)/i);
    if (!m) return null;
    const failed = /x/i.test(m[2]);
    return { puzzle: +m[1], value: failed ? null : +m[2], failed, display: `${m[2].toUpperCase()}/${m[3]}` };
  },
  timeguessr(t) {
    // "TimeGuessr #1308 — 24,391/50,000"
    const m = t.match(/TimeGuessr\s*#(\d+)\D{0,6}?([\d.,\s]+?)\s*\/\s*([\d.,\s]+\d)/i);
    if (!m) return null;
    const n = (x) => Number(x.replace(/[^\d]/g, ''));
    const value = n(m[2]), max = n(m[3]);
    if (!Number.isFinite(value) || value > max) return null;
    const es = (v) => v.toLocaleString('es-ES');
    return { puzzle: +m[1], value, failed: false, display: `${es(value)}/${es(max)}` };
  },
  flagle(t) {
    // "#Flagle #1771 (28.12.2026) X/6"
    const m = t.match(/Flagle\s*#(\d+)\s*(?:\((\d{1,2})\.(\d{1,2})\.(\d{4})\))?\s*(\d|X)\s*\/\s*(\d+)/i);
    if (!m) return null;
    const failed = /x/i.test(m[5]);
    const date = m[4] ? `${m[4]}-${m[3].padStart(2, '0')}-${m[2].padStart(2, '0')}` : null;
    return { puzzle: +m[1], date, value: failed ? null : +m[5], failed, display: `${m[5].toUpperCase()}/${m[6]}` };
  },
  poople(t) {
    const m = t.match(/Poople\s*#(\d+)\s+(\d+|X)\s*\/\s*(\d+)/i);
    if (!m) return null;
    const failed = /x/i.test(m[2]);
    return { puzzle: +m[1], value: failed ? null : +m[2], failed, display: `${m[2].toUpperCase()}/${m[3]}` };
  },
  fermi(t) {
    const p = t.match(/Fermi\s*·?\s*No\.\s*(\d+)/i);
    const s = t.match(/([\d.,]+)\s*×\s*score(?:\s*·\s*top\s*(\d+)\s*%)?/i);
    if (!p || !s) return null;
    return { puzzle: +p[1], value: num(s[1]), failed: false, display: `${s[1]}×` + (s[2] ? ` · top ${s[2]}%` : '') };
  },
  krillion(t) {
    const m = t.match(/Krillion\s*#(\d+)[^\n]*\n\s*(\d+)/i);
    if (!m) return null;
    return { puzzle: +m[1], value: +m[2], failed: false, display: m[2] };
  },
  globle(t) {
    if (!/globle/i.test(t)) return null;
    const g = t.match(/=\s*(\d+)/);
    const d = t.match(/([A-Z][a-z]{2})\w*\s+(\d{1,2}),\s*(\d{4})/);
    if (!g) return null;
    return { date: d ? isoDate(d[3], d[1], d[2]) : null, value: +g[1], failed: false, display: `${g[1]} intentos` };
  },
  travle(t) {
    const m = t.match(/#travle\s*#(\d+)\s*([+-]?\d+|\(?X\)?)/i);
    if (!m) return null;
    const failed = /x/i.test(m[2]);
    const v = failed ? null : Number(m[2]);
    return { puzzle: +m[1], value: v, failed, display: failed ? 'X' : (v >= 0 ? `+${v}` : `${v}`) };
  },
  maptap(t) {
    if (!/maptap/i.test(t)) return null;
    const s = t.match(/Final score:\s*(\d+)/i);
    const d = t.match(/(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2})/i);
    if (!s) return null;
    return { date: d ? isoDate(null, d[1], d[2]) : null, value: +s[1], failed: false, display: `${s[1]} pts` };
  },
  'size-it-up'(t) {
    const p = t.match(/Size\s*It\s*Up\s*#(\d+)/i);
    const s = t.match(/Score:\s*(\d+)\s*\/\s*(\d+)/i);
    if (!p || !s) return null;
    // Puntuación de cada ronda: una línea de cuadros y su número (🟥🟥⬜⬜⬜ 38)
    const rounds = [...t.matchAll(/[🟥⬜🟩🟨🟧]+\s+(\d+)/gu)].map((m) => +m[1]);
    const details = rounds.length === 5 ? Object.fromEntries(rounds.map((v, i) => ['r' + (i + 1), v])) : undefined;
    return { puzzle: +p[1], value: +s[1], failed: false, display: `${s[1]}/${s[2]}`, details };
  },
  'enclosed-horse'(t) {
    // "https://enclose.horse Day 343" + "🥇 Excellent! 🥇 99%"
    const d = t.match(/enclose\.horse\S*\s+Day\s+(\d+)/i);
    const p = t.match(/(\d{1,3})\s*%/);
    if (!d || !p) return null;
    const word = (t.match(/([A-Za-zÀ-ÿ]+(?: [A-Za-zÀ-ÿ]+)?)!/) || [])[1];
    return { puzzle: +d[1], value: +p[1], failed: false, display: `${p[1]}%` + (word ? ` · ${word}` : '') };
  },
  jetish(t) {
    // Formato sacado del código del juego (falta confirmarlo con un texto real):
    // "Plain #52 ✈️ 6,840 m" + fila de 🎯🟩🟨🟧🟥 + "Top 12% today" + https://jetish.com
    if (!/jetish|plain\s*#\d+\s*✈/i.test(t)) return null;
    const m = t.match(/(?:Plain|Jetish)\s*#(\d+)\D{0,6}?([\d.,]+)\s*(km|m)?\b/iu);
    if (!m) return null;
    let v = Number(m[2].replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.'));
    if (/km/i.test(m[3] || '')) v = Math.round(v * 1000);
    if (!Number.isFinite(v)) return null;
    return { puzzle: +m[1], value: v, failed: false, display: `${v.toLocaleString('es-ES')} m` };
  },
  farflung(t) {
    // "Farflung #73 · 95/500 km": km recorridos / meta del día. Más km = mejor.
    const m = t.match(/Farflung\s*#(\d+)\s*·?\s*([\d,.]+)\s*\/\s*([\d,.]+)\s*km/i);
    if (!m) return null;
    const n = (x) => Number(x.replace(/,/g, ''));
    const v = n(m[2]);
    if (!Number.isFinite(v)) return null;
    return { puzzle: +m[1], value: v, failed: false, display: `${m[2]}/${m[3]} km` };
  },
  perceptle(t) {
    // Los viernes añade una carta: "Perceptle #147 🃏 - B (75)"
    const m = t.match(/Perceptle\s*#(\d+)[^\n-]*?-\s*([A-F][+-]?)\s*\((\d+)\)/iu);
    if (!m) return null;
    // Áreas: 🔢 Count · 🎯 Track · 📐 Angle · 🥁 Tempo · ✂️ Split
    const a = t.match(/🔢\s*(\d+)\s*🎯\s*(\d+)\s*📐\s*(\d+)\s*🥁\s*(\d+)\s*✂\S*\s*(\d+)/u);
    const details = a ? { count: +a[1], track: +a[2], angle: +a[3], tempo: +a[4], split: +a[5] } : undefined;
    return { puzzle: +m[1], value: +m[3], failed: false, display: `${m[3]} (${m[2].toUpperCase()})`, details };
  }
};

function isoDate(year, month, day) {
  const mo = MONTHS[month.slice(0, 3).toLowerCase()];
  const y = year || madridToday().slice(0, 4);
  return `${y}-${String(mo).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

// ¿Cuántos días se separa el reto del de hoy? 0 = hoy, -1 = ayer, +1 = mañana; null = no se sabe.
export function dayOffset(gameId, r, today = madridToday()) {
  if (r.date) return daysBetween(today, r.date);
  const a = ANCHORS[gameId];
  if (a && r.puzzle != null) return r.puzzle - (a[0] + daysBetween(a[1], today));
  return null;
}

// ¿Vale como resultado de hoy? Se acepta el de hoy y el de mañana (juegos que cambian antes
// que España), pero NO el de ayer: entre las 00:00 y la hora a la que cambia cada juego se podía
// repetir el reto de ayer (ya con los resultados y el chat de ayer a la vista).
export function isToday(gameId, r, today = madridToday()) {
  const off = dayOffset(gameId, r, today);
  return off === null ? null : off === 0 || off === 1;
}

// Clave del reto (número o fecha) para comprobar que no se apunta dos veces.
export function challengeKey(r) {
  return r?.puzzle != null ? 'n' + r.puzzle : r?.date ? 'd' + r.date : null;
}

// ¿De qué juego es este texto? (para avisar si se pega en el juego equivocado)
export function detectGame(text) {
  for (const [id, fn] of Object.entries(PARSERS)) if (fn(text)) return id;
  return null;
}

// Punto de entrada: lee el texto para un juego concreto.
// Devuelve { ...resultado, verified } o { error } con un mensaje para la persona.
export function parseShare(text, game, today = madridToday()) {
  const t = String(text || '').trim();
  if (!t) return null;
  const own = PARSERS[game.id];
  if (own) {
    const r = own(t);
    if (!r) {
      const other = detectGame(t);
      return { error: other ? `Ese texto parece de otro juego (${other}).` : `No reconozco ese texto como un resultado de ${game.name}.` };
    }
    const off = dayOffset(game.id, r, today);
    if (off === -1) return { error: `Ese es el reto de ayer: ${game.name} todavía no ha cambiado de día. Vuelve a jugarlo un poco más tarde.` };
    if (off !== null && off !== 0 && off !== 1) return { error: 'Ese resultado no es de hoy.' };
    const ok = off === null ? null : true;
    return { ...r, verified: ok === true };
  }
  return generic(t);
}

// Juegos sin lector propio: entiende "4/6", "X/6" o un número suelto. Nunca cuenta como verificado.
function generic(t) {
  const f = t.match(/(?:^|[^\d])([1-9]\d?|X)\s*\/\s*(\d{1,2})(?!\d)/i);
  if (f) {
    const failed = /x/i.test(f[1]);
    return { value: failed ? null : Number(f[1]), failed, display: `${f[1].toUpperCase()}/${f[2]}`, verified: false };
  }
  const n = t.replace(/(\d)\.(\d{3})/g, '$1$2').match(/-?\d+(?:[.,]\d+)?/);
  if (n && t.length <= 20) return { value: num(n[0]), failed: false, display: n[0], verified: false };
  return { error: 'No he sabido leer ese texto. Apunta el número con los botones.' };
}
