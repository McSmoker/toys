// The room: host or join by link, over PeerJS. Godot's side is net.gd.
// Grew out of toyjam's net.js and lobby.js. Two channels per friend:
//   PeerJS's own, reliable: events.  'fast', unordered and never resent: positions and input.
(() => {
	const PREFIX = 'haul-coop-';
	const MAX = 3;
	const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
	const PING_MS = 4000;
	const SILENT_MS = 90000; // browsers slow timers in background tabs; a closed tab drops at once anyway

	let say = () => {};
	let godot = () => {};
	const room = { isHost: false, me: 0, seats: [], started: false };
	const conns = []; // seat -> { conn, fast }; a guest only has seat 0, the host

	const clean = (s) => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
	const toText = (buffer) => {
		const bytes = new Uint8Array(buffer);
		let s = '';
		for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
		return btoa(s);
	};
	const toBytes = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

	function explain(err) {
		switch (err && err.type) {
			case 'peer-unavailable': return 'No room with that code. Is the host\'s tab still open?';
			case 'unavailable-id': return 'That room code is in use. Try again.';
			case 'network': case 'server-error': case 'socket-error': case 'socket-closed':
				return "Can't reach the connection service. Check your internet and try again.";
			case 'browser-incompatible': return "This browser can't do peer-to-peer. Try Firefox or Chrome.";
			default: return (err && err.message) || 'Connection problem.';
		}
	}

	// Both ends make this channel themselves with the same id, so it needs no handshake.
	function openFast(conn, seat) {
		const fast = conn.peerConnection.createDataChannel('fast', { negotiated: true, id: 200, ordered: false, maxRetransmits: 0 });
		fast.binaryType = 'arraybuffer';
		fast.onmessage = (e) => { if (room.started) godot('fast', toText(e.data), seat()); };
		return fast;
	}

	function watch(conn, gone) {
		let last = Date.now();
		let over = false;
		const end = () => {
			if (over) return;
			over = true;
			clearInterval(timer);
			gone();
			try { conn.close(); } catch {}
		};
		const timer = setInterval(() => {
			if (Date.now() - last > SILENT_MS) end();
			else if (conn.open) conn.send({ t: 'ping' });
		}, PING_MS);
		conn.on('data', () => { last = Date.now(); });
		conn.on('close', end);
		conn.on('error', end);
	}

	const sendTo = (seat, m) => { const c = conns[seat]; if (c && c.conn.open) c.conn.send(m); };

	function setSeats(seats) {
		room.seats = seats;
		drawSeats();
		if (room.started) godot('seats', JSON.stringify(seats), 0);
	}

	function publicSeats() { return room.seats.map((s) => ({ name: s.name, connected: s.connected })); }

	function shareSeats() {
		setSeats(room.seats);
		conns.forEach((c, seat) => c && sendTo(seat, { t: 'seats', seats: publicSeats() }));
	}

	function start() {
		if (room.started) return;
		room.started = true;
		root.remove();
		document.getElementById('canvas').focus();
		godot('start', JSON.stringify({ isHost: room.isHost, me: room.me, seats: publicSeats() }), 0);
	}

	function host(name, code) {
		room.isHost = true;
		const peer = new Peer(PREFIX + code);
		peer.on('error', (err) => { say(explain(err)); if (!room.seats.length) buttons(true); });
		peer.on('disconnected', () => { if (!peer.destroyed) setTimeout(() => peer.reconnect(), 2000); });
		peer.on('open', () => {
			if (room.seats.length) return; // only reconnected to the matchmaking server
			room.seats = [{ name, connected: true }];
			const link = location.origin + location.pathname + '?room=' + code;
			const copy = make('button', 'Copy join link', () => navigator.clipboard.writeText(link).then(
				() => say('Copied. Paste it in the call chat.'), () => say(link)));
			card.replaceChildren(make('h1', 'haul'), make('div', 'Room code'), make('div', code, null, 'code'), copy, seatsBox,
				make('button', 'Start', () => {
					start();
					conns.forEach((c, seat) => c && sendTo(seat, { t: 'start' }));
				}),
				make('small', 'Up to 3 players. Friends can also join after you start. Keep this tab in front: the game runs in it, and stops for everyone when you switch away.'), msg);
			drawSeats();
		});
		peer.on('connection', (conn) => {
			let seat = -1;
			let fast = null;
			conn.on('open', () => { fast = openFast(conn, () => seat); });
			conn.on('data', (m) => {
				if (!m || typeof m !== 'object') return;
				if (m.t === 'join' && seat < 0) {
					const key = String(m.key);
					seat = room.seats.findIndex((s) => s.key === key); // the same tab, reloaded
					if (seat < 0 && room.seats.length < MAX) seat = room.seats.length;
					if (seat < 0) seat = room.seats.findIndex((s) => !s.connected);
					if (seat < 0) return conn.send({ t: 'deny', text: 'The room is full.' });
					room.seats[seat] = { name: String(m.name || '').trim().slice(0, 16) || 'Friend', key, connected: true };
					conns[seat] = { conn, fast };
					conn.send({ t: 'welcome', seat });
					shareSeats();
					if (room.started) conn.send({ t: 'start' });
				} else if (m.t === 'msg' && seat > 0 && room.started) godot('msg', String(m.d), seat);
			});
			watch(conn, () => {
				if (seat < 0 || !conns[seat] || conns[seat].conn !== conn) return; // already back in this seat
				conns[seat] = null;
				room.seats[seat].connected = false;
				shareSeats();
			});
		});
	}

	function join(name, code) {
		say('Joining…');
		const peer = new Peer();
		let opened = false;
		const fail = (text) => {
			clearTimeout(timer);
			if (room.started) godot('closed', text, 0);
			else { say(text); buttons(true); }
			peer.destroy();
		};
		const timer = setTimeout(() => {
			if (!opened) fail("Couldn't reach the room. One of your networks may block peer-to-peer connections.");
		}, 20000);
		peer.on('error', (err) => { if (!opened) fail(explain(err)); });
		peer.on('open', () => {
			const conn = peer.connect(PREFIX + code, { reliable: true });
			conn.on('open', () => {
				opened = true;
				clearTimeout(timer);
				conns[0] = { conn, fast: openFast(conn, () => 0) };
				let key = sessionStorage.getItem('haul-key');
				if (!key) sessionStorage.setItem('haul-key', key = Math.random().toString(36).slice(2));
				conn.send({ t: 'join', name, key });
			});
			conn.on('data', (m) => {
				if (!m || typeof m !== 'object') return;
				if (m.t === 'welcome') {
					room.me = m.seat;
					card.replaceChildren(make('h1', 'haul'), make('div', 'You\'re in. Waiting for the host to start…'), seatsBox, msg);
					say('');
				} else if (m.t === 'deny') fail(m.text);
				else if (m.t === 'seats') setSeats(m.seats);
				else if (m.t === 'start') start();
				else if (m.t === 'msg' && room.started) godot('msg', m.d, 0);
			});
			watch(conn, () => fail('The host left.'));
		});
	}

	// --- the card on screen before the game starts ---

	const make = (tag, text, click, name) => {
		const e = document.createElement(tag);
		e.textContent = text || '';
		if (click) e.onclick = click;
		if (name) e.className = name;
		return e;
	};
	const root = make('div', '', null, 'haul-lobby');
	const card = make('div', '', null, 'card');
	const msg = make('div', '', null, 'msg');
	const seatsBox = make('div', '', null, 'seats');
	const drawSeats = () => seatsBox.replaceChildren(...room.seats.map((s, i) =>
		make('div', (s.connected ? '' : '(gone) ') + s.name + (i === room.me ? ' (you)' : ''))));
	let buttons = () => {};
	say = (text) => { msg.textContent = text; };

	function showLobby() {
		const css = make('style', `
.haul-lobby{position:fixed;inset:0;z-index:10;display:grid;place-items:center;background:#1d1a18;color:#e8e0d2;font:16px/1.5 system-ui,sans-serif}
.haul-lobby .card{background:#2b2622;border-radius:10px;padding:24px;width:min(400px,90vw)}
.haul-lobby h1{margin:0 0 12px;color:#e0563b}
.haul-lobby input,.haul-lobby button{font:inherit;border:0;border-radius:6px;padding:8px 12px;margin:4px 6px 8px 0}
.haul-lobby input{display:block;width:100%;box-sizing:border-box}
.haul-lobby button{background:#e0563b;color:#fff;font-weight:600;cursor:pointer}
.haul-lobby button:disabled{opacity:.4}
.haul-lobby .code{font:700 34px monospace;letter-spacing:6px}
.haul-lobby .seats{margin:8px 0}
.haul-lobby small{display:block;opacity:.75}
.haul-lobby .msg{color:#ffb38a;min-height:1.5em;overflow-wrap:anywhere}`);
		const name = make('input');
		name.placeholder = 'Your name';
		name.maxLength = 16;
		name.value = localStorage.getItem('haul-name') || '';
		const code = make('input');
		code.placeholder = 'Room code (to join)';
		code.value = clean(new URLSearchParams(location.search).get('room'));
		code.oninput = () => { code.value = clean(code.value); };
		const go = (what) => () => {
			const who = name.value.trim() || 'Friend';
			localStorage.setItem('haul-name', name.value.trim());
			buttons(false);
			what(who);
		};
		const hostBtn = make('button', 'Host a room', go((who) => {
			let s = '';
			for (let i = 0; i < 4; i++) s += LETTERS[Math.floor(Math.random() * LETTERS.length)];
			host(who, s);
		}));
		const joinBtn = make('button', 'Join', () => {
			if (code.value.length !== 4) return say('Type the 4-letter room code, or open the join link.');
			go((who) => join(who, code.value))();
		});
		buttons = (on) => { hostBtn.disabled = joinBtn.disabled = !on; };
		card.replaceChildren(make('h1', 'haul'), name, code, ...(code.value ? [joinBtn, hostBtn] : [hostBtn, joinBtn]), msg);
		name.onkeydown = code.onkeydown = (e) => { if (e.key === 'Enter') (code.value ? joinBtn : hostBtn).click(); };
		root.append(card);
		document.body.append(css, root);
		// Godot listens on the whole window; typing a name is not for the game.
		for (const ev of ['keydown', 'keyup', 'keypress']) root.addEventListener(ev, (e) => e.stopPropagation());
		name.focus();
	}

	window.haul = {
		open(callback) { godot = (what, text, seat) => callback(what, text, seat); showLobby(); },
		tell(text, seat) { sendTo(seat, { t: 'msg', d: text }); },
		fast(text, seat) {
			const c = conns[seat];
			// Nothing piles up: when the connection can't keep up, skip this one.
			if (c && c.fast && c.fast.readyState === 'open' && c.fast.bufferedAmount < 16000) c.fast.send(toBytes(text));
		},
	};
})();
