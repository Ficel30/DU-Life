// Inter-department matches on a real-time schedule. Every client computes the same fixtures and scores
// from the clock (corrected to the server's time), so friends watching together see the same game.
import { DEPTS } from './config.js';

const CODES = Object.keys(DEPTS);
const HOUR = 3600e3;
// Football kicks off on the hour and lasts 18 minutes (a 90-minute match, sped up).
// Basketball tips off at half past and lasts 12 minutes (four 3-minute quarters).
export const SCHED = { football: { off: 0, len: 18 * 60e3 }, basketball: { off: 30 * 60e3, len: 12 * 60e3 } };
let skew = 0;
export const setServerTime = t => { if (Number.isFinite(t)) skew = t - Date.now(); };
export const now = () => Date.now() + skew;

function rng(seed) { let s = Math.imul(seed ^ 0x5bd1e995, 2654435761) >>> 0 || 1; const f = () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; for (let i = 0; i < 6; i++) f(); return f; }
const cache = new Map();
function fixture(kind, slot) {
  const k = kind + slot; if (cache.has(k)) return cache.get(k);
  const r = rng(slot * 7 + (kind === 'football' ? 11 : 29));
  const a = CODES[Math.floor(r() * CODES.length)]; let b = a; while (b === a) b = CODES[Math.floor(r() * CODES.length)];
  let ev = [];
  if (kind === 'football') {
    // goals: [minute, team]
    const goals = () => { const x = r(); return x < 0.25 ? 0 : x < 0.58 ? 1 : x < 0.83 ? 2 : x < 0.95 ? 3 : 4; };
    for (const t of [0, 1]) for (let i = goals(); i > 0; i--) ev.push([1 + Math.floor(r() * 90), t]);
    ev.sort((x, y) => x[0] - y[0]);
  } else {
    // a scoring chance every 4 seconds: [tick, team, points]
    for (let i = 0; i < 180; i++) { const x = r(); if (x < 0.62) ev.push([i, r() < 0.5 ? 0 : 1, x < 0.12 ? 3 : x < 0.18 ? 1 : 2]); }
  }
  const f = { a, b, ev }; cache.set(k, f); if (cache.size > 20) cache.delete(cache.keys().next().value); return f;
}
const at = t => { const d = new Date(t); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };

// What is happening in this sport right now: the live match, or the next one.
export function match(kind, t = now()) {
  const sc = SCHED[kind]; if (!sc) return null;
  let slot = Math.floor((t - sc.off) / HOUR), start = slot * HOUR + sc.off;
  const live = t >= start && t < start + sc.len;
  if (!live) { slot++; start += HOUR; }
  const f = fixture(kind, slot), el = live ? t - start : 0, frac = el / sc.len;
  const score = [0, 0]; let clock;
  if (kind === 'football') { const min = Math.min(90, Math.floor(frac * 90) + 1); for (const [m, tm] of f.ev) if (m <= min) score[tm]++; clock = min > 45 && min < 47 ? 'Half time' : `${min}'`; }
  else { const tick = Math.floor(el / 4000); for (const [i, tm, p] of f.ev) if (i <= tick) score[tm] += p; const q = Math.min(4, Math.floor(frac * 4) + 1), left = Math.max(0, Math.round((sc.len / 4 - (el % (sc.len / 4))) / 1000)); clock = `Q${q} ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; }
  const mins = Math.ceil((start - t) / 60e3);
  return { kind, live, a: f.a, b: f.b, an: DEPTS[f.a].n, bn: DEPTS[f.b].n, score, clock, start, end: start + sc.len, el, frac, soon: live ? '' : mins <= 60 ? `in ${mins} min` : `at ${at(start)}` };
}
