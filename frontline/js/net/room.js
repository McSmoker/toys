// The room around a match: four chairs, departments, starting, dropping out and coming back. The host's browser decides.
// Adapted from Low Tide. Seats 0 and 1 are the left team, 2 and 3 the right. A computer sits in every empty chair.
import { makeCode, hostRoom, joinRoom } from './net.js';
import { Session } from './session.js';
import { CPU_NAMES } from '../data/ai.js';
import { DEPT_IDS } from '../data/rules.js';

const PREFIX = 'openplan-v1-';
const cleanName = (n) => String(n || '').trim().slice(0, 16);

export class Room {
	constructor(h) {
		this.h = h; // change(), start(session), closed(text), say(text), chat(name, text), back()
		this.online = false; this.isHost = true; this.code = ''; this.me = 0; this.session = null;
		this.lob = { seats: [0, 1, 2, 3].map((i) => this.cpu(i)), started: false };
		this.conns = new Map(); // connection -> { seat, name }; seat -1 watches, -2 was sent away
		this.bye = () => this.net && this.net.close(); // closing the tab tells the others at once
		addEventListener('pagehide', this.bye);
	}
	cpu(i) { return { cpu: 1, name: CPU_NAMES[(i * 3 + Math.floor(Math.random() * 3)) % CPU_NAMES.length], dep: DEPT_IDS[i % 2], on: true }; }
	get link() { const q = new URLSearchParams(location.search).get('peer'); return `${location.origin}${location.pathname}?room=${this.code}${q ? '&peer=' + q : ''}`; }

	// ------------------------------------------------ host, or alone
	local(name, dep) { this.isHost = true; this.me = 0; this.lob.seats[0] = { cpu: 0, name, dep, on: true }; }
	open() {
		this.code = makeCode();
		return new Promise((ok, fail) => {
			this.net = hostRoom(PREFIX, this.code, {
				open: () => { this.online = true; ok(this.code); this.h.change(); }, join: () => {},
				message: (c, m) => this.fromClient(c, m), leave: (c) => this.left(c),
				error: (text) => { if (!this.online) fail(new Error(text)); else this.h.say(text); },
			});
		});
	}
	setDep(i, dep) { if (!DEPT_IDS.includes(dep)) return; if (!this.isHost) return this.net.send({ t: 'dep', dep }); if (this.lob.seats[i].cpu || i === this.me) { this.lob.seats[i].dep = dep; this.sync(); } }
	sit(i) { // move to a chair where a computer sits
		if (!this.isHost) return this.net.send({ t: 'sit', i });
		this.swap(this.me, i, (n) => { this.me = n; });
	}
	swap(from, to, set) {
		const S = this.lob.seats; if (this.lob.started || !S[to] || !S[to].cpu || !S[from]) return;
		[S[from], S[to]] = [S[to], S[from]]; set(to); this.sync();
	}
	kick(i) {
		if (!this.isHost || i === this.me) return;
		for (const [c, q] of this.conns) if (q.seat === i) { this.net.send(c, { t: 'deny', text: 'The host took you out of the room.' }); q.seat = -2; }
		this.lob.seats[i] = this.cpu(i); this.sync();
	}
	all(m) { for (const [c, q] of this.conns) if (q.seat >= -1) this.net.send(c, m); }
	sync() { if (this.online && this.isHost) for (const [c, q] of this.conns) if (q.seat >= -1) this.net.send(c, { t: 'lobby', lob: this.lob, me: q.seat }); this.h.change(); }
	start() {
		const set = { seed: (Math.random() * 0x7fffffff) | 0, map: 'office', players: this.lob.seats.map((p, i) => ({ name: p.name, dep: p.dep, team: i >> 1, ai: p.cpu ? 1 : 0 })) };
		this.lob.started = true;
		const S = (this.session = new Session({ set, role: this.online ? 'host' : 'solo', me: this.me }));
		if (this.online) { S.h.turn = (m) => this.all(m); S.h.ping = () => this.all({ t: 'ping' }); this.net.silent = 15000; for (const [c, q] of this.conns) if (q.seat >= -1) this.net.send(c, { t: 'start', set, me: q.seat }); }
		this.h.start(S);
	}
	pause(on) { if (!this.isHost || !this.session) return; this.session.paused = on; if (this.online) this.all({ t: 'pause', on }); this.h.say(on ? 'Paused.' : 'Back to work.'); }
	rematch() {
		if (this.session) { this.session.close(); this.session = null; }
		this.lob.started = false; if (this.net) this.net.silent = 0;
		if (this.isHost) {
			this.lob.seats = this.lob.seats.map((s, i) => (s.cpu || i === this.me || [...this.conns.values()].some((q) => q.seat === i) ? s : this.cpu(i)));
			if (this.online) this.all({ t: 'again' });
			this.sync();
		}
		this.h.back();
	}
	chat(text) { text = String(text).slice(0, 160).trim(); if (!text) return; const name = this.me >= 0 ? this.lob.seats[this.me].name : 'Visitor'; if (this.isHost) { if (this.online) this.all({ t: 'chat', name, m: text }); this.h.chat(name, text); } else this.net.send({ t: 'chat', m: text }); }

