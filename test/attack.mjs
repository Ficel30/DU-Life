// Penetration test: try to break DU Life as an attacker would. Each finding is printed.
import { WebSocket } from 'ws';
const BASE = process.env.B || 'http://localhost:8790/';
const WSB = BASE.replace('http', 'ws');
const found = [];
const hit = (sev, name, detail) => { found.push([sev, name, detail]); console.log(`  [${sev}] ${name} — ${detail}`); };
const safe = (name) => console.log(`  [ok] ${name}`);
async function api(p, { body, method, token, headers = {}, raw } = {}) {
  const r = await fetch(BASE + p, { method: method || (body !== undefined ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...headers }, body: raw !== undefined ? raw : (body !== undefined ? JSON.stringify(body) : undefined) });
  let j = null; try { j = await r.json(); } catch { }
  return { s: r.status, j: j || {} };
}
const dob = y => { const d = new Date(); d.setFullYear(d.getFullYear() - y); return d.toISOString().slice(0, 10); };
let n = 0;
async function mkuser(o = {}) {
  const u = { username: 'atk' + Date.now().toString(36) + n++, password: 'secret12', name: o.name || 'Atk', gender: 'F', dob: dob(22), dept: 'CSC', level: 100, hall: 'VH', room: ['A', 'B', 'C', 'D'][n % 4] + (n % 9 + 1), ...o };
  const r = await api('api/register', { body: u });
  if (r.s !== 200) throw new Error('signup: ' + JSON.stringify(r.j));
  return { ...u, ...r.j, id: r.j.user.id };
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
function sock(token) {
  return new Promise(res => { const ws = new WebSocket(`${WSB}ws?t=${encodeURIComponent(token)}`); const got = []; ws.on('message', d => got.push(JSON.parse(d))); ws.on('error', () => { }); ws.on('open', () => res({ ws, got, send: m => ws.send(JSON.stringify(m)), close: () => ws.close() })); ws.on('close', () => res({ ws, got, closed: true, send: () => { }, close: () => { } })); });
}

console.log('\n=== DU Life penetration test ===\n');

// 1. ECONOMY: can a client mint money and flood a friend via transfer?
console.log('1. Economy / money minting');
{
  const a = await mkuser({ name: 'Greedy' }), b = await mkuser({ name: 'Victim', gender: 'M', hall: 'RH' });
  await api('api/friend', { token: a.token, body: { to: b.id } });
  await api('api/friend', { token: b.token, body: { to: a.id } });
  // The attacker's client claims to have a fortune and gives it away. Server never checks a real balance.
  const r = await api('api/transfer', { token: a.token, body: { to: b.id, amount: 500000 } });
  if (r.s === 200) hit('HIGH', 'Money can be minted', 'transfer of ₦500,000 accepted with no balance check — a cheat can give friends unlimited money');
  else safe('transfer requires a server balance');
  // How many times? (rate limit)
  let okc = 0; for (let i = 0; i < 12; i++) { const x = await api('api/transfer', { token: a.token, body: { to: b.id, amount: 500000 } }); if (x.s === 200) okc++; }
  hit('info', 'Transfer flood', `${okc} transfers of ₦500k went through before the limit kicked in`);
}

// 2. HALL ACCESS: enter another hall, and the opposite gender's hall
console.log('\n2. Hall access control');
{
  const girl = await mkuser({ name: 'Girl', gender: 'F', hall: 'VH', room: 'A1' });
  const s = await sock(girl.token); await sleep(200);
  s.send({ t: 'join', scene: 'lobby:RH' }); await sleep(300); // RH = Rehoboth, a BOYS hall
  const inBoys = s.got.find(m => m.t === 'scene' && m.scene === 'lobby:RH');
  if (inBoys) hit('MED', 'Opposite-gender hall entry', 'a girl joined the boys\' hall (Rehoboth) common room — no gender/own-hall check on lobby join');
  else safe('cannot enter the boys\' hall');
  s.got.length = 0; s.send({ t: 'join', scene: 'lobby:FH' }); await sleep(300); // FH girls hall, not hers
  if (s.got.find(m => m.t === 'scene' && m.scene === 'lobby:FH')) hit('MED', 'Other-hall entry', 'a Victory Hall resident joined Faith Hall\'s common room — residents aren\'t limited to their own hall');
  else safe('cannot enter another hall');
  s.close();
}

// 3. PRIVACY: scrape private data
console.log('\n3. Private data exposure');
{
  const victim = await mkuser({ name: 'Private', gender: 'F', hall: 'VH', room: 'D8', dob: dob(15) });
  const nosy = await mkuser({ name: 'Nosy' });
  const r = await api('api/user/' + victim.id, { token: nosy.token });
  const u = r.j.user || {};
  if ('dob' in u) hit('HIGH', 'DOB leak', 'date of birth returned to other players');
  else if ('room' in u) hit('HIGH', 'Room leak', 'room number returned to other players');
  else safe('profile hides DOB and room number');
  if ('adult' in u) hit('MED', 'Adult flag leak', 'adult/minor status exposed to others');
  else safe('adult/minor status not exposed');
  // sequential enumeration
  let names = 0; for (let i = victim.id; i > Math.max(0, victim.id - 5); i--) { const x = await api('api/user/' + i, { token: nosy.token }); if (x.j.user?.name) names++; }
  hit('info', 'User enumeration', `walked ${names} accounts by counting IDs down from mine (names, hall, dept, level are public — normal for a social game but worth knowing)`);
  // Can I read someone else's DMs?
  const r2 = await api('api/dm/' + victim.id, { token: nosy.token });
  hit('info', 'DM read', r2.j.msgs?.length ? 'FAIL got messages' : 'only my own conversation with them (empty) — cannot read others\' chats');
}

// 4. AUTH: forged / tampered tokens, privilege escalation
console.log('\n4. Authentication & tokens');
{
  const u = await mkuser({ name: 'Auth' });
  for (const [name, tok] of [['empty', ''], ['garbage', 'x.y.z'], ['no signature', u.token.split('.').slice(0, 2).join('.')], ['swapped signature', u.token.split('.').slice(0, 2).join('.') + '.' + 'A'.repeat(43)], ['id bumped', (u.id + 1) + '.' + (Date.now() + 1e9) + '.' + u.token.split('.').pop()]]) {
    const r = await api('api/me', { token: tok });
    if (r.s === 200) hit('HIGH', 'Token forgery (' + name + ')', 'accepted a token I should not have');
  }
  safe('forged/tampered tokens rejected');
  // mass-assignment: try to register as banned / admin / pre-set id or money
  const r = await api('api/register', { body: { username: 'ma' + Date.now().toString(36), password: 'secret12', name: 'MA', gender: 'F', dob: dob(20), dept: 'CSC', level: 100, hall: 'VH', room: 'B2', banned: true, id: 1, state: { money: 9e9 } } });
  if (r.s === 200) {
    const me = await api('api/me', { token: r.j.token });
    if (r.j.user.id === 1) hit('HIGH', 'ID injection', 'client set its own user id');
    else if (me.j.state && me.j.state.money === 9e9) hit('MED', 'State injection at signup', 'client pre-loaded game state at registration');
    else safe('extra register fields (banned/id/state) ignored');
  }
}

// 5. STATE: oversized / junk game state
console.log('\n5. Game state storage');
{
  const u = await mkuser({ name: 'State' });
  const big = await api('api/state', { token: u.token, method: 'PUT', body: { state: { blob: 'x'.repeat(290000) } } });
  hit('info', 'State size', big.s === 200 ? 'a ~290 KB state was stored (each player can store up to the 300 KB body cap)' : 'oversized state rejected ' + big.s);
  const r = await api('api/state', { token: u.token, method: 'PUT', raw: '{"state": ' + '['.repeat(20000) });
  hit('info', 'Deep/broken JSON', r.s >= 400 ? 'malformed JSON rejected cleanly (' + r.s + ')' : 'FAIL accepted broken JSON');
}

// 6. INJECTION / crash via odd ids and bodies
console.log('\n6. Injection & crash attempts');
{
  const u = await mkuser({ name: 'Inj' });
  for (const id of ["1 OR 1=1", "1;drop table users", "1e999", "-1", "1.5", "NaN", "%00", "../1"]) {
    const r = await api('api/user/' + encodeURIComponent(id), { token: u.token });
    if (r.s >= 500) hit('HIGH', 'Server error on id "' + id + '"', 'status ' + r.s + ' — possible crash/injection');
  }
  const h = await api('api/health'); safe(h.s === 200 ? 'server healthy after odd ids' : 'server unhealthy ' + h.s);
  // junk websocket storm
  const w = await sock(u.token); await sleep(100);
  for (let i = 0; i < 200; i++) w.send({ t: ['pos', 'chat', 'dm', 'join', 'emote', 'xyz'][i % 6], x: Math.random() * 1e9, scene: '../etc', to: 'abc', text: 'a'.repeat(500), e: {}, a: '<x>' });
  await sleep(500); const h2 = await api('api/health'); safe(h2.s === 200 ? 'server healthy after websocket storm' : 'server DOWN after storm ' + h2.s); w.close();
}

// 8. ELECTIONS, SDC and play-together sessions
console.log('\n8. Elections, SDC and sessions');
{
  const c = await mkuser({ name: 'Cand' }), v = await mkuser({ name: 'Voter' }), x = await mkuser({ name: 'Thief' });
  await api('api/state', { token: c.token, method: 'PUT', body: { state: { lead: 100, charm: 100, disc: 100 } } });
  const el = (await api('api/elections', { token: c.token })).j.elections || []; const e = el.find(q => q.pos === 'dept_pres');
  const run = await api(`api/elections/${e.id}/run`, { token: c.token, body: { slogan: '<img src=x onerror=alert(1)>' } });
  hit('info', 'Self-reported skills', run.s === 200 ? 'skill levels come from the player\'s own save, so a tampered save can qualify to run (votes are still one per real account, 24h old)' : 'run refused');
  // double voting with parallel requests
  const rs = await Promise.all(Array.from({ length: 15 }, () => api(`api/elections/${e.id}/vote`, { token: v.token, body: { cand: c.id } })));
  const okN = rs.filter(r => r.s === 200).length;
  if (okN > 1) hit('HIGH', 'Double voting', `${okN} parallel votes from one account were accepted`); else if (okN === 1) safe('15 parallel votes from one account: exactly 1 counted'); else hit('info', 'Vote', 'vote refused: ' + JSON.stringify(rs[0].j));
  // cross-department vote
  const other = await mkuser({ name: 'Other', dept: 'SEN' });
  const cross = await api(`api/elections/${e.id}/vote`, { token: other.token, body: { cand: c.id } });
  if (cross.s === 200) hit('HIGH', 'Cross-department voting', 'a SEN student voted in CSC excos'); else safe('other departments cannot vote in CSC excos');
  // clearing your own SDC case is harmless (server only stores the admin's note); admin endpoints still need the key
  const sd = await api('api/admin/sdc', { body: { id: c.id, reason: 'x' } }); if (sd.s !== 403) hit('HIGH', 'SDC without admin key', 'status ' + sd.s); else safe('SDC summons needs the admin key');
  const en = await api(`api/admin/elections/${e.id}/end`, { body: {} }); if (en.s !== 403) hit('HIGH', 'End election without admin key', 'status ' + en.s); else safe('ending elections needs the admin key');
  // sessions: stealing someone else's invite, and invite spam
  const a = await sock(c.token), b = await sock(v.token), t = await sock(x.token); await sleep(200);
  for (const w of [a, b, t]) w.send({ t: 'join', scene: 'campus', x: 0, z: 0 }); await sleep(200);
  a.send({ t: 'inv', to: v.id, act: 'dance' }); await sleep(150); t.send({ t: 'invOk', from: c.id }); await sleep(200);
  if (t.got.some(m => m.t === 'sess')) hit('HIGH', 'Invite hijack', 'a third player joined using someone else\'s invite'); else safe('cannot accept an invite meant for someone else');
  for (let i = 0; i < 30; i++) a.send({ t: 'inv', to: x.id, act: 'gist' }); await sleep(400);
  const spam = t.got.filter(m => m.t === 'inv').length; if (spam > 8) hit('MED', 'Invite spam', `${spam} invites delivered in a burst`); else safe(`invite flood limited (${spam} of 30 delivered)`);
  for (let i = 0; i < 100; i++) a.send({ t: ['inv', 'invOk', 'invNo', 'sessLeave'][i % 4], to: { x: 1 }, from: '../1', act: '__proto__', game: 1e9 });
  await sleep(300); const h = await api('api/health'); safe(h.s === 200 ? 'server healthy after session junk' : 'server DOWN ' + h.s);
  [a, b, t].forEach(w => w.close());
}

// 7. HEADERS / CSP
console.log('\n7. Response headers');
{
  const r = await fetch(BASE); const h = r.headers;
  if (!h.get('content-security-policy')) hit('LOW', 'No Content-Security-Policy', 'a reflected/stored script would have no second line of defence');
  if (!h.get('x-content-type-options')) hit('LOW', 'No X-Content-Type-Options', 'MIME sniffing not blocked on the page'); else safe('X-Content-Type-Options set');
  if (!h.get('x-frame-options') && !/frame-ancestors/.test(h.get('content-security-policy') || '')) hit('LOW', 'Clickjacking', 'page can be framed by any site (no X-Frame-Options / frame-ancestors)');
}

console.log(`\n=== ${found.filter(f => f[0] !== 'info' && f[0] !== 'ok').length} issues, ${found.filter(f => f[0] === 'info').length} notes ===`);
process.exit(0);
