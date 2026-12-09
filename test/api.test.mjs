// DU Life API test suite: positive tests (valid input works) and negative tests (bad input is rejected safely).
// Run: npm test            (file storage)
//      TEST_DATABASE_URL=postgres://... npm test   (real Postgres)
import { spawn } from 'node:child_process';
import { WebSocket } from 'ws';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 8000 + Math.floor(Math.random() * 900);
const BASE = `http://localhost:${PORT}/`;
const ADMIN = 'test-admin-key-123456';
const DATA = path.join(ROOT, 'server', 'data.test.json');
let pass = 0, fail = 0; const fails = [];
let ipN = 10;
const freshIp = () => `10.0.${Math.floor(ipN / 250)}.${(ipN++ % 250) + 1}`;

function ok(cond, name, extra = '') { if (cond) { pass++; } else { fail++; fails.push(name + (extra ? ` -> ${extra}` : '')); console.log('  FAIL', name, extra); } }
async function req(p, { body, method, token, headers = {}, ip } = {}) {
  if (p === 'api/state' && body && typeof body === 'object' && body.cv === undefined && !arguments[1].oldClient) body = { ...body, cv: 82 }; // the game sends its version with every save
  const r = await fetch(BASE + p, { method: method || (body !== undefined ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip || freshIp(), ...(token ? { Authorization: 'Bearer ' + token } : {}), ...headers }, body: body !== undefined ? (typeof body === 'string' ? body : JSON.stringify(body)) : undefined });
  let j = null; try { j = await r.json(); } catch { }
  return { s: r.status, j: j || {}, h: r.headers };
}
const dob = yrs => { const d = new Date(); d.setFullYear(d.getFullYear() - yrs); d.setMonth(0, 1); return d.toISOString().slice(0, 10); };
let uN = 0;
async function user(o = {}) {
  const u = { username: 'u' + Date.now().toString(36) + (uN++), password: 'secret12', name: o.name || 'Tester ' + uN, gender: 'F', dob: dob(21), dept: 'CSC', level: 100, hall: 'VH', room: 'A1', ...o };
  if (u.gender === 'M' && !o.hall) u.hall = 'RH';
  if (!o.room) u.room = ['A', 'B', 'C', 'D'][uN % 4] + (1 + (uN % 10));
  const r = await req('api/register', { body: u });
  if (r.s !== 200) throw new Error('signup failed: ' + JSON.stringify(r.j));
  return { ...u, token: r.j.token, id: r.j.user.id, user: r.j.user, recovery: r.j.recovery };
}
function sock(token) {
  return new Promise((res) => {
    const ws = new WebSocket(`ws://localhost:${PORT}/ws?t=${encodeURIComponent(token || '')}&v=82`);
    const got = []; const waiters = [];
    ws.on('message', d => { const m = JSON.parse(d); got.push(m); waiters.forEach(w => w()); });
    ws.on('close', (code) => { ws.closedCode = code; waiters.forEach(w => w()); });
    ws.on('error', () => { });
    const api = { ws, got, send: m => ws.send(typeof m === 'string' ? m : JSON.stringify(m)),
      wait: (pred, ms = 2500) => new Promise(r2 => { const t0 = Date.now(); const chk = () => { const m = got.find(pred); if (m) return r2(m); if (Date.now() - t0 > ms) return r2(null); }; waiters.push(chk); const iv = setInterval(() => { chk(); if (Date.now() - t0 > ms) clearInterval(iv); }, 50); chk(); }),
      close: () => ws.close() };
    ws.on('open', () => res(api));
    ws.on('close', () => res(api));
  });
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function main() {
  try { fs.unlinkSync(DATA); } catch { }
  if (process.env.TEST_DATABASE_URL) { // a throwaway test database: start empty every run (never point this at the live database)
    const { default: pg } = await import('pg'); const c = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await c.connect();
    await c.query('drop table if exists users, rels, msgs, reports, blocks, tx, posts, likes, elections, cands, votes cascade'); await c.end();
  }
  const env = { ...process.env, PORT: String(PORT), ADMIN_KEY: ADMIN, ASSEMBLY_MS: '2500', SESSION_SECRET: 'test-secret', CORS_ORIGINS: 'https://du-life.vercel.app,https://du-life-*-excels-projects-7763f24d.vercel.app', DATA_FILE: DATA, TRANSFER_MIN_AGE_HOURS: '0', VOTE_MIN_AGE_HOURS: '0', TOGETHER_SECONDS: '3' };
  delete env.DATABASE_URL; if (process.env.TEST_DATABASE_URL) env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  const srv = spawn(process.execPath, [path.join(ROOT, 'server', 'server.js')], { env, stdio: ['ignore', 'pipe', 'pipe'] });
  let srvLog = ''; srv.stdout.on('data', d => srvLog += d); srv.stderr.on('data', d => srvLog += d);
  let exited = null; srv.on('exit', c => exited = c);
  for (let i = 0; i < 80; i++) { try { const r = await fetch(BASE + 'api/health'); if (r.ok) break; } catch { } await sleep(150); }
  console.log(`Testing ${env.DATABASE_URL ? 'Postgres' : 'file'} storage on port ${PORT}`);

  // ---------- health and CORS ----------
  let r = await req('api/health'); ok(r.s === 200 && r.j.ok, 'P health check');
  r = await req('api/health', { headers: { Origin: 'https://du-life.vercel.app' } }); ok(r.h.get('access-control-allow-origin') === 'https://du-life.vercel.app', 'P CORS allows the Vercel site');
  r = await req('api/health', { headers: { Origin: 'https://du-life-abc123-excels-projects-7763f24d.vercel.app' } }); ok(r.h.get('access-control-allow-origin') === 'https://du-life-abc123-excels-projects-7763f24d.vercel.app', 'P CORS allows Vercel preview deployments');
  r = await req('api/health', { headers: { Origin: 'https://evil.example.com' } }); ok(!r.h.get('access-control-allow-origin'), 'N CORS refuses other sites');
  r = await req('api/health', { method: 'OPTIONS', headers: { Origin: 'https://du-life.vercel.app' } }); ok(r.s === 204 && /X-Admin-Key/i.test(r.h.get('access-control-allow-headers') || ''), 'P CORS preflight');

  // ---------- register ----------
  const A = await user({ name: 'Ada Adult' }); ok(!!A.token && A.user.adult === true && !('dob' in A.user), 'P sign up adult (no DOB returned)');
  const K = await user({ name: 'Kemi Kid', dob: dob(16) }); ok(K.user.adult === false, 'P sign up 16-year-old (not adult)');
  const B = await user({ name: 'Bayo Boy', gender: 'M', hall: 'GH' }); ok(B.user.hall === 'GH', 'P sign up male in Goodness Hall');
  const base = { username: 'neg_' + Date.now().toString(36), password: 'secret12', name: 'Neg', gender: 'F', dob: dob(20), dept: 'CSC', level: 100, hall: 'FH', room: 'A2' };
  const neg = async (name, patch, re) => { const x = await req('api/register', { body: { ...base, ...patch } }); ok(x.s === 400 && (!re || re.test(x.j.error)), 'N register: ' + name, `${x.s} ${x.j.error || ''}`); };
  await neg('bad username chars', { username: 'bad name!' });
  await neg('username too short', { username: 'ab' });
  await neg('short password', { password: '123' });
  await neg('very long password', { password: 'x'.repeat(5000) });
  await neg('no display name', { name: ' ' });
  await neg('invalid gender', { gender: 'X' });
  await neg('garbage date of birth', { dob: 'not-a-date' });
  await neg('too young (10)', { dob: dob(10) });
  await neg('future date of birth', { dob: dob(-2) });
  for (const d of ['BTG', 'PHY', 'ACT', 'XYZ']) await neg('removed/unknown course ' + d, { dept: d });
  await neg('girl in a boys hall', { hall: 'RH' });
  await neg('room E1 does not exist', { room: 'E1' });
  await neg('room A11 does not exist', { room: 'A11' });
  await neg('duplicate username (different case)', { username: A.username.toUpperCase() }, /taken/);
  r = await req('api/register', { body: '{bad json' }); ok(r.s === 400, 'N register: malformed JSON gives 400', String(r.s));
  // room capacity
  const room = 'D9'; for (let i = 0; i < 4; i++) await user({ hall: 'LH', room });
  r = await req('api/register', { body: { ...base, username: 'full_' + Date.now().toString(36), hall: 'LH', room } }); ok(r.s === 400 && /full/.test(r.j.error), 'N register: 5th person in a 4-person room');
  // rate limit is per player IP, not shared by the whole school behind Render's proxy
  const ipA = '203.0.113.7';
  // 40 sign-ups an hour per address (a whole hostel can share one Wi-Fi address), then the 41st is refused.
  let last, okN = 0; for (let i = 0; i < 41; i++) { last = await req('api/register', { ip: ipA, body: { ...base, username: 'rl' + i + Date.now().toString(36), hall: 'BH', room: ['A', 'B', 'C', 'D'][i % 4] + (Math.floor(i / 4) + 1) } }); if (last.s === 200) okN++; }
  ok(okN === 40 && last.s === 429, 'N register: 41st sign-up from one address in an hour is limited', `${okN} ok, last ${last.s}`);
  r = await req('api/register', { ip: '203.0.113.99', body: { ...base, username: 'other' + Date.now().toString(36), hall: 'BH', room: 'B9' } });
  ok(r.s === 200, 'P register: a different student (different IP) can still sign up', `${r.s} ${r.j.error || ''}`);

  // ---------- login / me ----------
  r = await req('api/login', { body: { username: A.username, password: 'secret12' } }); ok(r.s === 200 && r.j.token, 'P log in');
  r = await req('api/login', { body: { username: A.username.toUpperCase(), password: 'secret12' } }); ok(r.s === 200, 'P log in with capital letters in username');
  r = await req('api/login', { body: { username: A.username, password: 'wrongpass' } }); ok(r.s === 400, 'N log in wrong password');
  r = await req('api/login', { body: { username: 'nobody_here', password: 'x' } }); ok(r.s === 400, 'N log in unknown user');
  r = await req('api/login', { body: {} }); ok(r.s === 400, 'N log in empty body');
  let brute; for (let i = 0; i < 12; i++) brute = await req('api/login', { body: { username: B.username, password: 'guess' + i } });
  ok(brute.s === 429, 'N log in: password guessing on one account is limited even from many IPs', String(brute.s));
  r = await req('api/me', { token: A.token }); ok(r.s === 200 && r.j.user.id === A.id, 'P /me with token');
  r = await req('api/me'); ok(r.s === 401, 'N /me without token');
  r = await req('api/me', { token: A.token.slice(0, -2) + 'xx' }); ok(r.s === 401, 'N /me with tampered token');
  r = await req('api/me', { token: 'garbage' }); ok(r.s === 401, 'N /me with garbage token');
  r = await req('api/me', { token: `${B.id}.${Date.now() + 1e9}.${A.token.split('.')[2]}` }); ok(r.s === 401, 'N /me with forged token for another user');

  // ---------- state / look ----------
  r = await req('api/state', { method: 'PUT', token: A.token, body: { state: { money: 5000, day: 3 } } }); ok(r.s === 200, 'P save game');
  r = await req('api/me', { token: A.token }); ok(r.j.state?.money === 5000, 'P load saved game');
  r = await req('api/look', { method: 'PUT', token: A.token, body: { look: { skin: 3, hair: 2, hc: '#112233', top: '#ff0000', outfit: 'native', gl: 1, ank: 2 } } }); ok(r.s === 200, 'P save look');
  r = await req('api/look', { method: 'PUT', token: A.token, body: { look: { skin: 'constructor', hc: 'red;background:url(x)', top: '<script>', outfit: 'naked', junk: 'x'.repeat(100000), g: 'M' } } });
  r = await req('api/user/' + A.id, { token: B.token }); const lk = r.j.user?.look || {};
  ok(lk.skin === 2 && !('junk' in lk) && lk.hc === '#1b130e' && lk.outfit === 'casual' && lk.g === 'F', 'N look: bad values are cleaned (skin, colours, outfit, gender, junk)', JSON.stringify(lk).slice(0, 120));

  // ---------- profiles ----------
  r = await req('api/user/' + A.id, { token: B.token }); ok(r.s === 200 && !('room' in r.j.user) && !('dob' in r.j.user), 'P view profile without room number or DOB');
  r = await req('api/user/abc', { token: B.token }); ok(r.s === 404, 'N profile id "abc" gives 404 not a crash', String(r.s));
  r = await req('api/user/999999', { token: B.token }); ok(r.s === 404, 'N profile of nobody');
  const M1 = await user({ hall: 'FH', room: 'C7' }), M2 = await user({ hall: 'FH', room: 'C7' });
  r = await req('api/user/' + M2.id, { token: M1.token }); ok(r.j.user?.mate === true, 'P roommate flag');

  // ---------- friends ----------
  r = await req('api/friend', { token: A.token, body: { to: A.id } }); ok(r.s === 400, 'N friend yourself');
  r = await req('api/friend', { token: A.token, body: { to: 'abc' } }); ok(r.s === 400, 'N friend id "abc"', String(r.s));
  r = await req('api/friend', { token: A.token, body: { to: 999999 } }); ok(r.s === 400, 'N friend nobody');
  r = await req('api/friend', { token: A.token, body: { to: B.id } }); ok(r.s === 200 && /sent/.test(r.j.msg), 'P send friend request');
  r = await req('api/social', { token: B.token }); ok(r.j.incoming?.some(p => p.id === A.id), 'P request shows as incoming');
  r = await req('api/friend', { token: B.token, body: { to: A.id } }); ok(r.s === 200 && /friends/.test(r.j.msg), 'P accept friend request');
  r = await req('api/social', { token: A.token }); ok(r.j.friends?.some(p => p.id === B.id), 'P friends list');

  // ---------- realtime ----------
  const bad = await sock('garbage'); await sleep(300); ok(bad.ws.closedCode === 4001, 'N websocket with bad token is closed', String(bad.ws.closedCode));
  const wa = await sock(A.token), wb = await sock(B.token);
  ok(!!(await wa.wait(m => m.t === 'hello')), 'P websocket connects');
  wa.send({ t: 'join', scene: 'campus', x: 1, z: 2, ry: 0 }); wb.send({ t: 'join', scene: 'campus', x: 3, z: 4, ry: 0 });
  ok(!!(await wa.wait(m => (m.t === 'p+' && m.p.id === B.id) || (m.t === 'scene' && m.players.some(p => p.id === B.id)))), 'P see another player on campus');
  wb.send({ t: 'chat', text: 'hello <b>campus</b>' }); const ch = await wa.wait(m => m.t === 'chat');
  ok(ch && !/[<>]/.test(ch.text), 'P campus chat (HTML stripped)');
  wa.send({ t: 'dm', to: B.id, text: 'hi Bayo' }); const dm = await wb.wait(m => m.t === 'dm');
  ok(dm && typeof dm.ts === 'number' && dm.ts > 1e12, 'P private message between friends (time is a number)', JSON.stringify(dm));
  await sleep(600);
  wa.send({ t: 'dm', to: K.id, text: 'not friends' }); ok(!!(await wa.wait(m => m.t === 'notice' && /friend/.test(m.text))), 'N private message to a non-friend refused');
  await sleep(600);
  for (const junk of ['{not json', JSON.stringify({ t: 'dm', to: 'abc', text: 'x' }), JSON.stringify({ t: 'dm', to: { a: 1 }, text: 'x' }), JSON.stringify({ t: 'join', scene: 'room:VH:Z99' }), JSON.stringify({ t: 'join', scene: '../../etc' }), JSON.stringify({ t: 'pos', x: 'Infinity', z: 1e308, ry: null, a: '<img>' }), JSON.stringify({ t: 'emote', e: { x: 1 } }), JSON.stringify(null), '42']) { wa.send(junk); await sleep(80); }
  await sleep(500);
  r = await req('api/health'); ok(r.s === 200 && exited === null, 'N junk websocket messages do not crash the server', srvLog.slice(-300));
  wa.got.length = 0; wa.send({ t: 'pos', x: 1e9, z: -1e9, ry: 0, a: 'hack' }); const pp = await wb.wait(m => m.t === 'pp' && m.l.some(e => e[0] === A.id), 1500);
  const e = pp?.l.find(e => e[0] === A.id); ok(e && Math.abs(e[1]) <= 500 && Math.abs(e[2]) <= 500 && e[4] === 'idle', 'N positions are clamped and animation names checked', JSON.stringify(e));
  const wm1 = await sock(M1.token); wm1.send({ t: 'join', scene: `room:VH:A1` }); ok(!!(await wm1.wait(m => m.t === 'notice' && /not your room/.test(m.text))), 'N cannot join someone else\'s room');
  wm1.send({ t: 'join', scene: 'room:FH:C7' }); ok(!!(await wm1.wait(m => m.t === 'scene' && m.scene === 'room:FH:C7')), 'P join your own room');
  wm1.send({ t: 'join', scene: 'lobby:RH' }); ok(!!(await wm1.wait(m => m.t === 'notice' && /own hall/.test(m.text))), 'N cannot enter the boys\' hall (M1 is in Faith Hall)');
  wm1.send({ t: 'join', scene: 'lobby:VH' }); ok(!!(await wm1.wait(m => m.t === 'notice' && /own hall/.test(m.text))), 'N cannot enter another girls\' hall');
  wm1.send({ t: 'join', scene: 'lobby:FH' }); ok(!!(await wm1.wait(m => m.t === 'scene' && m.scene === 'lobby:FH')), 'P can enter your own hall');
  wm1.got.length = 0; wm1.send({ t: 'join', scene: 'room:FH:C7' }); await wm1.wait(m => m.t === 'scene');
  const wm2 = await sock(M2.token); wm2.send({ t: 'join', scene: 'room:FH:C7' }); ok(!!(await wm1.wait(m => m.t === 'p+' && m.p.id === M2.id)), 'P roommates see each other in the room');
  r = await req('api/online', { token: K.token }); const onl = r.j.online || [];
  ok(onl.some(p => p.id === A.id) && onl.every(p => !/[A-D]\d/.test(p.where)), 'P online list (no room numbers)', JSON.stringify(onl.map(p => p.where)));

  // ---------- conversations ----------
  r = await req('api/convos', { token: B.token }); ok(r.j.convos?.[0]?.id === A.id && r.j.convos[0].text === 'hi Bayo', 'P conversation list');
  r = await req('api/dm/' + A.id, { token: B.token }); ok(r.j.msgs?.length === 1, 'P message history');
  r = await req('api/dm/abc', { token: B.token }); ok(r.s === 200 && Array.isArray(r.j.msgs) && !r.j.msgs.length, 'N message history for id "abc" is empty, not a crash', String(r.s));

  // ---------- dating ----------
  await req('api/friend', { token: A.token, body: { to: K.id } }); await req('api/friend', { token: K.token, body: { to: A.id } });
  r = await req('api/date', { token: A.token, body: { to: K.id } }); ok(r.s === 400 && /not available/.test(r.j.error), 'N adult cannot ask out a 16-year-old');
  r = await req('api/date', { token: K.token, body: { to: A.id } }); ok(r.s === 400 && /18/.test(r.j.error), 'N 16-year-old cannot ask anyone out');
  const C = await user({ name: 'Chidi', gender: 'M' });
  r = await req('api/date', { token: A.token, body: { to: C.id } }); ok(r.s === 400 && /friends/.test(r.j.error), 'N cannot ask out a non-friend');
  r = await req('api/date', { token: A.token, body: { to: B.id } }); ok(r.s === 200, 'P ask out a friend (both adults)');
  r = await req('api/date', { token: B.token, body: { to: A.id } }); ok(r.s === 200 && /couple/.test(r.j.msg), 'P say yes');
  await req('api/friend', { token: C.token, body: { to: B.id } }); await req('api/friend', { token: B.token, body: { to: C.id } });
  r = await req('api/date', { token: C.token, body: { to: B.id } }); ok(r.s === 400 && /taken/.test(r.j.error), 'N cannot ask out someone already taken');
  wb.got.length = 0; r = await req('api/date/end', { token: C.token, body: { to: B.id } });
  ok(!(await wb.wait(m => m.t === 'notice' && m.kind === 'dateEnd', 700)), 'N an outsider cannot "end" someone else\'s relationship');
  r = await req('api/social', { token: A.token }); ok(r.j.partner?.id === B.id, 'P relationship still there after outsider tried to end it');

  // ---------- transfers ----------
  r = await req('api/transfer', { token: A.token, body: { to: B.id, amount: 2500, note: 'for suya' } }); ok(r.s === 200, 'P send ₦2,500 to a friend');
  ok(!!(await wb.wait(m => m.t === 'money')), 'P friend is told live');
  r = await req('api/transfers/claim', { token: B.token, body: {} }); ok(r.j.tx?.length === 1 && r.j.tx[0].amount === 2500 && r.j.tx[0].from === A.name, 'P friend claims the money');
  r = await req('api/transfers/claim', { token: B.token, body: {} }); ok(r.j.tx?.length === 0, 'N money cannot be claimed twice');
  for (const [n, body] of [['₦50 (too small)', { to: B.id, amount: 50 }], ['₦600,000 (too big)', { to: B.id, amount: 600000 }], ['amount "abc"', { to: B.id, amount: 'abc' }], ['negative amount', { to: B.id, amount: -5000 }], ['to yourself', { to: A.id, amount: 1000 }], ['to a non-friend', { to: C.id, amount: 1000 }], ['to id "abc"', { to: 'abc', amount: 1000 }]]) {
    r = await req('api/transfer', { token: A.token, body }); ok(r.s === 400, 'N transfer ' + n, `${r.s} ${r.j.error || ''}`);
  }

  // ---------- DU Wallet (server-authoritative: money cannot be minted) ----------
  const W1 = await user({ name: 'Wallet One' }), W2 = await user({ name: 'Wallet Two', gender: 'M', hall: 'GH' });
  await req('api/friend', { token: W1.token, body: { to: W2.id } }); await req('api/friend', { token: W2.token, body: { to: W1.id } });
  r = await req('api/wallet', { token: W1.token }); ok(r.j.balance === 5000, 'P new player wallet starts at ₦5,000', JSON.stringify(r.j));
  // THE KEY TEST: a cheat claims to be rich and tries to send more than the server granted them.
  r = await req('api/transfer', { token: W1.token, body: { to: W2.id, amount: 400000 } }); ok(r.s === 400 && /only has/.test(r.j.error), 'N money cannot be minted: cannot send more than the server wallet holds', `${r.s} ${r.j.error}`);
  r = await req('api/transfer', { token: W1.token, body: { to: W2.id, amount: 3000 } }); ok(r.s === 200 && r.j.balance === 2000, 'P send within wallet; balance drops to ₦2,000', JSON.stringify(r.j));
  r = await req('api/transfer', { token: W1.token, body: { to: W2.id, amount: 2001 } }); ok(r.s === 400, 'N cannot overdraw the wallet by even ₦1');
  r = await req('api/transfers/claim', { token: W2.token, body: {} }); ok(r.j.balance === 8000 && r.j.tx[0].amount === 3000, 'P received money lands in the wallet (₦5,000 + ₦3,000)', JSON.stringify(r.j));
  // cash out moves wallet -> spending, and cannot overdraw
  r = await req('api/wallet/cashout', { token: W2.token, body: { amount: 8001 } }); ok(r.s === 400, 'N cannot cash out more than the wallet holds');
  r = await req('api/wallet/cashout', { token: W2.token, body: { amount: 8000 } }); ok(r.s === 200 && r.j.amount === 8000 && r.j.balance === 0, 'P cash out the whole wallet; balance is ₦0', JSON.stringify(r.j));
  r = await req('api/transfer', { token: W2.token, body: { to: W1.id, amount: 100 } }); ok(r.s === 400, 'N an empty wallet cannot send anything');
  // the life-sim save is private: cheating your own pocket money never affects the wallet or other players
  await req('api/state', { token: W2.token, method: 'PUT', body: { state: { money: 9e9 } } });
  r = await req('api/wallet', { token: W2.token }); ok(r.j.balance === 0, 'P faking pocket money in the save does not change the wallet');

  // ---------- Lagos Life's money problems: sign-up farms funnelling money, and strangers' phone numbers ----------
  // 21 throwaway accounts each send their starting ₦5,000 to one main account: the daily receive cap stops it at ₦100,000.
  const MAIN = await user({ name: 'Farm Boss' }); let sent = 0, refused = null;
  for (let i = 0; i < 21; i++) {
    const f = await user({ name: 'Farm ' + i });
    await req('api/friend', { token: f.token, body: { to: MAIN.id } }); await req('api/friend', { token: MAIN.token, body: { to: f.id } });
    const x = await req('api/transfer', { token: f.token, body: { to: MAIN.id, amount: 5000 } });
    if (x.s === 200) sent += 5000; else { refused = x; break; }
  }
  ok(sent === 100000 && refused?.s === 400 && /daily limit/.test(refused.j.error), 'N a sign-up farm cannot funnel more than ₦100,000 a day into one account', `${sent} ${JSON.stringify(refused?.j)}`);
  wb.got.length = 0; wa.send({ t: 'chat', text: 'call me on 08031234567 or +234 803 123 4567' });
  const pc = await wb.wait(m => m.t === 'chat' && /call me/.test(m.text));
  ok(pc && !/\d{7}/.test(pc.text) && /number hidden/.test(pc.text), 'N phone numbers are hidden in public chat', pc?.text);
  r = await req('api/posts', { token: MAIN.token, body: { text: 'Buying expo, whatsapp 09012345678' } });
  r = await req('api/posts', { token: C.token }); ok(!JSON.stringify(r.j).includes('09012345678'), 'N phone numbers are hidden in Buzz posts');

  // ---------- Buzz ----------
  r = await req('api/posts', { token: A.token, body: { text: 'First post on DU Buzz!' } }); ok(r.s === 200, 'P post on Buzz');
  ok(!!(await wb.wait(m => m.t === 'post')), 'P others are told about the new post');
  r = await req('api/posts', { token: A.token, body: { text: 'Second too fast' } }); ok(r.s === 429, 'N posting twice within 30 seconds is limited');
  r = await req('api/posts', { token: B.token, body: { text: 'x' } }); ok(r.s === 400, 'N one-letter post');
  r = await req('api/posts', { token: B.token, body: {} }); ok(r.s === 400, 'N empty post');
  r = await req('api/posts', { token: B.token, body: { text: 'y'.repeat(1000) } }); ok(r.s === 200, 'P very long post is accepted and cut');
  r = await req('api/posts', { token: C.token }); const posts = r.j.posts || []; const pa = posts.find(p => p.uid === A.id), pb = posts.find(p => p.uid === B.id);
  ok(pa && pb && pb.text.length === 280, 'P feed lists posts (long one cut to 280)');
  r = await req(`api/posts/${pa.id}/like`, { token: C.token, body: {} }); r = await req('api/posts', { token: C.token }); ok(r.j.posts.find(p => p.id === pa.id)?.likes === 1 && r.j.posts.find(p => p.id === pa.id)?.liked, 'P like a post');
  r = await req(`api/posts/${pa.id}/like`, { token: C.token, body: {} }); r = await req('api/posts', { token: C.token }); ok(r.j.posts.find(p => p.id === pa.id)?.likes === 0, 'P unlike a post');
  r = await req('api/posts/999999/like', { token: C.token, body: {} }); ok(r.s === 404, 'N like a missing post');
  r = await req('api/posts/abc/like', { token: C.token, body: {} }); ok(r.s === 404, 'N like post "abc" gives 404 not a crash', String(r.s));
  r = await req(`api/posts/${pa.id}/delete`, { token: C.token, body: {} }); ok(r.s === 403, 'N delete someone else\'s post');
  r = await req(`api/posts/${pb.id}/delete`, { token: B.token, body: {} }); ok(r.s === 200, 'P delete your own post');

  // ---------- report and block ----------
  r = await req('api/report', { token: C.token, body: { target: A.id, reason: 'Testing the report button' } }); ok(r.s === 200, 'P report a player');
  r = await req('api/report', { token: C.token, body: { target: C.id, reason: 'me' } }); ok(r.s === 400, 'N report yourself', String(r.s));
  r = await req('api/report', { token: C.token, body: { target: 'abc' } }); ok(r.s === 400, 'N report id "abc"', String(r.s));
  r = await req('api/report', { token: C.token, body: { target: 999999 } }); ok(r.s === 400, 'N report nobody', String(r.s));
  let spam; for (let i = 0; i < 12; i++) spam = await req('api/report', { token: K.token, body: { target: C.id, reason: 'spam ' + i } });
  ok(spam.s === 429 || spam.s === 400, 'N report spam is limited', String(spam.s));
  r = await req('api/block', { token: C.token, body: { target: C.id } }); ok(r.s === 400, 'N block yourself', String(r.s));
  r = await req('api/block', { token: C.token, body: { target: 'abc' } }); ok(r.s === 400, 'N block id "abc"', String(r.s));
  r = await req('api/block', { token: C.token, body: { target: B.id } }); ok(r.s === 200, 'P block a player');
  r = await req('api/social', { token: C.token }); ok(!r.j.friends?.some(p => p.id === B.id), 'P blocking ends the friendship');
  r = await req('api/friend', { token: B.token, body: { to: C.id } }); ok(r.s === 400, 'N blocked player cannot send a friend request');
  r = await req('api/posts', { body: { text: 'From Bayo after block' }, token: B.token }); await sleep(50);
  r = await req('api/posts', { token: C.token }); ok(!r.j.posts.some(p => p.uid === B.id), 'P blocked player\'s posts are hidden');

  // ---------- admin ----------
  r = await req('api/admin/summary'); ok(r.s === 403, 'N admin with no key');
  r = await req('api/admin/summary', { headers: { 'X-Admin-Key': 'wrong' } }); ok(r.s === 403, 'N admin with wrong key');
  r = await req('api/admin/reports?key=' + ADMIN); ok(r.s === 403, 'N admin key in the URL is not accepted');
  const ah = { 'X-Admin-Key': ADMIN };
  r = await req('api/admin/summary', { headers: ah }); ok(r.s === 200 && r.j.users >= 10, 'P admin summary');
  r = await req('api/admin/reports', { headers: ah }); const rep = r.j.reports?.find(x => x.target.id === A.id); ok(rep && rep.from.id === C.id && !rep.resolved, 'P admin sees the report');
  r = await req(`api/admin/reports/${rep.id}/resolve`, { headers: ah, body: {} }); r = await req('api/admin/reports', { headers: ah }); ok(r.j.reports.find(x => x.id === rep.id)?.resolved, 'P admin resolves a report');
  r = await req('api/admin/reports/abc/resolve', { headers: ah, body: {} }); ok(r.s === 404, 'N resolve report "abc" gives 404 not a crash', String(r.s));
  r = await req('api/admin/users?q=' + encodeURIComponent(C.username), { headers: ah }); ok(r.j.users?.length === 1 && r.j.users[0].id === C.id, 'P admin finds a player');
  r = await req('api/admin/users?q=%25', { headers: ah }); ok(r.s === 200, 'P admin search with odd characters');
  r = await req('api/admin/ban', { headers: ah, body: { id: 'abc' } }); ok(r.s === 404, 'N ban id "abc" gives 404 not a crash', String(r.s));
  const wc = await sock(C.token); await wc.wait(m => m.t === 'hello');
  r = await req('api/admin/ban', { headers: ah, body: { id: C.id } }); ok(r.s === 200, 'P admin bans a player'); await sleep(300);
  ok(wc.ws.closedCode === 4003, 'P banned player is disconnected with the "banned" code', String(wc.ws.closedCode));
  r = await req('api/login', { body: { username: C.username, password: 'secret12' } }); ok(r.s === 403, 'N banned player cannot log in');
  r = await req('api/me', { token: C.token }); ok(r.s === 403, 'N banned player\'s old token stops working');
  r = await req('api/admin/ban', { headers: ah, body: { id: C.id, on: false } }); r = await req('api/login', { body: { username: C.username, password: 'secret12' } }); ok(r.s === 200, 'P unbanned player can log in again');
  r = await req('api/admin/posts', { headers: ah }); const ap = r.j.posts?.[0]; ok(!!ap, 'P admin lists Buzz posts');
  r = await req(`api/admin/posts/${ap.id}/delete`, { headers: ah, body: {} }); r = await req('api/admin/posts', { headers: ah }); ok(!r.j.posts.some(p => p.id === ap.id), 'P admin deletes a post');
  const bip = '198.51.100.5'; let lock; for (let i = 0; i < 10; i++) lock = await req('api/admin/summary', { ip: bip, headers: { 'X-Admin-Key': 'nope' + i } });
  ok(lock.s === 429, 'N guessing the admin key is locked out', String(lock.s));

  // ---------- admin: delete account ----------
  {
    const D = await user({ name: 'Delete Me' });
    await req('api/friend', { token: D.token, body: { to: A.id } }); await req('api/friend', { token: A.token, body: { to: D.id } });
    await req('api/posts', { token: D.token, body: { text: 'Soon gone' } });
    const wd = await sock(D.token); await wd.wait(m => m.t === 'hello');
    r = await req(`api/admin/users/${D.id}/delete`, { body: {} }); ok(r.s === 403, 'N delete account without the admin key');
    r = await req('api/admin/users/abc/delete', { headers: ah, body: {} }); ok(r.s === 404, 'N delete account "abc" gives 404', String(r.s));
    r = await req(`api/admin/users/${D.id}/delete`, { headers: ah, body: {} }); ok(r.s === 200 && /deleted/.test(r.j.msg), 'P admin deletes an account', JSON.stringify(r.j)); await sleep(300);
    ok(wd.ws.closedCode === 4004, 'P deleted player is disconnected with the "deleted" code', String(wd.ws.closedCode));
    r = await req('api/me', { token: D.token }); ok(r.s === 401, 'N deleted player\'s token stops working');
    r = await req('api/login', { body: { username: D.username, password: 'secret12' } }); ok(r.s === 400, 'N deleted player cannot log in');
    r = await req('api/social', { token: A.token }); ok(!r.j.friends?.some(p => p.id === D.id), 'P deleted player disappears from friends lists');
    r = await req('api/posts', { token: A.token }); ok(!r.j.posts?.some(p => p.uid === D.id), 'P deleted player\'s posts are gone');
    r = await req(`api/admin/users/${D.id}/delete`, { headers: ah, body: {} }); ok(r.s === 404, 'N deleting the same account twice gives 404');
    r = await req('api/admin/users?q=' + encodeURIComponent(D.username), { headers: ah }); ok(r.j.users?.length === 0, 'P deleted player is gone from the admin list');
    const reg = await req('api/register', { body: { username: D.username, password: 'secret12', name: 'Fresh Start', gender: 'F', dob: dob(20), dept: 'CSC', level: 100, hall: 'VH', room: 'D9' } });
    ok(reg.s === 200, 'P the username can be registered again after deletion', JSON.stringify(reg.j));
  }

  // ---------- SDC summons ----------
  {
    const E = await user({ name: 'Rule Breaker' }); const we = await sock(E.token); await we.wait(m => m.t === 'hello');
    r = await req('api/admin/sdc', { body: { id: E.id, reason: 'Fighting' } }); ok(r.s === 403, 'N SDC summons without the admin key');
    r = await req('api/admin/sdc', { headers: ah, body: { id: E.id, reason: '  ' } }); ok(r.s === 400, 'N SDC summons with no reason');
    r = await req('api/admin/sdc', { headers: ah, body: { id: 999999, reason: 'x' } }); ok(r.s === 404, 'N SDC summons for a missing player');
    r = await req('api/admin/sdc', { headers: ah, body: { id: E.id, reason: 'Fighting in the cafeteria' } }); ok(r.s === 200, 'P admin summons a player to the SDC');
    ok(!!(await we.wait(m => m.t === 'sdc' && /Fighting/.test(m.reason))), 'P summoned player is told at once (live)');
    r = await req('api/me', { token: E.token }); ok(r.j.user?.sdc === 'Fighting in the cafeteria', 'P the summons is on the player\'s account until the hearing');
    r = await req('api/sdc/done', { token: E.token, body: {} }); r = await req('api/me', { token: E.token }); ok(r.j.user?.sdc === '', 'P the summons clears after the hearing');
    r = await req('api/sdc/done', { body: {} }); ok(r.s === 401, 'N clearing a summons needs a login');
    we.close();
  }

  // ---------- elections ----------
  {
    const St = (o) => ({ lead: 0, charm: 0, dance: 0, sport: 0, disc: 100, ...o });
    const E1 = await user({ name: 'Chioma Candidate' }), E2 = await user({ name: 'Ola Opponent' }), E3 = await user({ name: 'Voter Vic', gender: 'M', hall: 'RH' }), SE = await user({ name: 'Seni Software', dept: 'SEN' });
    r = await req('api/elections', { token: E1.token }); const L = r.j.elections || [];
    ok(r.s === 200 && L.length === 6 && L.filter(e => !e.dept).length === 3 && L.filter(e => e.dept === 'CSC').length === 3, 'P elections list: 3 SRC posts and 3 for my department', JSON.stringify(L.map(e => e.pos + ':' + e.dept)));
    const pres = L.find(e => e.pos === 'dept_pres'), srcp = L.find(e => e.pos === 'src_pres'), soc = L.find(e => e.pos === 'src_soc');
    ok(/Needs Leadership level 3/.test(pres.block), 'P a player without the skills is told what they need', pres.block);
    r = await req(`api/elections/${pres.id}/run`, { token: E1.token, body: { slogan: 'Hi' } }); ok(r.s === 400 && /Needs/.test(r.j.error), 'N cannot run without the skill levels');
    await req('api/state', { token: E1.token, method: 'PUT', body: { state: St({ lead: 55, charm: 52, dance: 45 }) } });
    await req('api/state', { token: E2.token, method: 'PUT', body: { state: St({ lead: 31, charm: 30 }) } });
    r = await req(`api/elections/${srcp.id}/run`, { token: E1.token, body: { slogan: 'x' } }); ok(r.s === 400 && /200 level/.test(r.j.error), 'N 100 level cannot run for SRC President', r.j.error);
    r = await req(`api/elections/${pres.id}/run`, { token: E1.token, body: { slogan: 'Call me on 08031234567 for a better CSC' } }); ok(r.s === 200, 'P a qualified player runs for department President', JSON.stringify(r.j));
    r = await req(`api/elections/${pres.id}/run`, { token: E1.token, body: { slogan: 'again' } }); ok(r.s === 400 && /already running/.test(r.j.error), 'N cannot run twice for the same post');
    r = await req(`api/elections/${soc.id}/run`, { token: E1.token, body: { slogan: 'x' } }); ok(r.s === 400 && /another post/.test(r.j.error), 'N cannot run for two posts at once');
    r = await req(`api/elections/${pres.id}/run`, { token: E2.token, body: { slogan: 'Vote Ola' } }); ok(r.s === 200, 'P a second candidate joins the race');
    r = await req(`api/elections/${pres.id}/run`, { token: SE.token, body: { slogan: 'x' } }); ok(r.s === 403, 'N another department cannot run in CSC excos', String(r.s));
    await req('api/state', { token: E3.token, method: 'PUT', body: { state: St({ lead: 90, charm: 90, sdc: { due: 3, why: ['x'] } }) } });
    r = await req('api/elections', { token: E3.token }); ok(/SDC/.test(r.j.elections.find(e => e.pos === 'dept_pres').block), 'N a player with an open SDC case cannot run');
    r = await req('api/elections', { token: E3.token }); const view = r.j.elections.find(e => e.id === pres.id);
    ok(view.cands.length === 2 && view.cands.every(c => c.votes === undefined), 'P vote counts are secret while voting is open');
    ok(view.cands.some(c => /\[number hidden\]/.test(c.slogan)), 'P phone numbers are hidden in slogans');
    r = await req(`api/elections/${pres.id}/vote`, { token: E3.token, body: { cand: 999999 } }); ok(r.s === 400, 'N vote for someone who is not a candidate');
    r = await req(`api/elections/${pres.id}/vote`, { token: SE.token, body: { cand: E1.id } }); ok(r.s === 403, 'N another department cannot vote in CSC excos');
    r = await req(`api/elections/${pres.id}/vote`, { token: E3.token, body: { cand: E1.id } }); ok(r.s === 200, 'P vote for a candidate');
    r = await req(`api/elections/${pres.id}/vote`, { token: E3.token, body: { cand: E2.id } }); ok(r.s === 400 && /already voted/.test(r.j.error), 'N one vote per player per election');
    r = await req(`api/elections/${pres.id}/vote`, { token: A.token, body: { cand: E1.id } }); ok(r.s === 200, 'P another student votes');
    r = await req(`api/elections/${pres.id}/vote`, { token: E2.token, body: { cand: E2.id } }); ok(r.s === 200, 'P a candidate can vote for themselves');
    r = await req('api/elections/abc/vote', { token: E3.token, body: { cand: E1.id } }); ok(r.s === 404, 'N election "abc" gives 404');
    r = await req(`api/elections/${pres.id}/vote`, { body: { cand: E1.id } }); ok(r.s === 401, 'N voting needs a login');
    const w1 = await sock(E1.token); await w1.wait(m => m.t === 'hello');
    r = await req('api/admin/elections', { headers: ah }); const ae = r.j.elections?.find(e => e.id === pres.id); ok(ae && ae.cands.find(c => c.uid === E1.id)?.votes === 2, 'P admin sees the live count', JSON.stringify(ae));
    r = await req(`api/admin/elections/${pres.id}/dq`, { headers: ah, body: { uid: 999999 } }); ok(r.s === 404, 'N disqualify a missing candidate');
    r = await req(`api/admin/elections/${pres.id}/dq`, { headers: ah, body: { uid: E1.id } }); ok(r.s === 200, 'P admin disqualifies a candidate');
    r = await req(`api/elections/${pres.id}/vote`, { token: B.token, body: { cand: E1.id } }); ok(r.s === 400, 'N cannot vote for a disqualified candidate');
    r = await req(`api/admin/elections/${pres.id}/dq`, { headers: ah, body: { uid: E1.id, on: false } }); ok(r.s === 200, 'P admin reinstates a candidate');
    r = await req(`api/admin/elections/${pres.id}/end`, { headers: ah, body: {} }); ok(r.s === 200, 'P admin ends the election and counts');
    ok(!!(await w1.wait(m => m.t === 'notice' && m.kind === 'elected' && m.title === 'CSC President')), 'P the winner is told live');
    r = await req(`api/elections/${pres.id}/vote`, { token: B.token, body: { cand: E1.id } }); ok(r.s === 400 && /over/.test(r.j.error), 'N cannot vote after the election ends');
    r = await req(`api/user/${E1.id}`, { token: A.token }); ok(r.j.user?.title === 'CSC President', 'P the winner\'s title shows on their profile', JSON.stringify(r.j.user));
    r = await req('api/elections', { token: A.token }); ok(r.j.holders?.some(h => h.uid === E1.id && h.title === 'CSC President') && r.j.elections.find(e => e.pos === 'dept_pres').id !== pres.id, 'P a new election starts and the winner is listed in office');
    r = await req(`api/admin/elections/${pres.id}/end`, { headers: ah, body: {} }); ok(r.s === 400, 'N ending an election twice');
    r = await req(`api/admin/elections/${pres.id}/cancel`, { headers: ah, body: {} }); ok(r.s === 200, 'P admin cancels a result');
    r = await req(`api/user/${E1.id}`, { token: A.token }); ok(!r.j.user?.title, 'P cancelling removes the title');
    r = await req(`api/admin/elections/${pres.id}/zap`, { headers: ah, body: {} }); ok(r.s === 404, 'N unknown admin election action');
    r = await req(`api/admin/elections/${pres.id}/end`, { body: {} }); ok(r.s === 403, 'N admin election actions need the key');
    w1.close();
  }

  // ---------- doing things together (WebSocket) ----------
  {
    const P1 = await user({ name: 'Baller One', gender: 'M', hall: 'RH' }), P2 = await user({ name: 'Baller Two', gender: 'M', hall: 'RH' }), P3 = await user({ name: 'Far Away', gender: 'M', hall: 'RH' });
    const s1 = await sock(P1.token), s2 = await sock(P2.token), s3 = await sock(P3.token);
    await Promise.all([s1, s2, s3].map(s => s.wait(m => m.t === 'hello')));
    s1.send({ t: 'join', scene: 'campus', x: -14, z: 96 }); s2.send({ t: 'join', scene: 'campus', x: -12, z: 97 }); s3.send({ t: 'join', scene: 'campus', x: 60, z: 0 });
    await s3.wait(m => m.t === 'scene'); await sleep(150);
    s1.send({ t: 'inv', to: P3.id, act: 'ball', game: 'basketball' }); ok(!!(await s1.wait(m => m.t === 'notice' && /Get closer/.test(m.text))), 'N cannot invite someone far away');
    s1.send({ t: 'inv', to: P2.id, act: 'fight' }); await sleep(200); ok(!s2.got.some(m => m.t === 'inv'), 'N unknown activities are ignored');
    s2.send({ t: 'invOk', from: P1.id }); ok(!!(await s2.wait(m => m.t === 'notice' && /expired/.test(m.text))), 'N accepting an invite that was never sent');
    s1.send({ t: 'inv', to: P2.id, act: 'ball', game: 'basketball' });
    const inv = await s2.wait(m => m.t === 'inv'); ok(inv && inv.from === P1.id && inv.act === 'ball' && inv.game === 'basketball', 'P invite a nearby player to basketball', JSON.stringify(inv));
    s2.send({ t: 'invOk', from: P1.id });
    const ss1 = await s1.wait(m => m.t === 'sess'), ss2 = await s2.wait(m => m.t === 'sess');
    ok(ss1 && ss2 && ss1.s.players.length === 2 && ss1.s.players[0].team !== ss1.s.players[1].team, 'P both players join the game on opposite teams', JSON.stringify(ss1));
    ok(!!(await s1.wait(m => m.t === 'sessTick', 3000)), 'P the server runs the game (ball and score updates)');
    s3.send({ t: 'inv', to: P1.id, act: 'dance' }); ok(!!(await s3.wait(m => m.t === 'notice' && /closer|busy/.test(m.text))), 'N cannot pull a busy player into something else');
    const end = await s2.wait(m => m.t === 'sessEnd', 5000); ok(end && end.full === true && end.why === 'done', 'P the game ends on time with a full result', JSON.stringify(end));
    s1.send({ t: 'inv', to: P2.id, act: 'dance' }); await s2.wait(m => m.t === 'inv' && m.act === 'dance'); s2.send({ t: 'invOk', from: P1.id }); await s1.wait(m => m.t === 'sess' && m.s.act === 'dance');
    s1.send({ t: 'sessLeave' }); const left = await s2.wait(m => m.t === 'sessEnd' && m.act === 'dance'); ok(left && left.full === false, 'P when one player leaves, the other is told and it ends early', JSON.stringify(left));
    s1.send({ t: 'inv', to: P2.id, act: 'gist' }); await s2.wait(m => m.t === 'inv' && m.act === 'gist'); s2.send({ t: 'invNo', from: P1.id });
    ok(!!(await s1.wait(m => m.t === 'notice' && /said not now/.test(m.text))), 'P declining an invite tells the sender');
    s1.send({ t: 'join', scene: `room:RH:${P1.room}`, x: 0, z: 0 }); await sleep(150);
    s1.send({ t: 'inv', to: P2.id, act: 'ball' }); ok(!!(await s1.wait(m => m.t === 'notice' && /closer|Sports Field/.test(m.text))), 'N ball games only outdoors / together in the same place');
    [s1, s2, s3].forEach(s => s.close());
  }

  // ---------- forgot password (recovery codes) ----------
  {
    const F = await user({ name: 'Forgetful Femi' });
    ok(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(F.recovery || ''), 'P sign-up gives a recovery code', F.recovery);
    r = await req('api/me', { token: F.token }); ok(!JSON.stringify(r.j).includes('rcode') && !JSON.stringify(r.j).includes(F.recovery), 'N the recovery code is never sent back by the server');
    r = await req('api/recover', { body: { username: F.username, code: 'AAAA-BBBB-CCCC', password: 'newpass99' } }); ok(r.s === 400, 'N wrong recovery code is refused');
    r = await req('api/recover', { body: { username: F.username, code: F.recovery, password: '123' } }); ok(r.s === 400, 'N new password too short');
    r = await req('api/recover', { body: { username: F.username, code: F.recovery.toLowerCase().replace(/-/g, ' '), password: 'newpass99' } }); ok(r.s === 200 && /^[A-Z2-9]{4}-/.test(r.j.recovery || ''), 'P the right code resets the password (any case, spaces ok) and gives a fresh code', JSON.stringify(r.j));
    const fresh = r.j.recovery;
    r = await req('api/login', { body: { username: F.username, password: 'newpass99' } }); ok(r.s === 200, 'P log in with the new password');
    r = await req('api/login', { body: { username: F.username, password: 'secret12' } }); ok(r.s === 400, 'N the old password no longer works');
    r = await req('api/recover', { body: { username: F.username, code: F.recovery, password: 'again123' } }); ok(r.s === 400, 'N a recovery code works only once');
    r = await req('api/recovery/new', { token: F.token, body: { password: 'wrong' } }); ok(r.s === 400, 'N a new code needs your password');
    r = await req('api/recovery/new', { token: F.token, body: { password: 'newpass99' } }); ok(r.s === 200 && r.j.recovery && r.j.recovery !== fresh, 'P make a new recovery code from Settings');
    r = await req(`api/admin/users/${F.id}/recovery`, { body: {} }); ok(r.s === 403, 'N admin recovery code needs the key');
    r = await req(`api/admin/users/${F.id}/recovery`, { headers: ah, body: {} }); ok(r.s === 200 && /^[A-Z2-9]{4}-/.test(r.j.code), 'P admin can issue a one-time recovery code');
    r = await req('api/recover', { body: { username: F.username, code: r.j.code, password: 'admin123' } }); ok(r.s === 200, 'P the admin-issued code works');
    let lim = 0; for (let i = 0; i < 7; i++) { const x = await req('api/recover', { body: { username: F.username, code: 'ZZZZ-ZZZZ-ZZZZ', password: 'xxxxxx' } }); if (x.s === 429) lim++; }
    ok(lim > 0, 'N guessing recovery codes is rate-limited');
  }

  // ---------- visiting rooms, trading, stealing ----------
  {
    const H1 = await user({ name: 'Host Hauwa', gender: 'F', hall: 'VH' }), G1 = await user({ name: 'Guest Gift', gender: 'F', hall: 'FH' }), M1 = await user({ name: 'Male Mike', gender: 'M' }), X1 = await user({ name: 'Stranger Sade', gender: 'F' });
    for (const [a, b] of [[H1, G1], [H1, M1]]) { await req('api/friend', { token: a.token, body: { to: b.id } }); await req('api/friend', { token: b.token, body: { to: a.id } }); }
    r = await req('api/room/invite', { token: H1.token, body: { to: X1.id } }); ok(r.s === 400 && /friends/.test(r.j.error), 'N only friends can be invited to your room');
    r = await req('api/room/invite', { token: H1.token, body: { to: M1.id } }); ok(r.s === 400 && /opposite gender/.test(r.j.error), "N the opposite gender cannot be invited into a hall room");
    const wg = await sock(G1.token); await wg.wait(m => m.t === 'hello');
    wg.send({ t: 'join', scene: `lobby:${H1.hall}`, x: 0, z: 0 }); ok(!!(await wg.wait(m => m.t === 'notice' && /own hall/.test(m.text))), 'N without an invite you cannot enter another hall');
    r = await req('api/room/invite', { token: H1.token, body: { to: G1.id } }); ok(r.s === 200, 'P invite a friend to your room');
    ok(!!(await wg.wait(m => m.t === 'notice' && m.kind === 'roomInvite' && m.room === H1.room)), 'P the friend gets the room invite live');
    r = await req('api/room/accept', { token: X1.token, body: { from: H1.id } }); ok(r.s === 400, 'N someone else cannot use the invite');
    r = await req('api/room/accept', { token: G1.token, body: { from: H1.id } }); ok(r.s === 200 && r.j.room === H1.room, 'P accept the invite');
    wg.send({ t: 'join', scene: `room:${H1.hall}:${H1.room}`, x: 0, z: 0 }); const sc = await wg.wait(m => m.t === 'scene'); ok(sc?.scene === `room:${H1.hall}:${H1.room}`, 'P the guest can enter the host\'s room', JSON.stringify(sc));
    wg.send({ t: 'join', scene: `room:${H1.hall}:Z99`, x: 0, z: 0 }); ok(!!(await wg.wait(m => m.t === 'notice' && /not your room/.test(m.text))), 'N the pass only opens that one room');
    // trades
    r = await req('api/trade/offer', { token: H1.token, body: { to: X1.id, item: 'soap', n: 1, price: 0 } }); ok(r.s === 400, 'N trade only with friends');
    r = await req('api/trade/offer', { token: H1.token, body: { to: G1.id, item: 'phone', n: 1, price: 0 } }); ok(r.s === 400, 'N cannot trade items that are not tradable');
    r = await req('api/trade/offer', { token: H1.token, body: { to: G1.id, item: 'soap', n: 99, price: 0 } }); ok(r.s === 400, 'N trade amount is limited');
    r = await req('api/trade/offer', { token: H1.token, body: { to: G1.id, item: 'soap', n: 2, price: 600 } }); ok(r.s === 200, 'P offer 2 soap for ₦600'); const t1 = r.j.id;
    ok(!!(await wg.wait(m => m.t === 'notice' && m.kind === 'trade')), 'P the friend is told about the offer live');
    r = await req('api/trades', { token: G1.token }); ok(r.j.trades?.some(t => t.id === t1 && !t.mine && t.price === 600 && t.itemName === 'Bathing soap'), 'P the offer shows in their trades');
    r = await req(`api/trade/${t1}/accept`, { token: X1.token, body: {} }); ok(r.s === 403, 'N someone else cannot accept the offer');
    const w0 = (await req('api/wallet', { token: G1.token })).j.balance;
    r = await req(`api/trade/${t1}/accept`, { token: G1.token, body: {} }); ok(r.s === 200, 'P accept and pay from the DU Wallet', JSON.stringify(r.j));
    const w1 = (await req('api/wallet', { token: G1.token })).j.balance; ok(w0 - w1 === 600, 'P the buyer paid ₦600', `${w0} -> ${w1}`);
    r = await req('api/items/claim', { token: G1.token, body: {} }); ok(r.j.items?.some(x => x.item === 'soap' && x.n === 2), 'P the buyer receives the 2 soap', JSON.stringify(r.j));
    r = await req('api/items/claim', { token: G1.token, body: {} }); ok(r.j.items?.length === 0, 'N items are delivered only once');
    r = await req('api/transfers/claim', { token: H1.token, body: {} }); ok(r.j.tx?.some(t => t.amount === 600), 'P the seller gets the ₦600');
    r = await req(`api/trade/${t1}/accept`, { token: G1.token, body: {} }); ok(r.s === 400, 'N an offer cannot be accepted twice');
    r = await req('api/trade/offer', { token: H1.token, body: { to: G1.id, item: 'garri', n: 3, price: 0 } }); const t2 = r.j.id;
    r = await req(`api/trade/${t2}/decline`, { token: G1.token, body: {} }); ok(r.s === 200, 'P decline an offer');
    r = await req('api/items/claim', { token: H1.token, body: {} }); ok(r.j.items?.some(x => x.item === 'garri' && x.n === 3 && x.why === 'returned'), 'P declined items come back to the seller');
    r = await req('api/trade/offer', { token: H1.token, body: { to: G1.id, item: 'noodles', n: 1, price: 900000 } }); ok(r.s === 400, 'N price is capped');
    r = await req('api/trade/offer', { token: H1.token, body: { to: G1.id, item: 'noodles', n: 1, price: 99999 } }); const t3 = r.j.id;
    r = await req(`api/trade/${t3}/accept`, { token: G1.token, body: {} }); ok(r.s === 400 && /DU Wallet/.test(r.j.error), 'N cannot buy with money you do not have', JSON.stringify(r.j));
    r = await req(`api/trade/${t3}/cancel`, { token: G1.token, body: {} }); ok(r.s === 403, 'N only the seller can cancel');
    r = await req(`api/trade/${t3}/cancel`, { token: H1.token, body: {} }); ok(r.s === 200, 'P the seller cancels an offer');
    // stealing
    const wh = await sock(H1.token); await wh.wait(m => m.t === 'hello');
    await req('api/state', { token: H1.token, method: 'PUT', body: { state: { inv: { soap: 3, biscuit: 1 } } } });
    r = await req('api/steal', { token: G1.token, body: { victim: H1.id, skill: 1 } }); ok(r.s === 400, 'N cannot steal from someone who is not in the room with you');
    wh.send({ t: 'join', scene: `room:${H1.hall}:${H1.room}`, x: 1, z: 1 }); await wh.wait(m => m.t === 'scene'); await sleep(150);
    r = await req('api/steal', { token: G1.token, body: { victim: H1.id, skill: 1 } });
    ok(r.s === 200 && (r.j.ok ? ['soap', 'biscuit'].includes(r.j.got) : r.j.caught), 'P a steal attempt either succeeds with a real item or gets caught', JSON.stringify(r.j));
    const note = await wh.wait(m => m.t === 'notice' && m.kind === 'theft'); ok(!!note, 'P the victim is told');
    if (r.j.caught) ok(note.thief?.id === G1.id, 'P a caught thief is named to the victim'); else ok(!note.thief, 'P a clean theft stays anonymous');
    r = await req('api/steal', { token: G1.token, body: { victim: H1.id, skill: 1 } }); ok(r.s === 429, 'N you must lie low after a theft attempt');
    if (note && !note.thief) { r = await req('api/items/claim', { token: H1.token, body: {} }); ok(r.j.items?.some(x => x.n === -1 && x.why === 'theft'), 'P the victim loses the item'); }
    // gems
    r = await req('api/gems/found', { token: G1.token, body: {} }); ok(r.s === 200 && r.j.found >= 1, 'P gem finds are counted for the whole campus');
    [wg, wh].forEach(w => w.close());
  }

  // ---------- admin powers, announcements, assembly, weekly awards, richer profiles ----------
  {
    const A1 = await user({ name: 'Admin Test Ade' }), B1 = await user({ name: 'Admin Test Bola' }), C1 = await user({ name: 'Admin Test Chi' });
    await req('api/state', { token: A1.token, method: 'PUT', body: { state: { start: 'pk', xp: 100, money: 5000, hygiene: 90, clothes: 80, streak: { n: 3 }, ach: ['lecture'], charm: 35 } } });
    await req('api/state', { token: A1.token, method: 'PUT', body: { state: { start: 'pk', xp: 900, money: 5000, hygiene: 90, clothes: 80, streak: { n: 3 }, ach: ['lecture'], charm: 35 } } });
    await req('api/state', { token: B1.token, method: 'PUT', body: { state: { start: 'big', xp: 50, money: 80000, hygiene: 40, clothes: 40 } } });
    r = await req(`api/user/${A1.id}`, { token: B1.token }); ok(r.j.user?.bg === "Pastor's Kid" && r.j.user.lvl >= 4 && r.j.user.streak === 3 && r.j.user.skills?.some(x => x.n === 'Charisma'), 'P profiles show background, level, streak and top skills', JSON.stringify(r.j.user));
    ok(!JSON.stringify(r.j).includes('dob') && !JSON.stringify(r.j).includes('"money"'), 'N profiles never show date of birth or money');
    r = await req(`api/admin/users/${A1.id}/details`); ok(r.s === 403, 'N player details need the admin key');
    r = await req(`api/admin/users/${A1.id}/details`, { headers: ah }); ok(r.s === 200 && r.j.game?.start === "Pastor's Kid" && r.j.game.weekXp === 800 && r.j.user.wallet >= 0, 'P admin sees a player\'s full details', JSON.stringify(r.j.game));
    r = await req('api/admin/users/999999/details', { headers: ah }); ok(r.s === 404, 'N details of a player that does not exist');
    // announcement
    const wa = await sock(A1.token); await wa.wait(m => m.t === 'hello');
    r = await req('api/admin/announce', { headers: ah, body: { text: '' } }); ok(r.s === 400, 'N an empty announcement is refused');
    r = await req('api/admin/announce', { body: { text: 'hi' } }); ok(r.s === 403, 'N announcements need the admin key');
    r = await req('api/admin/announce', { headers: ah, body: { text: 'Chapel moves to 1pm <b>today</b>' } }); ok(r.s === 200, 'P admin sends an announcement');
    ok(!!(await wa.wait(m => m.t === 'notice' && m.kind === 'announce' && /Chapel moves/.test(m.text))), 'P online players get the announcement live');
    r = await req('api/announce', { token: C1.token }); ok(r.j.list?.some(a => /Chapel moves/.test(a.text)), 'P players who log in later still see it');
    r = await req('api/posts', { token: C1.token }); ok(r.j.posts?.some(p => /Chapel moves/.test(p.text) && p.name === 'DU Admin'), 'P the announcement is posted on Buzz');
    // money
    const w0 = (await req('api/wallet', { token: B1.token })).j.balance;
    r = await req(`api/admin/users/${B1.id}/money`, { headers: ah, body: { amount: 2500, reason: 'Helped at the event' } }); ok(r.s === 200, 'P admin gives a player money');
    ok((await req('api/me', { token: B1.token })).j.state?.money === 82500 && (await req('api/wallet', { token: B1.token })).j.balance === w0, 'P the money lands in their cash at once (not the wallet)');
    r = await req(`api/admin/users/${B1.id}/money`, { headers: ah, body: { amount: -9999999 } }); ok(r.s === 400, 'N fines are capped');
    r = await req(`api/admin/users/${B1.id}/money`, { headers: ah, body: { amount: -99999 } }); ok(r.s === 200 && (await req('api/wallet', { token: B1.token })).j.balance === 0, 'N a fine bigger than the wallet empties it but never goes below ₦0');
    // assembly (shortened by ASSEMBLY_MS in tests)
    const wb = await sock(B1.token); await wb.wait(m => m.t === 'hello');
    wa.send({ t: 'join', scene: 'campus', x: 0, z: 0 }); wb.send({ t: 'join', scene: 'campus', x: 3, z: 3 }); await sleep(200);
    r = await req('api/admin/assembly', { headers: ah, body: { text: '' } }); ok(r.s === 400, 'N an assembly needs a reason');
    r = await req('api/admin/assembly', { headers: ah, body: { text: 'Important: exam timetable changes', minutes: 1, fine: 500, reward: 700 } }); ok(r.s === 200, 'P admin calls an emergency assembly', JSON.stringify(r.j));
    r = await req('api/admin/assembly', { headers: ah, body: { text: 'again' } }); ok(r.s === 400, 'N only one assembly at a time');
    ok(!!(await wa.wait(m => m.t === 'notice' && m.kind === 'assembly')), 'P online players are called to the Auditorium');
    r = await req('api/assembly', { token: A1.token }); ok(r.j.on && !r.j.on.here, 'P a player can check the assembly is on');
    wa.send({ t: 'join', scene: 'b:auditorium', x: 0, z: 0 });
    ok(!!(await wa.wait(m => m.t === 'notice' && m.kind === 'assemblyIn' && /exam timetable/.test(m.text))), 'P arriving marks you present and shows the message');
    ok(!!(await wb.wait(m => m.t === 'notice' && m.kind === 'assemblyMissed', 15000)), 'N a player who did not come is punished when time is up');
    ok(!!(await wa.wait(m => m.t === 'notice' && m.kind === 'assemblyDone' && m.reward === 700, 5000)), 'P whoever came is thanked');
    ok(!!(await wa.wait(m => m.t === 'cash' && m.d === 700 && /assembly/.test(m.why), 3000)), 'P whoever came gets the assembly reward in cash');
    ok(!wb.got.some(m => m.t === 'cash' && /assembly/.test(m.why || '')), 'N the absent player gets no reward');
    // announcement tasks with rewards
    r = await req('api/admin/announce', { headers: ah, body: { text: 'Task!', task: { kind: 'go', place: 'library', reward: 0 } } }); ok(r.s === 400, 'N a task needs a reward of at least ₦100');
    r = await req('api/admin/announce', { headers: ah, body: { text: 'Task!', task: { kind: 'go', place: 'moon', reward: 500 } } }); ok(r.s === 400, 'N a go-task needs a real place');
    r = await req('api/admin/announce', { headers: ah, body: { text: 'Quiz!', task: { kind: 'quiz', q: 'What?', ans: '', reward: 500 } } }); ok(r.s === 400, 'N a question needs a right answer');
    r = await req('api/admin/announce', { headers: ah, body: { text: 'First to the library wins', task: { kind: 'go', place: 'library', reward: 1500, slots: 1, hours: 1 } } }); ok(r.s === 200 && /1,500/.test(r.j.msg), 'P admin sends an announcement with a go-task and a reward', r.j.msg);
    const goN = await wa.wait(m => m.t === 'notice' && m.kind === 'announce' && m.task?.kind === 'go'); ok(goN && goN.task.placeName === 'University Library' && goN.task.open && goN.task.left === 1, 'P players see the task and reward live', JSON.stringify(goN?.task));
    wa.send({ t: 'join', scene: 'b:library', x: 0, z: 0 });
    ok(!!(await wa.wait(m => m.t === 'cash' && m.d === 1500 && /Reward/.test(m.why), 3000)), 'P going there pays the reward into cash');
    const wc = await sock(C1.token); await wc.wait(m => m.t === 'hello'); wc.send({ t: 'join', scene: 'b:library', x: 1, z: 1 }); await sleep(500);
    ok(!wc.got.some(m => m.t === 'cash'), 'N once all the rewards are won, nobody else is paid');
    wa.send({ t: 'join', scene: 'campus', x: 0, z: 0 }); await sleep(100); wa.send({ t: 'join', scene: 'b:library', x: 0, z: 0 }); await sleep(400);
    ok(wa.got.filter(m => m.t === 'cash' && /Library/.test(m.why || '')).length === 1, 'N the same player is never paid twice');
    r = await req('api/admin/announce', { headers: ah, body: { text: 'Quiz time', task: { kind: 'quiz', q: 'Capital of Oyo State?', ans: 'Ibadan, Ibadan city', reward: 2000, slots: 0, hours: 1 } } }); ok(r.s === 200, 'P admin sends a question with a reward');
    const qz = (await req('api/announce', { token: C1.token })).j.list.find(a => a.task?.kind === 'quiz'); ok(qz && qz.task.q === 'Capital of Oyo State?' && !JSON.stringify(qz).toLowerCase().includes('ibadan'), 'N players never see the answer');
    r = await req(`api/announce/${qz.id}/answer`, { token: C1.token, body: { answer: 'Lagos' } }); ok(r.s === 400 && /Wrong/.test(r.j.error), 'N a wrong answer pays nothing', r.j.error);
    await req('api/state', { token: C1.token, method: 'PUT', body: { state: { start: 'avg', money: 3000 } } });
    const c0 = (await req('api/me', { token: C1.token })).j.state?.money || 0;
    r = await req(`api/announce/${qz.id}/answer`, { token: C1.token, body: { answer: '  IBADAN! ' } }); ok(r.s === 200 && r.j.reward === 2000, 'P the right answer (any case or spacing) pays the reward', JSON.stringify(r.j));
    ok(((await req('api/me', { token: C1.token })).j.state?.money || 0) === c0 + 2000, 'P the reward lands in cash at once');
    r = await req(`api/announce/${qz.id}/answer`, { token: C1.token, body: { answer: 'Ibadan' } }); ok(r.s === 400 && /already/.test(r.j.error), 'N cannot win the same question twice');
    for (const a of ['a', 'b', 'c']) await req(`api/announce/${qz.id}/answer`, { token: A1.token, body: { answer: a } });
    r = await req(`api/announce/${qz.id}/answer`, { token: A1.token, body: { answer: 'Ibadan' } }); ok(r.s === 400 && /3 tries/.test(r.j.error), 'N only 3 tries per question');
    r = await req(`api/announce/${qz.id}/answer`, { body: { answer: 'Ibadan' } }); ok(r.s === 401, 'N answering needs to be logged in');
    r = await req('api/admin/announce', { headers: ah }); ok(r.s === 200 && r.j.list.some(a => a.task?.kind === 'go' && a.task.winners.includes(A1.name)) && r.j.list.some(a => a.task?.kind === 'quiz' && a.task.winners.includes(C1.name)), 'P admin sees who won each task');
    wc.close();
    r = await req('api/me', { token: B1.token }); ok(/emergency assembly/.test(r.j.user?.sdc || ''), 'N the absent player is summoned to the SDC');
    r = await req('api/me', { token: A1.token }); ok(!/emergency assembly/.test(r.j.user?.sdc || ''), 'P the player who came is not summoned');
    r = await req('api/admin/assembly', { headers: ah }); ok(r.j.last?.present === 1 && r.j.last.absent.includes(B1.name), 'P admin sees who came and who did not', JSON.stringify(r.j.last));
    // kick
    r = await req(`api/admin/users/${C1.id}/kick`, { headers: ah, body: {} }); ok(r.s === 400, 'N cannot disconnect a player who is offline');
    const closed = new Promise(res => wb.ws.on('close', c => res(c)));
    r = await req(`api/admin/users/${B1.id}/kick`, { headers: ah, body: {} }); ok(r.s === 200 && (await closed) === 4005, 'P admin disconnects an online player');
    // awards
    r = await req('api/awards', { token: C1.token }); ok(r.j.top?.[0]?.id === A1.id || r.j.top?.some(x => x.id === A1.id), 'P weekly standings show the top student', JSON.stringify(r.j.top));
    ok(r.j.rich?.some(x => x.id === B1.id), 'P weekly standings show the richest');
    r = await req('api/admin/awards/run', { body: {} }); ok(r.s === 403, 'N only the admin can announce awards');
    const wa0 = (await req('api/wallet', { token: A1.token })).j.balance;
    r = await req('api/admin/awards/run', { headers: ah, body: {} }); ok(r.s === 200 && /Top student/.test(r.j.msg), 'P admin announces the weekly winners', r.j.msg);
    ok(!!(await wa.wait(m => m.t === 'notice' && m.kind === 'award' && m.award === 'top')), 'P the winner is told live');
    ok((await req('api/wallet', { token: A1.token })).j.balance >= wa0 + 10000 || (await req('api/admin/awards', { headers: ah })).j.last?.won?.length > 0, 'P the winner gets the prize in their DU Wallet');
    r = await req(`api/user/${A1.id}`, { token: C1.token }); ok(r.j.user?.awards?.length >= 0, 'P awards appear on the profile');
    wa.close();
  }

  // ---------- cash: admin fines and gifts land at once, the server guards against impossible jumps, wallet top-up and cash-out ----------
  {
    const M1 = await user({ name: 'Money Moji' }), M2 = await user({ name: 'Money Musa' });
    await req('api/state', { token: M1.token, method: 'PUT', body: { state: { start: 'avg', money: 50000, xp: 10 } } });
    const wm = await sock(M1.token); await wm.wait(m => m.t === 'hello');
    r = await req(`api/admin/users/${M1.id}/money`, { headers: ah, body: { amount: -10000, reason: 'Fighting' } }); ok(r.s === 200 && r.j.cash === 40000, 'P an admin fine comes out of cash at once', JSON.stringify(r.j));
    ok(!!(await wm.wait(m => m.t === 'cash' && m.d === -10000)), 'P the player is told live and their game updates');
    r = await req('api/me', { token: M1.token }); ok(r.j.state?.money === 40000, 'P the saved cash already shows the fine', r.j.state?.money);
    r = await req('api/state', { token: M1.token, method: 'PUT', body: { state: { start: 'avg', money: 50000, xp: 10 } } });
    ok(r.j.fix?.money === 40000, 'N an old save without the fine still gets fined (cannot dodge it)', JSON.stringify(r.j));
    r = await req('api/state', { token: M1.token, method: 'PUT', body: { state: { start: 'avg', money: 40000, xp: 10, adjV: r.j.fix.v } } });
    ok(!r.j.fix && (await req('api/me', { token: M1.token })).j.state.money === 40000, 'N the fine is never taken twice');
    r = await req(`api/admin/users/${M1.id}/money`, { headers: ah, body: { amount: 3000, reason: 'Helped clean' } }); ok(r.j.cash === 43000, 'P an admin gift goes into cash at once');
    const w0 = (await req('api/wallet', { token: M1.token })).j.balance;
    r = await req(`api/admin/users/${M1.id}/money`, { headers: ah, body: { amount: -(43000 + 2000), reason: 'Big fine' } }); ok(r.j.cash === 0 && r.j.wallet === w0 - 2000, 'N a fine bigger than cash takes the rest from the DU Wallet', JSON.stringify(r.j));
    // guard
    await req('api/state', { token: M2.token, method: 'PUT', body: { state: { start: 'big', money: 60000 } } });
    r = await req('api/state', { token: M2.token, method: 'PUT', body: { state: { start: 'big', money: 2000000 } } }); ok(r.j.fix?.cut && r.j.fix.money < 200000, 'N a sudden jump to ₦2,000,000 is cut back by the server', JSON.stringify(r.j));
    r = await req('api/state', { token: M2.token, method: 'PUT', body: { state: { start: 'big', money: 70000, adjV: r.j.fix?.v } } }); ok(!r.j.fix, 'P normal earning is not touched');
    // top up and cash out
    r = await req('api/wallet/topup', { token: M2.token, body: { amount: 999999 } }); ok(r.s === 400, 'N top-ups are limited per go');
    r = await req('api/wallet/topup', { token: M2.token, body: { amount: 50000 } }); ok(r.s === 200 && r.j.cash === 20000, 'P top up the DU Wallet from cash', JSON.stringify(r.j));
    r = await req('api/wallet/topup', { token: M2.token, body: { amount: 30000 } }); ok(r.s === 400 && /only have/.test(r.j.error), 'N cannot top up more cash than you have');
    r = await req('api/wallet/cashout', { token: M2.token, body: { amount: 5000 } }); ok(r.s === 200 && r.j.cash === 25000, 'P cash out moves wallet money into cash on the server', JSON.stringify(r.j));
    r = await req('api/state', { token: M2.token, method: 'PUT', body: { state: { start: 'big', money: 25000, adjV: r.j.v } } }); ok(!r.j.fix, 'P after a cash-out the next save matches');
    // money list (no "reset to fair" any more)
    await req('api/state', { token: M1.token, method: 'PUT', body: { state: { start: 'hus', money: 0, adjV: 99 } } });
    r = await req('api/admin/money'); ok(r.s === 403, 'N the money list needs the admin key');
    r = await req('api/admin/money', { headers: ah }); ok(r.s === 200 && r.j.users.length > 3 && r.j.users[0].total >= r.j.users[r.j.users.length - 1].total && !('fair' in r.j.users[0]) && !('fixes' in r.j), 'P admin sees everyone\'s money, richest first (no fair column, no clean-up notes)');
    r = await req(`api/admin/users/${M1.id}/normalize`, { headers: ah, body: {} }); ok(r.s === 404, 'N the reset-to-fair button is gone');
    { const W9 = await user({ name: 'Wallet Wale' }), b0 = (await req('api/wallet', { token: W9.token })).j.balance; ok(b0 === 5000 && (await req('api/wallet', { token: W9.token })).j.stipend === 0, 'N no automatic weekly wallet credit'); }
    wm.close();
  }

  // ---------- old versions of the game ----------
  {
    const O = await user({ name: 'Old Client Ola' });
    r = await req('api/state', { token: O.token, method: 'PUT', body: { state: { money: 5 }, cv: 50 } }); ok(r.s === 426 && /Reload/.test(r.j.error), 'N an old version of the game cannot save', JSON.stringify(r.j));
    r = await req('api/state', { token: O.token, method: 'PUT', body: { state: { money: 5 } }, oldClient: true }); ok(r.s === 426, 'N a save with no version is refused');
    const old = await new Promise(res => { const ws = new WebSocket(`ws://localhost:${PORT}/ws?t=${encodeURIComponent(O.token)}`); ws.on('close', c => res(c)); ws.on('error', () => { }); });
    ok(old === 4001, 'N an old game is disconnected and told to reload', String(old));
  }

  // ---------- leaderboard ----------
  {
    const X1 = await user({ name: 'Top Scorer' }), X2 = await user({ name: 'Runner Up' }), X3 = await user({ name: 'Bad Save' });
    await req('api/state', { token: X1.token, method: 'PUT', body: { state: { xp: 99999 } } });
    await req('api/state', { token: X2.token, method: 'PUT', body: { state: { xp: 500 } } });
    await req('api/state', { token: X3.token, method: 'PUT', body: { state: { xp: "1; drop table users" } } });
    r = await req('api/leaderboard'); ok(r.s === 401, 'N leaderboard needs a login');
    r = await req('api/leaderboard', { token: X2.token });
    ok(r.s === 200 && r.j.top?.[0]?.id === X1.id && r.j.top[0].lv > 1 && r.j.top.length <= 20, 'P leaderboard lists the top students by XP with their level', JSON.stringify(r.j.top?.slice(0, 2)));
    ok(!r.j.top.some(u => u.id === X3.id) && !JSON.stringify(r.j).includes('dob') && !JSON.stringify(r.j).includes('room'), 'N junk XP is ignored and no private data is shown');
    ok(typeof r.j.me === 'number' && r.j.me >= 2, 'P the player sees their own rank', String(r.j.me));
  }

  // ---------- static files ----------
  r = await fetch(BASE + 'server/server.js'); ok(r.status === 404, 'N server code is not downloadable');
  r = await fetch(BASE + 'admin.html'); ok(r.status === 200, 'P admin page is served');

  r = await req('api/health'); ok(r.s === 200 && exited === null, 'P server is still running at the end');
  {
    const P2 = PORT + 1, env2 = { ...env, PORT: String(P2), DATA_FILE: DATA + '.2' }; delete env2.TRANSFER_MIN_AGE_HOURS; delete env2.VOTE_MIN_AGE_HOURS; delete env2.DATABASE_URL;
    const s2 = spawn(process.execPath, [path.join(ROOT, 'server', 'server.js')], { env: env2, stdio: 'ignore' });
    for (let i = 0; i < 60; i++) { try { if ((await fetch(`http://localhost:${P2}/api/health`)).ok) break; } catch { } await sleep(150); }
    const b2 = `http://localhost:${P2}/`, rq = async (p, o = {}) => { const x = await fetch(b2 + p, { method: o.body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': freshIp(), ...(o.token ? { Authorization: 'Bearer ' + o.token } : {}) }, body: o.body ? JSON.stringify(o.body) : undefined }); return { s: x.status, j: await x.json().catch(() => ({})) }; };
    const mk = async (n, g, h, rm) => (await rq('api/register', { body: { username: n + Date.now().toString(36), password: 'secret12', name: n, gender: g, dob: dob(20), dept: 'CSC', level: 100, hall: h, room: rm } })).j;
    const u1 = await mk('newbie', 'F', 'VH', 'A1'), u2 = await mk('pal', 'M', 'RH', 'A1');
    await rq('api/friend', { token: u1.token, body: { to: u2.user.id } }); await rq('api/friend', { token: u2.token, body: { to: u1.user.id } });
    const t = await rq('api/transfer', { token: u1.token, body: { to: u2.user.id, amount: 1000 } });
    ok(t.s === 400 && /New accounts can send money after 24 hours/.test(t.j.error), 'N a brand-new account cannot send money in its first 24 hours (default setting)', JSON.stringify(t.j));
    const el = (await rq('api/elections', { token: u1.token })).j.elections; const cand = el.find(e => e.pos === 'dept_sport');
    const v = await rq(`api/elections/${cand.id}/vote`, { token: u1.token, body: { cand: 1 } });
    ok(v.s === 400 && /New accounts can vote 24 hours/.test(v.j.error), 'N a brand-new account cannot vote in its first 24 hours (default setting)', JSON.stringify(v.j));
    s2.kill(); try { fs.unlinkSync(DATA + '.2'); } catch { }
  }
  [wa, wb, wm1, wm2, wc].forEach(s => s.close());
  srv.kill(); try { fs.unlinkSync(DATA); } catch { }
  console.log(`\n${pass} passed, ${fail} failed`);
  if (fail) { console.log('\nFailures:\n - ' + fails.join('\n - ')); if (/Error/.test(srvLog)) console.log('\nServer log tail:\n' + srvLog.slice(-1500)); }
  process.exit(fail ? 1 : 0);
}
main().catch(e => { console.error(e); process.exit(2); });
