// PeerJS wrapper, from Toyjam's shared/web/net.js (itself from Poker Night). The host's browser runs
// the room; friends connect straight to it. Needs the global `Peer` from vendor/peerjs.min.js.

const PREFIX = 'toyshelf-v1-';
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
		case 'peer-unavailable': return "No room with that code. The host may have closed it: ask them for a new link.";
		case 'network':
		case 'server-error':
		case 'socket-error':
		case 'socket-closed': return "Can't reach the connection service. Check your internet and try again.";
		case 'browser-incompatible': return "This browser can't do peer-to-peer. Try an up-to-date Firefox, Chrome or Safari.";
		default: return (err && err.message) || 'Connection problem.';
	}
}

// Host. h: open(), message(conn, msg), leave(conn), error(text, err). Errors only come before open().
export function hostRoom(code, h) {
	const peer = new Peer(PREFIX + code);
	let opened = false;
	peer.on('open', () => {
		if (opened) return; // back on the signalling server
		opened = true;
		h.open();
	});
	peer.on('error', (err) => {
		if (opened) console.warn(err);
		else h.error(explain(err), err);
	});
	// Losing the signalling server leaves the room running, but nobody new could join: keep trying.
	const again = setInterval(() => {
		if (opened && peer.disconnected && !peer.destroyed) peer.reconnect();
	}, 5000);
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
			if (Date.now() - last > SILENT_MS) drop();
			else if (conn.open) conn.send({ t: 'ping' });
		}, PING_MS);
		conn.on('data', (msg) => {
			last = Date.now();
			if (gone || !msg || typeof msg !== 'object' || msg.t === 'ping') return;
			h.message(conn, msg);
		});
		conn.on('close', drop);
		conn.on('error', drop);
	});
	return {
		send(conn, msg) { if (conn.open) conn.send(msg); },
		close() { clearInterval(again); peer.destroy(); },
	};
}

// Friend. h: open(), message(msg), closed(text)
export function joinRoom(code, h) {
	const peer = new Peer();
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
		if (conn) return;
		conn = peer.connect(PREFIX + code, { reliable: true });
		conn.on('open', () => {
			opened = true;
			clearTimeout(timeout);
			last = Date.now();
			watch = setInterval(() => {
				if (Date.now() - last > SILENT_MS) end('Lost the connection to the host.');
				else if (conn.open) conn.send({ t: 'ping' });
			}, PING_MS);
			h.open();
		});
		conn.on('data', (msg) => {
			last = Date.now();
			if (ended || !msg || typeof msg !== 'object' || msg.t === 'ping') return;
			h.message(msg);
		});
		conn.on('close', () => end('The host left, so the night is over. If they start again, they will send a new link.'));
		conn.on('error', () => end('Lost the connection to the host.'));
	});
	peer.on('error', (err) => { if (!opened) end(explain(err)); });
	return {
		send(msg) { if (conn && conn.open) conn.send(msg); },
		close() { ended = true; clearInterval(watch); clearTimeout(timeout); peer.destroy(); },
	};
}
