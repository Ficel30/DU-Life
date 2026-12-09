// DU Pad: the in-game tablet (phones are banned on campus, tablets are for "academic use").
// Apps: Messages, People, Bank, Buzz, Map, Portal, Hustle, Elections, Sports, Diary, Settings.
import { HALLS, DEPTS, SKINS } from './config.js';
import { naira, DAYS, SEMS, clock, cls, ACH, SKILLS, lvl, plevel, xpFor, DCH, WCH, INV, TT, mins } from './sim.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const initials = n => String(n || '?').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
const av = (look, name, on, size = '') => `<span class="pav ${size}${on ? ' on' : ''}" style="background:${SKINS[look?.skin ?? 2]}">${esc(initials(name))}</span>`;
const ago = ts => { const s = (Date.now() - ts) / 1000; if (s < 60) return 'now'; if (s < 3600) return Math.floor(s / 60) + 'm'; if (s < 86400) return Math.floor(s / 3600) + 'h'; return Math.floor(s / 86400) + 'd'; };
const hm = ts => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

const I = { search: '<circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  msg: '<path d="M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4 3.5V16h0.5A2.5 2.5 0 0 1 5 13.5z"/>',
  ppl: '<circle cx="9" cy="9" r="3.2"/><path d="M3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6"/><circle cx="16.5" cy="8" r="2.6"/><path d="M15.5 13.2c2.6-.2 4.6 1.3 5.1 4.3"/>',
  bank: '<path d="M3.5 9 12 4.5 20.5 9"/><path d="M5 10v7M9.5 10v7M14.5 10v7M19 10v7M3.5 19.5h17"/>',
  buzz: '<path d="M4 10v4h3l6 4V6L7 10z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>',
  map: '<path d="M12 20.5s-6-5.4-6-10.2a6 6 0 0 1 12 0c0 4.8-6 10.2-6 10.2z"/><circle cx="12" cy="10.2" r="2.2"/>',
  cap: '<path d="M2.5 9.5 12 5l9.5 4.5L12 14z"/><path d="M6.5 11.5v4c1.5 1.5 3.4 2.2 5.5 2.2s4-.7 5.5-2.2v-4M21.5 9.5v5"/>',
  book: '<path d="M5 4.5h10.5A2.5 2.5 0 0 1 18 7v12.5H7.5A2.5 2.5 0 0 1 5 17z"/><path d="M5 17a2.5 2.5 0 0 1 2.5-2.5H18M9 8.5h5.5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4 18 18M6 18l1.6-1.6M16.4 7.6 18 6"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  send: '<path d="M4 12 20 4l-6 16-3-7z"/>',
  heart: '<path d="M12 19.5s-7.5-4.4-7.5-9.7A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5c0 5.3-7.5 9.7-7.5 9.7z"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  vote: '<path d="M4 13.5h16v6H4z"/><path d="M8 13.5V5.5h8v8"/><path d="m10 9.2 1.6 1.6 3-3.2"/>',
  ball: '<circle cx="12" cy="12" r="7.5"/><path d="M12 4.5v15M4.5 12h15M6.7 6.7c2.6 2.4 2.6 8.2 0 10.6M17.3 6.7c-2.6 2.4-2.6 8.2 0 10.6"/>',
  star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
  cash: '<rect x="3" y="6.5" width="18" height="11" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6.5 9.5v5M17.5 9.5v5"/>'
};
const ic = (k, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${I[k]}</svg>`;
const APPS = [
  { id: 'me', n: 'Profile', i: 'star', c: 'linear-gradient(150deg,#ffd45a,#e0752b)' },
  { id: 'msg', n: 'Messages', i: 'msg', c: 'linear-gradient(150deg,#46d07a,#16934a)' },
  { id: 'ppl', n: 'People', i: 'ppl', c: 'linear-gradient(150deg,#5aa8ff,#2756d6)' },
  { id: 'bank', n: 'Bank', i: 'bank', c: 'linear-gradient(150deg,#ffd45a,#d68a00)' },
  { id: 'buzz', n: 'Buzz', i: 'buzz', c: 'linear-gradient(150deg,#ff7aa8,#d2336c)' },
  { id: 'map', n: 'Map', i: 'map', c: 'linear-gradient(150deg,#45d4c5,#13848a)' },
  { id: 'portal', n: 'Portal', i: 'cap', c: 'linear-gradient(150deg,#a57bff,#5b34c9)' },
  { id: 'earn', n: 'Hustle', i: 'cash', c: 'linear-gradient(150deg,#7bd88f,#2e8a47)' },
  { id: 'vote', n: 'Elections', i: 'vote', c: 'linear-gradient(150deg,#ffb36b,#c9531e)' },
  { id: 'live', n: 'Sports', i: 'ball', c: 'linear-gradient(150deg,#6fd3ff,#1f78c9)' },
  { id: 'diary', n: 'Diary', i: 'book', c: 'linear-gradient(150deg,#ff9b5e,#d2552d)' },
  { id: 'set', n: 'Settings', i: 'gear', c: 'linear-gradient(150deg,#9aa7b0,#56626b)' }
];

export function createPad(G) {
  const el = document.querySelector('#pad');
  let app = null, sub = null, thread = null, pTab = 'friends', online = [], convos = null, posts = null, buzzNew = false;
  const unread = new Map();
  let wallet = null; // DU Wallet balance (server-owned). null until first loaded.
  async function loadWallet() { if (G.offline) { wallet = 0; return 0; } try { wallet = (await G.net.api('wallet')).balance; } catch { wallet = wallet || 0; } return wallet; }
  const unreadN = () => [...unread.values()].reduce((a, b) => a + b, 0);
  const reqN = () => (G.social?.incoming?.length || 0) + (G.social?.dateIn?.length || 0);
  const isOpen = () => !el.hidden;

  function badges() {
    const n = unreadN() + reqN();
    const d = document.querySelector('#padDot'); if (d) { d.hidden = !n; d.textContent = n > 9 ? '9+' : n; }
    if (isOpen() && !app) home();
  }
  function shell(title, body, opt = {}) {
    const S = G.S, again = !!el.querySelector('.dev'); // already open: switch screens without replaying the slide-in
    el.innerHTML = `<div class="dev${again ? ' again' : ''}" role="dialog" aria-label="DU Pad"><div class="scr${app ? ' inapp' : ''}">
      <div class="sbar"><b>${clock(S.hour)}</b><span>DU Pad</span><span class="sr">${G.offline ? 'Offline' : 'DU-WiFi'} <i class="wifi"></i> <i class="batt"><i style="width:${Math.max(12, Math.round(S.energy))}%"></i></i></span></div>
      ${opt.top || (title ? `<div class="ah">${opt.noBack ? '' : `<button class="ib" type="button" data-nav="back" aria-label="Back">${ic('back')}</button>`}<h2>${esc(title)}</h2>${opt.act || '<span></span>'}</div>` : '')}
      <div class="ab${opt.flush ? ' flush' : ''}" id="padB">${body}</div>${opt.foot || ''}
      ${app ? '<button class="homebar" type="button" data-nav="home" aria-label="Home screen"><i></i></button>' : '<button class="homebar out" type="button" data-nav="close"><span>Back to campus</span><i></i></button>'}</div></div>
      <button class="padx" type="button" data-nav="close" aria-label="Close the Pad">${ic('x')}</button>`;
  }
  function home() {
    app = null; sub = null; thread = null;
    const S = G.S, sim = G.sim;
    if (wallet == null && !G.offline) loadWallet().then(() => { if (!app && isOpen()) home(); });
    const counts = { msg: unreadN(), ppl: reqN(), buzz: buzzNew ? 1 : 0 };
    shell('', `<div class="home">
      <div class="clockbig"><b>${clock(S.hour)}</b><span>${DAYS[sim.dow()]} · ${SEMS[S.sem]} semester · Week ${sim.week()}</span></div>
      <div class="widget"><div><span>Cash</span><b>${naira(S.money)}</b></div><div><span>DU Wallet</span><b>${G.offline ? 'Online' : wallet == null ? '…' : naira(wallet)}</b></div><div><span>CGPA</span><b>${sim.cg()}</b></div></div>
      <div class="apps">${APPS.map(a => `<button type="button" class="app" data-app="${a.id}"><span class="aic" style="background:${a.c}">${ic(a.i)}${counts[a.id] ? `<em>${counts[a.id] > 9 ? '9+' : counts[a.id]}</em>` : ''}</span><span>${a.n}</span></button>`).join('')}</div>
      <p class="tip">${esc(sim.hint() || 'Tip: tap your level badge for today’s challenges and rewards.')}</p></div>`);
  }
  function open(id, arg) {
    if (!G.playing()) return;
    el.hidden = false; document.body.classList.add('padon');
    if (!id) return home();
    go(id, arg);
  }
  function close() { el.hidden = true; el.innerHTML = ''; document.body.classList.remove('padon'); thread = null; app = null; }
  function go(id, arg) {
    app = id; sub = null;
    if (id === 'map') { close(); G.bigMap(); return; }
    ({ msg: msgApp, ppl: peopleApp, bank: bankApp, buzz: buzzApp, portal: portalApp, diary: diaryApp, set: setApp, earn: earnApp, vote: voteApp, live: liveApp, me: meApp }[id])(arg);
  }
  const needOnline = what => `<div class="blank">${ic('msg', 'big')}<b>${what} needs the online game</b><p>Play at the live link with an account to message real students, see who is online and post on Buzz. Everything else on the Pad works here.</p></div>`;

  /* ---------- Messages (laid out like Lagos Life: search, filters, day separators, a + tray and a ⋯ menu) ---------- */
  let cFilter = 'all', cQuery = '';
  const ls = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch { return null; } };
  const muted = () => ls('dulife_mute') || [];
  const clearedAt = id => (ls('dulife_clr') || {})[id] || 0;
  const when = ts => { const d = new Date(ts), n = new Date(); if (d.toDateString() === n.toDateString()) return hm(ts); const y = new Date(n - 864e5); if (d.toDateString() === y.toDateString()) return 'Yesterday'; return d.toLocaleDateString('en-NG', { month: 'short', day: 'numeric' }); };
  const dayLabel = ts => { const d = new Date(ts), n = new Date(); if (d.toDateString() === n.toDateString()) return 'Today'; if (d.toDateString() === new Date(n - 864e5).toDateString()) return 'Yesterday'; return d.toLocaleDateString('en-NG', { weekday: 'short', month: 'short', day: 'numeric' }); };
  async function msgApp(id) {
    if (id) return openThread(id);
    sub = null; thread = null;
    shell('Chats', '<p class="empty">Loading…</p>', { act: G.offline ? '' : `<button class="ib" type="button" id="pNew" aria-label="New message">${ic('plus')}</button>` });
    if (G.offline) { document.querySelector('#padB').innerHTML = needOnline('Messaging'); return; }
    wireNew();
    if (!convos) { try { convos = (await G.net.api('convos')).convos; } catch { convos = []; } } else G.net.api('convos').then(r => { convos = r.convos; if (app === 'msg' && !thread && !sub) drawChats(); }, () => { });
    if (app !== 'msg' || thread || sub) return;
    drawChats();
  }
  function drawChats() {
    const b = document.querySelector('#padB'); if (!b) return; const mu = muted();
    const un = convos.filter(c => unread.get(c.id)).length, onl = convos.filter(c => G.isOnline(c.id)).length;
    let l = convos.filter(c => cFilter === 'all' || (cFilter === 'unread' ? unread.get(c.id) : G.isOnline(c.id))).filter(c => !cQuery || c.name.toLowerCase().includes(cQuery));
    b.innerHTML = `<div class="csearch">${ic('search')}<input id="cS" placeholder="Search chats" value="${esc(cQuery)}" autocomplete="off"></div>
      <div class="cfil">${[['all', 'All'], ['unread', `Unread${un ? ` <i>${un}</i>` : ''}`], ['online', `<b class="dot"></b> Online${onl ? ` ${onl}` : ''}`]].map(([k, t]) => `<button type="button" data-cf="${k}" aria-pressed="${cFilter === k}">${t}</button>`).join('')}</div>
      ${l.length ? l.map(c => `<button type="button" class="crow chat" data-th="${c.id}">${av(c.look, c.name, G.isOnline(c.id))}<div><b>${esc(c.name)}${mu.includes(c.id) ? ' 🔕' : ''}</b><span>${+c.ts <= clearedAt(c.id) ? '<i>Chat cleared</i>' : (c.mine ? 'You: ' : '') + esc(c.text)}</span></div><div class="cmeta"><small>${when(+c.ts)}</small>${unread.get(c.id) ? `<i class="ub">${unread.get(c.id)}</i>` : ''}</div></button>`).join('')
        : convos.length ? '<p class="empty">No chats match.</p>' : `<div class="blank">${ic('msg', 'big')}<b>No chats yet</b><p>Tap + to message a friend. You can message anyone on your friends list.</p><button class="btn sm" type="button" id="pNew2">New message</button></div>`}`;
    b.querySelectorAll('[data-th]').forEach(x => x.onclick = () => openThread(+x.dataset.th));
    b.querySelectorAll('[data-cf]').forEach(x => x.onclick = () => { cFilter = x.dataset.cf; drawChats(); });
    const q = b.querySelector('#cS'); q.oninput = () => { cQuery = q.value.trim().toLowerCase(); const p = q.selectionStart; drawChats(); const q2 = document.querySelector('#cS'); q2.focus(); q2.setSelectionRange(p, p); };
    const n2 = document.querySelector('#pNew2'); if (n2) n2.onclick = pickFriend;
  }
  function wireNew() { const n = document.querySelector('#pNew'); if (n) n.onclick = pickFriend; }
  function pickFriend() {
    const s = G.social || {}; const fr = [...(s.partner ? [s.partner] : []), ...(s.friends || []).filter(f => f.id !== s.partner?.id)];
    sub = 'pick';
    shell('New message', fr.length ? fr.map(p => `<button type="button" class="crow" data-th="${p.id}">${av(p.look, p.name, p.online)}<div><b>${esc(p.name)}</b><span>${p.level}L · ${esc(DEPTS[p.dept]?.n || '')}</span></div><span class="go">›</span></button>`).join('') : `<div class="blank">${ic('ppl', 'big')}<b>No friends yet</b><p>Add friends in the People app or by tapping students on campus.</p><button class="btn sm" type="button" data-app="ppl">Find people</button></div>`);
    document.querySelectorAll('#padB [data-th]').forEach(x => x.onclick = () => openThread(+x.dataset.th));
  }
  const bubble = m => `<div class="bub${m.mine ? ' me' : ''}">${esc(m.text)}<time>${hm(m.ts)}</time></div>`;
  async function openThread(id) {
    app = 'msg'; thread = id; sub = 'thread';
    const s = G.social || {}; const who = [...(s.friends || []), s.partner, ...(convos || []), ...online].find(p => p && p.id === id) || { name: 'Chat' };
    const nNew = unread.get(id) || 0, friend = !!(s.friends || []).find(f => f.id === id) || s.partner?.id === id;
    shell('', '<div class="thread" id="pTh"><p class="empty">Loading…</p></div>', { flush: true,
      top: `<div class="ah th"><button class="ib" type="button" data-nav="back" aria-label="Back">${ic('back')}</button><button type="button" class="who" id="pProf">${av(who.look, who.name, G.isOnline(id), 'sm')}<span><b>${esc(who.name)}</b><small>${G.isOnline(id) ? 'Online' : 'Offline'}</small></span></button><button class="ib" type="button" id="pMore" aria-label="Chat options">⋯</button></div>`,
      foot: `<div class="tray" id="pTray" hidden>${[['💸', 'Send money', 'money', 'Lands in their DU Wallet'], ['🚪', 'Invite over', 'room', 'They can come to your room'], ['🔄', 'Trade or give', 'trade', 'Soap, garri, noodles…'], ['👤', 'View profile', 'prof', 'Their level and skills']].filter(([, , k]) => friend || k === 'prof').map(([i, t, k, d]) => `<button type="button" data-tr="${k}"><span>${i}</span><b>${t}</b><small>${d}</small></button>`).join('')}</div>
        <form class="compose" id="pF"><button class="ib plus" type="button" id="pPlus" aria-label="More">${ic('plus')}</button><input id="pI" maxlength="400" placeholder="Message ${esc(who.name.split(' ')[0])}" autocomplete="off"><button class="send" type="submit" aria-label="Send">${ic('send')}</button></form>` });
    document.querySelector('#pProf').onclick = () => G.profile(id);
    document.querySelector('#pPlus').onclick = () => { const t = document.querySelector('#pTray'); t.hidden = !t.hidden; };
    document.querySelector('#pMore').onclick = () => chatMenu(id, who);
    document.querySelectorAll('[data-tr]').forEach(x => x.onclick = () => { const k = x.dataset.tr; document.querySelector('#pTray').hidden = true;
      if (k === 'prof') return G.profile(id); if (k === 'room') { if (!G.sameHallGender(id)) return G.toast('Hall rooms are for the same gender only.', 'bad'); return G.inviteRoom(id, who.name); } if (k === 'trade') return G.tradeWith(id, who.name);
      if (k === 'money') { sub = 'send'; sendMoney(id); } });
    document.querySelector('#pF').onsubmit = e => { e.preventDefault(); const i = document.querySelector('#pI'); const t = i.value.trim(); if (!t) return; if (!G.net.send({ t: 'dm', to: id, text: t })) return G.toast('Not connected. Try again in a moment.', 'bad'); i.value = ''; G.track('chat'); };
    unread.delete(id); badges();
    try {
      const r = await G.net.api('dm/' + id); if (thread !== id) return;
      const me = G.acct.id, l = document.querySelector('#pTh'), cut = clearedAt(id), msgs = r.msgs.filter(m => +m.ts > cut);
      let html = '', lastDay = '', firstNew = msgs.length - nNew;
      msgs.forEach((m, k) => { const dl = dayLabel(+m.ts); if (dl !== lastDay) { html += `<div class="dsep"><span>${dl}</span></div>`; lastDay = dl; } if (nNew && k === firstNew) html += '<div class="newsep"><span>New messages</span></div>'; html += bubble({ text: m.text, ts: +m.ts, mine: m.src === me }); });
      l.innerHTML = html || `<div class="blank">${av(who.look, who.name, false, 'lg')}<b>${esc(who.name)}</b><p>${cut ? 'You cleared this chat.' : 'Say hi. Messages stay on the DU server and only the two of you can read them.'}</p></div>`;
      document.querySelector('#padB').scrollTop = 1e6;
    } catch (e) { G.toast(e.message, 'bad'); }
  }
  function chatMenu(id, who) {
    const mu = muted(), isMuted = mu.includes(id), b = document.querySelector('.scr');
    const box = document.createElement('div'); box.className = 'cmenu';
    box.innerHTML = `<div class="cm"><div class="cmh">${av(who.look, who.name, false, 'sm')}<b>${esc(who.name)}</b><button class="ib" type="button" data-cm="x" aria-label="Close">${ic('x')}</button></div>
      ${[['👤', 'View profile', 'Level, background and skills', 'prof'], [isMuted ? '🔔' : '🔕', isMuted ? 'Unmute' : 'Mute', isMuted ? 'Get pop-ups for their messages again' : 'Their messages still arrive, quietly', 'mute'], ['🧹', 'Clear chat', 'Empties it on this phone. They keep theirs', 'clear'], ['🚩', `Report ${who.name}`, 'Scams, threats, anything not right', 'report', 1], ['🚫', `Block ${who.name}`, 'They cannot message you or interact with you', 'block', 1]].map(([i, t, d, k, red]) => `<button type="button" class="cmi${red ? ' red' : ''}" data-cm="${k}"><span>${i}</span><div><b>${esc(t)}</b><small>${d}</small></div></button>`).join('')}</div>`;
    b.appendChild(box);
    box.onclick = e => { if (e.target === box) return box.remove(); const x = e.target.closest('[data-cm]'); if (!x) return; const k = x.dataset.cm; box.remove();
      if (k === 'prof') G.profile(id);
      if (k === 'mute') { ls('dulife_mute', isMuted ? mu.filter(v => v !== id) : [...mu, id]); G.toast(isMuted ? 'Unmuted.' : `${who.name} is muted.`); }
      if (k === 'clear') { const c = ls('dulife_clr') || {}; c[id] = Date.now(); ls('dulife_clr', c); openThread(id); }
      if (k === 'report') G.report(id, who.name);
      if (k === 'block') G.block(id, who.name); };
  }
  function onDm(m) {
    const me = G.acct.id, other = m.from === me ? m.to : m.from;
    if (isOpen() && thread === other) {
      const l = document.querySelector('#pTh'); if (l) { if (l.querySelector('.blank,.empty')) l.innerHTML = ''; l.insertAdjacentHTML('beforeend', bubble({ text: m.text, ts: m.ts || Date.now(), mine: m.from === me })); document.querySelector('#padB').scrollTop = 1e6; }
      return;
    }
    if (m.from === me) return;
    unread.set(other, (unread.get(other) || 0) + 1); badges();
    if (!muted().includes(other)) G.toast(`${m.name}: ${m.text.slice(0, 60)}`, 'msg');
    if (convos) { const c = convos.find(x => x.id === other); if (c) { c.text = m.text; c.ts = m.ts || Date.now(); c.mine = false; convos.sort((x, y) => y.ts - x.ts); } else convos = null; }
    if (isOpen() && app === 'msg' && !sub && !thread) msgApp();
  }

  /* ---------- People ---------- */
  async function peopleApp(tab = pTab) {
    pTab = tab;
    if (G.offline) { shell('People', `${needOnline('Friends and online players')}<h3 class="sec">Students you know</h3>${G.pals().map(p => `<div class="crow">${av({ skin: 1 }, p.n)}<div><b>${esc(p.n)}</b><span>${esc(p.r)} · friendship ${p.f}</span></div><span></span></div>`).join('')}`); return; }
    const s = G.social || {}; const rq = reqN();
    const tabs = `<div class="seg">${[['friends', 'Friends'], ['req', `Requests${rq ? ` (${rq})` : ''}`], ['mates', 'Roommates'], ['online', 'Online']].map(([k, l]) => `<button type="button" data-pt="${k}" aria-pressed="${k === tab}">${l}</button>`).join('')}</div>`;
    const row = (p, btns) => `<div class="crow">${av(p.look, p.name, p.online)}<div><b>${esc(p.name)}</b><span>${p.level}L · ${esc(DEPTS[p.dept]?.n || '')}${p.where ? ' · ' + esc(p.where) : ''}</span></div><div class="bt">${btns}</div></div>`;
    const msgB = id => `<button class="btn sm" type="button" data-th="${id}">Message</button>`;
    const pfB = id => `<button class="btn sm ghost" type="button" data-pf="${id}" aria-label="Profile">•••</button>`;
    let body = '';
    if (tab === 'friends') body = (s.partner ? `<h3 class="sec love">${ic('heart', 'tiny')} Your partner</h3>${row(s.partner, msgB(s.partner.id) + pfB(s.partner.id))}<h3 class="sec">Friends</h3>` : '') + ((s.friends || []).filter(f => f.id !== s.partner?.id).map(p => row(p, msgB(p.id) + pfB(p.id))).join('') || `<p class="empty">No friends yet. Check the Online tab, or tap any student on campus to add them.</p>`);
    if (tab === 'req') body = [...(s.dateIn || []).map(p => row(p, `<button class="btn sm pink" type="button" data-da="${p.id}">Say yes</button><button class="btn sm ghost" type="button" data-dd="${p.id}">No</button>`)), ...(s.incoming || []).map(p => row(p, `<button class="btn sm" type="button" data-fa="${p.id}">Accept</button><button class="btn sm ghost" type="button" data-fd="${p.id}">Decline</button>`)), ...(s.outgoing || []).map(p => row(p, '<span class="chip">Sent</span>'))].join('') || '<p class="empty">No requests right now.</p>';
    if (tab === 'mates') body = (s.roommates || []).map(p => row(p, pfB(p.id))).join('') || `<p class="empty">Nobody else has picked ${esc(HALLS.find(h => h.id === G.acct.hall)?.n)}, Room ${esc(G.acct.room)} yet. Share the game with your real roommates.</p>`;
    if (tab === 'online') body = '<p class="empty">Checking who is online…</p>';
    shell('People', tabs + `<div id="pList">${body}</div>`);
    wirePeople();
    if (tab === 'online') {
      try { const r = await G.net.api('online'); online = r.online; } catch { online = []; }
      if (app !== 'ppl' || pTab !== 'online') return;
      const frIds = new Set((s.friends || []).map(f => f.id));
      const where = w => w === 'campus' ? 'On campus' : w === 'room' ? 'In their room' : w.startsWith('lobby:') ? HALLS.find(h => h.id === w.split(':')[1])?.n || 'In a hall' : 'In a building';
      document.querySelector('#pList').innerHTML = `<p class="empty">${online.length + 1} student${online.length ? 's' : ''} online now, including you.</p>` + online.map(p => row({ ...p, online: true, where: where(p.where) }, frIds.has(p.id) ? msgB(p.id) + pfB(p.id) : `<button class="btn sm" type="button" data-fa="${p.id}">Add</button>${pfB(p.id)}`)).join('');
      wirePeople();
    }
  }
  function wirePeople() {
    const b = document.querySelector('#padB');
    b.querySelectorAll('[data-pt]').forEach(x => x.onclick = () => peopleApp(x.dataset.pt));
    const act = async (fn, msg) => { try { const r = await fn(); G.toast(r?.msg || msg, 'good'); if (/now friends/i.test(r?.msg || '')) G.track('friend'); await G.loadSocial(); peopleApp(pTab); } catch (e) { G.toast(e.message, 'bad'); } };
    b.querySelectorAll('[data-fa]').forEach(x => x.onclick = () => act(() => G.net.api('friend', { to: +x.dataset.fa })));
    b.querySelectorAll('[data-fd]').forEach(x => x.onclick = () => act(() => G.net.api('friend/remove', { to: +x.dataset.fd }), 'Request declined.'));
    b.querySelectorAll('[data-da]').forEach(x => x.onclick = () => act(() => G.net.api('date', { to: +x.dataset.da })));
    b.querySelectorAll('[data-dd]').forEach(x => x.onclick = () => act(() => G.net.api('date/end', { to: +x.dataset.dd }), 'Declined.'));
    b.querySelectorAll('[data-th]').forEach(x => x.onclick = () => openThread(+x.dataset.th));
    b.querySelectorAll('[data-pf]').forEach(x => x.onclick = () => G.profile(+x.dataset.pf));
  }

  /* ---------- Bank ---------- */
  async function bankApp(view) {
    const S = G.S; sub = view || null;
    if (view === 'send') return sendMoney();
    if (view === 'cashout') return cashOut();
    if (view === 'topup') return topUp();
    shell('DU Wallet', `<div class="card">
      <div class="ct"><span>DU WALLET</span><span>Send &amp; receive</span></div>
      <b class="bal">${G.offline ? 'Online only' : wallet == null ? '…' : naira(wallet)}</b>
      <div class="cf"><span>${esc(G.acct.name)}</span><span>Spending cash <b>${naira(S.money)}</b></span></div></div>
      <p class="empty">Your Wallet is money you can send to friends. It fills up with a weekly credit and with money people send you. Cash it out to spend around campus, or top it up from your spending cash to send more.</p>
      <div class="two"><button class="btn" type="button" id="pSend">${ic('send', 'tiny')} Send to a friend</button><button class="btn alt" type="button" id="pCash">Cash out to spend</button></div>
      <button class="btn alt wide" type="button" id="pTop" style="margin-top:8px">Top up from cash</button>
      <div class="info"><div><span>Weekly credit</span><b>${naira(G.walletStipend())}</b><small>Added every week, automatically</small></div><div><span>Spending cash</span><b>${naira(S.money)}</b><small>Allowance &amp; what you earn on campus</small></div></div>
      <h3 class="sec">Activity</h3>
      <div class="txl">${(S.tx || []).length ? (S.tx || []).slice(0, 25).map(t => `<div class="tx"><div><b>${esc(t.t)}</b><span>${esc(t.w)}</span></div><em class="${t.a >= 0 ? 'in' : 'out'}">${t.a >= 0 ? '+' : '−'}${naira(Math.abs(t.a))}</em></div>`).join('') : '<p class="empty">No activity yet.</p>'}</div>`);
    if (wallet == null && !G.offline) loadWallet().then(() => { if (app === 'bank' && !sub) bankApp(); });
    document.querySelector('#pSend').onclick = () => bankApp('send');
    document.querySelector('#pCash').onclick = () => bankApp('cashout'); document.querySelector('#pTop').onclick = () => bankApp('topup');
  }
  function topUp() {
    const S = G.S; sub = 'topup';
    if (G.offline) { shell('Top up', needOnline('The DU Wallet')); return; }
    shell('Top up', `<p class="empty">Move spending cash into your DU Wallet so you can send it to friends. Up to ₦200,000 a day.</p>
      <div class="card"><div class="ct"><span>SPENDING CASH</span><span>Available</span></div><b class="bal">${naira(S.money)}</b></div>
      <div class="f2"><label for="pTu">Amount</label><div class="amtrow"><span>₦</span><input id="pTu" inputmode="numeric" placeholder="0"></div></div>
      <div class="chips">${[1000, 5000, 20000].map(n => `<button type="button" class="chip" data-tu="${n}">${naira(n)}</button>`).join('')}</div>
      <button class="btn wide" type="button" id="pTuGo">Top up</button>`);
    const inp = document.querySelector('#pTu');
    inp.oninput = () => { const v = +inp.value.replace(/[^\d]/g, '') || 0; inp.value = v ? v.toLocaleString('en-NG') : ''; };
    document.querySelectorAll('[data-tu]').forEach(x => x.onclick = () => { inp.value = (+x.dataset.tu).toLocaleString('en-NG'); });
    document.querySelector('#pTuGo').onclick = async () => {
      const amount = +inp.value.replace(/[^\d]/g, '') || 0; if (amount < 100) return G.toast('Top up at least ₦100.', 'bad'); if (amount > S.money) return G.toast('You do not have that much cash.', 'bad');
      const btn = document.querySelector('#pTuGo'); btn.disabled = true;
      try { await G.saveNow(); const r = await G.net.api('wallet/topup', { amount }); wallet = r.balance; if (r.cash != null) { S.money = r.cash; S.adjV = Math.max(S.adjV || 0, r.v || 0); } G.sim.txLog('Topped up DU Wallet', -amount); G.toast(r.msg, 'good'); G.changed(true); bankApp(); }
      catch (e) { btn.disabled = false; G.toast(e.message, 'bad'); }
    };
  }
  function cashOut() {
    const S = G.S; sub = 'cashout';
    if (G.offline) { shell('Cash out', needOnline('The DU Wallet')); return; }
    shell('Cash out', `<p class="empty">Move money from your DU Wallet into spending cash you can use around campus.</p>
      <div class="card"><div class="ct"><span>DU WALLET</span><span>Available</span></div><b class="bal">${wallet == null ? '…' : naira(wallet)}</b></div>
      <div class="f2"><label for="pCo">Amount</label><div class="amtrow"><span>₦</span><input id="pCo" inputmode="numeric" placeholder="0"></div></div>
      <div class="chips">${[1000, 5000, 10000].map(n => `<button type="button" class="chip" data-co="${n}">${naira(n)}</button>`).join('')}<button type="button" class="chip" data-co="all">All</button></div>
      <button class="btn wide" type="button" id="pCoGo">Cash out</button>`);
    const inp = document.querySelector('#pCo');
    inp.oninput = () => { const v = +inp.value.replace(/[^\d]/g, '') || 0; inp.value = v ? v.toLocaleString('en-NG') : ''; };
    document.querySelectorAll('[data-co]').forEach(x => x.onclick = () => { const v = x.dataset.co === 'all' ? (wallet || 0) : +x.dataset.co; inp.value = v ? v.toLocaleString('en-NG') : ''; });
    document.querySelector('#pCoGo').onclick = async () => {
      const amount = +inp.value.replace(/[^\d]/g, '') || 0;
      if (amount < 100) return G.toast('Cash out at least ₦100.', 'bad');
      if (wallet != null && amount > wallet) return G.toast('Your DU Wallet does not have that much.', 'bad');
      const btn = document.querySelector('#pCoGo'); btn.disabled = true;
      try { const r = await G.net.api('wallet/cashout', { amount }); wallet = r.balance; if (r.cash != null) { S.money = r.cash; S.adjV = Math.max(S.adjV || 0, r.v || 0); } G.sim.txLog('Cashed out to spending', r.amount); G.toast(`Cashed out ${naira(r.amount)} to spending cash.`, 'good'); G.changed(true); bankApp(); }
      catch (e) { btn.disabled = false; G.toast(e.message, 'bad'); }
    };
  }
  function sendMoney(pre) {
    const S = G.S; sub = 'send';
    if (G.offline) { shell('Send money', needOnline('Sending money')); return; }
    const fr = (G.social?.friends || []);
    shell('Send money', fr.length ? `<p class="empty">Send from your DU Wallet. It reaches them the next time they open the game.</p>
      <div class="notice"><b>⚠️ Stay safe</b><span>DU Wallet money is game money only. Nobody can buy it or cash it out for real naira. If anyone offers to, or promises to “pay you back” in real money, it is a scam. Only send money to people you know.</span></div>
      <div class="card"><div class="ct"><span>DU WALLET</span><span>Available</span></div><b class="bal">${wallet == null ? '…' : naira(wallet)}</b></div>
      <div class="f2"><label for="pTo">To</label><select id="pTo">${fr.map(f => `<option value="${f.id}">${esc(f.name)} · ${f.level}L</option>`).join('')}</select></div>
      <div class="f2"><label for="pAm2">Amount</label><div class="amtrow"><span>₦</span><input id="pAm2" inputmode="numeric" placeholder="0"></div></div>
      <div class="f2"><label for="pNo">Note (optional)</label><input id="pNo" maxlength="80" placeholder="For the suya"></div>
      <button class="btn wide" type="button" id="pGo">Send</button>` : `<div class="blank">${ic('bank', 'big')}<b>Add a friend first</b><p>You can only send money to people on your friends list.</p><button class="btn sm" type="button" data-app="ppl">Find people</button></div>`);
    if (wallet == null) loadWallet().then(() => { if (sub === 'send') sendMoney(pre); });
    if (pre) { const sel = document.querySelector('#pTo'); if (sel) sel.value = String(pre); }
    const go = document.querySelector('#pGo'); if (!go) return;
    const a2 = document.querySelector('#pAm2'); a2.oninput = () => { const v = +a2.value.replace(/[^\d]/g, '') || 0; a2.value = v ? v.toLocaleString('en-NG') : ''; };
    go.onclick = async () => {
      const amount = +a2.value.replace(/[^\d]/g, '') || 0, to = +document.querySelector('#pTo').value, note = document.querySelector('#pNo').value.trim();
      if (amount < 100) return G.toast('Send at least ₦100.', 'bad');
      if (wallet != null && amount > wallet) return G.toast('Your DU Wallet does not have that much. Cash in is weekly, or wait for money owed to you.', 'bad');
      go.disabled = true;
      try { const r = await G.net.api('transfer', { to, amount, note }); if (r.balance != null) wallet = r.balance; const nm = fr.find(f => f.id === to)?.name || 'friend'; G.sim.txLog(`Sent to ${nm}`, -amount); G.toast(r.msg, 'good'); G.changed(true); bankApp(); }
      catch (e) { go.disabled = false; G.toast(e.message, 'bad'); }
    };
  }

  /* ---------- Buzz ---------- */
  async function buzzApp() {
    buzzNew = false;
    shell('Buzz', '<p class="empty">Loading the gist…</p>', { foot: G.offline ? '' : `<form class="compose" id="bzF"><input id="bzI" maxlength="280" placeholder="What's happening on campus?" autocomplete="off"><button class="send" type="submit" aria-label="Post">${ic('send')}</button></form>` });
    if (G.offline) { document.querySelector('#padB').innerHTML = needOnline('Buzz'); return; }
    document.querySelector('#bzF').onsubmit = async e => { e.preventDefault(); const i = document.querySelector('#bzI'); const t = i.value.trim(); if (t.length < 2) return; try { await G.net.api('posts', { text: t }); G.track('post'); i.value = ''; buzzApp(); } catch (er) { G.toast(er.message, 'bad'); } };
    try { posts = (await G.net.api('posts')).posts; } catch { posts = []; }
    if (app !== 'buzz') return;
    const b = document.querySelector('#padB'); const me = G.acct.id;
    b.innerHTML = posts.length ? posts.map(p => `<article class="post">${av(null, p.name)}<div><header><b>${esc(p.name)}</b><time>${ago(p.ts)}</time></header><p>${esc(p.text)}</p><footer><button type="button" class="like${p.liked ? ' on' : ''}" data-lk="${p.id}">${ic('heart', 'tiny')} ${p.likes || ''}</button>${p.uid === me ? `<button type="button" class="lnk" data-del="${p.id}">Delete</button>` : `<button type="button" class="lnk" data-pf="${p.uid}">Profile</button>`}</footer></div></article>`).join('')
      : `<div class="blank">${ic('buzz', 'big')}<b>Buzz is quiet</b><p>Be the first to post. Everyone on DU Life can see Buzz, so keep it kind.</p></div>`;
    b.querySelectorAll('[data-lk]').forEach(x => x.onclick = async () => { try { await G.net.api(`posts/${x.dataset.lk}/like`, {}); buzzApp(); } catch (e) { G.toast(e.message, 'bad'); } });
    b.querySelectorAll('[data-del]').forEach(x => x.onclick = async () => { try { await G.net.api(`posts/${x.dataset.del}/delete`, {}); buzzApp(); } catch (e) { G.toast(e.message, 'bad'); } });
    b.querySelectorAll('[data-pf]').forEach(x => x.onclick = () => G.profile(+x.dataset.pf));
  }
  function onPost() { buzzNew = true; if (isOpen() && app === 'buzz') buzzApp(); else badges(); }

  /* ---------- Portal ---------- */
  function portalApp() {
    const S = G.S, sim = G.sim, a = G.acct; const cs = sim.courses();
    const att = Math.round(sim.attRate() * 100);
    const hall = HALLS.find(h => h.id === a.hall)?.n || '';
    const nextUp = sim.isSiwes() ? 'SIWES placement this semester. Log your days at the ICT Centre.' : sim.spill() ? 'Spill-over: finish your final year project.' : S.day < 12 ? 'Continuous assessment test: Friday, week 2.' : S.day < 22 ? 'Exams start Monday of week 4, 9am.' : 'Exam week. Corporate wear, be on time.';
    shell('Student Portal', `<div class="idcard">${av(a.look, a.name, false, 'lg')}<div><b>${esc(a.name)}</b><span>${esc(DEPTS[a.dept]?.n || '')}</span><span>${S.level} Level · ${esc(hall)}, ${esc(a.room)}</span></div></div>
      <div class="stats"><div><span>CGPA</span><b>${sim.cg()}</b><small>${S.tu ? esc(cls(sim.cgNum())) : 'No results yet'}</small></div><div class="${att < 75 ? 'warn' : ''}"><span>Attendance</span><b>${att}%</b><small>${att < 75 ? 'Below 75%: risk of bar' : 'Need 75% to write exams'}</small></div><div><span>Discipline</span><b>${Math.round(S.disc)}</b><small>${S.disc < 50 ? 'Disciplinary risk' : 'Good standing'}</small></div></div>
      <div class="notice"><b>Coming up</b><span>${esc(nextUp)}</span></div>
      ${ttHtml()}
      ${S.sdc ? `<div class="notice warn"><b>SDC case open</b><span>Appear before the Student Disciplinary Committee at the Senate Building. ${esc(S.sdc.why.join('; '))}</span></div>` : S.svcLeft ? `<div class="notice warn"><b>Community service</b><span>${S.svcLeft} session${S.svcLeft > 1 ? 's' : ''} left at the Senate Building.</span></div>` : ''}
      <h3 class="sec">${SEMS[S.sem]} semester courses</h3>
      ${cs.length ? `<div class="txl">${cs.map((c, i) => `<div class="tx"><div><b>${esc(c.c)}</b><span>${esc(c.t)}</span></div><em class="${S.barred.includes(i) ? 'out' : ''}">${S.barred.includes(i) ? 'Barred' : c.u + ' units'}</em></div>`).join('')}</div>` : '<p class="empty">No courses this semester.</p>'}
      <button class="btn wide" type="button" id="pTr">Full transcript</button>`);
    document.querySelector('#pTr').onclick = () => G.transcript();
  }

  function ttHtml() {
    const S = G.S, sim = G.sim, cs = sim.courses();
    if (sim.isSiwes() || sim.spill() || !cs.length) return '';
    const today = sim.todayClasses(), dw = sim.dow();
    const rows = TT.map((day, d) => `<div class="ttd${d === dw ? ' now' : ''}"><b>${DAYS[d]}</b>${day.map(([st, i]) => `<span>${clock(st)} ${esc(cs[i]?.c || '')}</span>`).join('')}${d === 4 ? '<span class="ch">12:00 Chapel</span>' : ''}</div>`).join('');
    const tl = today.length ? today.map(x => `<div class="tx"><div><b>${esc(x.c.c)} · ${clock(x.s)} to ${clock(x.e)}</b><span>${esc(x.c.t)}</span></div><em class="${S.lecDone.includes(x.j) ? 'in' : S.hour > x.s + 0.5 ? 'out' : ''}">${S.lecDone.includes(x.j) ? 'Attended' : S.hour > x.s + 0.5 ? 'Missed' : S.hour >= x.s ? 'On now!' : 'In ' + mins(x.s - S.hour)}</em></div>`).join('') : `<p class="empty">${dw > 4 ? 'No classes today. It is the weekend.' : S.noLec ? 'No lectures today: the lecturer is not coming.' : S.day > 21 ? 'Lectures are over. Exams!' : 'No classes today.'}</p>`;
    return `<h3 class="sec">Today's classes</h3><div class="txl">${tl}</div><h3 class="sec">Weekly timetable</h3><div class="tt">${rows}</div>`;
  }
  /* ---------- Profile: level, streak, challenges, skills, locker, top students ---------- */
  async function meApp() {
    const S = G.S, a = G.acct; G.sim.ensureChal();
    const L = plevel(S.xp), lo = xpFor(L), hi = xpFor(L + 1), pc = Math.round(100 * (S.xp - lo) / (hi - lo));
    const def = id => [...DCH, ...WCH].find(c => c.id === id);
    const ch = c => { const d = def(c.id); if (!d) return ''; const pr = Math.min(100, Math.round(100 * c.p / d.n)), cnt = d.k === 'earn' ? `${naira(c.p)} / ${naira(d.n)}` : d.k === 'studyh' ? `${Math.round(c.p * 10) / 10} / ${d.n} h` : `${Math.floor(c.p)} / ${d.n}`;
      return `<div class="chl${c.ok ? ' ok' : ''}${c.cl ? ' cl' : ''}"><div><b>${esc(d.t)}</b><span>+${d.xp} XP${d.m ? ' · +' + naira(d.m) : ''}</span><div class="bar"><i style="width:${pr}%"></i></div><small>${cnt}</small></div>${c.cl ? '<em class="in">Claimed</em>' : c.ok ? `<button class="btn sm" type="button" data-cl="${c.id}">Claim</button>` : ''}</div>`; };
    const inv = Object.entries(INV).filter(([k]) => S.inv?.[k] > 0).map(([k, n]) => `<span class="pill">${esc(n)} ×${S.inv[k]}</span>`).join('') + (S.stock ? `<span class="pill">Snacks to sell ×${S.stock}</span>` : '');
    shell('Profile', `<div class="idcard">${av(a.look, a.name, false, 'lg')}<div><b>${esc(a.name)}</b><span>${a.title ? '★ ' + esc(a.title) + ' · ' : ''}${S.level}L · ${esc(DEPTS[a.dept]?.n || '')}</span><span>Level ${L} · ${S.xp} XP · ${G.sim.persona()}</span></div></div>
      <div class="xpb"><div><b>Level ${L}</b><span>${hi - S.xp} XP to level ${L + 1}</span></div><div class="bar"><i style="width:${pc}%"></i></div></div>
      <div class="stats"><div><span>Streak</span><b>${S.streak?.n || 0} day${S.streak?.n === 1 ? '' : 's'}</b><small>Come back daily</small></div><div><span>Achievements</span><b>${S.ach.length}/${Object.keys(ACH).length}</b><small>Open the Diary</small></div></div>
      <h3 class="sec">Today's challenges</h3><div class="chls">${S.chal.l.map(ch).join('')}</div>
      <h3 class="sec">This week</h3><div class="chls">${S.wchal.l.map(ch).join('')}</div>
      ${skillsHtml(S)}
      <h3 class="sec">Your locker</h3><div class="pills">${inv || '<p class="empty">Empty. Shop at New Breed Supermarket for soap, detergent and food.</p>'}</div>
      <h3 class="sec">Top students</h3><div id="lbd"><p class="empty">${G.offline ? 'Online only.' : 'Loading…'}</p></div>`);
    document.querySelectorAll('#padB [data-cl]').forEach(b => b.onclick = () => { const e = G.claim(b.dataset.cl); if (e) G.toast(e, 'bad'); else G.toast('Reward claimed!', 'good'); meApp(); });
    if (!G.offline) try { await G.saveNow(); const r = await G.net.api('leaderboard'); if (app !== 'me') return; const el = document.querySelector('#lbd');
      if (el) el.innerHTML = r.top.length ? `<div class="txl">${r.top.map((p, i) => `<div class="tx${p.id === a.id ? ' me' : ''}"><div><b>${i + 1}. ${esc(p.name)}${p.title ? ' ★' : ''}</b><span>${esc(p.dept)} · ${p.level}L</span></div><em>Lv ${p.lv} · ${p.xp} XP</em></div>`).join('')}</div>${r.me ? `<p class="empty">You are number ${r.me} on campus.</p>` : ''}` : '<p class="empty">No one yet.</p>';
    } catch { const el = document.querySelector('#lbd'); if (el) el.innerHTML = '<p class="empty">Could not load the leaderboard.</p>'; }
  }
  function skillsHtml(S) {
    return `<h3 class="sec">Skills · level 0 to 10</h3><div class="skl">${SKILLS.map(x => { const v = S[x.k] || 0, L = lvl(v); return `<div class="sk"><div><b>${esc(x.n)}</b><em>Level ${L}${L < 10 ? '' : ' · Max'}</em></div><div class="bar"><i style="width:${L >= 10 ? 100 : (v % 10) * 10}%"></i></div><span>${esc(x.how)}</span></div>`; }).join('')}</div>`;
  }

  /* ---------- Elections: SRC and department excos ---------- */
  const left = ms => { const h = Math.max(0, ms) / 3600e3; return h >= 48 ? Math.round(h / 24) + ' days' : h >= 1 ? Math.round(h) + ' hours' : Math.max(1, Math.round(h * 60)) + ' min'; };
  const SKN = { lead: 'Leadership', charm: 'Charisma', dance: 'Dancing', sport: 'Sports', hustle: 'Hustle', code: 'Tech' };
  async function voteApp() {
    if (G.offline) { shell('Elections', needOnline('Voting')); return; }
    shell('Elections', '<p class="empty">Loading…</p>');
    let r; try { await G.saveNow(); r = await G.net.api('elections'); } catch (e) { if (app === 'vote') shell('Elections', `<p class="empty">${esc(e.message)}</p>`); return; }
    if (app !== 'vote') return;
    const me = G.acct, S = G.S, nowS = r.now;
    const card = e => {
      const nom = nowS < e.nomCloses, running = e.cands.some(c => c.me);
      const req = Object.entries(e.req).map(([k, n]) => `${SKN[k]} ${n}${lvl(S[k]) >= n ? ' ✓' : ''}`).join(' · ') + (e.minLevel ? ` · ${e.minLevel}L+` : '');
      return `<div class="el"><div class="elh"><b>${esc(e.title)}</b><span>Voting ends in ${left(e.ends - nowS)}${nom ? ` · nominations close in ${left(e.nomCloses - nowS)}` : ' · nominations closed'}</span><small>To run: ${esc(req)}</small></div>
        ${e.cands.length ? e.cands.map(c => `<div class="tx"><div><b>${esc(c.name)}${c.me ? ' (you)' : ''}</b><span>“${esc(c.slogan)}”</span></div>${e.myVote === c.uid ? '<em class="in">Your vote</em>' : e.myVote ? '' : `<button class="btn sm" type="button" data-vote="${e.id}:${c.uid}">Vote</button>`}</div>`).join('') : '<p class="empty">No candidates yet. Be the first.</p>'}
        <div class="row">${running ? `<button class="btn sm ghost" type="button" data-wd="${e.id}">Withdraw</button>` : nom ? (e.block ? `<span class="why">${esc(e.block)}</span>` : `<button class="btn sm" type="button" data-run="${e.id}">Run for this post</button>`) : ''}</div></div>`;
    };
    const src = r.elections.filter(e => !e.dept), dep = r.elections.filter(e => e.dept);
    shell('Elections', `${r.myTitle ? `<div class="notice"><b>You hold office</b><span>${esc(r.myTitle)}</span></div>` : ''}
      <p class="empty">Win votes from other players. Build your skills to qualify, then campaign: chat, Buzz and making friends all help. One vote per election.</p>
      ${r.holders.length ? `<h3 class="sec">In office now</h3><div class="txl">${r.holders.map(h => `<div class="tx"><div><b>${esc(h.title)}</b><span>${esc(h.name)}</span></div></div>`).join('')}</div>` : ''}
      <h3 class="sec">Student Representative Council</h3>${src.map(card).join('')}
      <h3 class="sec">${esc(DEPTS[me.dept]?.n || me.dept)} excos</h3>${dep.map(card).join('')}
      ${skillsHtml(S)}`);
    const b = document.querySelector('#padB'), act = async (path, body) => { try { const x = await G.net.api(path, body); G.toast(x.msg, 'good'); } catch (e) { G.toast(e.message, 'bad'); } voteApp(); };
    b.querySelectorAll('[data-vote]').forEach(x => x.onclick = () => { const [eid, uid] = x.dataset.vote.split(':'); act(`elections/${eid}/vote`, { cand: +uid }); });
    b.querySelectorAll('[data-wd]').forEach(x => x.onclick = () => act(`elections/${x.dataset.wd}/withdraw`, {}));
    b.querySelectorAll('[data-run]').forEach(x => x.onclick = () => G.modal({ k: 'Campaign', t: 'Your campaign slogan', h: '<input id="slg" maxlength="80" placeholder="e.g. A better DU for all">', ch: [{ l: 'Declare', f: () => act(`elections/${x.dataset.run}/run`, { slogan: document.querySelector('#slg')?.value || '' }) }, { l: 'Cancel' }] }));
  }

  /* ---------- Sports: live and upcoming inter-department matches ---------- */
  function liveApp() {
    const row = (k, where, go) => { const m = G.match(k); return `<div class="el"><div class="elh"><b>${m.live ? '<i class="live">LIVE</i> ' : ''}${esc(m.an)} vs ${esc(m.bn)}</b><span>${k === 'football' ? 'Football' : 'Basketball'} · ${esc(where)}</span></div>
      <div class="score"><b>${esc(m.a)}</b><strong>${m.live ? `${m.score[0]} – ${m.score[1]}` : 'vs'}</strong><b>${esc(m.b)}</b></div><p class="empty">${m.live ? esc(m.clock) : `Starts ${esc(m.when)}${m.startH > G.S.hour && m.startH - G.S.hour < 12 ? ' (in ' + mins(m.startH - G.S.hour) + ')' : ''}`}</p>
      <div class="row"><button class="btn sm" type="button" data-go="${go}">Go and watch</button></div></div>`; };
    shell('Sports', `<p class="empty">Inter-department matches are played every day except Sunday: football at 4pm on the Sports Field and basketball at 6pm on the court. Take a seat before kick-off and watch the score change.</p>
      ${row('football', 'Sports Field', 'sports')}${row('basketball', 'Basketball Court', 'court')}
      <h3 class="sec">Play with other students</h3><p class="empty">On the field or the court, tap another student and choose Play together. Games last about a minute. Up to 4 players.</p>`);
    document.querySelectorAll('#padB [data-go]').forEach(b => b.onclick = () => { close(); G.goTo(b.dataset.go); });
    if (app === 'live') setTimeout(() => { if (app === 'live' && isOpen()) liveApp(); }, 5000);
  }

  /* ---------- Hustle: every way to make money, and where ---------- */
  const JOBS = [
    { t: 'Weekly allowance', w: 'Automatic, every Monday', pay: () => naira(G.sim.allow()) + ' / week', note: 'Spending cash from home.' },
    { t: 'DU Wallet credit', w: 'Automatic, every week', pay: () => naira(G.walletStipend()) + ' / week', note: 'Send it to friends or cash it out.' },
    { t: 'Tutor junior students', w: 'University Library', go: 'library', pay: () => '₦3,500', note: 'Needs knowledge 45+.' },
    { t: 'Freelance web gig', w: 'ICT Centre', go: 'ict', pay: () => '₦6,000+', note: 'Needs Tech level 3. Learn to code there first.' },
    { t: 'Perform at talent night', w: 'Auditorium', go: 'auditorium', pay: () => '₦5,000+', note: 'Saturdays 6pm to 10pm. Needs Dancing level 3.' },
    { t: 'Bursary student assistant', w: 'Senate Building', go: 'senate', pay: () => '₦4,500', note: 'Weekdays, 8am to 3pm.' },
    { t: 'Kitchen part-time', w: 'University Cafeteria', go: 'caf', pay: () => '₦3,000', note: 'Evenings, 5pm to 9pm. Free food after.' },
    { t: 'Sell data and airtime (POS)', w: 'Gate Shops', go: 'market', pay: () => '₦1,500+', note: '8am to 8pm. Pays more as your hustle grows.' },
    { t: 'Sell snacks in the hostel', w: 'Your hall common room', go: 'hall', pay: () => '₦900+ a pack', note: 'Buy 10 packs at the Gate Shops first.' },
    { t: () => (G.acct?.gender === 'F' ? 'Braid' : 'Barb') + ' hair for hall mates', w: 'Your hall common room', go: 'hall', pay: () => '₦2,500+', note: 'Needs Hustle level 2.' },
    { t: "Wash a senior's clothes", w: 'Your room bathroom', go: 'hall', pay: () => '₦2,000', note: 'Hard work, but money is money.' },
    { t: 'SIWES shift', w: 'ICT Centre', go: 'ict', pay: () => '₦4,000 a day', note: 'Only in 300 level, Omega semester.' },
    { t: 'Call home', w: 'Senate Building, Records', go: 'senate', pay: () => 'Luck', note: 'Once a week. Parents may send money.' }
  ];
  function earnApp() {
    shell('Hustle', `<p class="empty">Ways to make money on campus. Tap Go to walk there.</p>
      <div class="txl">${JOBS.map((j, i) => `<div class="tx"><div><b>${esc(typeof j.t === 'function' ? j.t() : j.t)}</b><span>${esc(j.w)} · ${esc(j.note)}</span></div><div style="display:grid;justify-items:end;gap:5px"><em class="in">${esc(j.pay())}</em>${j.go ? `<button class="btn sm" type="button" data-go="${i}">Go</button>` : ''}</div></div>`).join('')}</div>`);
    document.querySelectorAll('#padB [data-go]').forEach(b => b.onclick = () => { const j = JOBS[+b.dataset.go]; close(); G.goTo(j.go); });
  }

  /* ---------- Diary ---------- */
  function diaryApp() {
    const S = G.S;
    shell('Diary', `<h3 class="sec">Achievements · ${S.ach.length}/${Object.keys(ACH).length}</h3>
      <div class="achs">${Object.entries(ACH).map(([k, n]) => `<span class="ach${S.ach.includes(k) ? ' on' : ''}">${esc(n)}</span>`).join('')}</div>
      <h3 class="sec">What happened</h3>
      <div class="txl">${S.log.length ? S.log.map(l => `<div class="tx log ${l.k || ''}"><div><b>${esc(l.t)}</b><span>${esc(l.w)}</span></div></div>`).join('') : '<p class="empty">Your story starts today.</p>'}</div>`);
  }

  /* ---------- Settings ---------- */
  function setApp() {
    const q = G.quality();
    shell('Settings', `<div class="list">
      <button type="button" class="li" id="sQ"><span><b>Graphics</b><small>${q === 'high' ? 'High: shadows and sharper picture' : 'Fast: smoother on older devices'}</small></span><span class="tog${q === 'high' ? ' on' : ''}"><i></i></span></button>
      <button type="button" class="li" id="sSfx"><span><b>Sound effects</b><small>Pops, coins and level-up sounds</small></span><span class="tog${G.sfxOn() ? ' on' : ''}"><i></i></span></button>
      <button type="button" class="li" id="sHow"><span><b>How to play</b><small>Controls and campus rules</small></span><span>›</span></button>
      <button type="button" class="li" id="sInst"><span><b>Install DU Life</b><small>Add it to your laptop, tablet or phone</small></span><span>›</span></button>
      <button type="button" class="li" id="sTr"><span><b>Transcript</b><small>All your semester results</small></span><span>›</span></button>
      <button type="button" class="li red" id="sOut"><span><b>${G.offline ? 'Start a new life' : 'Log out'}</b><small>${G.offline ? 'Replace this student' : 'Your progress is saved on the server'}</small></span><span>›</span></button></div>
      <p class="fine2">DU Life is a fan-made game for Dominion University students. Your date of birth is never shown to other players, and dating is only available between friends who are both 18 or older.</p>`);
    document.querySelector('#sQ').onclick = () => { G.toggleQuality(); setApp(); };
    document.querySelector('#sSfx').onclick = () => { G.toggleSfx(); setApp(); };
    document.querySelector('#sHow').onclick = () => G.how();
    document.querySelector('#sInst').onclick = () => G.install();
    document.querySelector('#sTr').onclick = () => G.transcript();
    document.querySelector('#sOut').onclick = () => G.logout();
  }

  el.addEventListener('click', e => {
    const n = e.target.closest('[data-nav]');
    if (n) { const k = n.dataset.nav; if (k === 'close') close(); else if (k === 'home') home(); else if (k === 'back') { if (app === 'msg' && sub === 'send' && thread) openThread(thread); else if (app === 'msg' && sub) msgApp(); else if (app === 'bank' && sub) bankApp(); else home(); } return; }
    const a = e.target.closest('[data-app]'); if (a) go(a.dataset.app);
  });
  el.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') close(); });
  el.addEventListener('pointerdown', e => { if (e.target === el) close(); });
  // keep the status bar clock and home screen fresh
  setInterval(() => { if (!isOpen()) return; const b = el.querySelector('.sbar b'); if (b) b.textContent = clock(G.S.hour); if (!app) { const c = el.querySelector('.clockbig b'); if (c) c.textContent = clock(G.S.hour); } }, 1000);

  return { open, close, isOpen, badges, onDm, onPost, openThread: id => open('msg', id), refreshPeople: () => { if (isOpen() && app === 'ppl') peopleApp(pTab); }, setWallet: v => { wallet = v; if (isOpen() && app === 'bank' && !sub) bankApp(); else if (isOpen() && !app) home(); }, loadWallet };
}
