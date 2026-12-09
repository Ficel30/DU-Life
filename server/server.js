// DU Life online server: accounts, saves, live presence, chat, DMs, friends, roommates and dating.
// Run: node server/server.js   (set DATABASE_URL for Postgres; otherwise data is kept in server/data.json)
import express from 'express';
import http from 'http';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer } from 'ws';
import { HALLS, ROOMS, ROOM_CAP, DEPTS, LEVELS, ageFrom } from '../public/js/config.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 8080;
const SECRET = process.env.SESSION_SECRET || (() => { console.warn('SESSION_SECRET not set: using a random one (everyone is logged out on restart).'); return crypto.randomBytes(32).toString('hex'); })();
const SIGNUP_CODE = process.env.SIGNUP_CODE || '';
const ADMIN_KEY = process.env.ADMIN_KEY || '';
// Limits are generous because a whole campus can share one Wi-Fi address.
const LIMITS = { signupsPerIp: 40, signupTriesPerIp: 120, loginFailsPerIp: 100, loginFailsPerUser: 10, reportsPerHour: 10, adminFails: 8 };
const ANIMS = ['idle', 'walk', 'run', 'sit', 'sleep', 'wave', 'dance', 'study', 'bath', 'wash', 'kick', 'dribble', 'shoot'];
const EMOTES = ['wave', 'dance'];
const OUTFITS = ['corporate', 'casual', 'native'];
// A positive whole number, or 0 for anything else ("abc", -1, 1.5, objects).
const int = v => { const n = Number(v); return Number.isSafeInteger(n) && n > 0 ? n : 0; };
const HEX = /^#[0-9a-f]{6}$/i;
const cleanLook = (l, gender) => {
  l = l && typeof l === 'object' ? l : {};
  const n = (v, max, d) => Number.isInteger(+v) && +v >= 0 && +v <= max ? +v : d;
  return { g: gender, skin: n(l.skin, 4, 2), hair: n(l.hair, 4, 0), hc: HEX.test(l.hc) ? l.hc : '#1b130e', top: HEX.test(l.top) ? l.top : '#2f6fde', outfit: OUTFITS.includes(l.outfit) ? l.outfit : 'casual', gl: l.gl ? 1 : 0, ank: n(l.ank, 7, 0) };
};
process.on('unhandledRejection', e => console.error('Unhandled error:', e));
// The DU Wallet is the ONLY money that can be sent to other players, and the server owns it.
// It is credited only here (weekly stipend + money received), so a tampered client can never mint sendable money.
const WALLET = { start: 5000, stipend: 0, capWeeks: 12, min: 100, max: 500000, recvPerDay: 100000 };
// New accounts cannot send money right away, so a sign-up farm cannot funnel starting balances into one account.
const SEND_MIN_AGE_H = Math.max(0, +(process.env.TRANSFER_MIN_AGE_HOURS ?? 24));
// Hide phone numbers in public chat and Buzz so students don't share contact details with strangers.
const PHONE = /(?:\+?234[\s-]?|\b0)[789][01]\d(?:[\s-]?\d){7}\b/g;
const unphone = t => t.replace(PHONE, '[number hidden]');
const STATE_MAX = 60000; // a game save is a few KB; this is a generous ceiling against database-stuffing.
// Security headers. script 'unsafe-inline' is needed for the inline import map; escaping is the real XSS defence and
// connect-src limits where any injected code could talk to. The static frontend (Vercel) sets the same policy in vercel.json.
const CONNECT = ["'self'", 'https://du-life.onrender.com', 'wss://du-life.onrender.com', 'https://va.vercel-scripts.com', 'https://vitals.vercel-insights.com'];
const CSP = [`default-src 'self'`, `base-uri 'none'`, `frame-ancestors 'none'`, `object-src 'none'`, `form-action 'none'`, `img-src 'self' data: blob:`, `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`, `font-src 'self' https://fonts.gstatic.com`, `script-src 'self' 'unsafe-inline' https://va.vercel-scripts.com`, `connect-src ${CONNECT.join(' ')}`].join('; ');

