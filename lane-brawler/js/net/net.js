// Copied from ../one-shot-brawler. PeerJS wrapper, from toyjam's shared/web/net.js, plus a second channel for inputs that never waits and never resends.
// Needs the global `Peer` from vendor/peerjs.min.js. ?peer=PORT uses a signalling server on this machine (tests).

const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ', PING_MS = 3000, SILENT_MS = 20000;
export function loadPeer() { if (window.Peer) return Promise.resolve(); return new Promise((ok, fail) => { const s = document.createElement('script'); s.src = new URL('../../vendor/peerjs.min.js', import.meta.url).href; s.onload = ok; s.onerror = () => fail(new Error('Could not load the connection code.')); document.head.append(s); }); }
const port = Number(new URLSearchParams(location.search).get('peer')), OPTS = port ? { host: location.hostname, port, path: '/', secure: false, config: { iceServers: [] } } : {};
// A worker keeps ticking when the tab is in the background, where the page's own timers slow to a crawl.
export function ticker(ms, f) { try { const w = new Worker(URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`], { type: 'text/javascript' }))); w.onmessage = f; return () => w.terminate(); } catch { const i = setInterval(f, ms); return () => clearInterval(i); } }
export const makeCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
export const cleanCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
function explain(err) {
	switch (err && err.type) {
		case 'peer-unavailable': return 'No room with that code. Check the code, or ask the host if their tab is still open.';
		case 'unavailable-id': return 'That room code is in use. Try hosting again.';
		case 'network': case 'server-error': case 'socket-error': case 'socket-closed': return "Can't reach the connection service, so friends can't join yet. You can still play on this computer.";
		case 'browser-incompatible': return "This browser can't do peer-to-peer. Try an up-to-date Firefox, Chrome or Safari.";
		default: return (err && err.message) || 'Connection problem.';
	}
}
// Pretend lag, for ?debug: extra ms each way, and a share of input packets thrown away.
export const fake = { ms: 0, jitter: 0, loss: 0 };
const later = (f) => { if (!fake.ms && !fake.jitter) f(); else setTimeout(f, fake.ms + Math.random() * fake.jitter); };
function fast(conn, got) { // both sides open the same numbered channel, so nothing has to be agreed first
	let ch = null; try { ch = conn.peerConnection.createDataChannel('fast', { negotiated: true, id: 101, ordered: false, maxRetransmits: 0 }); ch.binaryType = 'arraybuffer'; ch.onmessage = (e) => later(() => got(new Uint8Array(e.data))); } catch { /* the ordinary channel will do */ }
	return (b) => { if (Math.random() < fake.loss) return; later(() => { try { if (ch && ch.readyState === 'open') { if (ch.bufferedAmount < 60000) ch.send(b); } else if (conn.open) conn.send({ t: 'fast', d: b }); } catch { /* it is closing */ } }); };
}
const bytes = (d) => (d instanceof Uint8Array ? d : new Uint8Array(d.buffer || d));

// Host. h: open(), join(id), message(id, msg), fast(id, bytes), leave(id), error(text, type)
export function hostRoom(prefix, code, h) {
	const peer = new Peer(prefix + code, OPTS), conns = new Map(); let next = 1;
	peer.on('open', () => h.open()); peer.on('error', (err) => h.error(explain(err), err && err.type)); peer.on('disconnected', () => { if (!peer.destroyed) setTimeout(() => { if (!peer.destroyed) peer.reconnect(); }, 2000); });
	peer.on('connection', (conn) => {
		const id = next++; let gone = false, last = Date.now(), stop = null; const drop = () => { if (gone) return; gone = true; stop?.(); conns.delete(id); h.leave(id); try { conn.close(); } catch { /* already closed */ } };
		conn.on('open', () => { const c = { conn, fast: fast(conn, (b) => { last = Date.now(); if (!gone) h.fast(id, b); }), drop }; conns.set(id, c); stop = ticker(PING_MS, () => { if (Date.now() - last > SILENT_MS) drop(); else if (conn.open) conn.send({ t: 'ping' }); }); h.join(id); conn.peerConnection?.addEventListener('connectionstatechange', () => { if (conn.peerConnection?.connectionState === 'failed') drop(); }); });
		conn.on('data', (m) => { last = Date.now(); if (gone || !m || typeof m !== 'object' || m.t === 'ping') return; if (m.t === 'fast') return h.fast(id, bytes(m.d)); later(() => !gone && h.message(id, m)); }); conn.on('close', drop); conn.on('error', drop);
	});
	const send = (id, m) => { const c = conns.get(id); if (c && c.conn.open) later(() => c.conn.open && c.conn.send(m)); };
	return { send, fast(id, b) { conns.get(id)?.fast(b); }, kick(id) { conns.get(id)?.drop(); }, close() { for (const c of [...conns.values()]) c.drop(); peer.destroy(); } };
}
// Friend. h: open(), message(msg), fast(bytes), closed(text)
export function joinRoom(prefix, code, h) {
	const peer = new Peer(OPTS); let conn = null, up = null, opened = false, ended = false, last = Date.now(), stop = null;
	const end = (text) => { if (ended) return; ended = true; stop?.(); clearTimeout(timeout); h.closed(text); peer.destroy(); };
	const timeout = setTimeout(() => { if (!opened) end("Couldn't reach the room. One of your networks may block peer-to-peer connections."); }, 20000);
	peer.on('open', () => {
		if (conn) return; conn = peer.connect(prefix + code, { reliable: true });
		conn.on('open', () => { opened = true; clearTimeout(timeout); last = Date.now(); up = fast(conn, (b) => { last = Date.now(); if (!ended) h.fast(b); }); stop = ticker(PING_MS, () => { if (Date.now() - last > SILENT_MS) end('Lost the connection to the host.'); else if (conn.open) conn.send({ t: 'ping' }); }); h.open(); });
		conn.on('data', (m) => { last = Date.now(); if (!m || typeof m !== 'object' || m.t === 'ping') return; if (m.t === 'fast') return h.fast(bytes(m.d)); later(() => !ended && h.message(m)); }); conn.on('close', () => end('The host left.')); conn.on('error', () => end('Lost the connection to the host.'));
	});
	peer.on('error', (err) => { if (!opened) end(explain(err)); });
	return { send(m) { if (conn && conn.open) later(() => conn.open && conn.send(m)); }, fast(b) { up?.(b); }, close() { ended = true; stop?.(); clearTimeout(timeout); peer.destroy(); } };
}
