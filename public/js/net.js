export const CLIENT_VER = 81; // must be at least the server's MIN_CLIENT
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
        const j = await r.json(); online = !!j.ok; N.serverNow = j.now; N.serverAt = Date.now();
      } catch { online = false; }
      clearTimeout(slow);
      return online;
    },
    setToken(t) { token = t; try { t ? localStorage.setItem(TKEY, t) : localStorage.removeItem(TKEY); } catch { } },
    async api(path, body, method) {
      const data = body ? JSON.stringify(body) : undefined;
      let r;
      // keepalive lets a save finish while the tab closes, but browsers refuse keepalive bodies over 64 KB.
      try { r = await fetch(BASE + 'api/' + path, { method: method || (body ? 'POST' : 'GET'), headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: data, keepalive: method === 'PUT' && (data?.length || 0) < 60000 }); }
      catch { const e = new Error('Cannot reach the DU server. Check your internet and try again.'); e.status = 0; throw e; }
      const j = await r.json().catch(() => ({}));
      if (r.status === 401) { N.setToken(null); N.emit('authLost', 401); }
      if (r.status === 403 && /banned/i.test(j.error || '')) N.emit('authLost', 403);
      if (!r.ok) { const e = new Error(j.error || (r.status >= 500 ? 'The server had a problem. Try again in a moment.' : 'Something went wrong. Try again.')); e.status = r.status; throw e; }
      return j;
    },
    connect() {
      wantOpen = true; if (!online || !token) return;
      const u = new URL('ws', BASE || location.href); u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:'; u.searchParams.set('t', token); u.searchParams.set('v', CLIENT_VER);
      ws = new WebSocket(u);
      ws.onopen = () => { retry = 0; N.emit('open'); queue.splice(0).forEach(m => ws.send(m)); };
      ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } N.emit(m.t, m); };
      ws.onclose = e => { N.emit('close', e); if (e.code >= 4001 && e.code <= 4005) { wantOpen = false; N.emit('kicked', e.code); return; } if (wantOpen) setTimeout(() => N.connect(), Math.min(15000, 1000 * 2 ** retry++)); };
    },
    // Returns false when the message could not be sent (not connected). A scene join is kept and sent on reconnect.
    send(m) { const s = JSON.stringify(m); if (ws && ws.readyState === 1) { ws.send(s); return true; } if (m.t === 'join') queue = [s]; return false; },
    close() { wantOpen = false; ws?.close(); }
  };
  return N;
}