/* ---------------- storage ---------------- */
function fileStore(file) {
  let d = { seq: 1, users: [], rels: [], msgs: [], reports: [], blocks: [] };
  try { d = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { }
  d.tx = d.tx || []; d.posts = d.posts || []; d.likes = d.likes || []; d.pseq = d.pseq || 1;
  d.elections = d.elections || []; d.cands = d.cands || []; d.votes = d.votes || []; d.eseq = d.eseq || 1;
  d.trades = d.trades || []; d.thefts = d.thefts || []; d.tseq = d.tseq || 1; d.kv = d.kv || {};
  let t = null; const save = () => { clearTimeout(t); t = setTimeout(() => fs.writeFile(file, JSON.stringify(d), () => { }), 400); };
  const key = (a, b) => a < b ? [a, b] : [b, a];
  return {
    async createUser(u) { u.id = d.seq++; d.users.push(u); save(); return u; },
    async allUsers() { return d.users; },
    async getKV(k) { return d.kv[k] ?? null; },
    async setKV(k, v) { d.kv[k] = v; save(); },
    async userByName(n) { return d.users.find(u => u.uname === n) || null; },
    async userById(id) { return int(id) ? d.users.find(u => u.id === int(id)) || null : null; },
    async updateUser(id, f) { const u = d.users.find(x => x.id === id); if (u) Object.assign(u, f); save(); },
    async setWallet(id, wallet, wcredit) { const u = d.users.find(x => x.id === id); if (u) { u.wallet = wallet; if (wcredit != null) u.wcredit = wcredit; } save(); },
    async debitWallet(id, amount) { const u = d.users.find(x => x.id === id); if (!u || (u.wallet || 0) < amount) return false; u.wallet = (u.wallet || 0) - amount; save(); return (u.wallet || 0); },
    async creditWallet(id, amount) { const u = d.users.find(x => x.id === id); if (u) { u.wallet = (u.wallet || 0) + amount; save(); return u.wallet; } return 0; },
    async roomMates(hall, room) { return d.users.filter(u => u.hall === hall && u.room === room); },
    async roomCounts(hall) { const c = {}; for (const u of d.users) if (u.hall === hall) c[u.room] = (c[u.room] || 0) + 1; return c; },
    async rels(id) { return d.rels.filter(r => r.a === id || r.b === id); },
    async setRel(x, y, kind, status, src) { const [a, b] = key(x, y); let r = d.rels.find(r => r.a === a && r.b === b && r.kind === kind); if (!r) { r = { a, b, kind }; d.rels.push(r); } r.status = status; r.src = src; save(); },
    async delRel(x, y, kind) { const [a, b] = key(x, y); d.rels = d.rels.filter(r => !(r.a === a && r.b === b && r.kind === kind)); save(); },
    async addMsg(x, y, src, text) { const [a, b] = key(x, y); const m = { id: d.msgs.length + 1, a, b, src, text, ts: Date.now() }; d.msgs.push(m); if (d.msgs.length > 20000) d.msgs.splice(0, 5000); save(); return m; },
    async msgs(x, y) { const [a, b] = key(x, y); return d.msgs.filter(m => m.a === a && m.b === b).slice(-60); },
    async convos(me) { const last = {}; for (const m of d.msgs) if (m.a === me || m.b === me) last[m.a === me ? m.b : m.a] = m; return Promise.all(Object.entries(last).sort((x, y) => y[1].ts - x[1].ts).slice(0, 40).map(async ([id, m]) => { const u = d.users.find(x => x.id === +id); return u && { id: +id, name: u.name, look: typeof u.look === 'string' ? JSON.parse(u.look) : u.look, text: m.text, ts: m.ts, mine: m.src === me }; })).then(l => l.filter(Boolean)); },
    async addReport(src, target, reason) { d.reports.push({ id: d.reports.length + 1, src, target, reason, ts: Date.now(), resolved: false }); save(); },
    async reports() { return d.reports.map((r, i) => ({ id: r.id || i + 1, ...r })).slice(-200).reverse(); },
    async resolveReport(id) { const r = d.reports.find((x, i) => (x.id || i + 1) === id); if (r) { r.resolved = true; save(); } },
    async topXp(n) { const x = u => { const st = typeof u.state === 'string' ? (() => { try { return JSON.parse(u.state); } catch { return {}; } })() : u.state || {}; return Math.max(0, Math.min(1e7, Math.floor(+st.xp || 0))); }; return d.users.filter(u => !u.banned).map(u => ({ ...u, xp: x(u) })).filter(u => u.xp > 0).sort((a, b) => b.xp - a.xp || a.id - b.id); },
    async listUsers(qs) { const s = String(qs || '').toLowerCase(); return d.users.filter(u => !s || u.uname.includes(s) || String(u.name).toLowerCase().includes(s) || String(u.id) === s).slice(-100).reverse(); },
    async counts() { return { users: d.users.length, posts: d.posts.length, reports: d.reports.filter(r => !r.resolved).length, banned: d.users.filter(u => u.banned).length }; },
    async adminPosts() { return d.posts.slice(-60).reverse(); },
    async block(a, b) { if (!d.blocks.some(x => x.a === a && x.b === b)) d.blocks.push({ a, b }); save(); },
    async blocks(id) { return d.blocks.filter(x => x.a === id || x.b === id); },
    async addTx(src, dst, amount, note) { d.tx.push({ id: d.tx.length + 1, src, dst, amount, note, ts: Date.now(), claimed: false }); save(); },
    async claimTx(dst) { const l = d.tx.filter(t => t.dst === dst && !t.claimed); l.forEach(t => t.claimed = true); if (l.length) save(); return l; },
    async deleteUser(id) {
      const pids = new Set(d.posts.filter(p => p.uid === id).map(p => p.id));
      d.users = d.users.filter(u => u.id !== id); d.rels = d.rels.filter(r => r.a !== id && r.b !== id); d.msgs = d.msgs.filter(m => m.a !== id && m.b !== id);
      d.posts = d.posts.filter(p => p.uid !== id); d.likes = d.likes.filter(l => l.uid !== id && !pids.has(l.pid)); d.tx = d.tx.filter(t => t.src !== id && t.dst !== id); d.blocks = d.blocks.filter(b => b.a !== id && b.b !== id);
      d.cands = d.cands.filter(c => c.uid !== id); d.votes = d.votes.filter(v => v.voter !== id && v.cand !== id);
      d.trades = d.trades.filter(t => t.src !== id && t.dst !== id); d.thefts = d.thefts.filter(t => t.thief !== id && t.victim !== id);
      save();
    },
    async receivedToday(dst) { const since = Date.now() - 864e5; return d.tx.filter(t => t.dst === dst && t.ts > since).reduce((a, t) => a + t.amount, 0); },
    async addPost(uid, name, text) { const p = { id: d.pseq++, uid, name, text, ts: Date.now() }; d.posts.push(p); if (d.posts.length > 3000) d.posts.splice(0, 500); save(); return p; },
    async posts(me, before) { const l = d.posts.filter(p => !before || p.id < before).slice(-40).reverse(); return l.map(p => ({ ...p, likes: d.likes.filter(x => x.pid === p.id).length, liked: d.likes.some(x => x.pid === p.id && x.uid === me) })); },
    async post(id) { return int(id) ? d.posts.find(p => p.id === int(id)) || null : null; },
    async delPost(id) { d.posts = d.posts.filter(p => p.id !== id); d.likes = d.likes.filter(x => x.pid !== id); save(); },
    async toggleLike(pid, uid) { const i = d.likes.findIndex(x => x.pid === pid && x.uid === uid); if (i >= 0) d.likes.splice(i, 1); else d.likes.push({ pid, uid }); save(); },
    async elOpen(pos, dept) { return d.elections.find(e => e.pos === pos && e.dept === dept && e.status === 'open') || null; },
    async elCreate(pos, dept, starts, ends) { const e = { id: d.eseq++, pos, dept, starts, ends, status: 'open', winner: null, wname: null }; d.elections.push(e); save(); return e; },
    async elById(id) { return d.elections.find(e => e.id === id) || null; },
    async elClose(id, status, winner, wname) { const e = d.elections.find(x => x.id === id); if (e) Object.assign(e, { status, winner, wname, ends: e.status === 'open' ? Math.min(e.ends, Date.now()) : e.ends }); save(); },
    async elList(n) { return d.elections.slice(-n).reverse(); },
    async cands(eid) { return d.cands.filter(c => c.eid === eid).map(c => ({ ...c, votes: d.votes.filter(v => v.eid === eid && v.cand === c.uid).length })); },
    async candAdd(eid, uid, name, slogan) { if (d.cands.some(c => c.eid === eid && c.uid === uid)) return; d.cands.push({ eid, uid, name, slogan, ts: Date.now(), dq: false }); save(); },
    async candDel(eid, uid) { d.cands = d.cands.filter(c => !(c.eid === eid && c.uid === uid)); d.votes = d.votes.filter(v => !(v.eid === eid && v.cand === uid)); save(); },
    async candDq(eid, uid, on) { const c = d.cands.find(x => x.eid === eid && x.uid === uid); if (c) { c.dq = !!on; save(); } return !!c; },
    async myCand(uid) { return d.cands.find(c => c.uid === uid && d.elections.some(e => e.id === c.eid && e.status === 'open')) || null; },
    async vote(eid, voter, cand) { if (d.votes.some(v => v.eid === eid && v.voter === voter)) return false; d.votes.push({ eid, voter, cand }); save(); return true; },
    async myVote(eid, voter) { return d.votes.find(v => v.eid === eid && v.voter === voter)?.cand || null; },
    async tradeAdd(o) { const t = { id: d.tseq++, ...o, status: 'open', created: Date.now(), csrc: false, cdst: false }; d.trades.push(t); save(); return t; },
    async tradeGet(id) { return d.trades.find(t => t.id === id) || null; },
    async tradeSetIf(id, from, status) { const t = d.trades.find(x => x.id === id && x.status === from); if (!t) return false; t.status = status; save(); return true; },
    async tradesFor(uid) { const old = Date.now() - 864e5; for (const t of d.trades) if (t.status === 'open' && t.created < old) t.status = 'expired'; return d.trades.filter(t => (t.src === uid || t.dst === uid) && t.created > Date.now() - 7 * 864e5).slice(-50).reverse(); },
    async openTrades(uid) { return d.trades.filter(t => t.src === uid && t.status === 'open').length; },
    async theftAdd(o) { const t = { id: d.tseq++, ...o, created: Date.now(), cthief: false, cvictim: false }; d.thefts.push(t); save(); return t; },
    async theftsSince(field, uid, since) { return d.thefts.filter(t => t[field] === uid && t.created > since).length; },
    async claimItems(uid) {
      const out = [], old = Date.now() - 864e5;
      for (const t of d.trades) { if (t.status === 'open' && t.created < old) t.status = 'expired';
        if (t.status === 'done' && t.dst === uid && !t.cdst) { t.cdst = true; out.push({ item: t.item, n: t.n, why: 'trade' }); }
        if (['declined', 'cancelled', 'expired'].includes(t.status) && t.src === uid && !t.csrc) { t.csrc = true; out.push({ item: t.item, n: t.n, why: 'returned' }); } }
      for (const t of d.thefts) { if (!t.ok) continue; if (t.thief === uid && !t.cthief) { t.cthief = true; out.push({ item: t.item, n: t.n, why: 'stolen' }); } if (t.victim === uid && !t.cvictim) { t.cvictim = true; out.push({ item: t.item, n: -t.n, why: 'theft' }); } }
      if (out.length) save(); return out;
    },
    async holders() { const m = {}; for (const e of d.elections) if (e.status === 'closed' && e.winner) m[e.pos + '|' + e.dept] = e; return Object.values(m); }
  };
}
async function pgStore(url) {
  const { default: pg } = await import('pg');
  const pool = new pg.Pool({ connectionString: url, ssl: /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: false }, max: 8 });
  await pool.query(`
    create table if not exists users(id serial primary key, uname text unique not null, name text, pass text, gender text, dob text, dept text, level int, hall text, room text, look jsonb, state jsonb, created bigint, banned boolean default false);
    create table if not exists rels(a int, b int, kind text, status text, src int, primary key(a,b,kind));
    create table if not exists msgs(id serial primary key, a int, b int, src int, text text, ts bigint);
    create index if not exists msgs_ab on msgs(a,b,id);
    create table if not exists reports(id serial primary key, src int, target int, reason text, ts bigint);
    create table if not exists blocks(a int, b int, primary key(a,b));
    create table if not exists tx(id serial primary key, src int, dst int, amount int, note text, ts bigint, claimed boolean default false);
    create table if not exists posts(id serial primary key, uid int, name text, text text, ts bigint);
    create table if not exists likes(pid int, uid int, primary key(pid,uid));
    create index if not exists users_room on users(hall, room);
    alter table users alter column room type text using room::text;
    alter table reports add column if not exists resolved boolean default false;
    alter table users add column if not exists wallet bigint default 5000;
    alter table users add column if not exists wcredit bigint;
    alter table users add column if not exists sdc text;
    create table if not exists elections(id serial primary key, pos text, dept text, starts bigint, ends bigint, status text, winner int, wname text);
    create index if not exists elections_open on elections(pos, dept, status);
    create table if not exists cands(eid int, uid int, name text, slogan text, ts bigint, dq boolean default false, primary key(eid, uid));
    create table if not exists votes(eid int, voter int, cand int, primary key(eid, voter));
    alter table users add column if not exists rcode text;
    alter table users add column if not exists wk text;
    alter table users add column if not exists awards text;
    alter table users add column if not exists seen bigint;
    alter table users add column if not exists cadj text;
    alter table users add column if not exists mg text;
    create table if not exists kv(k text primary key, v text);
    create table if not exists trades(id serial primary key, src int, dst int, item text, n int, price int, status text, created bigint, csrc boolean default false, cdst boolean default false);
    create index if not exists trades_src on trades(src); create index if not exists trades_dst on trades(dst);
    create table if not exists thefts(id serial primary key, thief int, victim int, item text, n int, ok boolean, created bigint, cthief boolean default false, cvictim boolean default false);`);
  const q = (s, p) => pool.query(s, p).then(r => r.rows);
  const key = (a, b) => a < b ? [a, b] : [b, a];
  return {
    async createUser(u) { const r = await q('insert into users(uname,name,pass,gender,dob,dept,level,hall,room,look,state,created,wallet,wcredit) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) returning id', [u.uname, u.name, u.pass, u.gender, u.dob, u.dept, u.level, u.hall, u.room, u.look, u.state, u.created, u.wallet, u.wcredit]); u.id = r[0].id; return u; },
    async userByName(n) { return (await q('select * from users where uname=$1', [n]))[0] || null; },
    async userById(id) { return int(id) ? (await q('select * from users where id=$1', [int(id)]))[0] || null : null; },
    async allUsers() { return q('select id, uname, name, state, wallet, wk, awards, banned from users'); },
    async getKV(k) { const r = await q('select v from kv where k=$1', [k]); return r.length ? JSON.parse(r[0].v) : null; },
    async setKV(k, v) { await q('insert into kv(k,v) values($1,$2) on conflict (k) do update set v=excluded.v', [k, JSON.stringify(v)]); },
    async updateUser(id, f) { const k = Object.keys(f); if (!k.length) return; await q(`update users set ${k.map((x, i) => `${x}=$${i + 2}`).join(',')} where id=$1`, [id, ...k.map(x => f[x])]); },
    async setWallet(id, wallet, wcredit) { await q('update users set wallet=$2, wcredit=$3 where id=$1', [id, wallet, wcredit]); },
    async debitWallet(id, amount) { const r = await q('update users set wallet=wallet-$2 where id=$1 and wallet>=$2 returning wallet', [id, amount]); return r.length ? +r[0].wallet : false; },
    async creditWallet(id, amount) { const r = await q('update users set wallet=wallet+$2 where id=$1 returning wallet', [id, amount]); return r.length ? +r[0].wallet : 0; },
    async roomMates(hall, room) { return q('select * from users where hall=$1 and room=$2', [hall, room]); },
    async roomCounts(hall) { const r = await q('select room, count(*)::int n from users where hall=$1 group by room', [hall]); const c = {}; r.forEach(x => c[x.room] = x.n); return c; },
    async rels(id) { return q('select * from rels where a=$1 or b=$1', [id]); },
    async setRel(x, y, kind, status, src) { const [a, b] = key(x, y); await q('insert into rels(a,b,kind,status,src) values($1,$2,$3,$4,$5) on conflict(a,b,kind) do update set status=$4, src=$5', [a, b, kind, status, src]); },
    async delRel(x, y, kind) { const [a, b] = key(x, y); await q('delete from rels where a=$1 and b=$2 and kind=$3', [a, b, kind]); },
    async addMsg(x, y, src, text) { const [a, b] = key(x, y); const r = await q('insert into msgs(a,b,src,text,ts) values($1,$2,$3,$4,$5) returning *', [a, b, src, text, Date.now()]); return r[0]; },
    async msgs(x, y) { const [a, b] = key(x, y); return (await q('select * from msgs where a=$1 and b=$2 order by id desc limit 60', [a, b])).reverse(); },
    async convos(me) { const r = await q(`select distinct on (other) other, m.text, m.ts, m.src, u.name, u.look from (select case when a=$1 then b else a end other, * from msgs where a=$1 or b=$1) m join users u on u.id=m.other order by other, m.id desc`, [me]); return r.sort((x, y) => y.ts - x.ts).slice(0, 40).map(x => ({ id: x.other, name: x.name, look: typeof x.look === 'string' ? JSON.parse(x.look) : x.look, text: x.text, ts: +x.ts, mine: x.src === me })); },
    async addReport(src, target, reason) { await q('insert into reports(src,target,reason,ts) values($1,$2,$3,$4)', [src, target, reason, Date.now()]); },
    async reports() { return q('select * from reports order by resolved, id desc limit 200'); },
    async resolveReport(id) { await q('update reports set resolved=true where id=$1', [id]); },
    async topXp() { return q("select id, name, dept, level, xp from (select id, name, dept, level, least(greatest(coalesce(case when (state->>'xp') ~ '^[0-9]+(\\.[0-9]+)?$' then floor((state->>'xp')::numeric) end, 0), 0), 10000000)::int xp from users where coalesce(banned, false) = false) t where xp > 0 order by xp desc, id limit 1000"); },
    async listUsers(qs) { const s = String(qs || '').toLowerCase(); return s ? q("select * from users where lower(uname) like $1 or lower(name) like $1 or id::text=$2 order by id desc limit 100", ['%' + s + '%', s]) : q('select * from users order by id desc limit 100'); },
    async counts() { return (await q(`select (select count(*)::int from users) users, (select count(*)::int from posts) posts, (select count(*)::int from reports where not coalesce(resolved,false)) reports, (select count(*)::int from users where banned) banned`))[0]; },
    async adminPosts() { return q('select * from posts order by id desc limit 60'); },
    async block(a, b) { await q('insert into blocks(a,b) values($1,$2) on conflict do nothing', [a, b]); },
    async blocks(id) { return q('select * from blocks where a=$1 or b=$1', [id]); },
    async addTx(src, dst, amount, note) { await q('insert into tx(src,dst,amount,note,ts) values($1,$2,$3,$4,$5)', [src, dst, amount, note, Date.now()]); },
    async claimTx(dst) { return q('update tx set claimed=true where dst=$1 and claimed=false returning *', [dst]); },
    async deleteUser(id) {
      const c = await pool.connect();
      try {
        await c.query('begin');
        for (const sql of ['delete from trades where src=$1 or dst=$1', 'delete from thefts where thief=$1 or victim=$1', 'delete from cands where uid=$1', 'delete from votes where voter=$1 or cand=$1', 'delete from likes where uid=$1 or pid in (select id from posts where uid=$1)', 'delete from posts where uid=$1', 'delete from msgs where a=$1 or b=$1', 'delete from rels where a=$1 or b=$1', 'delete from tx where src=$1 or dst=$1', 'delete from blocks where a=$1 or b=$1', 'delete from users where id=$1']) await c.query(sql, [id]);
        await c.query('commit');
      } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
    },
    async receivedToday(dst) { return +((await q('select coalesce(sum(amount),0)::bigint s from tx where dst=$1 and ts>$2', [dst, Date.now() - 864e5]))[0].s); },
    async addPost(uid, name, text) { return (await q('insert into posts(uid,name,text,ts) values($1,$2,$3,$4) returning *', [uid, name, text, Date.now()]))[0]; },
    async posts(me, before) { return q(`select p.*, (select count(*)::int from likes l where l.pid=p.id) likes, exists(select 1 from likes l where l.pid=p.id and l.uid=$1) liked from posts p ${before ? 'where p.id < $2' : ''} order by p.id desc limit 40`, before ? [me, before] : [me]); },
    async post(id) { return int(id) ? (await q('select * from posts where id=$1', [int(id)]))[0] || null : null; },
    async delPost(id) { await q('delete from likes where pid=$1', [id]); await q('delete from posts where id=$1', [id]); },
    async tradeAdd(o) { return (await q("insert into trades(src,dst,item,n,price,status,created) values($1,$2,$3,$4,$5,'open',$6) returning *", [o.src, o.dst, o.item, o.n, o.price, Date.now()]))[0]; },
    async tradeGet(id) { return (await q('select * from trades where id=$1', [id]))[0] || null; },
    async tradeSetIf(id, from, status) { return (await q('update trades set status=$3 where id=$1 and status=$2 returning id', [id, from, status])).length > 0; },
    async tradesFor(uid) { await q("update trades set status='expired' where status='open' and created<$1", [Date.now() - 864e5]); return q('select * from trades where (src=$1 or dst=$1) and created>$2 order by id desc limit 50', [uid, Date.now() - 7 * 864e5]); },
    async openTrades(uid) { return +(await q("select count(*)::int n from trades where src=$1 and status='open'", [uid]))[0].n; },
    async theftAdd(o) { return (await q('insert into thefts(thief,victim,item,n,ok,created) values($1,$2,$3,$4,$5,$6) returning *', [o.thief, o.victim, o.item, o.n, o.ok, Date.now()]))[0]; },
    async theftsSince(field, uid, since) { return +(await q(`select count(*)::int n from thefts where ${field === 'thief' ? 'thief' : 'victim'}=$1 and created>$2`, [uid, since]))[0].n; },
    async claimItems(uid) {
      await q("update trades set status='expired' where status='open' and created<$1", [Date.now() - 864e5]);
      const a = await q("update trades set cdst=true where status='done' and dst=$1 and not cdst returning item, n", [uid]);
      const b = await q("update trades set csrc=true where status in ('declined','cancelled','expired') and src=$1 and not csrc returning item, n", [uid]);
      const c = await q('update thefts set cthief=true where ok and thief=$1 and not cthief returning item, n', [uid]);
      const e = await q('update thefts set cvictim=true where ok and victim=$1 and not cvictim returning item, n', [uid]);
      return [...a.map(x => ({ ...x, why: 'trade' })), ...b.map(x => ({ ...x, why: 'returned' })), ...c.map(x => ({ ...x, why: 'stolen' })), ...e.map(x => ({ item: x.item, n: -x.n, why: 'theft' }))];
    },
    async elOpen(pos, dept) { return (await q("select * from elections where pos=$1 and dept=$2 and status='open' order by id limit 1", [pos, dept]))[0] || null; },
    async elCreate(pos, dept, starts, ends) { return (await q("insert into elections(pos,dept,starts,ends,status) values($1,$2,$3,$4,'open') returning *", [pos, dept, starts, ends]))[0]; },
    async elById(id) { return (await q('select * from elections where id=$1', [id]))[0] || null; },
    async elClose(id, status, winner, wname) { await q("update elections set status=$2, winner=$3, wname=$4, ends=case when status='open' then least(ends,$5) else ends end where id=$1", [id, status, winner, wname, Date.now()]); },
    async elList(n) { return q('select * from elections order by id desc limit $1', [n]); },
    async cands(eid) { return q('select c.*, (select count(*)::int from votes v where v.eid=c.eid and v.cand=c.uid) votes from cands c where c.eid=$1 order by c.ts', [eid]); },
    async candAdd(eid, uid, name, slogan) { await q('insert into cands(eid,uid,name,slogan,ts) values($1,$2,$3,$4,$5) on conflict do nothing', [eid, uid, name, slogan, Date.now()]); },
    async candDel(eid, uid) { await q('delete from votes where eid=$1 and cand=$2', [eid, uid]); await q('delete from cands where eid=$1 and uid=$2', [eid, uid]); },
    async candDq(eid, uid, on) { return (await q('update cands set dq=$3 where eid=$1 and uid=$2 returning uid', [eid, uid, !!on])).length > 0; },
    async myCand(uid) { return (await q("select c.* from cands c join elections e on e.id=c.eid where c.uid=$1 and e.status='open' limit 1", [uid]))[0] || null; },
    async vote(eid, voter, cand) { return (await q('insert into votes(eid,voter,cand) values($1,$2,$3) on conflict do nothing returning eid', [eid, voter, cand])).length > 0; },
    async myVote(eid, voter) { return (await q('select cand from votes where eid=$1 and voter=$2', [eid, voter]))[0]?.cand || null; },
    async holders() { return q("select distinct on (pos, dept) * from elections where status='closed' and winner is not null order by pos, dept, id desc"); },
    async toggleLike(pid, uid) { const r = await q('delete from likes where pid=$1 and uid=$2 returning pid', [pid, uid]); if (!r.length) await q('insert into likes(pid,uid) values($1,$2) on conflict do nothing', [pid, uid]); }
  };
}
const store = process.env.DATABASE_URL ? await pgStore(process.env.DATABASE_URL) : fileStore(process.env.DATA_FILE || path.join(DIR, 'data.json'));

