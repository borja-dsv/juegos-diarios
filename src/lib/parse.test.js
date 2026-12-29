import { describe, it, expect } from 'vitest';
import { parseShare, detectGame } from './parse.js';
import { rank } from './results.js';

// Textos reales de Compartir, 18-nov-2026.
const TODAY = '2026-11-18';
const EX = {
  poople: 'Poople #461 5/5\n⬜🟫⬜⬜\n⬜🟫⬜⬜\n⬜🟫⬜⬜\n⬜🟫🟫⬜\n⬜🟫🟫🟫\n🟫🟫🟫🟫\n\nhttps://poople.io/',
  fermi: 'Fermi · No. 115\n01 ↓ 1.68×\n02 ↓ 2.26×\n03 ↓ 6.00×\n─────────\n2.83× score · top 12%\n<https://fermi.gg/s/daily>',
  krillion: 'Krillion #126 🦐\n360\n\n🫧🏮🦑🦑🏮⬛🦑',
  globle: '🌎 Nov 18, 2026 🌍\n🔥 1 | Avg. Guesses: 6\n⬜⬜🟨🟥🟥🟩 = 6\n\nhttps://globle-game.com\n#globle',
  travle: '#travle #1435 +2\n🟧✅🟥✅✅✅\nhttps://travle.earth',
  maptap: '[www.maptap.gg](https://www.maptap.gg) November 18\n84💫 71😐 94🏅 98🔥 90👑\nFinal score: 907',
  perceptle: 'Perceptle #124 - C (69)\n🔢 95  🎯 91  📐 87  🥁 4  ✂️ 68\nhttps://perceptle.com',
  'size-it-up': 'Size It Up\n#101\n\nScore: 244/500\n\n🟥🟥⬜⬜⬜ 38\n🟥⬜⬜⬜⬜ 16\n🟥🟥🟥⬜⬜ 55\n🟥🟥🟥⬜⬜ 62\n🟥🟥🟥🟥⬜ 73\n\nhttps://magnitudle.com/size-it-up'
};
const g = (id, name = id) => ({ id, name });

