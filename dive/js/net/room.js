// The room around a night: seats, joining by link, dropping out and coming back. The host's browser decides.
// After one-shot-fishing (js/net/room.js): a 4-letter code, a join link, seats kept by name.
import { makeCode, hostRoom, joinRoom } from './net.js';
import { Host } from './host.js';
import { CPU_NAMES } from '../data/text.js';
import { nextDay } from '../sim/run.js';

const PREFIX = 'iseveryoneon-v1-';
function loadPeer() {
	if (window.Peer) return Promise.resolve();
	return new Promise((ok, fail) => { const s = document.createElement('script'); s.src = new URL('../../vendor/peerjs.min.js', import.meta.url).href; s.onload = ok; s.onerror = () => fail(new Error('Could not load the connection library.')); document.head.append(s); });
}
const cleanName = (n) => String(n || '').replace(/[<>&"]/g, '').trim().slice(0, 14);
const shorts = (x) => (x instanceof Int16Array ? x : x instanceof ArrayBuffer ? new Int16Array(x) : ArrayBuffer.isView(x) ? new Int16Array(x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength)) : Int16Array.from(x || []));

export class Room {
	// h: change(), start(seats, me), data({v, ev}), note(text), closed(text), again()
	constructor(h) {
		this.h = h; this.online = false; this.isHost = true; this.code = ''; this.me = 0; this.seats = [null, null, null, null]; this.started = false; this.host = null; this.skip = ''; this.conns = new Map(); // conn -> { seat, name }
		this.bye = () => this.net && this.net.close(); addEventListener('pagehide', this.bye); // closing the tab tells the others at once
	}
	get link() { const p = new URLSearchParams(location.search).get('peer'); return location.origin + location.pathname + '?room=' + this.code + (p ? '&peer=' + p : ''); }
	local(name) { this.isHost = true; this.me = 0; this.seats = [{ name: cleanName(name) || 'Skipper' }, null, null, null]; }
	async open() {
		await loadPeer(); this.code = makeCode();
		return new Promise((ok, fail) => { this.net = hostRoom(PREFIX, this.code, { open: () => { this.online = true; ok(this.code); this.h.change(); }, join: () => {}, message: (c, m) => this.fromClient(c, m), leave: (c) => this.left(c), error: (text) => { if (!this.online) fail(new Error(text)); else this.h.note(text); } }); });
	}
	names() { return this.seats.map((s) => (s ? { name: s.name, bot: !!s.bot, away: !!s.away } : null)); }
	all(m) { for (const [c, q] of this.conns) if (q.seat >= 0) this.net.send(c, m); }
	sync() { if (this.online) this.all({ t: 'seats', seats: this.names() }); this.h.change(); }
	tomorrow() { const n = this.host.night; this.start((n.seed + 7919) & 0x7fffffff, nextDay(n.run)); } // same people, same money, whoever is away keeps their seat
	hurry() { if (this.isHost && this.host) this.seats.forEach((s, i) => this.host.act(i, { a: 'ready', on: true })); } // not waiting for the last one in the shop
	start(seed = (Math.random() * 0x7fffffff) | 0, run = null) {
		const used = new Set(this.seats.filter(Boolean).map((s) => s.name)), free = CPU_NAMES.filter((n) => !used.has(n)).sort(() => Math.random() - 0.5);
		if (!run) this.seats = this.seats.map((s) => (s && !s.bot && !s.away ? s : { name: free.pop(), bot: true })); this.started = true; if (this.host) this.host.close();
		this.host = new Host({ seed, seats: this.seats, skip: this.skip, run, next: () => this.tomorrow(), send: (i, m) => this.deliver(i, m) }); if (this.net) this.net.silent = 15000;
		for (const [c, q] of this.conns) if (q.seat >= 0) this.net.send(c, { t: 'start', seats: this.names(), me: q.seat });
		this.h.start(this.names(), this.me);
	}
	deliver(i, m) { if (i === this.me) return this.h.data(m); for (const [c, q] of this.conns) if (q.seat === i) this.net.send(c, { t: 'n', v: m.v, ev: m.ev }); }
	act(a) { if (this.isHost) { if (this.host) this.host.act(this.me, a); } else if (this.net) this.net.send({ t: 'a', a }); }
	again() { // back to the jetty, same people
		if (!this.isHost) return; if (this.host) this.host.close(); this.host = null; this.started = false; if (this.net) this.net.silent = 0; this.seats = this.seats.map((s) => (s && !s.bot && !s.away ? s : null)); if (this.online) this.all({ t: 'again', seats: this.names() }); this.h.again();
	}
	fromClient(conn, m) {
		const q = this.conns.get(conn);
		if (m.t === 'hello') {
			if (q) return; const name = cleanName(m.name) || 'Guest', deny = (text) => this.net.send(conn, { t: 'deny', text });
			let i = this.seats.findIndex((s) => s && !s.bot && s.name.toLowerCase() === name.toLowerCase());
			if (i >= 0 && !this.seats[i].away) { // same name, still here: a second tab of the same browser may take over, someone else may not
				const old = [...this.conns].find(([, x]) => x.seat === i); if (!old || !m.key || old[1].key !== m.key) return deny('Someone here already has that name. Pick another one.'); this.conns.delete(old[0]); this.net.send(old[0], { t: 'deny', text: 'You came back in another tab.' });
			} else if (i >= 0 && this.seats[i].key && this.seats[i].key !== m.key) return deny('That seat is kept for somebody with the same name. Pick another one.');
			if (i < 0) { i = this.seats.findIndex((s) => !s); if (i < 0 && this.started) i = this.seats.findIndex((s) => s.bot); if (i < 0) return deny('The boat is full. It holds four.'); }
			const late = this.started; this.seats[i] = { name, key: m.key }; this.conns.set(conn, { seat: i, name, key: m.key }); this.net.send(conn, { t: 'welcome', seat: i, code: this.code });
			if (late) { this.host.sit(i, true); this.host.night.divers[i].name = name; this.net.send(conn, { t: 'start', seats: this.names(), me: i }); this.note(name + ' is back in the suit.'); } this.sync(); return;
		}
		if (q && m.t === 'a' && this.host) this.host.act(q.seat, m.a);
	}
	note(text) { this.all({ t: 'note', m: text }); this.h.note(text); }
	left(conn) {
		const q = this.conns.get(conn); this.conns.delete(conn); if (!q || q.seat < 0) return;
		if (this.started) { this.seats[q.seat].away = true; if (this.host) this.host.sit(q.seat, false); this.note(q.name + ' dropped out. A computer swims for them until they are back.'); } else this.seats[q.seat] = null; this.sync();
	}
	async join(code, name, key) {
		await loadPeer(); this.isHost = false; this.code = code; this.online = true; this.me = -1;
		return new Promise((ok, fail) => {
			let inside = false; this.net = joinRoom(PREFIX, code, {
				open: () => this.net.send({ t: 'hello', name, key }),
				message: (m) => { if (m.t === 'welcome') { inside = true; this.me = m.seat; ok(); } else if (m.t === 'deny') { this.net.close(); if (!inside) fail(new Error(m.text)); else this.h.closed(m.text); } else this.fromHost(m); },
				closed: (text) => { if (!inside) return fail(new Error(text)); this.h.closed(this.started ? 'The host left, or your connection dropped, so the day is over for you. If the host is still there, join again with the same name and your diver is yours.' : text); },
			});
		});
	}
	fromHost(m) {
		switch (m.t) {
			case 'n': m.v.fish = shorts(m.v.fish); this.h.data(m); return;
			case 'seats': this.seats = m.seats; this.h.change(); return;
			case 'start': this.seats = m.seats; this.me = m.me; this.started = true; this.net.silent = 15000; this.h.start(m.seats, m.me); return;
			case 'again': this.seats = m.seats; this.started = false; this.net.silent = 0; this.h.again(); return;
			case 'note': this.h.note(m.m); return;
		}
	}
	close() { removeEventListener('pagehide', this.bye); if (this.host) this.host.close(); if (this.net) this.net.close(); this.host = this.net = null; }
}
