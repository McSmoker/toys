// PeerJS wrapper, copied from one-shot-rts (js/net/net.js). The host's browser runs the game;
// players connect straight to it. Needs the global `Peer` from vendor/peerjs.min.js.
// For tests, ?peer=host:port uses another PeerJS server than the public one.

const at = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('peer');
const OPTS = at ? { host: at.split(':')[0], port: +at.split(':')[1], path: '/', secure: false } : undefined;


// Tests can add a bad line in code: ?lag=120&loss=3 (milliseconds there and back, percent lost on the fast channel).
const Q = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search), LAG = (+Q.get('lag') || 0) / 2, LOSS = (+Q.get('loss') || 0) / 100;
const later = (f) => (LAG ? setTimeout(f, LAG) : f());
// A second channel next to the one PeerJS made: unordered and never sent again. Positions go here; a late one is worthless.
function fastLine(conn, got) {
	let ch = null; try { ch = conn.peerConnection.createDataChannel('fast', { negotiated: true, id: 200, ordered: false, maxRetransmits: 0 }); ch.binaryType = 'arraybuffer'; ch.onmessage = (e) => { if (Math.random() >= LOSS) later(() => got(e.data)); }; } catch { return () => {}; }
	return (buf) => { if (ch.readyState === 'open' && ch.bufferedAmount < 60000 && Math.random() >= LOSS) later(() => { try { ch.send(buf); } catch {} }); };
}
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
const PING_MS = 4000;
// Generous: browsers slow timers in background tabs. A closed tab drops the connection anyway.
const SILENT_MS = 90000;

export function makeCode() {
	let s = '';
	for (let i = 0; i < 4; i++) s += LETTERS[Math.floor(Math.random() * LETTERS.length)];
	return s;
}

export const cleanCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);

function explain(err) {
	switch (err && err.type) {
		case 'peer-unavailable': return 'No room with that code. Check the code, or ask the host if their tab is still open.';
		case 'unavailable-id': return 'That room code is in use. Try hosting again.';
		case 'network':
		case 'server-error':
		case 'socket-error':
		case 'socket-closed': return "Can't reach the connection service. Check your internet and try again.";
		case 'browser-incompatible': return "This browser can't do peer-to-peer. Try an up-to-date Firefox, Chrome or Safari.";
		default: return (err && err.message) || 'Connection problem.';
	}
}

// Host: opens a room under prefix+code. h: open(code), join(conn), message(conn, msg), leave(conn), error(text)
export function hostRoom(prefix, code, h) {
	const peer = new Peer(prefix + code, OPTS);
	peer.on('open', () => h.open(code));
	peer.on('error', (err) => h.error(explain(err), err));
	peer.on('disconnected', () => {
		// Lost the signalling server only; open rooms keep running. Reconnect so new players can join.
		if (!peer.destroyed) setTimeout(() => peer.reconnect(), 2000);
	});
	peer.on('connection', (conn) => {
		let gone = false;
		let last = Date.now();
		const drop = () => {
			if (gone) return;
			gone = true;
			clearInterval(watch);
			h.leave(conn);
			try { conn.close(); } catch {}
		};
		const watch = setInterval(() => {
			if (Date.now() - last > (api.silent || SILENT_MS)) drop();
			else if (conn.open) conn.send({ t: 'ping' });
		}, PING_MS);
		conn.on('open', () => { conn.fast = fastLine(conn, (d) => { last = Date.now(); h.fast(conn, d); }); if (h.join) h.join(conn); });
		conn.on('data', (msg) => {
			last = Date.now();
			if (!msg || typeof msg !== 'object' || msg.t === 'ping') return;
			h.message(conn, msg);
		});
		conn.on('close', drop);
		conn.on('error', drop);
	});
	const api = {
		silent: 0, // set during a match, when a worker timer keeps both sides talking
		send(conn, msg) { later(() => { if (conn.open) conn.send(msg); }); },
		fast(conn, buf) { if (conn.fast) conn.fast(buf); },
		close() { peer.destroy(); },
	};
	return api;
}

// Player: connects to prefix+code. h: open(), message(msg), closed(text)
export function joinRoom(prefix, code, h) {
	const peer = new Peer(OPTS);
	let conn = null;
	let opened = false;
	let ended = false;
	let last = Date.now();
	let watch = null;
	const end = (text) => {
		if (ended) return;
		ended = true;
		clearInterval(watch);
		clearTimeout(timeout);
		h.closed(text);
		peer.destroy();
	};
	const timeout = setTimeout(() => {
		if (!opened) end("Couldn't reach the room. One of your networks may block peer-to-peer connections.");
	}, 20000);
	peer.on('open', () => {
		conn = peer.connect(prefix + code, { reliable: true });
		conn.on('open', () => {
			opened = true;
			conn.fast = fastLine(conn, (d) => { last = Date.now(); h.fast(d); });
			clearTimeout(timeout);
			last = Date.now();
			watch = setInterval(() => {
				if (Date.now() - last > (api.silent || SILENT_MS)) end('Lost the connection to the host.');
				else if (conn.open) conn.send({ t: 'ping' });
			}, PING_MS);
			h.open();
		});
		conn.on('data', (msg) => {
			last = Date.now();
			if (!msg || typeof msg !== 'object' || msg.t === 'ping') return;
			h.message(msg);
		});
		conn.on('close', () => end('The host left, so the pier is closed.'));
		conn.on('error', () => end('Lost the connection to the host.'));
	});
	peer.on('error', (err) => { if (!opened) end(explain(err)); });
	const api = {
		silent: 0,
		send(msg) { later(() => { if (conn && conn.open) conn.send(msg); }); },
		fast(buf) { if (conn && conn.fast) conn.fast(buf); },
		close() { ended = true; peer.destroy(); },
	};
	return api;
}