describe('lectores por juego (ejemplos reales)', () => {
  const cases = [
    ['poople', 5, '5/5'], ['fermi', 2.83, '2.83× · top 12%'], ['krillion', 360, '360'],
    ['globle', 6, '6 intentos'], ['travle', 2, '+2'], ['maptap', 907, '907 pts'], ['perceptle', 69, '69 (C)'], ['size-it-up', 244, '244/500']
  ];
  for (const [id, value, display] of cases) {
    it(id, () => {
      expect(parseShare(EX[id], g(id), TODAY)).toMatchObject({ value, display, failed: false, verified: true });
    });
  }
  it('rechaza un resultado de otro día', () => {
    expect(parseShare(EX.travle, g('travle'), '2026-11-25')).toEqual({ error: 'Ese resultado no es de hoy.' });
    expect(parseShare(EX.globle, g('globle'), '2026-12-01').error).toMatch(/no es de hoy/);
  });
  it('rechaza el reto de ayer (el juego aún no ha cambiado de día)', () => {
    expect(parseShare(EX.krillion, g('krillion', 'Krillion'), '2026-11-19').error).toMatch(/reto de ayer: Krillion/);
    expect(parseShare(EX.fermi, g('fermi', 'Fermi'), '2026-11-19').error).toMatch(/reto de ayer/);
  });
  it('acepta el reto de mañana (juegos que cambian antes que España)', () => {
    expect(parseShare(EX.poople, g('poople'), '2026-11-17').verified).toBe(true);
  });
  it('avisa si pegas el texto de otro juego', () => {
    expect(parseShare(EX.fermi, g('poople', 'Poople'), TODAY).error).toMatch(/otro juego \(fermi\)/);
    expect(detectGame(EX.maptap)).toBe('maptap');
  });
  it('Perceptle guarda las 5 áreas', () => {
    expect(parseShare(EX.perceptle, g('perceptle'), TODAY).details).toEqual({ count: 95, track: 91, angle: 87, tempo: 4, split: 68 });
  });
  it('Perceptle de viernes (con 🃏)', () => {
    const t = 'Perceptle #147 🃏 - B (75)\n🔢 80  🎯 90  📐 70  🥁 60  ✂️ 75\nhttps://perceptle.com';
    expect(parseShare(t, g('perceptle'), '2026-12-11')).toMatchObject({ value: 75, display: '75 (B)', verified: true, details: { count: 80, split: 75 } });
  });
  it('Size it up guarda las 5 rondas', () => {
    expect(parseShare(EX['size-it-up'], g('size-it-up'), TODAY).details).toEqual({ r1: 38, r2: 16, r3: 55, r4: 62, r5: 73 });
  });
  it('Enclosed horse: porcentaje y día', () => {
    const t = 'https://enclose.horse Day 343\n🥇 Excellent! 🥇 99%';
    expect(parseShare(t, g('enclosed-horse'), '2026-12-07')).toMatchObject({ value: 99, display: '99% · Excellent', verified: true });
    expect(parseShare(t, g('enclosed-horse'), '2026-12-20').error).toMatch(/no es de hoy/);
  });
  it('TimeGuessr: texto real (29-dic-2026)', () => {
    const t = 'TimeGuessr #1308 — 24,391/50,000\n\n1️⃣ 🏆6,495 · 📅 14y · 🌍 189.0km\n2️⃣ 🏆5,031 · 📅 4y · 🌍 3891.7km\n\nhttps://timeguessr.com';
    expect(parseShare(t, g('timeguessr'), '2026-12-29')).toMatchObject({ value: 24391, failed: false, verified: true });
    expect(parseShare(t, g('timeguessr'), '2026-12-30').error).toMatch(/reto de ayer/);
  });
  it('Flagle: texto real (28-dic-2026)', () => {
    const t = '#Flagle #1771 (28.12.2026) X/6\n🟥🟥🟥\n🟥🟥🟥\n\nhttps://www.flagle.io/?utm_source=share&utm_medium=native';
    expect(parseShare(t, g('flagle'), '2026-12-28')).toMatchObject({ failed: true, value: null, display: 'X/6', verified: true });
    expect(parseShare('#Flagle #1772 (29.12.2026) 3/6', g('flagle'), '2026-12-29')).toMatchObject({ value: 3, verified: true });
    expect(parseShare(t, g('flagle'), '2026-12-29').error).toMatch(/reto de ayer/);
  });
  it('Wordle Español: texto real (19-dic-2026)', () => {
    const t = 'Wordle Español #353 4/6 💡\n\n🟨⬛🟨⬛🟨\n🟨🟨⬛🟨⬛\n🟨⬛⬛🟨🟨\n🟩🟩🟩🟩🟩\n\nhttps://wordle.es';
    expect(parseShare(t, g('wordle-es'), '2026-12-19')).toMatchObject({ value: 4, display: '4/6', verified: true });
    expect(parseShare('Wordle Español #353 X/6', g('wordle-es'), '2026-12-19')).toMatchObject({ failed: true, value: null });
    expect(parseShare(t, g('wordle-es'), '2026-12-20').error).toMatch(/reto de ayer/);
  });
  it('Poople: texto real (19-dic-2026)', () => {
    const t = 'Poople #492 5/5\n⬜⬜⬜⬜\n⬜⬜⬜⬜\n⬜🟫⬜⬜\n⬜🟫🟫⬜\n⬜🟫🟫🟫\n🟫🟫🟫🟫\n\nhttps://poople.io/';
    expect(parseShare(t, g('poople'), '2026-12-19')).toMatchObject({ value: 5, verified: true });
  });
  it('Farflung: texto real (16-dic-2026)', () => {
    const t = 'Farflung #73 · 95/500 km\nCommon · Miss · Uncommon · Miss · Miss\nhttps://farflung.game/s/pmzgw2?c=6csbf25';
    expect(parseShare(t, g('farflung'), '2026-12-16')).toMatchObject({ value: 95, display: '95/500 km', verified: true });
    expect(parseShare('Farflung #80 · 1,250.5/2,000 km', g('farflung'), '2026-12-23').value).toBe(1250.5);
    expect(parseShare(t, g('farflung'), '2026-12-30').error).toMatch(/no es de hoy/);
  });
  it('Jetish: texto real (8-dic-2026)', () => {
    const t = 'Plain #52 ✈️ 4.105 m\n🎯🎯🟧🟧🟧🟥🟥\n¿Me superas? 👇\nhttps://jetish.com/c/FD77HP';
    expect(parseShare(t, g('jetish'), '2026-12-08')).toMatchObject({ value: 4105, verified: true });
  });
  it('Jetish: metros y número de partida', () => {
    const t = 'Plain #52 ✈️ 6,840 m\n🎯🟩🟩🟨🟧🟩🟥\nTop 12% today · 🔥 3-day streak\nhttps://jetish.com';
    expect(parseShare(t, g('jetish'), '2026-12-08')).toMatchObject({ value: 6840, verified: true });
    expect(parseShare('Plain #52 ✈️ 10.0 km\nhttps://jetish.com', g('jetish'), '2026-12-08').value).toBe(10000);
    expect(parseShare(t, g('jetish'), '2026-12-20').error).toMatch(/no es de hoy/);
  });
  it('fallo en Poople', () => {
    expect(parseShare('Poople #461 X/5', g('poople'), TODAY)).toMatchObject({ failed: true, value: null });
  });
});

describe('juegos sin lector propio', () => {
  const w = g('worldle', 'Worldle');
  it('entiende 4/6 pero no lo marca como verificado', () => {
    expect(parseShare('#Worldle #1023 4/6', w)).toMatchObject({ value: 4, verified: false });
  });
  it('mensaje si no entiende nada', () => {
    expect(parseShare('hola', w).error).toBeTruthy();
  });
});

describe('rank', () => {
  const rows = [
    { id: 1, value: 4, failed: false }, { id: 2, value: 2, failed: false },
    { id: 3, value: null, failed: true }, { id: 4, value: 2, failed: false }
  ];
  it('menos es mejor, empates comparten puesto, fallos al final', () => {
    expect(rank(rows, 'low').map((r) => [r.id, r.pos])).toEqual([[2, 1], [4, 1], [1, 3], [3, null]]);
  });
  it('más es mejor', () => {
    expect(rank(rows, 'high')[0].id).toBe(1);
  });
});