/* ---------------- auth helpers ---------------- */
const hashPw = (pw, salt = crypto.randomBytes(16).toString('hex')) => salt + ':' + crypto.scryptSync(pw, salt, 32).toString('hex');
const checkPw = (pw, stored) => { const [salt, h] = String(stored).split(':'); const a = Buffer.from(hashPw(pw, salt).split(':')[1], 'hex'), b = Buffer.from(h || '', 'hex'); return a.length === b.length && crypto.timingSafeEqual(a, b); };
const sign = s => crypto.createHmac('sha256', SECRET).update(s).digest('base64url');
const makeToken = id => { const p = `${id}.${Date.now() + 1000 * 60 * 60 * 24 * 60}`; return p + '.' + sign(p); };
function readToken(t) { t = String(t || ''); const i = t.lastIndexOf('.'); if (i < 1) return null; const p = t.slice(0, i), a = Buffer.from(sign(p)), b = Buffer.from(t.slice(i + 1)); if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null; const [id, exp] = p.split('.').map(Number); return exp > Date.now() ? int(id) || null : null; }
// pub() is what other players may see: no date of birth and no room number.
const titles = new Map(); // player id -> elected office, shown on their name tag
const pub = u => ({ id: u.id, name: u.name, title: titles.get(u.id) || '', gender: u.gender, dept: u.dept, level: u.level, hall: u.hall, look: cleanLook(typeof u.look === 'string' ? JSON.parse(u.look || '{}') : u.look, u.gender) });
const me = u => ({ ...pub(u), uname: u.uname, room: u.room, sdc: u.sdc || '', adult: ageFrom(u.dob) >= 18, wallet: Math.max(0, Math.floor(+u.wallet || 0)) });
async function settleWallet(u) { // no automatic weekly credit any more (Dec 2026): the wallet only holds what players put in or receive
  return Math.max(0, Math.floor(+u.wallet || 0));
}
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);

