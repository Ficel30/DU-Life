// Game rules: needs, money, lectures, exams, semesters. Pure logic + hooks into the UI.
import { DEPTS, FACULTIES } from './config.js';

export const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
export const naira = n => '₦' + Math.round(n).toLocaleString('en-NG');
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const SEMS = ['', 'Alpha', 'Omega', 'Spill-over'];
export const STARTS = [
  { id: 'big', name: 'Big Man Pikin', col: '#d2552d', line: 'Daddy owns three filling stations. Allowance lands like rain.', allow: 60000, mods: { vibes: 80, rep: 15 }, note: 'Huge allowance. Discipline slips cost you a little more.' },
  { id: 'avg', name: 'Average Joe', col: '#2f6fde', line: 'Your parents are civil servants. Money is enough, never extra.', allow: 20000, mods: {}, note: 'A balanced start. Everything depends on you.' },
  { id: 'pk', name: "Pastor's Kid", col: '#7b4fd6', line: 'Everybody in chapel knows your father. Everybody is watching.', allow: 18000, mods: { spirit: 95, rep: 10 }, note: 'High spirit, extra rep from chapel.' },
  { id: 'sch', name: 'Scholarship Scholar', col: '#2e8a47', line: 'A foundation pays your fees. Keep a 3.50 GPA or lose the stipend.', allow: 14000, mods: { know: 20 }, note: '+₦40,000 stipend every semester your GPA is 3.50 or more.' },
  { id: 'hus', name: 'Ibadan Hustler', col: '#a85f00', line: 'You arrived with a bag of snacks to sell and a plan.', allow: 9000, mods: { hustle: 30, stock: 10 }, note: 'Small allowance, but you start with stock and hustle skill.' }
];
export const PALS = [
  { id: 'tobi', n: 'Tobi', r: 'Hostel neighbour' }, { id: 'ada', n: 'Ada', r: 'Class rep' }, { id: 'kemi', n: 'Kemi', r: 'Choir soprano' },
  { id: 'femi', n: 'Femi', r: 'Hostel plug' }, { id: 'zara', n: 'Zara', r: 'Library regular' }
];
export const ACH = { lecture: 'Front-row energy', hustle: 'First hustle money', phone: 'Living dangerously', dinner: 'Dinner night star', viral: 'Campus celebrity', first: 'First Class semester', broke: 'Broke but still standing', choir: 'Hallelujah voice', mates: 'Roommate vibes', friend: 'Made a real friend', max: 'Mastered a skill', office: 'Elected into office', team: 'Team player' };
// Skills go from level 0 to 10. Each is a 0-100 stat: every 10 points is a level.
export const SKILLS = [
  { k: 'hustle', n: 'Hustle', how: 'Jobs, selling snacks, POS, barbing or braiding' },
  { k: 'charm', n: 'Charisma', how: 'Hanging out, asking questions in class, choir, campaigning' },
  { k: 'dance', n: 'Dancing', how: 'Dance crew at the Auditorium, dancing in the common room or with friends' },
  { k: 'sport', n: 'Sports', how: 'Football, basketball, jogging and games with other players' },
  { k: 'lead', n: 'Leadership', how: 'Volunteering at the Senate, helping Ada, tutoring juniors' },
  { k: 'code', n: 'Tech', how: 'Learning to code and freelance gigs at the ICT Centre' }
];
export const lvl = v => Math.min(10, Math.floor((+v || 0) / 10));
const SKK = SKILLS.map(x => x.k);
const GP = { A: 5, B: 4, C: 3, D: 2, E: 1, F: 0 };
export const grade = s => s >= 70 ? 'A' : s >= 60 ? 'B' : s >= 50 ? 'C' : s >= 45 ? 'D' : s >= 40 ? 'E' : 'F';
export const cls = c => c >= 4.5 ? 'First Class' : c >= 3.5 ? 'Second Class Upper' : c >= 2.4 ? 'Second Class Lower' : c >= 1.5 ? 'Third Class' : c >= 1 ? 'Pass' : 'No degree';
export const clock = h => { let H = Math.floor(h) % 24, M = Math.round((h % 1) * 60); if (M === 60) { M = 0; H = (H + 1) % 24; } return String(H).padStart(2, '0') + ':' + String(M).padStart(2, '0'); };

export function freshState(acct, startId) {
  const st = STARTS.find(x => x.id === startId) || STARTS[1];
  const s = {
    v: 2, start: st.id, level: acct.level || 100, sem: 1, day: 1, hour: 7, loc: 'room', bld: null, outfit: 'corporate',
    energy: 85, food: 70, vibes: 60, spirit: 55, hygiene: 90, clothes: 90, bladder: 10, money: st.allow, know: 8, rep: 5, code: ['CSC', 'SEN', 'CYB'].includes(acct.dept) ? 8 : 2, hustle: 5, dance: 0, charm: 0, sport: 0, lead: 0, disc: 100, stock: 0, phone: false, sick: false, fyp: 0,
    att: 0, held: 0, lecToday: 0, test: null, exam: [], barred: [], barCalc: false, expo: false, siwes: 0, siwesDay: 0, tu: 0, tq: 0, hist: [],
    pals: { tobi: 20, ada: 10, kemi: 5, femi: 10, zara: 5 }, log: [], ach: [], flags: {}, callWeek: '', dean: '', counsel: '', copyDay: 0,
    off: [], sdc: null, sdcCount: 0, svcLeft: 0, svcDue: 0, perfWeek: '',
    nepa: false, noWater: false, noLec: false, chapelToday: false, curfewHit: false, loan: null, biz: null, done: false, walkAcc: 0, bank: 0, tx: [], smellDay: 0, clothDay: 0
  };
  Object.assign(s, st.mods);
  return s;
}

