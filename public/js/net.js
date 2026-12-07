// Talks to the DU Life server. When no server answers (for example inside a preview), the game runs offline.
const TKEY = 'dulife_token';
const BASE = (typeof window !== 'undefined' && window.DU_API) || '';
export function createNet() {
  let token = null, ws = null, online = false, handlers = {}, retry = 0, wantOpen = false, queue = [];
  try { token = localStorage.getItem(TKEY); } catch { }
  const N = {
    get online() { return online; },
    get token() { return token; },
    get connected() { return ws && ws.readyState === 1; },
    on(t, f) { (handlers[t] = handlers[t] || []).push(f); },
    emit(t, m) { (handlers[t] || []).forEach(f => f(m)); },
    async probe(onSlow) {
      if (!/^https?:$/.test(location.protocol) && !BASE) return (online = false);
      // A free Render server sleeps when nobody is playing and takes up to a minute to wake, so wait longer when the server is elsewhere.
      const slow = onSlow ? setTimeout(onSlow, 3000) : 0;
      try {
        const c = new AbortController(); const tm = setTimeout(() => c.abort(), BASE ? 90000 : 2500);
        const r = await fetch(BASE + 'api/health', { signal: c.signal, cache: 'no-store' }); clearTimeout(tm); clearTimeout(slow);
        const j = await r.json(); online = !!j.ok;
      } catch { online = false; }
      clearTimeout(slow);
      return online;
    },
    setToken(t) { token = t; try { t ? localStorage.setItem(TKEY, t) : localStorage.removeItem(TKEY); } catch { } },
    async api(path, body, method) {
      const r = await fetch(BASE + 'api/' + path, { method: method || (body ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined, keepalive: method === 'PUT' });
      const j = await r.json().catch(() => ({}));
      if (r.status === 401) { N.setToken(null); }
      if (!r.ok) throw new Error(j.error || 'Network problem. Try again.');
      return j;
    },
    connect() {
      wantOpen = true; if (!online || !token) return;
      const u = new URL('ws', BASE || location.href); u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:'; u.searchParams.set('t', token);
      ws = new WebSocket(u);
      ws.onopen = () => { retry = 0; N.emit('open'); queue.splice(0).forEach(m => ws.send(m)); };
      ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } N.emit(m.t, m); };
      ws.onclose = e => { N.emit('close', e); if (e.code === 4001 || e.code === 4002) { wantOpen = false; N.emit('kicked', e.code); return; } if (wantOpen) setTimeout(() => N.connect(), Math.min(15000, 1000 * 2 ** retry++)); };
    },
    send(m) { const s = JSON.stringify(m); if (ws && ws.readyState === 1) ws.send(s); else if (m.t === 'join') queue = [s]; },
    close() { wantOpen = false; ws?.close(); }
  };
  return N;
}