	fromClient(conn, m) {
		const L = this.lob, q = this.conns.get(conn), S = this.session, deny = (text) => this.net.send(conn, { t: 'deny', text });
		if (m.t === 'hello') {
			const name = cleanName(m.name) || 'New hire', same = L.seats.findIndex((s) => !s.cpu && s.name.toLowerCase() === name.toLowerCase());
			if (L.started && S) { // somebody coming back, or somebody who wants to watch
				const seat = same >= 0 && same !== this.me ? same : -1;
				if (seat >= 0) for (const [c, x] of this.conns) if (x.seat === seat) { x.seat = -2; this.net.send(c, { t: 'deny', text: 'You came back in another tab.' }); }
				this.conns.set(conn, { seat, name });
				this.net.send(conn, { t: 'welcome' }); this.net.send(conn, { t: 'lobby', lob: L, me: seat });
				this.net.send(conn, { t: 'start', set: S.set, me: seat, snap: S.snapshot(), paused: S.paused });
				if (seat >= 0) { S.inject(-1, { k: 'sit', p: seat, on: 0 }); L.seats[seat].on = true; this.note(name + ' is back at their desk.'); } else this.note(name + ' is watching.');
				return;
			}
			if (same >= 0) return deny('Somebody here already has that name. Pick another one.');
			// across from the host first, so that two people do not have to share a side
			const seat = [1, 2, 3, 0].find((i) => L.seats[i].cpu); if (seat === undefined) return deny('The room is full.');
			L.seats[seat] = { cpu: 0, name, dep: DEPT_IDS.includes(m.dep) ? m.dep : 'sales', on: true };
			this.conns.set(conn, { seat, name }); this.net.send(conn, { t: 'welcome' }); this.sync();
			return;
		}
		if (!q || q.seat < -1) return;
		if (m.t === 'o') { if (q.seat >= 0 && S && m.o && typeof m.o === 'object') S.inject(q.seat, m.o); }
		else if (m.t === 'c') { if (S && !S.check(m.n, m.h)) this.repair(conn, q, 'checksum at tick ' + m.n); }
		else if (m.t === 'resync') this.repair(conn, q, String(m.why));
		else if (m.t === 'dep' && !L.started && q.seat >= 0 && DEPT_IDS.includes(m.dep)) { L.seats[q.seat].dep = m.dep; this.sync(); }
		else if (m.t === 'sit' && q.seat >= 0 && Number.isInteger(m.i)) this.swap(q.seat, m.i, (n) => { q.seat = n; });
		else if (m.t === 'chat') { const text = String(m.m || '').slice(0, 160); this.all({ t: 'chat', name: q.name, m: text }); this.h.chat(q.name, text); }
	}
	repair(conn, q, why) {
		const now = performance.now(); if (q.fixed && now - q.fixed < 3000) return;
		q.fixed = now; this.session.desyncs++; console.warn('[open plan] sending the full state to', q.name, '-', why);
		this.net.send(conn, { t: 'S', snap: this.session.snapshot(), why });
	}
	note(text) { this.all({ t: 'note', m: text }); this.h.say(text); }
	left(conn) {
		const q = this.conns.get(conn); this.conns.delete(conn);
		if (!q || q.seat < 0) return;
		if (this.lob.started && this.session) { this.session.inject(-1, { k: 'sit', p: q.seat, on: 1 }); this.lob.seats[q.seat].on = false; this.note(`${q.name} dropped out. A computer covers for them until they are back.`); return; }
		this.lob.seats[q.seat] = this.cpu(q.seat); this.sync();
	}

	// ------------------------------------------------ joining
	join(code, name, dep) {
		this.isHost = false; this.code = code; this.me = -1;
		return new Promise((ok, fail) => {
			let inside = false;
			this.net = joinRoom(PREFIX, code, {
				open: () => this.net.send({ t: 'hello', name, dep }),
				message: (m) => {
					if (m.t === 'welcome') { inside = true; this.online = true; ok(); } else if (m.t === 'deny') { this.net.close(); if (inside) this.h.closed(m.text); else fail(new Error(m.text)); } else this.fromHost(m);
				},
				closed: (text) => (inside ? this.h.closed(text) : fail(new Error(text))),
			});
		});
	}
	fromHost(m) {
		const S = this.session;
		switch (m.t) {
			case 'T': if (S) S.receive(m); return;
			case 'lobby': this.lob = m.lob; this.me = m.me; this.h.change(); return;
			case 'start': {
				if (S) S.close();
				this.me = m.me; this.lob.started = true;
				const n = (this.session = new Session({ set: m.set, role: 'client', me: m.me, snap: m.snap || null })); n.paused = !!m.paused;
				n.h.send = (x) => this.net.send(x); n.h.ping = () => this.net.send({ t: 'ping' }); this.net.silent = 15000;
				this.h.start(n); return;
			}
			case 'S': if (S) { S.desyncs++; console.warn('[open plan] took the full state from the host -', m.why); S.resync(m.snap); } return;
			case 'pause': if (S) S.paused = m.on; this.h.say(m.on ? 'The host paused.' : 'Back to work.'); return;
			case 'chat': this.h.chat(m.name, m.m); return;
			case 'note': this.h.say(m.m); return;
			case 'again': this.rematch(); return;
		}
	}
	close() { removeEventListener('pagehide', this.bye); if (this.session) this.session.close(); this.session = null; if (this.net) this.net.close(); this.net = null; this.online = false; }
}
