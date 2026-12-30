// The table: seats, days, nights, dropping out and coming back. The host's browser keeps the time and passes things on.
// Coins stay secret like this: locking in sends only a sealed hash. When every seat is sealed, the host shows all seals to
// everybody ("open"), and only then does a browser send its split. The night is then worked out by every browser itself.
// No drawing here: Node tests run this file with a pretend network.
import { makeCode, hostRoom, joinRoom } from './net.js';
import { commit, nonce } from './sha.js';
import { newGame, night, over, checksum, tidy, tidyAim } from '../sim/night.js';
import { botBanner, botMove } from '../sim/bot.js';
import { plan } from '../show/plan.js';
import { DAY_SECONDS } from '../data/numbers.js';
import { STYLES, STYLE_IDS, BOT_NAMES } from '../data/bots.js';

const PREFIX = 'smallpromises-v3-';
const seal = (day, i, m) => commit(day, i, [...m.s, ...m.a], m.non); // coins and orders are sealed as one
const any = (list) => list[Math.floor(Math.random() * list.length)];
const int = (x, lo, hi) => (Number.isInteger(x) && x >= lo && x <= hi ? x : null);
function loadPeer() {
	if (window.Peer) return Promise.resolve();
	return new Promise((ok, fail) => { const s = document.createElement('script'); s.src = new URL('../../vendor/peerjs.min.js', import.meta.url).href; s.onload = ok; s.onerror = () => fail(new Error('Could not load the connection library.')); document.head.append(s); });
}
// Timers in background tabs are slowed down; a worker's timer is not.
function ticker(ms, f) {
	try { const w = new Worker(URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`], { type: 'text/javascript' }))); w.onmessage = f; return () => w.terminate(); } catch { const i = setInterval(f, ms); return () => clearInterval(i); }
}

export class Room {
	// h: change(), day(), pub(), night(info, elapsed), end(), lobby(), closed(text), say(text)
	constructor(h, o = {}) {
		this.h = new Proxy(h, { get: (t, k) => t[k] || (() => {}) });
		this.now = o.now || (() => performance.now()); this.fast = o.fast || 1; this.daySeconds = o.day || DAY_SECONDS; this.dev = o.dev || '';
		this.isHost = true; this.online = false; this.code = ''; this.me = 0; this.net = null;
		this.seats = []; this.phase = 'lobby'; this.g = null; this.conns = new Map(); this.keys = new Map();
		this.clear();
		if (!o.manual) this.stopTimer = ticker(100, () => this.tick());
	}
	clear() { this.banners = []; this.locked = []; this.seals = []; this.opened = []; this.last = null; this.mine = null; }
	get link() { return location.origin + location.pathname + '?room=' + this.code + this.dev; }

	// ------------------------------------------------ the lobby
	bot(style) { const s = style || any(STYLE_IDS), used = this.seats.map((x) => x && x.name); return { type: 'cpu', style: s, name: BOT_NAMES[s].find((n) => !used.includes(n)) || BOT_NAMES[s][0], on: true }; }
	setup(name, size = 4) { this.isHost = true; this.me = 0; this.seats = [{ type: 'human', name, on: true }]; const st = STYLE_IDS.slice().sort(() => Math.random() - 0.5); while (this.seats.length < size) this.seats.push(this.bot(st[this.seats.length - 1])); this.sync(); }
	size(n) { // add or take computer players; people keep their seat
		if (!this.isHost || this.phase !== 'lobby') return;
		while (this.seats.length < n) this.seats.push(this.bot());
		while (this.seats.length > n) { const i = this.seats.findLastIndex((s) => s.type === 'cpu'); if (i < 0) break; this.dropSeat(i); }
		this.sync();
	}
	dropSeat(i) { this.seats.splice(i, 1); for (const [c, q] of this.conns) if (q.seat > i) { q.seat--; this.net.send(c, { t: 'you', seat: q.seat }); } const k = [...this.keys].filter(([, s]) => s !== i).map(([key, s]) => [key, s > i ? s - 1 : s]); this.keys = new Map(k); }
	style(i) { const s = this.seats[i]; if (!this.isHost || this.phase !== 'lobby' || !s || s.type !== 'cpu') return; this.seats[i] = null; this.seats[i] = this.bot(STYLE_IDS[(STYLE_IDS.indexOf(s.style) + 1) % 4]); this.sync(); }
	sync() { if (this.isHost) this.all({ t: 'seats', seats: this.seats }); this.h.change(); }
	all(m) { if (this.net && this.isHost) for (const [c, q] of this.conns) if (q.seat >= 0) this.net.send(c, m); }
	async open() {
		await loadPeer(); this.code = makeCode();
		return new Promise((ok, fail) => {
			this.net = hostRoom(PREFIX, this.code, { open: () => { this.online = true; ok(this.code); this.h.change(); }, join() {}, message: (c, m) => this.fromPlayer(c, m), leave: (c) => this.left(c), error: (text) => { if (!this.online) fail(new Error(text)); else this.h.say(text); } });
			this.net.silent = 20000;
		});
	}

	// ------------------------------------------------ the host runs the days
	start(seed) {
		if (!this.isHost) return;
		this.g = newGame(seed ?? Math.floor(Math.random() * 0xffffffff), this.seats.length);
		this.day();
	}
	day() {
		const g = this.g, t = this.now(); this.phase = 'day'; this.clear();
		this.banners = this.seats.map(() => -1); this.locked = this.seats.map(() => false); this.seals = this.seats.map(() => null); this.opened = this.seats.map(() => null);
		this.until = t + this.daySeconds * 1000; this.openAt = 0; this.skips = new Set();
		this.think = this.seats.map((_, i) => this.thinkTimes(i, t));
		this.all({ t: 'day', g, left: this.until - t, seats: this.seats }); this.h.day();
	}
	thinkTimes(i, t) { const q = this.daySeconds * 1000; return { banner: t + q * (0.05 + Math.random() * 0.22), lock: t + q * (0.25 + Math.random() * 0.35) }; }
	isBot(i) { const s = this.seats[i]; return s.type === 'cpu' || !s.on; }
	botStyle(i) { return this.seats[i].style || 'honest'; }
	secret() { return { rng: Math.floor(Math.random() * 0xffffffff) }; } // not from the shared seed, so nobody can work out a computer's coins early
	tick() {
		if (!this.isHost) return;
		const t = this.now();
		if (this.phase === 'day') {
			const humans = this.seats.map((_, i) => i).filter((i) => !this.isBot(i)), ready = humans.every((i) => this.locked[i]);
			let ch = false;
			this.seats.forEach((s, i) => {
				if (!this.isBot(i) || this.locked[i]) return; const k = this.think[i];
				if (k.banner && (t >= k.banner || ready)) { k.banner = 0; if (this.banners[i] < 0) { this.banners[i] = botBanner(this.g, i, this.botStyle(i), this.secret(), this.banners); ch = true; } }
				if (t >= k.lock) { this.locked[i] = true; ch = true; } else if (ready && k.lock > t + 2500) k.lock = t + 500 + Math.random() * 1800; // the last one is never a computer dragging its feet
			});
			if (ch) this.pub();
			if (this.locked.every(Boolean)) return this.openAll();
			if (t >= this.until && !this.called) { this.called = t; this.all({ t: 'time' }); this.timeUp(); }
			if (this.called && t > this.called + 5000) { this.seats.forEach((_, i) => { if (!this.locked[i]) { this.locked[i] = true; this.seals[i] = null; } }); this.openAll(); }
		} else if (this.phase === 'open') {
			const wait = this.seats.map((_, i) => i).filter((i) => !this.opened[i]);
			// somebody left after sealing: nobody knows their coins, so a computer decides for them
			if (wait.length && (t > this.openAt + 8000 || wait.every((i) => this.isBot(i)))) for (const i of wait) this.opened[i] = { ...this.botMove(i), non: '', sub: 1 };
			if (this.opened.every(Boolean)) this.dusk();
		} else if (this.phase === 'night' && t >= this.until) this.dawn();
	}
	legal(i, s, a) { const g = this.g; s = tidy(s, g.coins[i]); return { s, a: tidyAim(a, i, g.n, s) }; }
	botMove(i) { const m = botMove(this.g, i, this.botStyle(i), this.banners, this.secret()); return this.legal(i, m.s, m.a); }
	pub() { this.all({ t: 'pub', banners: this.banners, locked: this.locked }); this.h.pub(); }
	openAll() {
		this.called = 0; this.phase = 'open'; this.openAt = this.now();
		this.seats.forEach((_, i) => { if (this.seals[i]) return; const m = { ...this.botMove(i), non: nonce() }; this.seals[i] = seal(this.g.day, i, m); this.opened[i] = m; });
		this.all({ t: 'open', day: this.g.day, seals: this.seals });
		if (this.mine) this.opened[this.me] = this.mine;
		this.h.pub(); this.tick();
	}
	dusk() {
		const m = { t: 'night', day: this.g.day, splits: this.opened.map((o) => o.s), aims: this.opened.map((o) => o.a), nons: this.opened.map((o) => o.non), banners: this.banners };
		this.all(m); this.fall(m);
		this.until = this.now() + (this.last.show.dur * 1000) / this.fast + 600; this.skips = new Set();
	}
	fall(m) { // everybody: work out the night
		if (!this.isHost && this.seals.length) m.splits.forEach((s, i) => { if (m.nons[i] && this.seals[i] && seal(m.day, i, { s, a: m.aims[i], non: m.nons[i] }) !== this.seals[i]) this.h.say(`${this.seats[i].name}'s coins do not match what they sealed!`); });
		const was = this.g, { res, next, tape } = night(this.g, m.splits, m.banners, true, m.aims), show = plan(res, tape);
		this.last = { was, res, next, tape, show, msg: m, at: this.now() }; this.g = next; this.phase = 'night'; this.sum = checksum(next);
		if (!this.isHost) this.net.send({ t: 'sum', day: m.day, h: this.sum });
		this.h.night(this.last, 0);
	}
	dawn() { if (over(this.g)) { this.phase = 'end'; this.all({ t: 'end' }); this.h.end(); } else this.day(); }
	again() { if (!this.isHost) return; this.phase = 'lobby'; this.g = null; this.clear(); this.seats = this.seats.map((s) => (s.type === 'human' && !s.on ? this.bot() : s)); for (const [k, i] of this.keys) if (this.seats[i].type === 'cpu') this.keys.delete(k); this.all({ t: 'lobby', seats: this.seats }); this.h.lobby(); this.h.change(); }

	// ------------------------------------------------ what a player does (host or not)
	raise(v) { if (this.phase !== 'day' || this.banners[this.me] >= 0 || this.locked[this.me]) return; if (this.isHost) { this.banners[this.me] = v; this.pub(); } else { this.banners[this.me] = v; this.net.send({ t: 'banner', v }); this.h.pub(); } }
	busy() { const t = this.now(); if (this.phase !== 'day' || t - (this.busyAt || -9e9) < 1500) return; this.busyAt = t; if (this.isHost) this.all({ t: 'busy', i: this.me }); else this.net.send({ t: 'busy' }); }
	lock(split, aims) { // seal the coins and where they are sent; both stay here
		if (this.phase !== 'day' || this.locked[this.me]) return;
		this.mine = { ...this.legal(this.me, split, aims), non: nonce() }; const h = seal(this.g.day, this.me, this.mine);
		 this.locked[this.me] = true;
		if (this.isHost) { this.seals[0] = h; this.pub(); } else { this.net.send({ t: 'lock', day: this.g.day, h }); this.h.pub(); }
	}
	timeUp() { if (this.phase === 'day' && !this.locked[this.me]) this.lock(this.h.coins() || [0, 0, 0, 0], this.h.aims()); }
	skip() { if (this.phase !== 'night') return; if (this.isHost) this.wantSkip(0); else this.net.send({ t: 'skip' }); }
	wantSkip(i) { this.skips.add(i); const need = this.seats.filter((s, k) => !this.isBot(k)).length; if (this.skips.size >= need) this.until = 0; else { this.all({ t: 'say', m: `${this.seats[i].name} wants to skip ahead.` }); this.h.say(`${this.seats[i].name} wants to skip ahead.`); } }

	// ------------------------------------------------ host: messages from players
	fromPlayer(conn, m) {
		const q = this.conns.get(conn);
		if (m.t === 'hello') return this.hello(conn, m);
		if (!q || q.seat < 0) return;
		const i = q.seat;
		if (m.t === 'banner') { const v = int(m.v, 0, 3); if (this.phase === 'day' && v !== null && this.banners[i] < 0 && !this.locked[i]) { this.banners[i] = v; this.pub(); } }
		else if (m.t === 'busy') { for (const [c, x] of this.conns) if (c !== conn && x.seat >= 0) this.net.send(c, { t: 'busy', i }); this.h.busy(i); }
		else if (m.t === 'lock') { if (this.phase === 'day' && m.day === this.g.day && !this.locked[i] && /^[0-9a-f]{64}$/.test(m.h)) { this.locked[i] = true; this.seals[i] = m.h; this.pub(); this.tick(); } }
		else if (m.t === 'split') {
			if (this.phase !== 'open' || this.opened[i] || !Array.isArray(m.s)) return;
			const o = { ...this.legal(i, m.s, m.a), non: String(m.non) };
			if (seal(this.g.day, i, o) === this.seals[i]) { this.opened[i] = o; this.tick(); }
		} else if (m.t === 'sum') { if (this.phase === 'night' && m.day === this.last.res.day && m.h !== this.sum) { console.warn('[small promises] different night at', q.name); this.odd = (this.odd || 0) + 1; this.net.send(conn, { t: 'fix', g: this.g }); } }
		else if (m.t === 'skip') { if (this.phase === 'night') this.wantSkip(i); }
	}
	hello(conn, m) {
		const name = String(m.name || '').trim().slice(0, 14) || 'Someone', key = String(m.key || ''), deny = (text) => this.net.send(conn, { t: 'deny', text });
		let i = this.keys.has(key) ? this.keys.get(key) : -1;
		const same = (s) => s.type === 'human' && s.name.toLowerCase() === name.toLowerCase();
		if (i < 0) { const k = this.seats.findIndex(same); if (k >= 0 && (this.seats[k].on || k === 0)) return deny('Someone here already has that name. Pick another one.'); i = k; }
		const back = i > 0 && this.phase !== 'lobby';
		if (i < 0) { i = this.seats.findIndex((s) => s.type === 'cpu'); if (i < 0 && this.phase === 'lobby' && this.seats.length < 4) { i = this.seats.length; this.seats.push(null); } }
		if (i < 0) return deny('The table is full.');
		for (const [c, x] of this.conns) if (x.seat === i) { x.seat = -2; this.net.send(c, { t: 'deny', text: 'You came back in another tab.' }); }
		this.seats[i] = { type: 'human', name, on: true }; this.keys.set(key, i); this.conns.set(conn, { seat: i, name });
		this.net.send(conn, { t: 'welcome', seat: i, seats: this.seats });
		if (this.phase === 'day') { // a day that is still going: their coins are theirs again
			this.locked[i] = false; this.seals[i] = null;
			this.net.send(conn, { t: 'day', g: this.g, left: this.until - this.now(), seats: this.seats }); this.pub();
		} else if (this.phase === 'open') this.net.send(conn, { t: 'day', g: this.g, left: 0, seats: this.seats, wait: 1 });
		else if (this.phase === 'night') this.net.send(conn, { t: 'late', g: this.last.was, night: this.last.msg, at: this.now() - this.last.at, seats: this.seats });
		else if (this.phase === 'end') this.net.send(conn, { t: 'end', g: this.g, seats: this.seats });
		if (this.phase !== 'lobby') this.note(back ? `${name} is back.` : `${name} takes over a people.`);
		this.sync();
	}
	note(m) { this.all({ t: 'say', m }); this.h.say(m); }
	left(conn) {
		const q = this.conns.get(conn); this.conns.delete(conn); if (!q || q.seat < 0) return; const i = q.seat;
		if (this.phase === 'lobby') { for (const [k, s] of this.keys) if (s === i) this.keys.delete(k); this.seats[i] = this.bot(); } else {
			this.seats[i].on = false; this.note(`${q.name} dropped out. A computer looks after their people until they are back.`);
			if (this.phase === 'day') { this.locked[i] = false; this.seals[i] = null; this.think[i] = this.thinkTimes(i, this.now()); }
		}
		this.sync();
	}

	// ------------------------------------------------ joining
	async join(code, name, key) {
		await loadPeer(); this.isHost = false; this.online = true; this.code = code; this.me = -1;
		return new Promise((ok, fail) => {
			let inside = false;
			this.net = joinRoom(PREFIX, code, {
				open: () => this.net.send({ t: 'hello', name, key }),
				message: (m) => { if (m.t === 'deny') { this.net.close(); if (inside) this.h.closed(m.text); else fail(new Error(m.text)); return; } if (m.t === 'welcome') { inside = true; ok(); } this.fromHost(m); },
				closed: (text) => (inside ? this.h.closed(text) : fail(new Error(text))),
			});
			this.net.silent = 20000;
		});
	}
	fromHost(m) {
		if (m.seats) this.seats = m.seats;
		switch (m.t) {
			case 'welcome': this.me = m.seat; this.h.change(); return;
			case 'you': this.me = m.seat; this.h.change(); return;
			case 'seats': this.h.change(); return;
			case 'lobby': this.phase = 'lobby'; this.g = null; this.clear(); this.h.lobby(); return;
			case 'day': this.clear(); this.g = m.g; this.phase = m.wait ? 'open' : 'day'; this.until = this.now() + m.left; this.banners = this.seats.map(() => -1); this.locked = this.seats.map(() => !!m.wait); this.h.day(); return;
			case 'pub': { const mine = this.locked[this.me]; this.banners = m.banners; this.locked = m.locked; if (mine) this.locked[this.me] = true; this.h.pub(); return; }
			case 'busy': this.h.busy(m.i); return;
			case 'time': this.timeUp(); return;
			case 'open': { // only now may the split leave, and only if every seat, ours too, is really sealed
				if (this.phase !== 'day' || !this.mine || m.day !== this.g.day) return;
				if (!Array.isArray(m.seals) || m.seals.length !== this.seats.length || !m.seals.every((h) => /^[0-9a-f]{64}$/.test(h)) || m.seals[this.me] !== seal(this.g.day, this.me, this.mine)) return;
				this.seals = m.seals; this.phase = 'open'; this.locked = this.seats.map(() => true); this.net.send({ t: 'split', ...this.mine }); this.h.pub(); return;
			}
			case 'night': if (this.g && this.phase !== 'night') this.fall(m); return;
			case 'late': { this.g = m.g; const at = m.at; const { res, next, tape } = night(m.g, m.night.splits, m.night.banners, true, m.night.aims); this.last = { was: m.g, res, next, tape, show: plan(res, tape), msg: m.night, at: this.now() - at }; this.g = next; this.sum = checksum(next); this.banners = m.night.banners; this.locked = this.seats.map(() => true); this.phase = 'night'; this.h.night(this.last, at); return; }
			case 'fix': this.g = m.g; return;
			case 'end': if (m.g) this.g = m.g; this.phase = 'end'; this.h.end(); return;
			case 'say': this.h.say(m.m); return;
		}
	}
	close() { if (this.stopTimer) this.stopTimer(); if (this.net) this.net.close(); this.net = null; this.phase = 'gone'; }
}
