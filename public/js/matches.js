// Inter-department matches follow the game clock: football at 4pm and basketball at 6pm, Monday to Saturday.
// The fixture and the goals come from the day, so a match always plays out the same way, and the score
// moves as game time moves: watch for half an hour and you see half an hour of the match.
import { DEPTS } from './config.js';

const CODES = Object.keys(DEPTS);
const DAYN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const SCHED = { football: { start: 16, len: 1.5, days: [0, 1, 2, 3, 4, 5] }, basketball: { start: 18, len: 1, days: [0, 1, 2, 3, 4, 5] } };

function rng(seed) { let s = Math.imul(seed ^ 0x5bd1e995, 2654435761) >>> 0 || 1; const f = () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; for (let i = 0; i < 6; i++) f(); return f; }
const cache = new Map();
function fixture(kind, key) {
  const k = kind + key; if (cache.has(k)) return cache.get(k);
  const r = rng(key * 7 + (kind === 'football' ? 11 : 29));
  const a = CODES[Math.floor(r() * CODES.length)]; let b = a; while (b === a) b = CODES[Math.floor(r() * CODES.length)];
  const ev = [];
  if (kind === 'football') {
    const goals = () => { const x = r(); return x < 0.25 ? 0 : x < 0.58 ? 1 : x < 0.83 ? 2 : x < 0.95 ? 3 : 4; };
    for (const t of [0, 1]) for (let i = goals(); i > 0; i--) ev.push([1 + Math.floor(r() * 90), t]); // [minute, team]
    ev.sort((x, y) => x[0] - y[0]);
  } else for (let i = 0; i < 180; i++) { const x = r(); if (x < 0.45) ev.push([i / 180, r() < 0.5 ? 0 : 1, x < 0.09 ? 3 : x < 0.13 ? 1 : 2]); } // [fraction, team, points]
  const f = { a, b, ev }; cache.set(k, f); if (cache.size > 30) cache.delete(cache.keys().next().value); return f;
}
const hr = h => { const H = Math.floor(h) % 24, M = Math.round((h % 1) * 60); return `${H % 12 || 12}${M ? ':' + String(M).padStart(2, '0') : ''}${H < 12 ? 'am' : 'pm'}`; };

// The live match today, or the next one. salt is the real day number, so every player sees the same fixtures.
export function match(kind, day, hour, salt = 0) {
  const sc = SCHED[kind]; if (!sc) return null;
  let d = day; const dw = x => (x - 1) % 7;
  if (!(sc.days.includes(dw(d)) && hour < sc.start + sc.len)) { d++; while (!sc.days.includes(dw(d))) d++; }
  const f = fixture(kind, salt + (d - day)), off = (d - day) * 24, startH = sc.start + off, endH = startH + sc.len;
  const live = d === day && hour >= sc.start && hour < endH, frac = live ? (hour - sc.start) / sc.len : 0;
  const score = [0, 0]; let clock = '';
  if (kind === 'football') { const min = Math.min(90, Math.floor(frac * 90) + 1); if (live) for (const [m, t] of f.ev) if (m <= min) score[t]++; clock = min > 45 && min < 48 ? 'Half time' : `${min}'`; }
  else { if (live) for (const [x, t, p] of f.ev) if (x <= frac) score[t] += p; clock = `Q${Math.min(4, Math.floor(frac * 4) + 1)}`; }
  const when = d === day ? `today at ${hr(sc.start)}` : d === day + 1 ? `tomorrow at ${hr(sc.start)}` : `${DAYN[dw(d)]} at ${hr(sc.start)}`;
  return { kind, live, final: live && frac > 0.97, a: f.a, b: f.b, an: DEPTS[f.a].n, bn: DEPTS[f.b].n, score, clock, frac, startH, endH, when, soon: when };
}