/* ---------------- http ---------------- */
const app = express();
// Allowed sites, e.g. "https://du-life.vercel.app,https://du-life-*-excels-projects-7763f24d.vercel.app". A * matches one name part.
const ORIGINS = (process.env.CORS_ORIGINS || '*').split(',').map(s => s.trim()).filter(Boolean).map(s => s === '*' ? /^.*$/ : new RegExp('^' + s.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[a-z0-9-]+') + '$', 'i'));
// The player's own address. Render sits behind a proxy, so the socket address would be the same for everyone.
const ipOf = req => String(req.headers['cf-connecting-ip'] || req.headers['true-client-ip'] || (req.headers['x-forwarded-for'] || '').split(',')[0] || req.socket.remoteAddress || '').trim();
app.use((req, res, next) => {
  const o = req.headers.origin;
  if (o && ORIGINS.some(r => r.test(o))) { res.setHeader('Access-Control-Allow-Origin', o); res.setHeader('Vary', 'Origin'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Admin-Key'); res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS'); res.setHeader('Access-Control-Max-Age', '86400'); }
  if (req.method === 'OPTIONS') return res.status(204).end();
  next();
});
app.use((req, res, next) => { res.setHeader('X-Frame-Options', 'DENY'); res.setHeader('Referrer-Policy', 'no-referrer'); res.setHeader('Content-Security-Policy', CSP); next(); });
app.use(express.json({ limit: '300kb' }));
app.use((err, req, res, next) => err ? res.status(err.status || 400).json({ error: 'Bad request.' }) : next());
app.use((req, res, next) => { res.setHeader('X-Content-Type-Options', 'nosniff'); next(); });
const wrap = f => (req, res) => f(req, res).catch(e => { console.error(e); res.status(500).json({ error: 'Server error' }); });
const auth = f => wrap(async (req, res) => {
  const id = readToken((req.headers.authorization || '').replace(/^Bearer /, ''));
  const u = id && await store.userById(id);
  if (!u) return res.status(401).json({ error: 'Please log in again.' });
  if (u.banned) return res.status(403).json({ error: 'This account has been banned.' });
  req.u = u; return f(req, res);
});
const hits = new Map();
// limited() records a hit and says whether the limit is passed; over() only checks.
function limited(key, n, ms) { const now = Date.now(); const a = (hits.get(key) || []).filter(t => now - t < ms); a.push(now); hits.set(key, a); return a.length > n; }
function over(key, n, ms) { const now = Date.now(); return (hits.get(key) || []).filter(t => now - t < ms).length >= n; }
setInterval(() => { const now = Date.now(); for (const [k, a] of hits) if (!a.length || now - a[a.length - 1] > 3600e3) hits.delete(k); }, 600e3).unref();

app.get('/api/health', (req, res) => res.json({ ok: true, online: clients.size, now: Date.now() }));
app.get('/api/rooms/:hall', wrap(async (req, res) => { if (!HALLS.some(h => h.id === req.params.hall)) return res.status(404).json({}); res.json({ cap: ROOM_CAP, rooms: ROOMS, counts: await store.roomCounts(req.params.hall) }); }));
app.post('/api/register', wrap(async (req, res) => {
  const ip = ipOf(req);
  if (limited('regtry' + ip, LIMITS.signupTriesPerIp, 3600e3) || over('reg' + ip, LIMITS.signupsPerIp, 3600e3)) return res.status(429).json({ error: 'Too many sign-ups from here. Try again in an hour.' });
  const b = req.body || {};
  const uname = clean(b.username, 20).toLowerCase(), name = clean(b.name, 20);
  if (!/^[a-z0-9_.]{3,20}$/.test(uname)) return res.status(400).json({ error: 'Username: 3 to 20 letters, numbers, dots or underscores.' });
  if (name.length < 2) return res.status(400).json({ error: 'Enter your display name.' });
  if (typeof b.password !== 'string' || b.password.length < 6 || b.password.length > 100) return res.status(400).json({ error: 'Password must be 6 to 100 characters.' });
  if (SIGNUP_CODE && b.code !== SIGNUP_CODE) return res.status(400).json({ error: 'Wrong school sign-up code.' });
  if (!['M', 'F'].includes(b.gender)) return res.status(400).json({ error: 'Choose your gender for hall placement.' });
  const age = ageFrom(b.dob); if (age < 14 || age > 80) return res.status(400).json({ error: 'Enter a valid date of birth.' });
  if (typeof b.dept !== 'string' || !Object.hasOwn(DEPTS, b.dept)) return res.status(400).json({ error: 'Choose your department.' });
  const level = LEVELS.includes(+b.level) ? +b.level : 100;
  const hall = HALLS.find(h => h.id === b.hall); if (!hall || hall.g !== b.gender) return res.status(400).json({ error: 'Choose a hall for your gender.' });
  const room = String(b.room || '').toUpperCase(); if (!ROOMS.includes(room)) return res.status(400).json({ error: 'Choose a room, like A1 or B4.' });
  if ((await store.roomMates(hall.id, room)).length >= ROOM_CAP) return res.status(400).json({ error: `Room ${room} is full. Pick another room.` });
  if (await store.userByName(uname)) return res.status(400).json({ error: 'That username is taken.' });
  const u = await store.createUser({ uname, name, pass: hashPw(String(b.password)), gender: b.gender, dob: String(b.dob).slice(0, 10), dept: b.dept, level, hall: hall.id, room, look: JSON.stringify(cleanLook(b.look, b.gender)), state: null, created: Date.now(), wallet: WALLET.start, wcredit: Date.now() });
  limited('reg' + ip, LIMITS.signupsPerIp, 3600e3);
  const recovery = await newRecovery(u.id);
  res.json({ token: makeToken(u.id), user: me(u), state: null, recovery });
}));
// Forgot password: every account has a one-time recovery code (shown at sign-up, renewable in Settings,
// and an admin can issue a new one). The code is stored hashed, like a password.
const genCode = () => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = crypto.randomBytes(12); let s2 = ''; for (let i = 0; i < 12; i++) s2 += A[b[i] % A.length]; return s2.slice(0, 4) + '-' + s2.slice(4, 8) + '-' + s2.slice(8); };
async function newRecovery(id) { const code = genCode(); await store.updateUser(id, { rcode: hashPw(code) }); return code; }
app.post('/api/recover', wrap(async (req, res) => {
  const ip = ipOf(req), uname = clean(req.body?.username, 20).toLowerCase(), code = String(req.body?.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (over('recip' + ip, 10, 3600e3) || over('recu' + uname, 5, 3600e3)) return res.status(429).json({ error: 'Too many tries. Wait an hour and try again.' });
  const pw = req.body?.password;
  if (typeof pw !== 'string' || pw.length < 6 || pw.length > 100) return res.status(400).json({ error: 'New password must be 6 to 100 characters.' });
  const u = uname && await store.userByName(uname), fmt = code.length === 12 ? code.slice(0, 4) + '-' + code.slice(4, 8) + '-' + code.slice(8) : '';
  if (!u || !u.rcode || !fmt || !checkPw(fmt, u.rcode)) { limited('recip' + ip, 1e9, 3600e3); limited('recu' + uname, 1e9, 3600e3); return res.status(400).json({ error: 'That username and recovery code do not match.' }); }
  if (u.banned) return res.status(403).json({ error: 'This account has been banned.' });
  await store.updateUser(u.id, { pass: hashPw(pw) }); const recovery = await newRecovery(u.id);
  res.json({ ok: true, msg: 'Password changed. You can log in now.', recovery });
}));
app.post('/api/recovery/new', auth(async (req, res) => {
  if (limited('rnew' + req.u.id, 5, 3600e3)) return res.status(429).json({ error: 'Too many tries. Try again later.' });
  if (!checkPw(String(req.body?.password || '').slice(0, 100), req.u.pass)) return res.status(400).json({ error: 'Wrong password.' });
  res.json({ ok: true, recovery: await newRecovery(req.u.id) });
}));
app.post('/api/login', wrap(async (req, res) => {
  const ip = ipOf(req), uname = clean(req.body?.username, 20).toLowerCase();
  if (over('logip' + ip, LIMITS.loginFailsPerIp, 600e3) || over('logu' + uname, LIMITS.loginFailsPerUser, 600e3)) return res.status(429).json({ error: 'Too many wrong attempts. Wait 10 minutes and try again.' });
  const u = uname && await store.userByName(uname);
  if (!u || !checkPw(String(req.body?.password || '').slice(0, 100), u.pass)) { limited('logip' + ip, 1e9, 600e3); limited('logu' + uname, 1e9, 600e3); return res.status(400).json({ error: 'Wrong username or password.' }); }
  if (u.banned) return res.status(403).json({ error: 'This account has been banned.' });
  await settleWallet(u); res.json({ token: makeToken(u.id), user: me(u), state: typeof u.state === 'string' ? JSON.parse(u.state) : u.state });
}));
app.get('/api/me', auth(async (req, res) => { await settleWallet(req.u); res.json({ user: me(req.u), state: typeof req.u.state === 'string' ? JSON.parse(req.u.state) : req.u.state }); }));
app.get('/api/wallet', auth(async (req, res) => res.json({ balance: await settleWallet(req.u), stipend: WALLET.stipend })));
app.put('/api/state', auth(async (req, res) => {
  if (!(+req.body?.cv >= MIN_CLIENT)) return res.status(426).json({ error: 'A new version of DU Life is out. Reload the page to keep playing.' });
  const st = req.body?.state ?? null; if (JSON.stringify(st).length > STATE_MAX) return res.status(413).json({ error: 'Game save is too large.' });
  const g = cashGuard(req.u, st), str = JSON.stringify(st);
  await store.updateUser(req.u.id, { state: str, wk: weekTrack(req.u, st), seen: Date.now(), mg: g.mg }); res.json({ ok: true, ...(g.fix ? { fix: g.fix } : {}) });
}));
app.put('/api/look', auth(async (req, res) => { const look = cleanLook(req.body?.look, req.u.gender); await store.updateUser(req.u.id, { look: JSON.stringify(look) }); const c = clients.get(req.u.id); if (c) { c.look = look; toScene(c.scene, { t: 'look', id: c.id, look }, c.id); } res.json({ ok: true }); }));
app.get('/api/user/:id', auth(async (req, res) => { const u = await store.userById(req.params.id); if (!u) return res.status(404).json({ error: 'Not found' }); res.json({ user: { ...pub(u), ...profileExtra(u), mate: u.hall === req.u.hall && u.room === req.u.room && u.id !== req.u.id }, online: clients.has(u.id), rel: relView(await store.rels(req.u.id), req.u.id, u.id) }); }));
function relView(rels, me, other) {
  const r = { friend: null, date: null };
  for (const x of rels) if ((x.a === me && x.b === other) || (x.b === me && x.a === other)) r[x.kind] = { status: x.status, mine: x.src === me };
  return r;
}
app.get('/api/social', auth(async (req, res) => {
  const me = req.u.id, rels = await store.rels(me), ids = [...new Set(rels.map(r => r.a === me ? r.b : r.a))];
  const users = Object.fromEntries((await Promise.all(ids.map(id => store.userById(id)))).filter(Boolean).map(u => [u.id, { ...pub(u), online: clients.has(u.id) }]));
  const out = { friends: [], incoming: [], outgoing: [], partner: null, dateIn: [], dateOut: [] };
  for (const r of rels) {
    const o = users[r.a === me ? r.b : r.a]; if (!o) continue;
    if (r.kind === 'friend') (r.status === 'accepted' ? out.friends : r.src === me ? out.outgoing : out.incoming).push(o);
    else if (r.status === 'accepted') out.partner = o; else (r.src === me ? out.dateOut : out.dateIn).push(o);
  }
  const mates = (await store.roomMates(req.u.hall, req.u.room)).filter(u => u.id !== me).map(u => ({ ...pub(u), online: clients.has(u.id) }));
  res.json({ ...out, roommates: mates });
}));
app.get('/api/convos', auth(async (req, res) => res.json({ convos: await store.convos(req.u.id) })));
app.get('/api/dm/:id', auth(async (req, res) => { const id = int(req.params.id); res.json({ msgs: id ? (await store.msgs(req.u.id, id)).map(m => ({ ...m, ts: +m.ts })) : [] }); }));
async function blockedEither(a, b) { return (await store.blocks(a)).some(x => (x.a === a && x.b === b) || (x.a === b && x.b === a)); }
app.post('/api/friend', auth(async (req, res) => {
  const me = req.u.id, to = int(req.body?.to); const o = await store.userById(to); if (!o || to === me) return res.status(400).json({ error: 'Player not found.' });
  if (await blockedEither(me, to)) return res.status(400).json({ error: 'You cannot add this player.' });
  const rv = relView(await store.rels(me), me, to);
  if (rv.friend?.status === 'accepted') return res.json({ ok: true, msg: 'Already friends.' });
  if (rv.friend && !rv.friend.mine) { await store.setRel(me, to, 'friend', 'accepted', me); push(to, { t: 'notice', kind: 'friendOk', from: pub(req.u) }); return res.json({ ok: true, msg: `You and ${o.name} are now friends.` }); }
  await store.setRel(me, to, 'friend', 'pending', me); push(to, { t: 'notice', kind: 'friendReq', from: pub(req.u) });
  res.json({ ok: true, msg: `Friend request sent to ${o.name}.` });
}));
app.post('/api/friend/remove', auth(async (req, res) => { const to = int(req.body?.to); if (!to) return res.status(400).json({ error: 'Player not found.' }); await store.delRel(req.u.id, to, 'friend'); await endDate(req.u, to); res.json({ ok: true }); }));
// Ends a relationship (or a pending ask) between u and the player `to`, and tells the other player only if there was one.
async function endDate(u, to) { const rv = relView(await store.rels(u.id), u.id, to); if (!rv.date) return false; await store.delRel(u.id, to, 'date'); if (rv.date.status === 'accepted') { setPartner(u.id, null); setPartner(to, null); } push(to, { t: 'notice', kind: 'dateEnd', from: pub(u) }); return true; }
app.post('/api/date', auth(async (req, res) => {
  const me = req.u.id, to = int(req.body?.to), o = await store.userById(to);
  if (!o || to === me) return res.status(400).json({ error: 'Player not found.' });
  if (ageFrom(req.u.dob) < 18) return res.status(400).json({ error: 'Dating is only for players aged 18 and over.' });
  if (ageFrom(o.dob) < 18) return res.status(400).json({ error: 'Dating is not available with this player.' });
  if (await blockedEither(me, to)) return res.status(400).json({ error: 'You cannot ask this player out.' });
  const mine = await store.rels(me), rv = relView(mine, me, to);
  if (rv.friend?.status !== 'accepted') return res.status(400).json({ error: 'Become friends first.' });
  if (mine.some(r => r.kind === 'date' && r.status === 'accepted')) return res.status(400).json({ error: 'You are already in a relationship. End it first.' });
  if ((await store.rels(to)).some(r => r.kind === 'date' && r.status === 'accepted')) return res.status(400).json({ error: `${o.name} is already taken.` });
  if (rv.date && !rv.date.mine) { await store.setRel(me, to, 'date', 'accepted', me); setPartner(me, to); push(to, { t: 'notice', kind: 'dateOk', from: pub(req.u) }); return res.json({ ok: true, msg: `You and ${o.name} are now a couple.` }); }
  await store.setRel(me, to, 'date', 'pending', me); push(to, { t: 'notice', kind: 'dateReq', from: pub(req.u) });
  res.json({ ok: true, msg: `You asked ${o.name} out. Waiting for an answer.` });
}));
app.post('/api/date/end', auth(async (req, res) => { await endDate(req.u, int(req.body?.to)); res.json({ ok: true }); }));
app.post('/api/report', auth(async (req, res) => {
  const to = int(req.body?.target); if (!to || to === req.u.id || !(await store.userById(to))) return res.status(400).json({ error: 'Player not found.' });
  if (limited('rep' + req.u.id, LIMITS.reportsPerHour, 3600e3)) return res.status(429).json({ error: 'You have sent a lot of reports. Try again later.' });
  await store.addReport(req.u.id, to, clean(req.body?.reason, 300)); res.json({ ok: true });
}));
app.post('/api/block', auth(async (req, res) => { const to = int(req.body?.target); if (!to || to === req.u.id || !(await store.userById(to))) return res.status(400).json({ error: 'Player not found.' }); await endDate(req.u, to); await store.block(req.u.id, to); await store.delRel(req.u.id, to, 'friend'); const c = clients.get(req.u.id); if (c) c.blocks.add(to); const o = clients.get(to); if (o) o.blocks.add(req.u.id); res.json({ ok: true }); }));
async function canDm(a, b) {
  if (await blockedEither(a.id, b.id)) return false;
  const rv = relView(await store.rels(a.id), a.id, b.id);
  return rv.friend?.status === 'accepted';
}
app.get('/api/online', auth(async (req, res) => {
  const mine = clients.get(req.u.id); const coarse = s => !s || s === 'campus' ? 'campus' : s.startsWith('room:') ? 'room' : s.startsWith('lobby:') ? 'lobby:' + s.split(':')[1] : 'building';
  const out = []; for (const c of clients.values()) { if (c.id === req.u.id || c.blocks.has(req.u.id) || mine?.blocks.has(c.id)) continue; out.push({ id: c.id, name: c.name, look: c.look, dept: c.dept, level: c.level, where: coarse(c.scene) }); if (out.length >= 80) break; }
  res.json({ online: out, total: clients.size });
}));
const topups = new Map();
// one cash operation at a time per player, so a check and its deduction can never interleave with another request
const cashLocks = new Map();
const withCash = (id, fn) => { const p = (cashLocks.get(id) || Promise.resolve()).then(fn, fn); cashLocks.set(id, p.catch(() => { })); return p; };
// move money between your cash and your DU Wallet (the server checks your saved cash)
app.post('/api/wallet/topup', auth(async (req, res) => withCash(req.u.id, async () => {
  const amount = int(req.body?.amount); if (!(amount >= 100 && amount <= 50000)) return res.status(400).json({ error: 'Top up between ₦100 and ₦50,000 at a time.' });
  const day = Math.floor((Date.now() + 3600e3) / 864e5), tu = topups.get(req.u.id) || { day, sum: 0 }; if (tu.day !== day) { tu.day = day; tu.sum = 0; }
  if (tu.sum + amount > 200000) return res.status(429).json({ error: `You can move up to ₦200,000 into your wallet per day. ₦${(200000 - tu.sum).toLocaleString()} left today.` });
  const u = await store.userById(req.u.id), c = cashOf(u); if (amount > c) return res.status(400).json({ error: `You only have ₦${c.toLocaleString()} in cash.` });
  tu.sum += amount; topups.set(req.u.id, tu);
  const cash = await cashAdj(u.id, -amount, 'Moved to your DU Wallet'); const wallet = await store.creditWallet(u.id, amount);
  res.json({ ok: true, msg: `₦${amount.toLocaleString()} moved to your DU Wallet.`, cash, balance: wallet, v: lastAdjV.get(u.id) });
})));
app.post('/api/transfer', auth(async (req, res) => {
  const to = int(req.body?.to), amount = int(req.body?.amount), note = clean(req.body?.note, 80);
  if (!(amount >= 100 && amount <= 500000)) return res.status(400).json({ error: 'Send between \u20A6100 and \u20A6500,000.' });
  const o = await store.userById(to); if (!o || to === req.u.id) return res.status(400).json({ error: 'Player not found.' });
  if (relView(await store.rels(req.u.id), req.u.id, to).friend?.status !== 'accepted') return res.status(400).json({ error: 'You can only send money to friends.' });
  const ageH = (Date.now() - (+req.u.created || 0)) / 3600e3;
  if (ageH < SEND_MIN_AGE_H) return res.status(400).json({ error: `New accounts can send money after ${SEND_MIN_AGE_H} hours. You can still receive money.` });
  const bal = await settleWallet(req.u); // the sender's own balance is checked first
  if (amount > bal) return res.status(400).json({ error: `Your DU Wallet only has \u20A6${bal.toLocaleString()}. You can send that or less.` });
  const got = await store.receivedToday(to);
  if (got + amount > WALLET.recvPerDay) return res.status(400).json({ error: `${o.name} has received the daily limit of \u20A6${WALLET.recvPerDay.toLocaleString()}. Try again tomorrow.` });
  if (limited('tx' + req.u.id, 20, 3600e3)) return res.status(429).json({ error: 'Too many transfers. Try again later.' });
  const left = await store.debitWallet(req.u.id, amount);
  if (left === false) return res.status(400).json({ error: `Your DU Wallet only has \u20A6${bal.toLocaleString()}. You can send that or less.` });
  req.u.wallet = left;
  await store.addTx(req.u.id, to, amount, note); push(to, { t: 'money', from: req.u.name, amount, note });
  res.json({ ok: true, msg: `Sent \u20A6${amount.toLocaleString()} to ${o.name}.`, balance: left });
}));
app.post('/api/transfers/claim', auth(async (req, res) => {
  const l = await store.claimTx(req.u.id); const names = {};
  const total = l.reduce((a, t) => a + (+t.amount || 0), 0);
  let balance = await settleWallet(req.u);
  if (total > 0) balance = await store.creditWallet(req.u.id, total);
  for (const t of l) { if (!names[t.src]) names[t.src] = (await store.userById(t.src))?.name || 'Someone'; }
  res.json({ tx: l.map(t => ({ amount: t.amount, note: t.note, from: names[t.src], ts: +t.ts })), balance });
}));
app.post('/api/wallet/cashout', auth(async (req, res) => withCash(req.u.id, async () => {
  const amount = int(req.body?.amount);
  if (!(amount >= WALLET.min && amount <= WALLET.max)) return res.status(400).json({ error: `Cash out between \u20A6${WALLET.min} and \u20A6${WALLET.max.toLocaleString()}.` });
  const bal = await settleWallet(req.u);
  const left = await store.debitWallet(req.u.id, amount);
  if (left === false) return res.status(400).json({ error: `Your DU Wallet only has \u20A6${bal.toLocaleString()}.` });
  const cash = await cashAdj(req.u.id, amount, 'From your DU Wallet');
  res.json({ ok: true, amount, balance: left, cash, v: lastAdjV.get(req.u.id) });
})));
app.get('/api/posts', auth(async (req, res) => { const bl = new Set((await store.blocks(req.u.id)).map(x => x.a === req.u.id ? x.b : x.a)); res.json({ posts: (await store.posts(req.u.id, +req.query.before || 0)).filter(p => !bl.has(p.uid)).map(p => ({ id: p.id, uid: p.uid, name: p.name, text: p.text, ts: +p.ts, likes: p.likes, liked: !!p.liked })) }); }));
app.post('/api/posts', auth(async (req, res) => {
  const text = unphone(clean(req.body?.text, 280)); if (text.length < 2) return res.status(400).json({ error: 'Write something first.' });
  if (over('post' + req.u.id, 1, 30e3)) return res.status(429).json({ error: 'Wait a few seconds before posting again.' });
  const p = await store.addPost(req.u.id, req.u.name, text); limited('post' + req.u.id, 1, 30e3);
  const str = JSON.stringify({ t: 'post', id: p.id, name: p.name }); for (const c of clients.values()) if (c.ws.readyState === 1 && c.id !== req.u.id && !c.blocks.has(req.u.id)) c.ws.send(str);
  res.json({ ok: true });
}));
app.post('/api/posts/:id/like', auth(async (req, res) => { const p = await store.post(req.params.id); if (!p) return res.status(404).json({ error: 'Post not found.' }); await store.toggleLike(p.id, req.u.id); res.json({ ok: true }); }));
app.post('/api/posts/:id/delete', auth(async (req, res) => { const p = await store.post(req.params.id); if (!p || p.uid !== req.u.id) return res.status(403).json({ error: 'You can only delete your own posts.' }); await store.delPost(p.id); res.json({ ok: true }); }));
// ---- admin (moderation page at /admin.html). The key goes in the X-Admin-Key header, never in the URL.
const admin = f => wrap(async (req, res) => {
  const ip = ipOf(req);
  if (over('adm' + ip, LIMITS.adminFails, 15 * 60e3)) return res.status(429).json({ error: 'Too many wrong keys. Wait 15 minutes.' });
  const k = String(req.headers['x-admin-key'] || '');
  const ok = ADMIN_KEY && k.length === ADMIN_KEY.length && crypto.timingSafeEqual(Buffer.from(k), Buffer.from(ADMIN_KEY));
  if (!ok) { limited('adm' + ip, 1e9, 15 * 60e3); return res.status(403).json({ error: 'Wrong admin key.' }); }
  return f(req, res);
});
const adminUser = u => ({ id: u.id, uname: u.uname, name: u.name, gender: u.gender, dept: u.dept, level: u.level, hall: u.hall, room: u.room, created: +u.created || 0, banned: !!u.banned, online: clients.has(u.id) });
app.get('/api/admin/summary', admin(async (req, res) => res.json({ ...(await store.counts()), online: clients.size })));
app.get('/api/admin/reports', admin(async (req, res) => {
  const l = await store.reports(); const names = {};
  for (const id of new Set(l.flatMap(r => [r.src, r.target]))) { const u = await store.userById(id); names[id] = u ? { name: u.name, uname: u.uname, banned: !!u.banned } : { name: 'Deleted', uname: '' }; }
  res.json({ reports: l.map(r => ({ id: r.id, ts: +r.ts, reason: r.reason, resolved: !!r.resolved, from: { id: r.src, ...names[r.src] }, target: { id: r.target, ...names[r.target] } })) });
}));
app.post('/api/admin/reports/:id/resolve', admin(async (req, res) => { const id = int(req.params.id); if (!id) return res.status(404).json({ error: 'Report not found.' }); await store.resolveReport(id); res.json({ ok: true }); }));
app.get('/api/admin/users', admin(async (req, res) => res.json({ users: (await store.listUsers(clean(req.query.q, 40))).map(adminUser) })));
app.post('/api/admin/ban', admin(async (req, res) => {
  const id = int(req.body?.id), on = req.body?.on !== false; const u = await store.userById(id); if (!u) return res.status(404).json({ error: 'Player not found.' });
  await store.updateUser(id, { banned: on }); if (on) clients.get(id)?.ws.close(4003, 'banned');
  res.json({ ok: true, msg: on ? `${u.name} is banned.` : `${u.name} is unbanned.` });
}));
// Permanently deletes an account and everything tied to it: friendships, messages, posts, likes, transfers, blocks.
// Reports about the player are kept (shown as "Deleted") so the admin keeps a record of why.
app.post('/api/admin/users/:id/delete', admin(async (req, res) => {
  const id = int(req.params.id); const u = await store.userById(id); if (!u) return res.status(404).json({ error: 'Player not found.' });
  const partner = (await store.rels(id)).find(r => r.kind === 'date' && r.status === 'accepted');
  const c = clients.get(id); if (c) { leave(c); clients.delete(id); c.ws.close(4004, 'deleted'); }
  await store.deleteUser(id);
  if (partner) setPartner(partner.a === id ? partner.b : partner.a, null);
  if (titles.has(id)) await refreshTitles();
  res.json({ ok: true, msg: `${u.name}'s account was deleted.` });
}));
app.get('/api/admin/posts', admin(async (req, res) => res.json({ posts: (await store.adminPosts()).map(p => ({ id: p.id, uid: p.uid, name: p.name, text: p.text, ts: +p.ts })) })));
app.post('/api/admin/posts/:id/delete', admin(async (req, res) => { const id = int(req.params.id); if (!id) return res.status(404).json({ error: 'Post not found.' }); await store.delPost(id); res.json({ ok: true }); }));
/* ---------------- elections ---------------- */
// SRC posts are campus-wide; exco posts are per department. Running needs skill levels from the player's game.
const POS = {
  src_pres: { n: 'SRC President', scope: 'src', req: { lead: 5, charm: 5 }, minLevel: 200 },
  src_soc: { n: 'SRC Director of Socials', scope: 'src', req: { charm: 4, dance: 4 } },
  src_sport: { n: 'SRC Director of Sports', scope: 'src', req: { sport: 5, lead: 2 } },
  dept_pres: { n: 'President', scope: 'dept', req: { lead: 3, charm: 3 } },
  dept_soc: { n: 'Social Director', scope: 'dept', req: { charm: 2, dance: 3 } },
  dept_sport: { n: 'Sports Director', scope: 'dept', req: { sport: 3 } }
};
const SKN = { lead: 'Leadership', charm: 'Charisma', dance: 'Dancing', sport: 'Sports', hustle: 'Hustle', code: 'Tech' };
const ELECTION_MS = Math.max(0.05, +(process.env.ELECTION_HOURS || 168)) * 3600e3;
const NOM_CLOSE_MS = Math.min(24 * 3600e3, ELECTION_MS / 4); // nominations close this long before voting ends
const VOTE_MIN_AGE_H = Math.max(0, +(process.env.VOTE_MIN_AGE_HOURS ?? 24));
const posTitle = (pos, dept) => POS[pos].scope === 'src' ? POS[pos].n : `${dept} ${POS[pos].n}`;
const stateOf = u => { try { return (typeof u.state === 'string' ? JSON.parse(u.state) : u.state) || {}; } catch { return {}; } };
const skillLv = (st, k) => Math.min(10, Math.floor((+st[k] || 0) / 10));
function runBlock(u, pos) {
  const P = POS[pos], st = stateOf(u);
  if (st.sdc) return 'You have an open case with the SDC. Clear it first.';
  if ((st.disc ?? 100) < 40) return 'Your discipline is below 40. Candidates need a clean record.';
  if (P.minLevel && u.level < P.minLevel) return `Only ${P.minLevel} level and above can run for ${P.n}.`;
  for (const [k, need] of Object.entries(P.req)) { const have = skillLv(st, k); if (have < need) return `Needs ${SKN[k]} level ${need}. You are level ${have}.`; }
  return '';
}
async function refreshTitles() {
  const old = new Map(titles); titles.clear();
  for (const e of await store.holders()) if (POS[e.pos] && !titles.has(e.winner)) titles.set(e.winner, posTitle(e.pos, e.dept));
  for (const id of new Set([...old.keys(), ...titles.keys()])) if (old.get(id) !== titles.get(id)) { const c = clients.get(id); if (c?.scene) toScene(c.scene, { t: 'title', id, title: titles.get(id) || '' }); }
}
async function closeElection(e, status) {
  const cs = (await store.cands(e.id)).filter(c => !c.dq && c.votes > 0).sort((a, b) => b.votes - a.votes || a.ts - b.ts);
  const w = status === 'closed' ? cs[0] : null;
  await store.elClose(e.id, status, w ? w.uid : null, w ? w.name : null);
  await refreshTitles();
  if (w) push(w.uid, { t: 'notice', kind: 'elected', text: `You won the election. You are now ${posTitle(e.pos, e.dept)}!`, title: posTitle(e.pos, e.dept) });
}
const elLock = new Map();
async function ensureElection(pos, dept) {
  const k = pos + '|' + dept; while (elLock.has(k)) await elLock.get(k);
  let done; elLock.set(k, new Promise(r => done = r));
  try {
    let e = await store.elOpen(pos, dept);
    if (e && Date.now() >= +e.ends) { await closeElection(e, 'closed'); e = null; }
    return e || await store.elCreate(pos, dept, Date.now(), Date.now() + ELECTION_MS);
  } finally { elLock.delete(k); done(); }
}
const deptOf = (pos, u) => POS[pos].scope === 'src' ? '' : u.dept;
async function electionView(e, u) {
  const cs = await store.cands(e.id), closed = e.status !== 'open';
  return { id: e.id, pos: e.pos, title: posTitle(e.pos, e.dept), dept: e.dept, status: e.status, ends: +e.ends, nomCloses: +e.ends - NOM_CLOSE_MS,
    req: POS[e.pos].req, minLevel: POS[e.pos].minLevel || 0, myVote: await store.myVote(e.id, u.id), block: runBlock(u, e.pos),
    cands: cs.filter(c => !c.dq).map(c => ({ uid: c.uid, name: c.name, slogan: c.slogan, me: c.uid === u.id, votes: closed ? c.votes : undefined })) };
}
app.get('/api/elections', auth(async (req, res) => {
  const list = []; for (const pos of Object.keys(POS)) list.push(await electionView(await ensureElection(pos, deptOf(pos, req.u)), req.u));
  const holders = (await store.holders()).filter(e => POS[e.pos] && (POS[e.pos].scope === 'src' || e.dept === req.u.dept)).map(e => ({ title: posTitle(e.pos, e.dept), uid: e.winner, name: e.wname }));
  res.json({ now: Date.now(), elections: list, holders, myTitle: titles.get(req.u.id) || '' });
}));
async function openElectionFor(req, res) {
  const e = await store.elById(int(req.params.id));
  if (!e || !POS[e.pos]) { res.status(404).json({ error: 'Election not found.' }); return null; }
  if (e.status !== 'open' || Date.now() >= +e.ends) { res.status(400).json({ error: 'This election is over.' }); return null; }
  if (POS[e.pos].scope === 'dept' && e.dept !== req.u.dept) { res.status(403).json({ error: `Only ${e.dept} students take part in this election.` }); return null; }
  return e;
}
app.post('/api/elections/:id/run', auth(async (req, res) => {
  if (limited('run' + req.u.id, 10, 3600e3)) return res.status(429).json({ error: 'Too many tries. Wait a while.' });
  const e = await openElectionFor(req, res); if (!e) return;
  if (Date.now() >= +e.ends - NOM_CLOSE_MS) return res.status(400).json({ error: 'Nominations are closed. Voting is still open.' });
  const why = runBlock(req.u, e.pos); if (why) return res.status(400).json({ error: why });
  const mine = await store.myCand(req.u.id); if (mine) return res.status(400).json({ error: mine.eid === e.id ? 'You are already running for this post.' : 'You are already running for another post. Withdraw from it first.' });
  if ((await store.cands(e.id)).length >= 12) return res.status(400).json({ error: 'This race already has 12 candidates.' });
  const slogan = unphone(clean(req.body?.slogan, 80)) || 'Vote for me!';
  await store.candAdd(e.id, req.u.id, req.u.name, slogan);
  res.json({ ok: true, msg: `You are now a candidate for ${posTitle(e.pos, e.dept)}. Go and campaign!` });
}));
app.post('/api/elections/:id/withdraw', auth(async (req, res) => {
  const e = await openElectionFor(req, res); if (!e) return;
  await store.candDel(e.id, req.u.id); res.json({ ok: true, msg: 'You withdrew from the race.' });
}));
app.post('/api/elections/:id/vote', auth(async (req, res) => {
  if (limited('vote' + req.u.id, 30, 600e3)) return res.status(429).json({ error: 'Too many tries. Wait a while.' });
  const e = await openElectionFor(req, res); if (!e) return;
  if (Date.now() - (+req.u.created || 0) < VOTE_MIN_AGE_H * 3600e3) return res.status(400).json({ error: `New accounts can vote ${VOTE_MIN_AGE_H} hours after joining.` });
  const cand = int(req.body?.cand); const c = (await store.cands(e.id)).find(x => x.uid === cand && !x.dq);
  if (!c) return res.status(400).json({ error: 'That candidate is not in this race.' });
  if (!(await store.vote(e.id, req.u.id, cand))) return res.status(400).json({ error: 'You already voted in this election.' });
  res.json({ ok: true, msg: `You voted for ${c.name}.` });
}));
// The SDC: an admin can send a player before the Student Disciplinary Committee in the game.
app.post('/api/sdc/done', auth(async (req, res) => { await store.updateUser(req.u.id, { sdc: null }); res.json({ ok: true }); }));
app.post('/api/admin/users/:id/recovery', admin(async (req, res) => {
  const u = await store.userById(int(req.params.id)); if (!u) return res.status(404).json({ error: 'Player not found.' });
  res.json({ ok: true, code: await newRecovery(u.id), msg: `New recovery code for @${u.uname}. Give it to them in person; it works once.` });
}));
/* ---- cash is kept in each player's save, so the server watches it ----
   - admin fines and gifts, wallet top-ups and corrections are "cash changes" with a number (v); each save says which ones
     it already has (state.adjV), and the server applies any it is missing, so a change can never be lost or applied twice
   - cash may not grow faster than CASH_RATE per hour (allowance + honest hustling fit easily); anything more is cut back */
const CASH_RATE = +process.env.CASH_RATE || 150000;
const MIN_CLIENT = 82; // older games (unlimited freelance gigs) may not save; they are told to reload
function cashGuard(u, st) {
  if (!st || typeof st !== 'object') return { mg: u.mg || null };
  const adj = jp(u.cadj) || { v: 0, l: [] }, have = +st.adjV || 0, pend = adj.l.filter(x => x.v > have); let fix = null, plus = 0;
  st.money = Math.max(0, Math.round(+st.money || 0));
  if (pend.length) { const d = pend.reduce((a, x) => a + x.d, 0); plus = pend.reduce((a, x) => a + Math.max(0, x.d), 0); st.money = Math.max(0, st.money + d); st.adjV = adj.v; fix = { v: adj.v, money: st.money }; }
  const now = Date.now(); let g = jp(u.mg); if (!g || now - g.t0 > 3600e3) g = { t0: now, m0: Math.min(st.money, g ? g.m0 + CASH_RATE + plus : st.money) };
  else g.m0 += plus;
  const allow = g.m0 + CASH_RATE * Math.max(0.25, (now - g.t0) / 3600e3 + 0.25);
  if (st.money > allow) { st.money = Math.round(allow); st.adjV = adj.v; fix = { v: adj.v, money: st.money, cut: true }; }
  return { mg: JSON.stringify(g), fix };
}
async function cashAdj(id, d, why) {
  const u = await store.userById(id); if (!u) return null; const a = jp(u.cadj) || { v: 0, l: [] }; d = Math.round(d);
  a.v++; a.l.push({ v: a.v, d, why, ts: Date.now() }); a.l = a.l.slice(-40);
  const st = jp(u.state); let money = null, g = jp(u.mg);
  if (st && typeof st === 'object') { st.money = Math.max(0, Math.round((+st.money || 0) + d)); st.adjV = a.v; money = st.money; if (g && d > 0) g.m0 += d; if (g && d < 0) g.m0 = Math.min(g.m0, money); }
  await store.updateUser(id, { cadj: JSON.stringify(a), ...(st ? { state: JSON.stringify(st) } : {}), ...(g ? { mg: JSON.stringify(g) } : {}) });
  push(id, { t: 'cash', v: a.v, d, why, money }); lastAdjV.set(id, a.v); return money;
}
const lastAdjV = new Map();
const cashOf = u => Math.max(0, Math.round(+(jp(u.state) || {}).money || 0));
// one-time compensation (Dec 2026): ₦50,000 to each of the 15 players whose cash was reset after the freelance-gig glitch
setTimeout(async () => {
  const K = process.env.COMP_KEY || 'comp-50k-1';
  try {
    if (await store.getKV(K)) return; const f = await store.getKV('fix-money-1'); if (!f || !Array.isArray(f.done)) return;
    await store.setKV(K, { started: Date.now() }); const done = [];
    for (const d of f.done) if ((await withCash(d.id, () => cashAdj(d.id, 50000, 'Compensation from the DU admin: +₦50,000 after the money clean-up. Spend it well!'))) != null) done.push({ id: d.id, name: d.name });
    await store.setKV(K, { at: Date.now(), done }); console.log(K + ':', done.length, 'players paid');
  } catch (e) { console.error(K, e); }
}, 4000).unref();

/* ---- week tracking for the weekly awards (Lagos weeks start on Monday) ---- */
const weekNo = (ms = Date.now()) => Math.floor((ms + 3600e3 - 4 * 864e5) / (7 * 864e5));
const jp = v => { try { return typeof v === 'string' ? JSON.parse(v) : v || null; } catch { return null; } };
const lvlOf = xp => { let L = 1; while ((+xp || 0) >= 50 * L * (L + 1)) L++; return L; };
function weekTrack(u, st) {
  const w = weekNo(), now = Date.now(); let k = jp(u.wk) || {}; if (!st || typeof st !== 'object') return JSON.stringify(k);
  const xp = Math.max(0, +st.xp || 0), neat = (Math.min(100, +st.hygiene || 0) + Math.min(100, +st.clothes || 0)) / 2, cash = Math.max(0, +st.money || 0);
  if (k.w !== w) k = { w, xp0: xp, xp, neat: 0, n: 0, t: 0, cash };
  k.xp = xp; k.cash = cash; if (now - (k.t || 0) > 5 * 60e3) { k.neat += neat; k.n++; k.t = now; } // neatness is sampled at most every 5 minutes
  return JSON.stringify(k);
}
const START_N = { big: 'Big Man Pikin', avg: 'Average Joe', pk: "Pastor's Kid", sch: 'Scholarship Scholar', hus: 'Ibadan Hustler' };
const AWN = { top: '🏆 Top student of the week', rich: '💰 Richest student of the week', neat: '✨ Neatest student of the week' };
function profileExtra(u) {
  const st = jp(u.state) || {}, aw = jp(u.awards) || [], SK = { hustle: 'Hustle', charm: 'Charisma', dance: 'Dancing', sport: 'Sports', lead: 'Leadership', code: 'Tech', photo: 'Photography' };
  const skills = Object.entries(SK).map(([k, n]) => ({ n, l: Math.min(10, Math.floor((+st[k] || 0) / 10)) })).filter(x => x.l > 0).sort((a, b) => b.l - a.l).slice(0, 3);
  return { bg: START_N[st.start] || '', lvl: lvlOf(st.xp), streak: Math.max(0, Math.floor(+st.streak?.n || 0)), ach: Array.isArray(st.ach) ? st.ach.length : 0, skills, awards: aw.slice(-6).reverse().map(a => ({ t: AWN[a.k] || a.k, w: a.w, now: a.w === weekNo() - 1 })), joined: +u.created || 0 };
}
async function standings(w = weekNo()) {
  const rows = (await store.allUsers()).filter(u => !u.banned).map(u => ({ u, k: jp(u.wk) })).filter(x => x.k && x.k.w === w);
  const top = rows.map(x => ({ id: x.u.id, name: x.u.name, v: Math.round(x.k.xp - x.k.xp0) })).filter(x => x.v > 0).sort((a, b) => b.v - a.v).slice(0, 5);
  const rich = rows.map(x => ({ id: x.u.id, name: x.u.name, v: Math.round((x.k.cash || 0) + Math.max(0, +x.u.wallet || 0)) })).sort((a, b) => b.v - a.v).slice(0, 5);
  const neat = rows.filter(x => x.k.n >= 3).map(x => ({ id: x.u.id, name: x.u.name, v: Math.round(x.k.neat / x.k.n) })).sort((a, b) => b.v - a.v).slice(0, 5);
  return { w, top, rich, neat };
}
const PRIZE = { top: 10000, rich: 5000, neat: 7000 };
/* announcements can carry a task with a reward: go to a place, or answer a question. The server checks and pays each player once. */
const PLACES = { auditorium: 'University Auditorium', senate: 'Senate Building', library: 'University Library', fcas: 'Faculty of Computing & Applied Sciences', ict: 'ICT Centre', fasms: 'Faculty of Arts, Social & Management Sciences', fahs: 'Faculty of Allied Health Sciences', caf: 'University Cafeteria', clinic: 'Health Centre', dome: 'The Dome', nbs: 'New Breed Supermarket', onisasun: 'Onisasun', rehoboth: 'Rehoboth Restaurant' };
let annList = null, annLock = Promise.resolve();
const annGet = async () => annList || (annList = (await store.getKV('ann')) || []);
const annSave = async l => { annList = l.slice(-20); await store.setKV('ann', annList); };
const withAnn = fn => { const p = annLock.then(fn, fn); annLock = p.catch(() => { }); return p; };
const norm = v => String(v || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9₦ ]/g, ' ').replace(/\s+/g, ' ').trim();
const taskOpen = t => t && Date.now() < t.until && (!t.slots || t.winners.length < t.slots);
const annPub = (a, uid) => ({ id: a.id, text: a.text, from: a.from, ts: a.ts, ...(a.task ? { task: { kind: a.task.kind, place: a.task.place, placeName: PLACES[a.task.place] || '', q: a.task.q || '', reward: a.task.reward, slots: a.task.slots, left: a.task.slots ? Math.max(0, a.task.slots - a.task.winners.length) : null, until: a.task.until, open: taskOpen(a.task), done: uid != null && a.task.winners.includes(uid) } } : {}) });
async function announce(text, from = 'DU Admin', task = null) {
  const a = { id: Date.now(), text, from, ts: Date.now(), ...(task ? { task: { ...task, winners: [] } } : {}) };
  await withAnn(async () => { const l = await annGet(); l.push(a); await annSave(l); });
  for (const c of clients.values()) send(c, { t: 'notice', kind: 'announce', ...annPub(a, c.id) });
  let post = text; if (task) post += task.kind === 'go' ? `\n\n🎁 Go to the ${PLACES[task.place]} to win ₦${task.reward.toLocaleString()}${task.slots ? ` (first ${task.slots})` : ''}.` : `\n\n🎁 Answer correctly in the announcement to win ₦${task.reward.toLocaleString()}${task.slots ? ` (first ${task.slots})` : ''}: ${task.q}`;
  try { await store.addPost(0, from, post); } catch { }
  if (task?.kind === 'go') for (const c of clients.values()) if (c.scene === 'b:' + task.place) taskArrive(c).catch(() => { });
  return a;
}
// claim a task for player uid (check says whether they did it); pays the reward into their cash
async function claimTask(uid, annId, check) {
  const r = await withAnn(async () => {
    const l = await annGet(), a = l.find(x => x.id === annId); if (!a || !a.task) return { error: 'That task is not on any more.' };
    const t = a.task; if (t.winners.includes(uid)) return { error: 'You already got this reward.' };
    if (!taskOpen(t)) return { error: t.slots && t.winners.length >= t.slots ? 'Too late: all the rewards have been won.' : 'This task has ended.' };
    const c = check(t); if (c !== true) return { error: c || 'Not quite.' };
    t.winners.push(uid); await annSave(l); return { a, t };
  });
  if (r.error) return r;
  await withCash(uid, () => cashAdj(uid, r.t.reward, `Reward: ${r.t.kind === 'go' ? 'you went to the ' + PLACES[r.t.place] : 'you answered the announcement question'} (+₦${r.t.reward.toLocaleString()})`));
  return { ok: true, reward: r.t.reward };
}
async function taskArrive(c) {
  const l = await annGet(), place = c.scene.slice(2);
  for (const a of l) if (a.task && a.task.kind === 'go' && a.task.place === place && taskOpen(a.task) && !a.task.winners.includes(c.id)) await claimTask(c.id, a.id, () => true);
}
const tries = new Map(); // "announcement:player" -> wrong answers
async function runAwards(w) {
  const s = await standings(w), lines = [], won = [];
  for (const k of ['top', 'rich', 'neat']) {
    const x = s[k][0]; if (!x) continue; const u = await store.userById(x.id); if (!u) continue;
    await store.creditWallet(u.id, PRIZE[k]); const aw = jp(u.awards) || []; aw.push({ k, w }); await store.updateUser(u.id, { awards: JSON.stringify(aw.slice(-30)) });
    push(u.id, { t: 'notice', kind: 'award', award: k, title: AWN[k], prize: PRIZE[k] }); won.push({ k, id: u.id, name: u.name });
    lines.push(`${AWN[k]}: ${u.name} (${k === 'top' ? `+${x.v} XP` : k === 'rich' ? `₦${x.v.toLocaleString()}` : `${x.v}% neat`}) wins ₦${PRIZE[k].toLocaleString()}`);
  }
  await store.setKV('awardWeek', w);
  if (lines.length) await announce('This week\'s campus awards!\n' + lines.join('\n'));
  await store.setKV('lastAwards', { w, won });
  return { lines, won };
}
// every 10 minutes: once a new week starts, award last week's winners
setInterval(async () => { try { const cur = weekNo(); let last = await store.getKV('awardWeek'); if (last == null) { await store.setKV('awardWeek', cur - 1); return; } if (last < cur - 1) await runAwards(cur - 1); } catch (e) { console.error('awards', e); } }, 600e3).unref();
app.get('/api/awards', auth(async (req, res) => res.json({ ...(await standings()), last: await store.getKV('lastAwards'), prize: PRIZE, ends: (weekNo() + 1) * 7 * 864e5 + 4 * 864e5 - 3600e3 })));
app.get('/api/announce', auth(async (req, res) => { const l = (await annGet()).filter(a => Date.now() - a.ts < 3 * 864e5 || taskOpen(a.task)); res.json({ list: l.slice(-6).map(a => annPub(a, req.u.id)) }); }));
app.post('/api/announce/:id/answer', auth(async (req, res) => {
  const id = +req.params.id, key = id + ':' + req.u.id, n = tries.get(key) || 0, ans = norm(req.body?.answer);
  if (!ans) return res.status(400).json({ error: 'Type your answer.' });
  if (n >= 3) return res.status(400).json({ error: 'You have used your 3 tries for this question.' });
  const r = await claimTask(req.u.id, id, t => t.kind !== 'quiz' ? 'This task is not a question.' : t.ans.includes(ans) ? true : (tries.set(key, n + 1), `Wrong answer. ${2 - n > 0 ? `${2 - n} ${2 - n === 1 ? 'try' : 'tries'} left.` : 'No tries left.'}`));
  if (r.error) return res.status(400).json(r); res.json(r);
}));

/* ---- admin: player details, announcements, assembly, money, kick, awards ---- */
app.get('/api/admin/users/:id/details', admin(async (req, res) => {
  const u = await store.userById(req.params.id); if (!u) return res.status(404).json({ error: 'Player not found.' });
  const st = jp(u.state) || {}, k = jp(u.wk) || {}, c = clients.get(u.id), rels = await store.rels(u.id), reps = (await store.reports()).filter(r => r.target === u.id || r.src === u.id);
  const sk = ['hustle', 'charm', 'dance', 'sport', 'lead', 'code', 'photo'].map(x => [x, Math.round(+st[x] || 0)]);
  res.json({ user: { ...adminUser(u), age: ageFrom(u.dob), wallet: Math.max(0, Math.floor(+u.wallet || 0)), sdc: u.sdc || '', seen: +u.seen || 0, scene: c?.scene || '', title: titles.get(u.id) || '', awards: (jp(u.awards) || []).map(a => ({ t: AWN[a.k], w: a.w })) },
    game: { start: START_N[st.start] || '', level: lvlOf(st.xp), xp: Math.round(+st.xp || 0), cash: Math.round(+st.money || 0), sem: st.sem, day: st.day, cgpa: st.tu ? +(st.tq / st.tu).toFixed(2) : null, att: st.held ? Math.round(100 * (+st.att || 0) / st.held) : null, disc: Math.round(+st.disc || 0), rep: Math.round(+st.rep || 0), know: Math.round(+st.know || 0),
      needs: Object.fromEntries(['energy', 'food', 'vibes', 'spirit', 'hygiene', 'clothes'].map(x => [x, Math.round(+st[x] || 0)])), skills: Object.fromEntries(sk), inv: st.inv || {}, streak: st.streak?.n || 0, offences: Array.isArray(st.off) ? st.off.length : 0, weekXp: k.w === weekNo() ? Math.round(k.xp - k.xp0) : 0 },
    social: { friends: rels.filter(r => r.kind === 'friend' && r.status === 'accepted').length, partner: !!rels.find(r => r.kind === 'date' && r.status === 'accepted'), reportsAgainst: reps.filter(r => r.target === u.id).length, reportsBy: reps.filter(r => r.src === u.id).length } });
}));
app.post('/api/admin/announce', admin(async (req, res) => {
  const b = req.body || {}, text = clean(b.text, 400); if (!text) return res.status(400).json({ error: 'Write the announcement.' });
  let task = null; const kind = b.task?.kind;
  if (kind === 'go' || kind === 'quiz') {
    const t = b.task, reward = Math.round(+t.reward || 0), slots = Math.max(0, Math.min(500, Math.round(+t.slots || 0))), hours = Math.max(0.25, Math.min(72, +t.hours || 2));
    if (!(reward >= 100 && reward <= 50000)) return res.status(400).json({ error: 'The reward must be between ₦100 and ₦50,000.' });
    task = { kind, reward, slots, until: Date.now() + hours * 3600e3 };
    if (kind === 'go') { if (!PLACES[t.place]) return res.status(400).json({ error: 'Choose a place.' }); task.place = t.place; }
    else { const q = clean(t.q, 200), ans = String(t.ans || '').split(/[,\n|]/).map(norm).filter(Boolean).slice(0, 8); if (!q || !ans.length) return res.status(400).json({ error: 'Write the question and at least one right answer.' }); task.q = q; task.ans = ans; }
  }
  await announce(text, 'DU Admin', task);
  res.json({ ok: true, msg: `Announcement sent to ${clients.size} online player${clients.size === 1 ? '' : 's'} and posted on Buzz.${task ? ` Reward: ₦${task.reward.toLocaleString()} ${task.slots ? 'for the first ' + task.slots : 'for everyone who does it'}.` : ''}` });
}));
app.get('/api/admin/announce', admin(async (req, res) => {
  const l = (await annGet()).slice(-8).reverse(), ids = [...new Set(l.flatMap(a => a.task ? a.task.winners : []))], names = {};
  for (const id of ids) { const u = await store.userById(id); if (u) names[id] = u.name; }
  res.json({ list: l.map(a => ({ id: a.id, text: a.text, ts: a.ts, task: a.task ? { kind: a.task.kind, place: PLACES[a.task.place] || '', q: a.task.q || '', ans: a.task.ans || [], reward: a.task.reward, slots: a.task.slots, until: a.task.until, open: taskOpen(a.task), winners: a.task.winners.map(i => names[i] || '#' + i) } : null })), places: PLACES });
}));
app.post('/api/admin/users/:id/money', admin(async (req, res) => withCash(int(req.params.id), async () => {
  const u = await store.userById(req.params.id); if (!u) return res.status(404).json({ error: 'Player not found.' });
  const amt = Math.trunc(+req.body?.amount || 0), why = clean(req.body?.reason, 120) || (amt > 0 ? 'Reward from the DU admin' : 'Fine from the DU admin');
  if (!amt || Math.abs(amt) > 100000) return res.status(400).json({ error: 'Amount must be between ₦1 and ₦100,000 (use minus for a fine).' });
  // a fine comes out of their cash at once (the ₦ in their top bar); whatever cash cannot cover comes out of the DU Wallet
  let cash, wallet = Math.max(0, Math.floor(+u.wallet || 0)), fromCash = amt, fromWallet = 0;
  if (amt < 0) { const c = cashOf(u); fromCash = -Math.min(c, -amt); fromWallet = Math.min(wallet, -amt + fromCash); }
  cash = fromCash ? await cashAdj(u.id, fromCash, why) : cashOf(u); if (fromWallet) wallet = await store.debitWallet(u.id, fromWallet) || 0;
  push(u.id, { t: 'notice', kind: 'adminMoney', amount: amt, reason: why });
  res.json({ ok: true, msg: `${amt > 0 ? 'Gave' : 'Fined'} ${u.name} ₦${Math.abs(amt).toLocaleString()}${fromWallet ? ` (₦${(-fromCash).toLocaleString()} from cash, ₦${fromWallet.toLocaleString()} from the DU Wallet)` : ''}. Cash now ₦${(cash ?? 0).toLocaleString()}.`, cash, wallet });
})));
app.post('/api/admin/users/:id/kick', admin(async (req, res) => { const c = clients.get(int(req.params.id)); if (!c) return res.status(400).json({ error: 'That player is not online.' }); c.ws.close(4005, 'kicked'); res.json({ ok: true, msg: `${c.name} was disconnected.` }); }));
app.get('/api/admin/money', admin(async (req, res) => {
  const l = (await store.allUsers()).map(u => { const st = jp(u.state) || {}, cash = cashOf(u), wallet = Math.max(0, Math.floor(+u.wallet || 0)); return { id: u.id, name: u.name, uname: u.uname, bg: START_N[st.start] || '', cash, wallet, total: cash + wallet, tech: Math.min(10, Math.floor((+st.code || 0) / 10)), hustle: Math.min(10, Math.floor((+st.hustle || 0) / 10)), banned: !!u.banned, online: clients.has(u.id) }; }).sort((a, b) => b.total - a.total);
  res.json({ users: l, totalCash: l.reduce((a, x) => a + x.cash, 0), totalWallet: l.reduce((a, x) => a + x.wallet, 0) });
}));
app.get('/api/admin/awards', admin(async (req, res) => res.json({ ...(await standings()), last: await store.getKV('lastAwards'), prize: PRIZE })));
app.post('/api/admin/awards/run', admin(async (req, res) => { const r = await runAwards(weekNo()); res.json({ ok: true, msg: r.lines.length ? 'Awards announced:\n' + r.lines.join('\n') : 'Nobody qualifies yet this week.' }); }));
// emergency assembly: everyone online is called to the Auditorium; whoever is not there in time is fined and summoned to the SDC
let assembly = null, lastAssembly = null;
function assemblyArrive(c) { if (!assembly || !assembly.targets.has(c.id) || assembly.present.has(c.id)) return; assembly.present.add(c.id); push(c.id, { t: 'notice', kind: 'assemblyIn', text: assembly.text, from: 'DU Admin' }); }
async function endAssembly() {
  const a = assembly; if (!a) return; assembly = null; const absent = [];
  for (const id of a.targets) {
    if (a.present.has(id)) { push(id, { t: 'notice', kind: 'assemblyDone', reward: a.reward }); if (a.reward) await withCash(id, () => cashAdj(id, a.reward, `Reward: you came to the emergency assembly (+₦${a.reward.toLocaleString()})`)); continue; }
    const u = await store.userById(id); if (!u) continue; absent.push(u.name);
    if (a.fine) { const have = Math.max(0, Math.floor(+u.wallet || 0)), take = Math.min(have, a.fine); if (take) await store.debitWallet(id, take); }
    if (!u.sdc) await store.updateUser(id, { sdc: 'Did not come to the emergency assembly at the Auditorium' });
    push(id, { t: 'notice', kind: 'assemblyMissed', fine: a.fine }); push(id, { t: 'sdc', reason: 'Did not come to the emergency assembly at the Auditorium' });
  }
  lastAssembly = { text: a.text, ended: Date.now(), called: a.targets.size, present: a.present.size, absent };
}
app.post('/api/admin/assembly', admin(async (req, res) => {
  if (assembly) return res.status(400).json({ error: 'An assembly is already on.' });
  const text = clean(req.body?.text, 400), mins = Math.max(1, Math.min(15, Math.round(+req.body?.minutes || 5))), fine = Math.max(0, Math.min(5000, Math.round(+req.body?.fine || 0))), reward = Math.max(0, Math.min(20000, Math.round(+req.body?.reward || 0)));
  if (!text) return res.status(400).json({ error: 'Write what the assembly is about.' });
  const dur = +process.env.ASSEMBLY_MS || mins * 60e3, ends = Date.now() + dur; assembly = { text, ends, fine, reward, targets: new Set(clients.keys()), present: new Set() };
  for (const c of clients.values()) { if (c.scene === 'b:auditorium') assemblyArrive(c); else push(c.id, { t: 'notice', kind: 'assembly', text, ends, left: ends - Date.now(), fine, reward }); }
  setTimeout(() => endAssembly().catch(e => console.error('assembly', e)), dur);
  res.json({ ok: true, msg: `${assembly.targets.size} online player${assembly.targets.size === 1 ? '' : 's'} called to the Auditorium. They have ${mins} minute${mins === 1 ? '' : 's'}.` });
}));
app.get('/api/admin/assembly', admin(async (req, res) => res.json({ on: assembly ? { text: assembly.text, ends: assembly.ends, called: assembly.targets.size, present: assembly.present.size, fine: assembly.fine, reward: assembly.reward } : null, last: lastAssembly })));
app.get('/api/assembly', auth(async (req, res) => res.json({ on: assembly && assembly.targets.has(req.u.id) ? { text: assembly.text, ends: assembly.ends, left: assembly.ends - Date.now(), here: assembly.present.has(req.u.id), fine: assembly.fine, reward: assembly.reward } : null })));
app.post('/api/admin/sdc', admin(async (req, res) => {
  const id = int(req.body?.id), reason = clean(req.body?.reason, 200); const u = await store.userById(id);
  if (!u) return res.status(404).json({ error: 'Player not found.' }); if (!reason) return res.status(400).json({ error: 'Write what the player did.' });
  await store.updateUser(id, { sdc: reason }); push(id, { t: 'sdc', reason });
  res.json({ ok: true, msg: `${u.name} has been summoned to the SDC.` });
}));
app.get('/api/admin/elections', admin(async (req, res) => {
  const out = []; for (const e of await store.elList(40)) out.push({ id: e.id, title: posTitle(e.pos, e.dept), status: e.status, ends: +e.ends, winner: e.wname || '', cands: (await store.cands(e.id)).map(c => ({ uid: c.uid, name: c.name, slogan: c.slogan, votes: c.votes, dq: !!c.dq })) });
  res.json({ elections: out });
}));
app.post('/api/admin/elections/:id/:op', admin(async (req, res) => {
  const e = await store.elById(int(req.params.id)); if (!e || !POS[e.pos]) return res.status(404).json({ error: 'Election not found.' });
  const op = req.params.op;
  if (op === 'end') { if (e.status !== 'open') return res.status(400).json({ error: 'This election is already over.' }); await closeElection(e, 'closed'); return res.json({ ok: true, msg: 'Election ended and counted.' }); }
  if (op === 'cancel') { await closeElection(e, 'cancelled'); return res.json({ ok: true, msg: 'Election cancelled. Any winner was removed from office.' }); }
  if (op === 'dq') { const uid = int(req.body?.uid); if (!(await store.candDq(e.id, uid, req.body?.on !== false))) return res.status(404).json({ error: 'Candidate not found.' }); return res.json({ ok: true, msg: req.body?.on === false ? 'Candidate reinstated.' : 'Candidate disqualified.' }); }
  res.status(404).json({ error: 'Not found.' });
}));
/* ---------------- visiting rooms ---------------- */
// A friend of the same gender can invite you to their room; the invite works for 30 minutes.
const roomInv = new Map(), roomPass = new Map(); // invitee -> { host, hall, room, exp }
const sameG = (a, b) => HALLS.find(h => h.id === a.hall)?.g === HALLS.find(h => h.id === b.hall)?.g;
app.post('/api/room/invite', auth(async (req, res) => {
  const to = int(req.body?.to), o = await store.userById(to);
  if (!o || to === req.u.id) return res.status(400).json({ error: 'Player not found.' });
  if (relView(await store.rels(req.u.id), req.u.id, to).friend?.status !== 'accepted') return res.status(400).json({ error: 'You can only invite friends to your room.' });
  if (!sameG(req.u, o)) return res.status(400).json({ error: 'Hall rules: students cannot visit rooms in the opposite gender\'s halls.' });
  if (limited('rinv' + req.u.id, 10, 3600e3)) return res.status(429).json({ error: 'Too many invites. Try again later.' });
  roomInv.set(to, { host: req.u.id, hall: req.u.hall, room: req.u.room, exp: Date.now() + 30 * 60e3 });
  push(to, { t: 'notice', kind: 'roomInvite', from: pub(req.u), hall: req.u.hall, room: req.u.room });
  res.json({ ok: true, msg: `${o.name} has been invited to your room.` });
}));
app.post('/api/room/accept', auth(async (req, res) => {
  const inv = roomInv.get(req.u.id);
  if (!inv || inv.host !== int(req.body?.from) || inv.exp < Date.now()) return res.status(400).json({ error: 'That invite has expired.' });
  roomInv.delete(req.u.id); roomPass.set(req.u.id, inv);
  const host = await store.userById(inv.host); push(inv.host, { t: 'notice', kind: 'text', text: `${req.u.name} is coming to your room.` });
  res.json({ ok: true, hall: inv.hall, room: inv.room, host: host ? pub(host) : null });
}));
const passFor = (c, hall, room) => { const p = roomPass.get(c.id); return p && p.exp > Date.now() && p.hall === hall && (room == null || p.room === room); };

/* ---------------- trading with friends ---------------- */
const ITEMS = { soap: 'Bathing soap', det: 'Detergent', garri: 'Garri pack', cereal: 'Cornflakes and milk', noodles: 'Noodles', biscuit: 'Biscuits and juice', stock: 'Snack pack' };
const tradeView = (t, me2, names) => ({ id: t.id, item: t.item, itemName: ITEMS[t.item] || t.item, n: t.n, price: +t.price, status: t.status, mine: t.src === me2, other: { id: t.src === me2 ? t.dst : t.src, name: names[t.src === me2 ? t.dst : t.src] || 'Someone' }, created: +t.created });
app.post('/api/trade/offer', auth(async (req, res) => {
  const to = int(req.body?.to), item = String(req.body?.item || ''), n = int(req.body?.n), price = int(req.body?.price);
  if (!Object.hasOwn(ITEMS, item)) return res.status(400).json({ error: 'You cannot trade that.' });
  if (!(n >= 1 && n <= 20)) return res.status(400).json({ error: 'Trade between 1 and 20 at a time.' });
  if (!(price >= 0 && price <= 100000)) return res.status(400).json({ error: 'Price must be between ₦0 (a gift) and ₦100,000.' });
  const o = await store.userById(to); if (!o || to === req.u.id) return res.status(400).json({ error: 'Player not found.' });
  if (relView(await store.rels(req.u.id), req.u.id, to).friend?.status !== 'accepted') return res.status(400).json({ error: 'You can only trade with friends.' });
  if (await store.openTrades(req.u.id) >= 5) return res.status(400).json({ error: 'You already have 5 open offers. Wait for answers first.' });
  if (limited('trade' + req.u.id, 20, 3600e3)) return res.status(429).json({ error: 'Too many offers. Try again later.' });
  const t = await store.tradeAdd({ src: req.u.id, dst: to, item, n, price });
  push(to, { t: 'notice', kind: 'trade', from: pub(req.u), text: `${req.u.name} offers you ${n} × ${ITEMS[item]} ${price ? 'for ₦' + price.toLocaleString() : 'as a gift'}.` });
  res.json({ ok: true, id: t.id, msg: `Offer sent to ${o.name}. The items wait with the offer until they answer.` });
}));
app.get('/api/trades', auth(async (req, res) => {
  const l = await store.tradesFor(req.u.id), names = {};
  for (const t of l) for (const id of [t.src, t.dst]) if (!names[id]) names[id] = (await store.userById(id))?.name || 'Someone';
  res.json({ trades: l.map(t => tradeView(t, req.u.id, names)) });
}));
app.post('/api/trade/:id/:op', auth(async (req, res) => {
  const t = await store.tradeGet(int(req.params.id)), op = req.params.op; if (!t) return res.status(404).json({ error: 'Offer not found.' });
  if (op === 'cancel') { if (t.src !== req.u.id) return res.status(403).json({ error: 'Not your offer.' }); if (!(await store.tradeSetIf(t.id, 'open', 'cancelled'))) return res.status(400).json({ error: 'This offer is closed.' }); return res.json({ ok: true, msg: 'Offer cancelled. Your items come back to your locker.' }); }
  if (t.dst !== req.u.id) return res.status(403).json({ error: 'This offer is not for you.' });
  if (op === 'decline') { if (!(await store.tradeSetIf(t.id, 'open', 'declined'))) return res.status(400).json({ error: 'This offer is closed.' }); push(t.src, { t: 'notice', kind: 'text', text: `${req.u.name} declined your offer.` }); return res.json({ ok: true, msg: 'Declined.' }); }
  if (op !== 'accept') return res.status(404).json({ error: 'Not found.' });
  if (t.status !== 'open' || +t.created < Date.now() - 864e5) return res.status(400).json({ error: 'This offer is closed.' });
  const price = +t.price, seller = await store.userById(t.src);
  if (price > 0) {
    if ((Date.now() - (+req.u.created || 0)) / 3600e3 < SEND_MIN_AGE_H) return res.status(400).json({ error: `New accounts can pay for things after ${SEND_MIN_AGE_H} hours.` });
    const bal = await settleWallet(req.u); if (price > bal) return res.status(400).json({ error: `You need ₦${price.toLocaleString()} in your DU Wallet. You have ₦${bal.toLocaleString()}.` });
    if (await store.receivedToday(t.src) + price > WALLET.recvPerDay) return res.status(400).json({ error: `${seller?.name || 'The seller'} has received the daily limit. Try again tomorrow.` });
  }
  if (!(await store.tradeSetIf(t.id, 'open', 'done'))) return res.status(400).json({ error: 'This offer is closed.' });
  if (price > 0) { const left = await store.debitWallet(req.u.id, price); if (left === false) { await store.tradeSetIf(t.id, 'done', 'open'); return res.status(400).json({ error: 'Not enough in your DU Wallet.' }); } await store.addTx(req.u.id, t.src, price, `Trade: ${t.n} × ${ITEMS[t.item]}`); push(t.src, { t: 'money', from: req.u.name, amount: price, note: 'Trade' }); }
  push(t.src, { t: 'notice', kind: 'text', text: `${req.u.name} accepted your offer of ${t.n} × ${ITEMS[t.item]}.` });
  res.json({ ok: true, msg: `Deal! ${t.n} × ${ITEMS[t.item]} ${price ? 'bought' : 'received'}.` });
}));
app.post('/api/items/claim', auth(async (req, res) => res.json({ items: (await store.claimItems(req.u.id)).map(x => ({ item: x.item, n: +x.n, why: x.why, name: ITEMS[x.item] || x.item })) })));

/* ---------------- stealing (a challenge with consequences) ---------------- */
// Only in a room, from a player who is there with you. The server decides if you get away with it.
app.post('/api/steal', auth(async (req, res) => {
  const c = clients.get(req.u.id), v = clients.get(int(req.body?.victim)), skill = Math.max(0, Math.min(1, +req.body?.skill || 0));
  if (!c?.scene || !v || v.id === c.id || v.scene !== c.scene || !c.scene.startsWith('room:')) return res.status(400).json({ error: 'You can only try this in a room, with them there.' });
  if (Math.hypot(v.x - c.x, v.z - c.z) > 8) return res.status(400).json({ error: 'Get closer first.' });
  if (limited('steal' + c.id, 1, 15 * 60e3)) return res.status(429).json({ error: 'Lie low for a while. Try again in 15 minutes.' });
  if (await store.theftsSince('victim', v.id, Date.now() - 864e5) >= 3) return res.status(400).json({ error: 'They are watching their things closely today.' });
  const vu = await store.userById(v.id), st = stateOf(vu), have = Object.keys(ITEMS).filter(k => k !== 'stock' && (+st.inv?.[k] || 0) > 0);
  if (!have.length) return res.status(400).json({ error: 'There is nothing worth taking in their locker.' });
  const item = have[crypto.randomInt(have.length)], ok = Math.random() < 0.15 + 0.55 * skill;
  await store.theftAdd({ thief: c.id, victim: v.id, item, n: 1, ok });
  if (ok) { push(v.id, { t: 'notice', kind: 'theft', text: `Someone took 1 × ${ITEMS[item]} from your locker!` }); return res.json({ ok: true, got: item, name: ITEMS[item], msg: `You slipped 1 × ${ITEMS[item]} into your bag. Nobody saw.` }); }
  push(v.id, { t: 'notice', kind: 'theft', text: `You caught ${req.u.name} trying to take your ${ITEMS[item]}!`, thief: pub(req.u) });
  res.json({ ok: false, caught: true, msg: `${vu.name} caught you with your hand in their locker!` });
}));

/* ---------------- daily gem hunt (a shared counter) ---------------- */
const gemDay = { d: '', n: 0 };
app.post('/api/gems/found', auth(async (req, res) => {
  const d = new Date(Date.now() + 3600e3).toISOString().slice(0, 10); if (gemDay.d !== d) { gemDay.d = d; gemDay.n = 0; }
  if (!limited('gem' + req.u.id + d, 12, 864e5)) gemDay.n++;
  res.json({ found: gemDay.n });
}));
app.get('/api/gems', auth(async (req, res) => { const d = new Date(Date.now() + 3600e3).toISOString().slice(0, 10); res.json({ found: gemDay.d === d ? gemDay.n : 0 }); }));

// Top students by XP (from their saves). Cached for a minute so it stays cheap.
let lbCache = { t: 0, all: [] };
app.get('/api/leaderboard', auth(async (req, res) => {
  if (Date.now() - lbCache.t > 60e3) lbCache = { t: Date.now(), all: (await store.topXp()).map(u => ({ id: u.id, name: u.name, dept: u.dept, level: u.level, xp: u.xp })) };
  const lvOf = xp => { let L = 1; while (xp >= 50 * L * (L + 1)) L++; return L; };
  const i = lbCache.all.findIndex(u => u.id === req.u.id);
  res.json({ top: lbCache.all.slice(0, 20).map(u => ({ ...u, lv: lvOf(u.xp), title: titles.get(u.id) || '' })), me: i >= 0 ? i + 1 : null });
}));
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

app.use(express.static(path.join(DIR, '..', 'public'), { maxAge: '1h', setHeaders: (res, p) => { if (/index\.html$|sw\.js$/.test(p)) res.setHeader('Cache-Control', 'no-cache'); } }));

/* ---------------- realtime ---------------- */
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8 * 1024 });
const clients = new Map(); // id -> client
const scenes = new Map(); // scene -> Set(id)
const send = (c, m) => { if (c.ws.readyState === 1) c.ws.send(JSON.stringify(m)); };
const push = (id, m) => { const c = clients.get(id); if (c) send(c, m); };
function setPartner(a, b) { const c = clients.get(a); if (c) { c.partner = b; if (c.scene) toScene(c.scene, { t: 'partner', id: a, p: b }); } const d = b && clients.get(b); if (d) { d.partner = a; if (d.scene) toScene(d.scene, { t: 'partner', id: b, p: a }); } }
function toScene(scene, m, except) { const s = scenes.get(scene); if (!s) return; const str = JSON.stringify(m); for (const id of s) { if (id === except) continue; const c = clients.get(id); if (c && c.ws.readyState === 1 && !(m.id && c.blocks.has(m.id))) c.ws.send(str); } }
const view = c => ({ id: c.id, name: c.name, title: titles.get(c.id) || '', look: c.look, dept: c.dept, level: c.level, x: c.x, z: c.z, ry: c.ry, a: c.a, p: c.partner });
function leave(c) { if (c.sess) sessLeave(c); if (!c.scene) return; scenes.get(c.scene)?.delete(c.id); toScene(c.scene, { t: 'p-', id: c.id }); c.scene = null; }
/* ---- doing things together: ball games, dancing, gisting, studying ---- */
const TS = +process.env.TOGETHER_SECONDS || 0; // tests shorten the activities
const SESS = TS ? { ball: TS * 1e3, dance: TS * 1e3, gist: TS * 1e3, study: TS * 1e3, photo: TS * 1e3, whot: TS * 1e3, pray: TS * 1e3, cook: TS * 1e3 } : { ball: 15e3, dance: 12e3, gist: 10e3, study: 12e3, photo: 10e3, whot: 14e3, pray: 10e3, cook: 12e3 };
const sessions = new Map(), invites = new Map(); let sseq = 1;
const sessView = s => ({ id: s.id, act: s.act, game: s.game, players: s.players.map(id => ({ id, name: clients.get(id)?.name || '', team: s.team[id] })), score: s.score, holder: s.holder, ends: s.ends, left: Math.max(0, s.ends - Date.now()) });
const sessSend = (s, m) => { for (const id of s.players) push(id, m); };
function endSess(s, why) {
  if (!sessions.delete(s.id)) return;
  for (const id of s.players) { const c = clients.get(id); if (c && c.sess === s.id) c.sess = null; }
  if (s.act === 'whot' && s.players.length) s.winner = s.players[Math.floor(Math.random() * s.players.length)]; // a card game: someone wins
  sessSend(s, { t: 'sessEnd', id: s.id, act: s.act, score: s.score, team: s.team, winner: s.winner || null, why, full: Date.now() >= s.ends - 1500 || Date.now() - s.start >= (s.ends - s.start) / 2 });
}
function sessLeave(c) {
  const s = c.sess && sessions.get(c.sess); c.sess = null; if (!s) return;
  s.players = s.players.filter(i => i !== c.id); push(c.id, { t: 'sessEnd', id: s.id, act: s.act, score: s.score, team: s.team, why: 'you left', full: false });
  if (s.players.length < 2) endSess(s, 'the others left'); else { if (s.holder === c.id) s.holder = s.players[0]; sessSend(s, { t: 'sess', s: sessView(s) }); }
}
setInterval(() => {
  for (const s of [...sessions.values()]) {
    if (Date.now() >= s.ends) { endSess(s, 'done'); continue; }
    if (s.act !== 'ball') continue;
    // the ball moves to a player (better sports skill gets it more), and sometimes they score
    const w = s.players.map(id => 1 + (s.sk[id] || 0) * 0.3), tot = w.reduce((a, b) => a + b, 0); let r = Math.random() * tot, h = s.players[0];
    for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) { h = s.players[i]; break; } }
    s.holder = h; const p = (s.game === 'football' ? 0.08 : 0.3) * (1 + (s.sk[h] || 0) * 0.04);
    if (Math.random() < p) s.score[s.team[h]] += s.game === 'football' ? 1 : Math.random() < 0.25 ? 3 : 2;
    sessSend(s, { t: 'sessTick', id: s.id, score: s.score, holder: s.holder });
  }
  for (const [k, v] of invites) if (Date.now() - v.ts > 40e3) invites.delete(k);
}, 1500);
const SCENE_RE = /^(campus|lobby:[A-Z]{2}|room:[A-Z]{2}:[A-Z]\d{1,2}|b:[a-z]{2,12})$/;