export function createSim(acct, S, hk) {
  const fac = DEPTS[acct.dept]?.f;
  // older saves (before the bathroom update) get sensible values for the new needs
  for (const k of ['dance', 'charm', 'sport', 'lead']) if (S[k] == null) S[k] = 0; if (!S.off) Object.assign(S, { off: [], sdc: null, sdcCount: 0, svcLeft: 0, svcDue: 0 });
  if (S.hygiene == null) S.hygiene = 80; if (S.clothes == null) S.clothes = 80; if (S.bladder == null) S.bladder = 15;
  // the old in-game Campus Bank was replaced by the DU Wallet: give any old savings back as cash
  if (S.bank > 0) { S.money += S.bank; (S.log = S.log || []).unshift({ w: 'Update', t: `Your old Campus Bank savings (₦${Math.round(S.bank).toLocaleString('en-NG')}) were moved to your cash.`, k: 'good' }); S.bank = 0; }
  const week = () => Math.ceil(S.day / 7), dow = () => (S.day - 1) % 7;
  const semKey = () => S.level + '-' + S.sem, wkKey = () => semKey() + '-' + week();
  const isSiwes = () => S.level === 300 && S.sem === 2, spill = () => S.sem === 3;
  const lectureDay = () => !isSiwes() && !spill() && S.day <= 21 && dow() <= 4;
  const testDay = () => S.day === 12 && !isSiwes() && !spill();
  const examDay = () => S.day >= 22 && S.day <= 25 && !isSiwes() && !spill();
  const svc = () => (dow() === 2 && S.hour >= 9.5 && S.hour <= 12) || (dow() === 6 && S.hour >= 7.5 && S.hour <= 11);
  const allow = () => (STARTS.find(s => s.id === S.start) || STARTS[1]).allow;
  const attRate = () => S.held ? Math.min(1, S.att / S.held) : 1;
  const cgNum = () => S.tu ? S.tq / S.tu : 0;
  const cg = () => S.tu ? cgNum().toFixed(2) : '—';
  const txLog = (t, a, bank) => { S.tx = S.tx || []; S.tx.unshift({ t, a, b: !!bank, w: `Wk${week()} ${DAYS[dow()]}` }); if (S.tx.length > 60) S.tx.length = 60; };
  function deposit(n) { n = Math.floor(n); if (!(n > 0) || n > S.money) return 'You do not have that much cash.'; S.money -= n; S.bank = (S.bank || 0) + n; txLog('Saved to Campus Bank', -n); return ''; }
  function withdraw(n) { n = Math.floor(n); if (!(n > 0) || n > (S.bank || 0)) return 'Not enough in your savings.'; S.bank -= n; S.money += n; txLog('Withdrew from savings', n); return ''; }
  const stamp = () => `Wk${week()} ${DAYS[dow()]} ${clock(S.hour)}`;
  const note = (t, k = '') => { S.log.unshift({ w: stamp(), t, k }); if (S.log.length > 40) S.log.length = 40; if (k) hk.toast(t, k); };
  const award = id => { if (!S.ach.includes(id)) { S.ach.push(id); hk.toast('Achievement: ' + ACH[id], 'ach'); } };
  const tidy = () => { for (const k of ['energy', 'food', 'vibes', 'spirit', 'hygiene', 'clothes', 'bladder', 'know', 'rep', 'code', 'hustle', 'fyp', 'dance', 'charm', 'sport', 'lead']) S[k] = clamp(S[k]); S.disc = Math.min(100, S.disc); for (const k in S.pals) S.pals[k] = clamp(S.pals[k]); S.money = Math.round(S.money); };
  function phase() { if (spill()) return 'Spill-over'; if (isSiwes()) return 'SIWES placement'; if (S.day >= 22) return 'Exam week'; if (testDay()) return 'Test day'; if (S.day >= 15) return 'Lectures, exams soon'; return 'Lectures'; }
  function courses() {
    if (spill()) return [];
    if (isSiwes()) return [{ c: 'SIW 399', t: 'SIWES Industrial Training', u: 6 }];
    const d = DEPTS[acct.dept], L = S.level / 100;
    return [0, 1, 2, 3].map(i => { const idx = (L - 1) * 4 + (S.sem - 1) * 2 + i; return { c: `${acct.dept} ${L}${String(S.sem === 1 ? i * 2 + 1 : i * 2 + 2).padStart(2, '0')}`, t: d.c[(idx * 2 + i) % d.c.length], u: 3 }; });
  }
  const inMyFaculty = () => S.loc === 'lecture' && hk.bldFac() === fac;
  function lecReq() {
    if (!inMyFaculty()) return `Your lectures hold at the ${FACULTIES[fac].n}.`;
    if (spill()) return 'Spill-over semester. No lectures, just your project.';
    if (isSiwes()) return 'You are on SIWES. Report to the ICT Centre.';
    if (S.day > 21) return 'Lectures are over. It is exam week.';
    if (dow() > 4) return 'No lectures on weekends.';
    if (S.noLec) return 'The lecturer did not show up today.';
    if (S.hour < 7.5) return 'Lectures start at 8am.';
    if (S.hour > 14.5) return 'Lectures are over for today.';
    if (S.lecToday >= 2) return "You have attended all of today's lectures.";
    if (S.outfit !== 'corporate') return 'Corporate dress only in lectures. Change in your hostel wardrobe.';
    return '';
  }
  const attend = () => { S.att = Math.min(30, S.att + 1); S.lecToday++; award('lecture'); };
  // Inter-department matches run on a real-time schedule that every player shares, so friends can watch together.
  function watchAct(kind, spot) {
    const m = hk.match(kind), mine = m && (m.a === acct.dept || m.b === acct.dept);
    return { id: 'watch-' + kind, g: 'Live match', l: m?.live ? `Watch ${m.a} vs ${m.b} live` : `Watch the ${kind} match`, h: 1, spot, pose: 'sit', hot: !!m?.live,
      tag: m?.live ? `${m.a} ${m.score[0]} – ${m.score[1]} ${m.b} · ${m.clock}${mine ? ' · Your department is playing!' : ''}` : (m ? `Next: ${m.a} vs ${m.b} ${m.soon}` : 'No match scheduled.'),
      req: () => hk.match(kind)?.live ? '' : `No ${kind} match right now. Next one ${hk.match(kind)?.soon || 'soon'}.`,
      e: { vibes: mine ? 18 : 12, rep: 1, charm: 0.8, femi: 2 }, run: () => { const n = hk.match(kind); if (n?.live) note(`${n.a} ${n.score[0]} – ${n.score[1]} ${n.b} at ${n.clock}.`); } };
  }
  // Activities done together with another player (see main.js): rewards for everyone who took part.
  function together(act, res) {
    const before = {}; SNAP.forEach(k => before[k] = S[k]);
    const E = { ball: { vibes: 18, sport: 4, charm: 1, energy: -14, food: -5, hygiene: -15 }, dance: { vibes: 14, dance: 4, charm: 1.5, energy: -6 }, gist: { vibes: 14, charm: 3 }, study: { know: 5, lead: 1, vibes: 3, energy: -6 } }[act];
    passTime(act === 'study' ? 1.5 : 1); applyE(E);
    if (act === 'ball' && res === 'win') { S.rep += 3; S.vibes += 5; } if (act === 'ball' && res === 'lose') S.vibes -= 3;
    tidy(); levelUps(before);
    const d = {}; SNAP.forEach(k => { const v = S[k] - before[k]; if (Math.abs(v) >= 0.5) d[k] = v; }); return d;
  }
  const ACTS = {
    room: () => [
      { id: 'sleep', l: 'Sleep for the night', h: 0, spot: 'bed', pose: 'sleep', hot: S.hour >= 21, tag: 'Restores energy. You wake at 6:30am.', req: () => S.hour < 19 && S.energy >= 30 ? 'Too early. Take a nap instead.' : '', run: () => sleep() },
      { l: 'Take a nap', h: 2, spot: 'bed', pose: 'sleep', tag: '+Energy', req: () => S.hour >= 19 ? 'It is night. Just sleep.' : '', e: { energy: 24, food: -2 } },
      { l: 'Read at your desk', h: 2, spot: 'desk', pose: 'study', tag: S.nepa ? '+Knowledge, half as useful: no light today' : '+Knowledge', e: { know: S.nepa ? 2 : 4, energy: -6, vibes: -3 } },
      { l: 'Gist with your roommates', h: 1.5, spot: 'mates', pose: 'dance', tag: hk.mates() ? `+Vibes. ${hk.mates()} roommate${hk.mates() > 1 ? 's' : ''} here: bonus!` : '+Vibes. Better when roommates are online.', e: { vibes: 12 + hk.mates() * 6, charm: 1.5 }, run: () => { if (hk.mates()) award('mates'); } },
      { id: 'outfit', l: 'Change outfit', h: 0.25, spot: 'wardrobe', pose: 'idle', tag: `Wearing: ${S.outfit}. Corporate for lectures.`, run: () => hk.outfit() },
      { l: 'Cook noodles on a hidden stove', h: 1, spot: 'desk', pose: 'idle', cost: 800, tag: '+Food. Cooking in the hall is banned.', e: { food: 32 }, run: () => { if (Math.random() < 0.18) { S.disc -= 8; note('The porter smelt the noodles. Stove seized. Discipline −8.', 'bad'); offence('Cooking in the hostel', 1); } } },
      { l: 'Scroll on your hidden phone', h: 1, spot: 'bed', pose: 'sit', tag: '+Big vibes. Risky.', req: () => S.phone ? '' : "You don't have a phone on campus.", e: { vibes: 18 }, run: () => { if (Math.random() < 0.1) confiscate('A hall warden walked in while you were scrolling.'); } },
      { id: 'bath', g: 'Bathroom', l: 'Take your bath', h: 0.5, spot: 'bath', pose: 'bath', hot: S.hygiene < 35, cost: S.noWater ? 300 : 0, tag: S.noWater ? 'No water today: 3 sachets of pure water (₦300)' : `+Hygiene. Bucket bath. You are at ${Math.round(S.hygiene)}%.`, e: { hygiene: S.noWater ? 45 : 70, vibes: 4, energy: 3 } },
      { id: 'toilet', g: 'Bathroom', l: 'Use the toilet', h: 0.25, spot: 'wc', pose: 'sit', hot: S.bladder > 70, tag: S.bladder > 70 ? 'You really need to go.' : 'Quick relief', req: () => S.bladder < 15 ? "You don't need to go right now." : '', e: { vibes: 3 }, run: () => { S.bladder = 0; } },
      { id: 'wash', g: 'Bathroom', l: 'Wash your clothes', h: 1.5, spot: 'basin', pose: 'wash', cost: 300, hot: S.clothes < 30, tag: S.noWater ? 'No water today. Try tomorrow.' : `+Clean clothes. Omo detergent ₦300. Clothes at ${Math.round(S.clothes)}%.`, req: () => S.noWater ? 'There is no water today.' : S.clothes > 90 ? 'Your clothes are already clean.' : '', e: { clothes: 75, energy: -8 } },
      { g: 'Fun', l: 'Dance to music with your roommates', h: 1, spot: 'mates', pose: 'dance', tag: `+Dancing, +Vibes. Dancing level ${lvl(S.dance)}.`, req: () => S.energy < 15 ? 'Too tired to dance.' : '', e: { vibes: 10 + hk.mates() * 3, dance: 2.5, energy: -5 } },
      { g: 'Hustle', l: 'Wash a senior\'s clothes', h: 2, spot: 'basin', pose: 'wash', earn: 2000, hus: 1, tag: 'Earn ₦2,000. Hard work, but money is money.', req: () => S.noWater ? 'There is no water today.' : S.energy < 25 ? 'Too tired.' : '', e: { money: 2000, energy: -16, hygiene: -10, hustle: 2 } }
    ],
    lobby: () => [
      { id: 'myroom', l: 'Go up to your room', h: 0, spot: 'rooms', tag: hk.inMyHall() ? `Room ${acct.room}` : 'Only residents can go past the porter.', req: () => hk.inMyHall() ? '' : 'Visitors stay in the common room.', run: () => hk.goRoom() },
      { l: 'Watch TV in the common room', h: 1.5, spot: 'tv', pose: 'sit', tag: '+Vibes', e: { vibes: 13, energy: -2 } },
      { l: 'Sell snacks in the common room', h: 2, hus: 1, spot: 'sell', pose: 'wave', tag: `From your stock: ${S.stock} packs`, req: () => S.stock <= 0 ? 'No stock. Buy snacks at the Gate Shops.' : '', e: { energy: -5, charm: 0.6 }, run: () => { const n = Math.min(S.stock, 2 + Math.floor(S.hustle / 18) + (Math.random() < 0.5 ? 1 : 0)), pr = 900 + Math.round(S.hustle * 8 / 50) * 50; S.stock -= n; S.money += n * pr; S.hustle += 3; note(`Sold ${n} packs at ${naira(pr)} each.`, 'good'); } },
      { g: 'Hustle', l: acct.gender === 'F' ? 'Braid hair for hall mates' : 'Barb hair for hall mates', h: 2, spot: 'sell', pose: 'study', earn: '2,500+', hus: 1, tag: `Needs Hustle level 2. You are level ${lvl(S.hustle)}.`, req: () => S.hustle < 20 ? 'You need Hustle level 2. Sell snacks or do POS first.' : '', e: { energy: -10, charm: 1 }, run: () => { const pay = 2500 + Math.round(S.hustle * 25 / 500) * 500; S.money += pay; S.hustle += 2; S.rep += 1; note(`Your client paid ${naira(pay)}. They will tell their friends.`, 'good'); } },
      { g: 'Fun', l: 'Practise dance moves in the common room', h: 1.5, spot: 'tv', pose: 'dance', tag: `+Dancing. You are level ${lvl(S.dance)}.`, req: () => S.energy < 20 ? 'Too tired to dance.' : '', e: { dance: 3.5, vibes: 6, energy: -8, hygiene: -6 } },
      { l: 'Beg Tobi for some of his food', h: 0.5, spot: 'sell', pose: 'idle', tag: '+Food. Costs friendship.', req: () => S.pals.tobi < 15 ? 'Tobi is tired of feeding you.' : S.food > 40 ? 'You are not that hungry.' : '', e: { food: 22, tobi: -5 } }
    ],
    lecture: () => {
      const a = [];
      if (examDay() && inMyFaculty()) { const i = S.day - 22, c = courses()[i]; a.push({ l: `Write ${c.c} exam`, h: 3, spot: 'exam', pose: 'study', hot: 1, tag: c.t, req: () => S.exam[i] != null ? 'Done. Pray for the best.' : S.hour < 8.5 ? 'The exam starts at 9am.' : S.hour > 13 ? 'Too late. The hall is locked.' : S.outfit !== 'corporate' ? 'Corporate dress only in the exam hall.' : '', run: () => writeExam(i) }); }
      if (testDay() && inMyFaculty()) a.push({ l: 'Write the mid-semester test', h: 2, spot: 'exam', pose: 'study', hot: 1, tag: 'Counts for 30% of every course', req: () => S.test != null ? 'Already written.' : S.hour < 8.5 ? 'The test starts at 9am.' : S.hour > 13 ? 'You missed it.' : '', run: writeTest });
      a.push({ l: 'Attend lecture', h: 2, spot: 'seat', pose: 'study', tag: '+Knowledge, counts for attendance', req: lecReq, e: { know: 4, energy: -9, food: -3 }, run: attend });
      a.push({ l: 'Sit in front and ask questions', h: 2, spot: 'front', pose: 'study', tag: 'More knowledge, +Rep', req: () => lecReq() || (S.energy < 30 ? 'Too tired to be active.' : ''), e: { know: 5.5, rep: 2, charm: 1, lead: 1, energy: -13, food: -3 }, run: attend });
      a.push({ l: 'Help Ada collect assignments', h: 1, spot: 'ada', pose: 'idle', tag: '+Rep, closer to Ada', req: () => inMyFaculty() && lectureDay() ? '' : 'Only on lecture days, in your faculty.', e: { rep: 3, ada: 6, vibes: -2, lead: 3 } });
      return a;
    },
    library: () => [
      { l: 'Study alone', h: 2, spot: 'study', pose: 'study', tag: '+Knowledge', e: { know: 6, energy: -10, vibes: -4 } },
      { l: 'Group study with Zara', h: 2, spot: 'group', pose: 'study', tag: '+Knowledge, +Vibes', e: { know: 4.5, vibes: 5, zara: 6, energy: -8 } },
      { l: 'Photocopy handouts', h: 0.5, spot: 'copy', pose: 'idle', cost: 600, tag: '+Knowledge, once a day', req: () => S.copyDay === S.day ? "You already have today's handouts." : '', e: { know: 3 }, run: () => S.copyDay = S.day },
      { l: 'Tutor junior students', h: 2, earn: 3500, hus: 1, spot: 'tutor', pose: 'study', tag: 'Earn money, +Rep. Needs knowledge 45+', req: () => S.know < 45 ? 'You need knowledge 45+ to teach.' : '', e: { money: 3500, rep: 3, energy: -9, lead: 2, charm: 1 } },
      { l: 'Work on final year project', h: 3, spot: 'fyp', pose: 'study', tag: `Project ${Math.round(S.fyp)}% done`, req: () => S.level < 400 ? 'Only in final year.' : S.fyp >= 100 ? 'Project complete. Ready for defence.' : '', e: { energy: -14, vibes: -3 }, run: () => { S.fyp += 6 + S.code / 12 + S.know / 30; } }
    ],
    chapel: () => [
      { l: 'Attend chapel service', h: 2, spot: 'service', pose: 'sit', hot: svc() && !S.chapelToday, tag: 'Wednesday 10am, Sunday 8am. Missing Sunday costs discipline.', req: () => svc() ? (S.chapelToday ? 'You already attended today.' : '') : 'No service right now.', e: { spirit: 20, vibes: 4, disc: 2 }, run: () => { S.chapelToday = true; if (S.start === 'pk') S.rep += 3; } },
      { l: 'Choir practice', h: 2, spot: 'choir', pose: 'dance', tag: '+Spirit, +Rep, closer to Kemi', req: () => S.hour < 16 || S.hour > 19 ? 'Practice is from 4pm to 7pm.' : '', e: { spirit: 10, rep: 3, kemi: 7, vibes: 6, energy: -6, charm: 1.5, dance: 1 } },
      { g: 'Dance crew', l: 'Rehearse with the DU dance crew', h: 2, spot: 'choir', pose: 'dance', hot: [0, 2, 4].includes(dow()) && S.hour >= 16 && S.hour <= 19, tag: `+Dancing, +Vibes. Mon, Wed and Fri, 4pm to 7pm. You are level ${lvl(S.dance)}.`, req: () => ![0, 2, 4].includes(dow()) ? 'Rehearsals are on Monday, Wednesday and Friday.' : S.hour < 16 || S.hour > 19 ? 'Rehearsal is from 4pm to 7pm.' : S.energy < 25 ? 'Too tired to dance.' : '', e: { dance: 5, vibes: 8, rep: 1, energy: -14, hygiene: -12 } },
      { g: 'Dance crew', l: 'Perform at Saturday talent night', h: 2, spot: 'service', pose: 'dance', earn: '₦5,000+', hot: dow() === 5 && S.hour >= 18, tag: `Needs Dancing level 3. Saturdays, 6pm to 10pm. You are level ${lvl(S.dance)}.`, req: () => lvl(S.dance) < 3 ? 'You need Dancing level 3. Rehearse with the crew first.' : dow() !== 5 ? 'Talent night is on Saturday.' : S.hour < 18 || S.hour > 22 ? 'Talent night runs from 6pm to 10pm.' : S.perfWeek === wkKey() ? 'You already performed this week.' : '', e: { rep: 5, vibes: 15, charm: 2, dance: 1.5, energy: -12 }, run: () => { S.perfWeek = wkKey(); const pay = 3000 + Math.round(S.dance * 40 / 500) * 500; S.money += pay; txLog('Talent night', pay); note(`The crowd went wild. You earned ${naira(pay)}.`, 'good'); } },
      { l: 'Quiet prayer', h: 1, spot: 'pray', pose: 'sit', tag: '+Spirit. You stay calmer in exams.', e: { spirit: 13 } },
      { l: 'See the chaplain', h: 1, spot: 'chaplain', pose: 'idle', tag: '+Discipline, once a week', req: () => S.counsel === wkKey() ? 'You saw the chaplain this week.' : '', e: { disc: 6, spirit: 6, vibes: 3 }, run: () => S.counsel = wkKey() }
    ],
    caf: () => [
      { l: 'Amala and ewedu', h: 1, spot: 'table', pose: 'sit', cost: 1800, tag: '+Food', e: { food: 42, vibes: 3 } },
      { l: 'Rice and stew', h: 1, spot: 'table', pose: 'sit', cost: 1500, tag: '+Food', e: { food: 36 } },
      { l: 'Jollof and chicken', h: 1, spot: 'table', pose: 'sit', cost: 3200, tag: '+Food, +Vibes', e: { food: 52, vibes: 7 } },
      { l: 'Indomie and egg', h: 0.5, spot: 'counter', pose: 'idle', cost: 1200, tag: '+Food, quick', e: { food: 26 } },
      { g: 'Hustle', l: 'Part-time: wash plates in the kitchen', h: 3, spot: 'counter', pose: 'wash', earn: 3000, hus: 1, tag: 'Earn ₦3,000. Evenings, 5pm to 9pm. Free food after.', req: () => S.hour < 16.5 || S.hour > 20 ? 'The kitchen shift is 5pm to 9pm.' : S.energy < 25 ? 'Too tired.' : '', e: { money: 3000, food: 25, energy: -16, hygiene: -8 } },
      { l: 'Hang out with friends', h: 1.5, spot: 'friends', pose: 'sit', cost: 1000, tag: '+Vibes, +Rep', e: { vibes: 16, rep: 2, charm: 2.5 }, run: () => { S.pals[pick(PALS).id] += 5; } }
    ],
    sports: () => [
      { l: 'Play football', h: 2, spot: 'pitch', pose: 'kick', move: 7, tag: '+Vibes, +Rep. Run around the pitch with the boys.', req: () => S.hour > 19 ? 'Too dark to play.' : S.energy < 25 ? 'Too tired.' : '', e: { vibes: 20, rep: 3, tobi: 5, sport: 3.5, energy: -22, food: -8, hygiene: -25, clothes: -15 } },
      { l: 'Morning jog round the track', h: 1, spot: 'track', pose: 'run', move: 12, tag: '+Vibes, +Energy later. Before 9am.', req: () => S.hour > 9 ? 'Jogging is before 9am.' : '', e: { vibes: 11, sport: 1.5, energy: -6, hygiene: -15 } },
      { l: 'Exercise on the field', h: 1.5, spot: 'pitch', pose: 'dance', tag: '+Vibes, +Spirit', req: () => S.energy < 20 ? 'Too tired.' : '', e: { vibes: 9, spirit: 3, sport: 2, energy: -15, food: -4, hygiene: -12 } },
      watchAct('football', 'stands'),
      { l: 'Sit in the stands and catch some air', h: 1, spot: 'stands', pose: 'sit', tag: '+Vibes. Quiet time on the bleachers.', e: { vibes: 6, energy: 2 } }
    ],
    ict: () => [
      ...(isSiwes() ? [{ l: 'Work your SIWES shift', h: 5, spot: 'siwes', pose: 'study', hot: S.siwesDay !== S.day && dow() < 5, earn: 4000, tag: `Shifts done: ${S.siwes}. Graded at semester end.`, req: () => dow() > 4 ? 'No shifts on weekends.' : S.hour < 7.5 || S.hour > 11 ? 'Shifts start between 8am and 11am.' : S.siwesDay === S.day ? 'Shift done for today.' : '', e: { money: 4000, code: 4, energy: -20, food: -6 }, run: () => { S.siwes++; S.siwesDay = S.day; } }] : []),
      { l: 'Learn to code', h: 2, spot: 'code', pose: 'study', tag: `+Tech. You are level ${lvl(S.code)}.`, e: { code: 6, energy: -10, vibes: -2 } },
      { l: 'Freelance web gig', h: 3, spot: 'gig', pose: 'study', earn: '6,000+', hus: 1, tag: `Needs Tech level 3. You are level ${lvl(S.code)}.`, req: () => S.code < 30 ? 'You need Tech level 3. Learn to code first.' : '', e: { energy: -15 }, run: () => { const pay = Math.round((6000 + S.code * 130) / 500) * 500; S.money += pay; S.code += 2; note(`A client paid ${naira(pay)} for a landing page.`, 'good'); } },
      { l: 'Download movies on the Wi-Fi', h: 1.5, spot: 'movies', pose: 'study', tag: '+Vibes', e: { vibes: 12, energy: -3 } }
    ],
    admin: () => [
      { l: 'Call home from the Records phone', h: 0.5, spot: 'records', pose: 'idle', tag: 'Once a week. Results vary.', req: () => S.callWeek === wkKey() ? 'You already called this week.' : '', run: callHome },
      { l: 'Student assistant shift at the Bursary', h: 3, spot: 'bursary', pose: 'idle', earn: 4500, hus: 1, tag: 'Weekdays, 8am to 3pm. +Discipline', req: () => dow() > 4 ? 'Offices are closed on weekends.' : S.hour < 7.5 || S.hour > 14.5 ? 'Office hours are 8am to 3pm.' : '', e: { money: 4500, disc: 2, energy: -12 } },
      { l: "Write an undertaking for the Dean", h: 1, spot: 'dean', pose: 'idle', tag: '+15 Discipline, once a semester', req: () => S.disc >= 70 ? 'Your record is clean enough.' : S.dean === semKey() ? 'Already done this semester.' : '', e: { disc: 15, vibes: -6 }, run: () => S.dean = semKey() },
      { id: 'sdc', g: 'SDC', l: 'Appear before the SDC', h: 1, spot: 'dean', pose: 'idle', hot: !!S.sdc, tag: S.sdc ? `Your hearing. Due by ${DAYS[(S.sdc.due - 1) % 7]}.` : 'You have no case with the SDC.', req: () => S.sdc ? '' : 'You have no case with the Student Disciplinary Committee.', run: () => hk.later(() => hearing(false)) },
      { g: 'SDC', l: 'Community service: sweep the Senate', h: 2, spot: 'records', pose: 'wash', hot: S.svcLeft > 0, tag: S.svcLeft ? `${S.svcLeft} session${S.svcLeft > 1 ? 's' : ''} left. Due in ${Math.max(0, S.svcDue - S.day)} days.` : 'Only if the SDC gives you community service.', req: () => S.svcLeft > 0 ? '' : 'The SDC has not given you community service.', e: { energy: -12, hygiene: -8, disc: 3, lead: 0.5 }, run: () => { S.svcLeft--; note(S.svcLeft ? `Community service done. ${S.svcLeft} to go.` : 'Community service complete. Your case is closed.', 'good'); } },
      { g: 'Leadership', l: 'Volunteer with the Student Union', h: 2, spot: 'records', pose: 'idle', tag: `+Leadership, +Rep. Weekdays, 8am to 4pm. You are level ${lvl(S.lead)}.`, req: () => dow() > 4 ? 'The Student Union office is closed on weekends.' : S.hour < 7.5 || S.hour > 15.5 ? 'Office hours are 8am to 4pm.' : S.energy < 20 ? 'Too tired.' : '', e: { lead: 3.5, rep: 2, disc: 1, energy: -8 } },
      { l: 'Check your transcript', h: 0.25, spot: 'records', pose: 'idle', tag: 'Every result so far', run: () => setTimeout(() => hk.transcript(), 30) }
    ],
    clinic: () => [
      { l: 'See the nurse', h: 1, spot: 'nurse', pose: 'idle', cost: 2000, hot: S.sick, tag: S.sick ? 'You are sick. Get treated.' : 'Check-up and vitamins', e: { energy: 12 }, run: () => { if (S.sick) { S.sick = false; note('Treated. You feel better already.', 'good'); } } },
      { l: 'Rest in the sick bay', h: 3, spot: 'rest', pose: 'sleep', tag: S.sick ? 'Free. Rest may cure you.' : '+Energy', e: { energy: 34, food: -3 }, run: () => { if (S.sick && Math.random() < 0.5) { S.sick = false; note('The rest worked. You feel better.', 'good'); } } },
      { id: 'sleep', l: 'Stay the night', h: 0, spot: 'night', pose: 'sleep', tag: 'Sleep here safely', req: () => S.hour < 19 ? 'Only at night.' : '', run: () => sleep() }
    ],
    court: () => [
      { l: 'Play a basketball run', h: 2, spot: 'court', pose: 'dribble', move: 4.5, tag: '+Vibes, +Rep. Full court, five on five.', req: () => S.hour > 19.5 ? 'Too dark to play.' : S.energy < 25 ? 'Too tired.' : '', e: { vibes: 18, rep: 3, sport: 3.5, energy: -20, food: -7, hygiene: -22, clothes: -12 } },
      { l: 'Shooting practice', h: 1, spot: 'hoop', pose: 'shoot', tag: '+Vibes. Work on your jump shot.', req: () => S.energy < 15 ? 'Too tired.' : '', e: { vibes: 9, sport: 2, energy: -8, hygiene: -10 } },
      watchAct('basketball', 'bench'),
      { l: 'Sit on the bench and rest', h: 1, spot: 'bench', pose: 'sit', tag: '+Vibes, +Energy', e: { vibes: 5, energy: 3 } }
    ],
    market: () => [
      { l: 'Buy snack stock (10 packs)', h: 0.5, cost: 6000, pose: 'idle', tag: `Resell in the hostel. You have ${S.stock}.`, run: () => S.stock += 10 },
      { l: 'Buy provisions', h: 0.5, cost: 4500, pose: 'idle', tag: '+Food: noodles, milk, cereal', e: { food: 38 } },
      { l: 'Fresh cut or new hairdo', h: 1, cost: 2500, pose: 'idle', tag: '+Vibes, +Rep', e: { vibes: 12, rep: 3 } },
      { l: 'Give your clothes to the dry cleaner', h: 0.5, cost: 1500, pose: 'idle', tag: '+Clean clothes, no stress', req: () => S.clothes > 90 ? 'Your clothes are already clean.' : '', e: { clothes: 85 } },
      { g: 'Hustle', l: 'Sell data and airtime at the POS stand', h: 2, pose: 'idle', earn: '1,500+', hus: 1, tag: `Earn from commission. Pays more as your Hustle grows (level ${lvl(S.hustle)}).`, req: () => S.hour < 8 || S.hour > 20 ? 'The stand is open 8am to 8pm.' : '', e: { energy: -6 }, run: () => { const pay = 1500 + Math.round(S.hustle * 20 / 100) * 100; S.money += pay; S.hustle += 1; note(`Commission today: ${naira(pay)}.`, 'good'); } },
      { l: "Buy a phone from Femi's guy", h: 0.5, cost: 45000, pose: 'idle', tag: 'Phones are banned. Inspections happen.', req: () => S.phone ? 'You already have one hidden.' : '', run: () => { S.phone = true; note("You now have a hidden phone. Don't get caught.", 'bad'); award('phone'); } }
    ],
    campus: () => []
  };
  function reqOf(a) {
    const r = a.req ? a.req() : ''; if (r) return r;
    if (a.cost && S.money < a.cost) return 'Not enough money.';
    if (a.id !== 'sleep' && a.h && S.hour + a.h > 24.5) return 'Too late. Go and sleep.';
    return '';
  }
  function applyE(e) { if (!e) return; if (e.food > 15) S.bladder += e.food * 0.35; for (const k in e) { let v = e[k]; if (k === 'know' && v > 0) { if (S.energy < 25) v *= 0.55; if (S.sick) v *= 0.6; if (S.food < 15) v *= 0.75; } if (SKK.includes(k) && v > 0) v *= 1 - S[k] / 160; if (k in S.pals) S.pals[k] += v; else S[k] += v; } }
  const SNAP = ['know', 'energy', 'food', 'vibes', 'spirit', 'hygiene', 'clothes', 'money', 'rep', 'code', 'hustle', 'disc', 'fyp', 'dance', 'charm', 'sport', 'lead'];
  function doAct(a) {
    const before = {}; SNAP.forEach(k => before[k] = S[k]);
    if (a.id === 'sleep' || a.id === 'myroom' || a.id === 'outfit') { a.run(); return null; }
    S.money -= a.cost || 0; passTime(a.h); applyE(a.e); a.run && a.run(); tidy();
    if (a.hus) award('hustle'); if (S.pals.kemi >= 40) award('choir'); if (S.money < 1000) award('broke');
    if (a.e?.rep > 0 && S.hygiene < 20 && S.smellDay !== S.day) { S.smellDay = S.day; S.rep -= 3; S.vibes -= 4; note('People kept their distance. You need a bath. Rep −3.', 'bad'); }
    if (a.e?.know > 0 && S.loc === 'lecture' && S.clothes < 20 && S.clothDay !== S.day) { S.clothDay = S.day; S.rep -= 2; note('Your corporate shirt is dirty and rumpled. The lecturer noticed. Rep −2.', 'bad'); }
    if (S.disc <= 0) suspend(); else if (S.hour >= 24.5) dozed();
    levelUps(before);
    const d = {}; SNAP.forEach(k => { const v = S[k] - before[k]; if (Math.abs(v) >= (k === 'money' ? 1 : 0.5)) d[k] = v; });
    return d;
  }
  function levelUps(before) { for (const x of SKILLS) { const a = lvl(before[x.k]), b = lvl(S[x.k]); if (b > a) { note(`${x.n} is now level ${b}.`, 'ach'); if (b === 10) award('max'); } } }
  /* ---------- Student Disciplinary Committee ---------- */
  // Breaking rules is recorded. Enough offences (or one serious one) and the SDC invites you to a hearing at the Senate.
  function offence(t, w) {
    S.off.push({ t, w, day: S.day, sem: semKey() });
    if (S.off.length > 30) S.off.splice(0, S.off.length - 30);
    if (S.sdc) { S.sdc.why.push(t); return; }
    const open = S.off.filter(o => !o.done), weight = open.reduce((a, o) => a + o.w, 0);
    if (w >= 3 || weight >= 3 || S.disc <= 0) summon(open.map(o => o.t));
  }
  function summon(why, admin) {
    S.sdc = { due: S.day + 2, why: why.slice(-6), admin: admin || '' };
    hk.modal({ k: 'Student Disciplinary Committee', t: 'You are invited to an SDC hearing', x: `Appear before the SDC at the Senate Building within 2 days (by ${DAYS[(S.day + 1) % 7]}). The case: ${S.sdc.why.join('; ')}. If you do not show up, the committee will decide without you.` });
  }
  function hearing(absent) {
    const c = S.sdc; if (!c) return;
    const open = S.off.filter(o => !o.done); open.forEach(o => o.done = true);
    let sev = open.reduce((a, o) => a + o.w, 0) + (c.admin ? 3 : 0) + S.sdcCount * 1.5 + (S.disc <= 0 ? 2 : 0);
    const finish = (extra, how) => { sev += extra; verdict(sev, how); };
    if (absent) { finish(2, 'You did not appear, so the committee decided without you.'); return; }
    const ch = [{ l: 'Plead guilty and apologise', f: () => finish(-1, 'You admitted it and apologised. The panel noted your honesty.') }];
    ch.push({ l: `Defend yourself (Charisma ${lvl(S.charm)})`, f: () => { const ok = Math.random() < 0.2 + lvl(S.charm) * 0.07; S.charm += 1.5; finish(ok ? -2.5 : 1, ok ? 'You argued your case well. Some members were convinced.' : 'The panel did not believe your story.'); } });
    if (S.pals.ada >= 35 || S.rep >= 40) ch.push({ l: 'Bring Ada as a character witness', f: () => finish(-2, 'Ada told the panel you are a good student. It helped.') });
    hk.modal({ k: 'SDC hearing · Senate Building', t: 'The committee is ready', x: `Charges: ${c.why.join('; ')}.${S.sdcCount ? ` You have appeared before the SDC ${S.sdcCount} time${S.sdcCount > 1 ? 's' : ''} before.` : ''} How do you respond?`, ch });
  }
  function verdict(sev, how) {
    const c = S.sdc; S.sdc = null; S.sdcCount++; if (c.admin) hk.sdcDone && hk.sdcDone();
    let t, x;
    if (sev < 1.5) { t = 'Warned and discharged'; x = 'A letter of warning goes into your file. Next time will be worse.'; S.sdcCount--; }
    else if (sev < 3) { const f = 5000; if (S.money >= f) { S.money -= f; txLog('SDC fine', -f); t = `Fined ${naira(f)}`; x = 'Pay at the Bursary and stay out of trouble.'; } else { S.svcLeft = 2; S.svcDue = S.day + 7; t = 'Community service'; x = 'You could not pay the fine, so you will do 2 sessions of community service at the Senate within 7 days.'; } }
    else if (sev < 4.5) { S.svcLeft = 3; S.svcDue = S.day + 7; t = 'Community service'; x = 'Do 3 sessions of community service at the Senate Building within 7 days. Miss it and you are back before the SDC.'; }
    else if (sev < 6.5 || S.sdcCount < 3) { t = 'Suspended for two weeks'; x = 'You are sent home for two weeks, and your parents are not happy.'; S.disc = Math.max(S.disc, 45); hk.modal({ k: 'SDC verdict', t, x: how + ' ' + x, ch: [{ l: 'Go home', f: () => goHome(14) }] }); return; }
    else { t = 'Rusticated for the rest of the semester'; x = 'You have been before the SDC too many times. You lose the rest of this semester: any exam you have not written counts as zero.'; S.disc = 50; hk.modal({ k: 'SDC verdict', t, x: how + ' ' + x, ch: [{ l: 'Pack your bags', f: rusticate }] }); return; }
    S.disc = Math.max(S.disc, 30);
    note(`SDC verdict: ${t}.`, 'bad');
    hk.modal({ k: 'SDC verdict', t, x: how + ' ' + x });
  }
  function goHome(days) { for (let d = 0; d < days; d++) { const dd = S.day + d; if (!isSiwes() && !spill() && dd <= 21 && (dd - 1) % 7 <= 4) S.held += 2; } S.disc = Math.max(S.disc, 45); S.vibes -= 25; S.phone = false; S.day += days - 1; hk.sendHome(); newDay(); }
  function rusticate() { for (let i = 0; i < 4; i++) if (S.exam[i] == null) S.exam[i] = 0; if (S.test == null) S.test = 0; S.phone = false; S.vibes -= 30; S.day = Math.max(S.day, 25); hk.sendHome(); newDay(); }
  function passTime(h) {
    // needs drain about half as fast as before, so a day on campus doesn't feel like a race
    S.hour += h; S.energy -= 1.7 * h; S.food -= 2.1 * h; S.vibes -= 0.55 * h; S.spirit -= 0.18 * h;
    S.hygiene -= 1.2 * h; S.clothes -= 0.45 * h; S.bladder += 4 * h;
    if (S.bladder >= 95) { S.vibes -= 2 * h; } if (S.hygiene < 15) S.vibes -= 0.8 * h;
    const inside = ['room', 'lobby', 'clinic'].includes(S.loc);
    if (S.hour >= 22 && !inside && !S.curfewHit) { S.curfewHit = true; const p = S.start === 'big' ? 10 : 8; S.disc -= p; note(`The porter caught you outside after 10pm. Discipline −${p}.`, 'bad'); offence('Out after curfew', 1); }
    tidy();
    if (!S.sick && (S.food <= 2 || S.energy <= 2)) { S.sick = true; note('You feel sick and weak. Go to the Health Centre.', 'bad'); }
  }
  function walked(m) { S.walkAcc += m; if (S.walkAcc >= 30) { const k = Math.floor(S.walkAcc / 30); S.walkAcc -= k * 30; passTime(k * 0.1); if (S.hour >= 24.5) dozed(); if (S.disc <= 0) suspend(); return true; } return false; }
  function writeTest() { const k = S.know / 100, e = S.energy / 100; S.test = Math.round(clamp(k * 0.9 + e * 0.1 + rnd(-0.08, 0.1), 0.05, 1) * 30); note(`Test written. You think you scored about ${S.test}/30.`, S.test >= 18 ? 'good' : 'bad'); }
  function writeExam(i) {
    const c = courses()[i]; if (!S.barCalc) bar(true);
    if (S.barred.includes(i)) { S.exam[i] = 0; hk.modal({ k: 'Barred', t: `You can't write ${c.c}`, x: 'Your attendance was under 75%. The invigilator checked the list and sent you out.' }); return; }
    if (S.expo && !S.flags.caught && Math.random() < 0.3) { S.flags.caught = true; S.exam[i] = 0; S.disc -= 40; offence(`Exam malpractice in ${c.c}`, 4); hk.modal({ k: 'Exam malpractice', t: 'Caught with expo', x: `The invigilator found the leaked questions in your pocket. Your ${c.c} script is cancelled and you have been reported. Discipline −40.` }); return; }
    const x = S.know / 100 * 0.82 + S.energy / 100 * 0.1 + S.spirit / 100 * 0.06 + rnd(-0.08, 0.08) + (S.expo ? 0.12 : 0) - (S.sick ? 0.08 : 0);
    const sc = Math.round(clamp(x, 0.05, 1) * 70); S.exam[i] = sc;
    note(`Wrote ${c.c}. You feel ${sc >= 50 ? 'confident' : sc >= 35 ? 'unsure' : 'terrible'} about it.`, sc >= 50 ? 'good' : 'bad');
  }
  function bar(silent) {
    S.barCalc = true; if (isSiwes() || spill()) { S.barred = []; return; }
    const r = attRate(), n = r < 0.5 ? 4 : r < 0.75 ? 2 : 0; S.barred = [0, 1, 2, 3].sort(() => Math.random() - 0.5).slice(0, n);
    if (n && !silent) { const cs = courses(); hk.modal({ k: 'Exam list is out', t: `Barred from ${n} exam${n > 1 ? 's' : ''}`, x: `Your attendance is ${Math.round(r * 100)}%. You need 75%. You cannot write: ${S.barred.map(i => cs[i].c).join(', ')}.` }); }
  }
  function callHome() {
    S.callWeek = wkKey(); const ch = { big: 0.9, avg: 0.5, pk: 0.55, sch: 0.35, hus: 0.3 }[S.start];
    if (Math.random() < ch) { const amt = Math.round((S.start === 'big' ? rnd(25000, 60000) : rnd(4000, 15000)) / 500) * 500; S.money += amt; note(`${pick(['Mum', 'Dad', 'Your aunty'])} sent ${naira(amt)}. God bless them.`, 'good'); }
    else { S.vibes -= 4; note(pick(['Dad: "Did I not send you money last week?"', 'Mum: "Things are hard. Manage it."', 'Nobody picked up. Network wahala.']), 'bad'); }
  }
  function confiscate(why) { S.phone = false; S.disc -= 20; hk.modal({ k: 'Phone seized', t: 'Your phone is gone', x: why + ' The phone has been seized and your name is with the Dean. Discipline −20.' }); offence('Phone found on campus', 2); }
  function suspend() { if (S.sdc) return; summon([...S.off.filter(o => !o.done).map(o => o.t), 'Discipline points ran out']); }
  function dozed() { hk.modal({ k: 'Late night', t: 'You dozed off', x: ['room', 'clinic'].includes(S.loc) ? 'You fell asleep in your clothes.' : 'You fell asleep outside your room. Someone woke you and walked you back. Discipline −5.', ch: [{ l: 'Wake up', f: () => { if (!['room', 'clinic'].includes(S.loc)) { S.disc -= 5; offence('Found asleep outside the hostel', 1); } sleep(); } }] }); }
  function sleep() {
    const slept = Math.max(4, 30.5 - S.hour);
    S.energy += slept * 11.5; S.food -= slept * 1.4; S.vibes += 2; S.hygiene -= 8; S.bladder = Math.max(S.bladder, 45);
    if (lectureDay() && !S.noLec) S.held += 2;
    if (dow() === 6 && !S.chapelToday && !spill()) { S.disc -= 5; note('You skipped Sunday service. The chaplain noticed. Discipline −5.', 'bad'); }
    hk.sendHome(); newDay();
  }
  const EVENTS = [
    { w: 3, c: () => true, k: 'Morning news', t: 'NEPA took light', x: 'No power in the hostel today. Reading in your room is half as useful.', f: () => S.nepa = true },
    { w: 2, c: () => true, k: 'Morning news', t: 'No water in the hostel', x: 'The taps are dry. Bathing costs ₦300 in pure water sachets today, and you cannot wash clothes. Vibes −4.', f: () => { S.noWater = true; S.vibes -= 4; } },
    { w: 2, c: () => lectureDay(), k: 'Class gist', t: 'The lecturer is not coming', x: 'Ada posted on the class board: no lectures today. Free day, but no attendance either.', f: () => { S.noLec = true; S.vibes += 6; } },
    { w: 2, c: () => !S.loan && S.money >= 5000, k: 'Hostel request', t: 'Tobi needs ₦5,000', x: '"Abeg, my allowance has not entered. I will pay you back next week."', ch: [{ l: 'Lend him ₦5,000', f: () => { S.money -= 5000; S.pals.tobi += 10; S.loan = { amt: 5000, day: S.day + 6 }; } }, { l: '"I\'m broke too"', f: () => S.pals.tobi -= 6 }] },
    { w: 4, once: 'expo', c: () => S.day >= 15 && S.day <= 21 && !isSiwes() && !spill(), k: 'Tempting offer', t: 'A senior is selling "expo"', x: "He swears these are this semester's exam questions. ₦8,000. Nobody will know.", ch: [{ l: 'Buy it', f: () => { if (S.money < 8000) { note('You could not afford it anyway.'); return; } S.money -= 8000; S.expo = true; } }, { l: 'No thanks. I will read.', f: () => { S.spirit += 8; S.disc += 3; } }] },
    { w: 1, once: 'dinner', c: () => S.day >= 3 && S.day <= 18, k: 'Event', t: 'Departmental dinner night', x: 'Everybody is dressing up tonight. Tickets cost ₦7,000.', ch: [{ l: 'Buy a ticket', f: () => { if (S.money < 7000) { note('Not enough money for the ticket.', 'bad'); return; } S.money -= 7000; S.vibes += 30; S.rep += 8; S.food += 30; award('dinner'); } }, { l: 'Skip it', f: () => S.vibes -= 4 }] },
    { w: 1, c: () => !S.biz && S.money >= 10000, k: 'Business idea', t: 'Femi wants a partner', x: '"We buy perfumes in bulk at Dugbe market and sell in the hostels. Put ₦10,000, collect ₦20,000 in one week. Trust me."', ch: [{ l: 'Invest ₦10,000', f: () => { S.money -= 10000; S.biz = { amt: 10000, day: S.day + 7 }; } }, { l: 'Not this time', f: () => S.pals.femi -= 3 }] },
    { w: 1, c: () => !S.sick && S.energy < 45, k: 'Health', t: 'Malaria is knocking', x: 'Headache, cold, bitter mouth. Go to the Health Centre before it gets worse.', f: () => { S.sick = true; S.energy -= 10; } },
    { w: 1, c: () => true, k: 'Lucky day', t: 'Money on the floor', x: 'You found ₦500 near the cafeteria. Nobody claimed it.', f: () => S.money += 500 },
    { w: 1, c: () => S.rep >= 20, k: 'Campus gist', t: 'You went viral', x: 'Someone posted your hostel skit on the campus board. Everybody is quoting you.', f: () => { S.rep += 8; S.vibes += 10; award('viral'); } },
    { w: 1, c: () => dow() === 6 || dow() === 2, k: 'Fellowship', t: 'Free rice after service', x: 'The fellowship is sharing jollof after service today.', f: () => { S.food += 25; S.spirit += 3; } },
    { w: 5, c: () => S.phone, k: 'Hostel inspection', t: 'Surprise room inspection', x: 'Wardens are searching every room for phones and stoves. Yours is under your pillow.', ch: [{ l: 'Hide it in your shoe', f: () => { if (Math.random() < 0.55) note('They walked past your shoe. Close call.', 'good'); else confiscate('They checked the shoes.'); } }, { l: 'Hand it over', f: () => { S.phone = false; S.disc -= 10; note('Phone surrendered. Discipline −10.', 'bad'); offence('Phone found on campus', 1); } }] },
    { w: 1, c: () => true, k: 'Weather', t: 'Heavy rain this morning', x: 'Perfect sleeping weather. You stayed in bed an extra hour.', f: () => { S.energy += 8; S.hour += 1; } },
    { w: 2, once: 'dweek', c: () => S.day <= 5 && !isSiwes(), k: 'Event', t: 'Departmental week', x: 'Jersey day, sports and a quiz competition. Campus is buzzing.', f: () => { S.vibes += 12; S.rep += 3; } }
  ];
  function morningEvent() {
    if (S.day === 1 || S.day >= 22 || Math.random() < 0.45) return;
    const pool = EVENTS.filter(e => e.c() && !(e.once && S.flags[e.once + semKey()])); if (!pool.length) return;
    let r = Math.random() * pool.reduce((a, e) => a + e.w, 0), ev = pool[0]; for (const e of pool) { r -= e.w; if (r <= 0) { ev = e; break; } }
    if (ev.once) S.flags[ev.once + semKey()] = 1;
    hk.modal({ k: ev.k, t: ev.t, x: ev.x, ch: ev.ch || [{ l: 'OK', f: ev.f }] });
  }
  function newDay() {
    S.day++; S.hour = 6.5; S.lecToday = 0; S.chapelToday = false; S.curfewHit = false; S.nepa = false; S.noLec = false; S.noWater = false;
    if (S.phone) S.vibes += 5;
    if (S.sick && S.food > 25 && Math.random() < 0.3) { S.sick = false; note('You woke up feeling better.', 'good'); }
    const real = !isSiwes() && !spill();
    if (real && S.day === 13 && S.test == null) { S.test = 0; note('You missed the mid-semester test. That is a zero.', 'bad'); }
    if (real && S.day >= 23 && S.day <= 26 && S.exam[S.day - 23] == null) { const c = courses()[S.day - 23]; S.exam[S.day - 23] = 0; note(`You missed the ${c.c} exam.`, 'bad'); }
    if (dow() === 0) { S.money += allow(); txLog('Weekly allowance', allow()); note(`Weekly allowance arrived: +${naira(allow())}.`, 'good'); if (S.bank > 0) { const i = Math.round(S.bank * 0.015); if (i) { S.bank += i; txLog('Savings interest (1.5%)', i, true); } } }
    if (real && S.day === 15) { const need = Math.ceil(0.75 * (S.held + 10)) - S.att; if (need > 10) note("Ada: you can't reach 75% attendance any more. Expect to be barred.", 'bad'); else if (need > 3) note(`Ada: attend at least ${need} lectures this week to reach 75%.`, 'bad'); }
    if (S.loan && S.day >= S.loan.day) { if (Math.random() < 0.7) { S.money += S.loan.amt; S.pals.tobi += 4; note(`Tobi paid back your ${naira(S.loan.amt)}.`, 'good'); } else { S.pals.tobi -= 8; note('Tobi says he will pay "next week". You know what that means.', 'bad'); } S.loan = null; }
    if (S.biz && S.day >= S.biz.day) { if (Math.random() < 0.6) { const r = 19000 + Math.round(S.hustle * 60 / 500) * 500; S.money += r; note(`The perfume business paid off: +${naira(r)}.`, 'good'); award('hustle'); } else { S.pals.femi -= 6; note('Femi says the perfumes were fake. Your ₦10,000 is gone.', 'bad'); } S.biz = null; }
    if (S.sdc && S.day > S.sdc.due) { hk.later(() => hearing(true)); }
    if (S.svcLeft > 0 && S.day > S.svcDue) { const n = S.svcLeft; S.svcLeft = 0; offence(`Skipped ${n} community service session${n > 1 ? 's' : ''}`, 3); }
    tidy();
    if (S.day > 25) { endSemester(); return; }
    if (S.day === 22) bar(false);
    morningEvent();
    hk.changed();
  }
  function endSemester() {
    const cs = courses(); let rows = [], qp = 0, u = 0, gpa = null;
    if (!S.barCalc) bar(true);
    if (isSiwes()) { const sc = Math.round(clamp(28 + S.siwes * 4.6, 0, 96)); rows = [{ ...cs[0], test: '—', exam: '—', sc }]; }
    else rows = cs.map((c, i) => S.barred.includes(i) ? { ...c, test: S.test || 0, exam: 'Barred', sc: 0 } : { ...c, test: S.test || 0, exam: S.exam[i] ?? 0, sc: Math.min(100, (S.test || 0) + (S.exam[i] ?? 0)) });
    rows.forEach(r => { r.g = grade(r.sc); qp += GP[r.g] * r.u; u += r.u; });
    if (u) { gpa = qp / u; S.tq += qp; S.tu += u; S.hist.push({ l: S.level, s: S.sem, g: +gpa.toFixed(2), r: rows.map(r => [r.c, r.sc, r.g]) }); }
    if (gpa != null && gpa >= 4.5) award('first');
    hk.results(rows, gpa, () => nextSemester(gpa));
  }
  function nextSemester(gpa) {
    const msgs = [];
    if (S.start === 'sch' && gpa != null) { if (gpa >= 3.5) { S.money += 40000; msgs.push('Scholarship stipend renewed: +₦40,000.'); } else msgs.push('Your GPA fell under 3.50. No stipend this time.'); }
    if (S.level === 400 && S.sem >= 2) { if (S.fyp >= 100) { S.done = true; hk.graduate(); return; } S.sem = 3; msgs.push('Your final year project is not finished. Welcome to spill-over: finish it in the library.'); }
    else if (S.sem === 1) { S.sem = 2; if (S.level === 300) msgs.push('This Omega semester is SIWES. Work shifts at the ICT Centre on weekdays.'); }
    else { S.sem = 1; S.level += 100; msgs.push(`Welcome to ${S.level} level.` + (S.level === 400 ? ' Final year! Start your project in the library early.' : '')); }
    Object.assign(S, { day: 1, hour: 7, know: 8 + (S.start === 'sch' ? 10 : 0), att: 0, held: 0, lecToday: 0, test: null, exam: [], barred: [], barCalc: false, expo: false, siwes: 0, siwesDay: 0, energy: 100, food: 85, vibes: Math.max(S.vibes, 70), noLec: false, nepa: false, chapelToday: false, curfewHit: false, sick: false });
    S.money += allow(); txLog('Weekly allowance', allow()); msgs.unshift(`Break at home: you ate well and slept well. Allowance +${naira(allow())}.`);
    note(`New semester: ${S.level}L ${SEMS[S.sem]} semester.`);
    hk.sendHome(); hk.changed();
    hk.modal({ k: 'New semester', t: `${S.level}L · ${SEMS[S.sem]} semester`, x: msgs.join(' ') });
  }
  function persona() { const c = [['Campus Celebrity', S.rep], ['Campus Plug', S.hustle], ['Tech Guru', S.code], ['Chapel Prefect', S.spirit], ['Library Legend', cgNum() * 20]].sort((a, b) => b[1] - a[1]); return c[0][0]; }
  function hint() {
    if (S.hour >= 21 && !['room', 'clinic'].includes(S.loc)) return "It's late. Go back to your room.";
    if (examDay() && S.exam[S.day - 22] == null && S.hour <= 13) return `Exam today at the ${FACULTIES[fac].s} building, 9am`;
    if (testDay() && S.test == null && S.hour <= 13) return `Test today at your faculty, 9am`;
    if (isSiwes() && dow() < 5 && S.siwesDay !== S.day && S.hour <= 11) return 'SIWES shift at the ICT Centre';
    if (S.sick) return 'You are sick. Visit the Health Centre.';
    if (S.bladder >= 85) return 'You need the toilet. Go back to your room.';
    if (S.hygiene < 25) return "You're smelling. Take your bath in your room.";
    if (lectureDay() && !S.noLec && S.hour <= 14.5 && S.lecToday < 2) return S.outfit !== 'corporate' ? 'Lectures today: change into corporate wear first' : `Lectures at the ${FACULTIES[fac].s} building`;
    if (svc() && !S.chapelToday) return 'Chapel service now at the Auditorium';
    if (S.food < 20) return "You're hungry. Visit the Cafeteria.";
    if (S.energy < 20) return "You're exhausted. Rest in your room.";
    if (S.clothes < 20) return 'Your clothes are dirty. Wash them in your bathroom.';
    return '';
  }
  function target() {
    const h = hint();
    if (/Exam|Test|Lectures at/.test(h)) return { lecture: true };
    if (/ICT/.test(h)) return { id: 'ict' }; if (/Health/.test(h)) return { id: 'clinic' }; if (/Cafeteria/.test(h)) return { id: 'caf' }; if (/Auditorium/.test(h)) return { id: 'auditorium' }; if (/room|wardrobe|corporate|bath|toilet|clothes/.test(h)) return { hall: true };
    return null;
  }
  return { S, ACTS, together, summon, hearing, offence, txLog, deposit, withdraw, lectureDay, testDay, examDay, svc, reqOf, doAct, passTime, walked, sleep, phase, courses, week, dow, cg, cgNum, cls, attRate, isSiwes, spill, hint, target, persona, note, award, tidy, allow, fac };
}