wss.on('connection', async (ws, req) => {
  ws.on('error', () => { }); ws.alive = true; ws.on('pong', () => { ws.alive = true; });
  // Messages can arrive while the player's data is still loading; keep them and handle them once ready.
  const early = []; let handle = raw => early.length < 20 && early.push(raw);
  ws.on('message', raw => handle(raw));
  let u = null; try { u = await store.userById(readToken(new URL(req.url, 'http://x').searchParams.get('t'))); } catch (e) { console.error(e); }
  if (!u) { ws.close(4001, 'auth'); return; }
  if (!(+new URL(req.url, 'http://x').searchParams.get('v') >= MIN_CLIENT)) { ws.close(4001, 'update'); return; } // an old game: its 'log in again' box reloads the page into the new one
  if (u.banned) { ws.close(4003, 'banned'); return; }
  clients.get(u.id)?.ws.close(4002, 'elsewhere');
  let rels = [], bl = []; try { rels = await store.rels(u.id); bl = await store.blocks(u.id); } catch (e) { console.error(e); ws.close(1011, 'server'); return; }
  const partner = rels.find(r => r.kind === 'date' && r.status === 'accepted');
  const c = { id: u.id, ws, name: u.name, look: pub(u).look, dept: u.dept, level: u.level, hall: u.hall, room: u.room, scene: null, x: 0, z: 0, ry: 0, a: 'idle', dirty: false, lastChat: 0, partner: partner ? (partner.a === u.id ? partner.b : partner.a) : null, blocks: new Set(bl.map(x => x.a === u.id ? x.b : x.a)) };
  clients.set(u.id, c);
  send(c, { t: 'hello', id: u.id, online: clients.size });
  handle = raw => onMessage(raw).catch(e => console.error('ws message error:', e)); early.splice(0).forEach(handle);
  async function onMessage(raw) {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    const xz = v => { v = Number(v); return Number.isFinite(v) ? Math.max(-500, Math.min(500, v)) : 0; };
    if (m.t === 'join') {
      const sc = String(m.scene || ''); if (!SCENE_RE.test(sc)) return;
      const pp = sc.split(':');
      if (sc.startsWith('room:') && sc !== `room:${c.hall}:${c.room}` && !passFor(c, pp[1], pp[2])) return send(c, { t: 'notice', kind: 'text', text: 'That is not your room.' });
      if (sc.startsWith('lobby:') && sc !== `lobby:${c.hall}` && !passFor(c, pp[1])) return send(c, { t: 'notice', kind: 'text', text: 'You can only enter your own hall of residence.' });
      leave(c); c.scene = sc; c.x = xz(m.x); c.z = xz(m.z); c.ry = xz(m.ry);
      if (sc === 'b:auditorium') assemblyArrive(c);
      if (sc.startsWith('b:')) taskArrive(c).catch(e => console.error('task', e));
      if (!scenes.has(sc)) scenes.set(sc, new Set()); const s = scenes.get(sc);
      send(c, { t: 'scene', scene: sc, players: [...s].map(i => clients.get(i)).filter(o => o && !c.blocks.has(o.id)).map(view) });
      s.add(c.id); toScene(sc, { t: 'p+', p: view(c) }, c.id);
    } else if (m.t === 'pos' && c.scene) {
      c.x = xz(m.x); c.z = xz(m.z); c.ry = xz(m.ry); c.a = ANIMS.includes(m.a) ? m.a : 'idle'; c.dirty = true;
    } else if (m.t === 'chat' && c.scene) {
      const text = unphone(clean(m.text, 160)); const now = Date.now(); if (!text || now - c.lastChat < 900) return; c.lastChat = now;
      toScene(c.scene, { t: 'chat', id: c.id, name: c.name, text });
    } else if (m.t === 'dm') {
      const to = int(m.to), text = clean(m.text, 400); const now = Date.now(); if (!to || !text || now - c.lastChat < 500 || c.blocks.has(to)) return; c.lastChat = now;
      const meU = await store.userById(c.id), toU = await store.userById(to); if (!toU) return;
      if (!(await canDm(meU, toU))) return send(c, { t: 'notice', kind: 'text', text: 'Add them as a friend first to send messages.' });
      const msg = await store.addMsg(c.id, to, c.id, text);
      const out = { t: 'dm', from: c.id, to, name: c.name, text, ts: +msg.ts };
      send(c, out); push(to, out);
    } else if (m.t === 'inv' && c.scene) {
      const to = clients.get(int(m.to)), act = String(m.act || ''); const note = text => send(c, { t: 'notice', kind: 'text', text });
      if (!to || to.id === c.id || !Object.hasOwn(SESS, act) || c.blocks.has(to.id) || to.blocks.has(c.id)) return;
      if (to.scene !== c.scene || Math.hypot(to.x - c.x, to.z - c.z) > 12) return note(`Get closer to ${to.name} first.`);
      if (act === 'ball' && c.scene !== 'campus') return note('Ball games are played on the Sports Field or the Basketball Court.');
      if (act === 'study' && !(c.scene.startsWith('room:') || c.scene === 'b:library')) return note('Study together in your room or at the library.');
      if (act === 'cook' && !(c.scene.startsWith('room:') || c.scene.startsWith('lobby:'))) return note('Cook together in your room or in the hall kitchen.');
      if (act === 'pray' && !(c.scene.startsWith('room:') || c.scene === 'b:auditorium')) return note('Pray together in your room or at the chapel.');
      const mine = c.sess && sessions.get(c.sess); if (mine && (mine.act !== act || mine.players.length >= 4)) return note('Finish what you are doing first.');
      if (to.sess) return note(`${to.name} is busy right now.`);
      if (limited('inv' + c.id, 6, 30e3)) return note('Slow down. Wait for an answer.');
      const game = act === 'ball' ? (m.game === 'basketball' ? 'basketball' : 'football') : '';
      invites.set(c.id + '>' + to.id, { act, game: mine ? mine.game : game, ts: Date.now() });
      send(to, { t: 'inv', from: c.id, name: c.name, act, game: mine ? mine.game : game }); note(`Invite sent to ${to.name}.`);
    } else if (m.t === 'invOk') {
      const from = clients.get(int(m.from)), k = from && from.id + '>' + c.id, inv = k && invites.get(k); const note = text => send(c, { t: 'notice', kind: 'text', text });
      if (!inv) return note('That invite has expired.'); invites.delete(k);
      if (from.scene !== c.scene || Math.hypot(from.x - c.x, from.z - c.z) > 14) return note(`You and ${from.name} are too far apart now.`);
      let s = from.sess && sessions.get(from.sess);
      if (s && (s.act !== inv.act || s.players.length >= 4)) return note(`${from.name} is busy right now.`);
      if (c.sess) sessLeave(c);
      if (!s) { s = { id: sseq++, act: inv.act, game: inv.game, players: [from.id], team: { [from.id]: 0 }, sk: {}, score: [0, 0], holder: from.id, start: Date.now(), ends: Date.now() + SESS[inv.act] }; sessions.set(s.id, s); from.sess = s.id; }
      const t0 = s.players.filter(i => s.team[i] === 0).length; s.players.push(c.id); s.team[c.id] = t0 > s.players.length - 1 - t0 ? 1 : 0; c.sess = s.id;
      for (const id of s.players) if (s.sk[id] == null) { const uu = await store.userById(id); s.sk[id] = uu ? skillLv(stateOf(uu), 'sport') : 0; }
      if (sessions.has(s.id)) sessSend(s, { t: 'sess', s: sessView(s) });
    } else if (m.t === 'invNo') {
      const from = clients.get(int(m.from)); if (from && invites.delete(from.id + '>' + c.id)) send(from, { t: 'notice', kind: 'text', text: `${c.name} said not now.` });
    } else if (m.t === 'sessLeave') {
      sessLeave(c);
    } else if (m.t === 'emote' && c.scene && EMOTES.includes(m.e)) {
      toScene(c.scene, { t: 'emote', id: c.id, e: m.e }, c.id);
    }
  }
  ws.on('close', () => { if (clients.get(c.id) === c) { leave(c); clients.delete(c.id); } });
});
setInterval(() => {
  for (const [sc, set] of scenes) {
    const l = []; for (const id of set) { const c = clients.get(id); if (c?.dirty) { c.dirty = false; l.push([c.id, +c.x.toFixed(2), +c.z.toFixed(2), +c.ry.toFixed(2), c.a]); } }
    if (l.length) { const str = JSON.stringify({ t: 'pp', l }); for (const id of set) { const c = clients.get(id); if (c && c.ws.readyState === 1) c.ws.send(str); } }
    if (!set.size) scenes.delete(sc);
  }
}, 100);
// heartbeat: a phone that loses signal often never closes its connection, so drop any that stop answering pings
let lastOnline = -1;
setInterval(() => {
  for (const c of [...clients.values()]) { if (!c.ws.alive) { c.ws.terminate(); if (clients.get(c.id) === c) { leave(c); clients.delete(c.id); } continue; } c.ws.alive = false; if (c.ws.readyState === 1) c.ws.ping(); }
  if (clients.size !== lastOnline) { lastOnline = clients.size; const str = JSON.stringify({ t: 'online', n: clients.size }); for (const c of clients.values()) if (c.ws.readyState === 1) c.ws.send(str); }
}, 25000);

refreshTitles().catch(e => console.error(e));
server.listen(PORT, () => console.log(`DU Life server on http://localhost:${PORT} (${process.env.DATABASE_URL ? 'Postgres' : 'file storage'})`));
