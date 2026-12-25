// The lift lobby's brain: who sits where, what they picked, starting, dropping out, coming back, joining late, resuming.
// The host's copy is the real one. Works the same with nobody online.
import { hostRoom, joinRoom, loadPeer, makeCode, cleanCode } from './net.js';
import { Session, ints } from './session.js';
import { newGame, lateJoin, leave } from '../sim/flow.js';
import { FIGHTERS, ALTS } from '../sim/moves.js';
import { G, P, SC, NP, pb, MODE, pack, unpack } from '../sim/core.js';

const PREFIX = 'unpaid-overtime-', num = (v, lo, hi, d = 0) => (Number.isFinite(+v) ? Math.max(lo, Math.min(hi, Math.floor(+v))) : d);
// Something others may see that says who you are without letting them be you.
export const pub = (pid) => { let h = 5381; for (const c of 'ot' + pid) h = (Math.imul(h, 33) ^ c.charCodeAt(0)) >>> 0; let k = 77; for (const c of pid + 'x') k = (Math.imul(k, 31) + c.charCodeAt(0)) >>> 0; return h.toString(36) + k.toString(36); };
export const clean = (s) => String(s || '').replace(/[^\p{L}\p{N} .'_-]/gu, '').trim().slice(0, 12);
export const MODES = ['story', 'endless', 'rush', 'daily', 'versus', 'train'];
const pick = (m) => ({ ch: num(m.ch, 0, FIGHTERS.length - 1), alt: num(m.alt, 0, ALTS.length - 1), skin: num(m.skin, 0, 4) });
export const dayOf = (d = new Date()) => d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
const parm = (k) => new URLSearchParams(location.search).get(k);

export class Room {
	// h: change(), started(session), stopped(), closed(text), say(text). me: { pid, name, fresh }
	constructor(h, me) {
		this.h = h; this.me = me; this.isHost = true; this.online = false; this.phase = 'lobby'; this.code = ''; this.seats = [null, null, null, null]; this.mine = []; this.wait = [];
		this.set = { mode: 'story', diff: 1, ff: 1, tut: me.fresh ? 1 : 0, arena: 0, goal: 2, teams: 0 }; this.session = null; this.save = null; this.pend = []; this.net = null; this.epoch = 0;
	}
	get link() { return location.origin + location.pathname + '?room=' + this.code + (parm('peer') ? '&peer=' + parm('peer') : ''); }
	person(k = 0, p = {}) { return { pid: this.me.pid + '#' + k, name: k ? clean(p.name) || clean(this.me.name.slice(0, 10) + ' ' + (k + 1)) : this.me.name, ...pick(p), team: 0, ready: false, bot: false, away: false, client: 0 }; }

	// ---- being the host
	async host(p, online) {
		this.seats[0] = this.person(0, p); this.mine = [0]; this.h.change(); if (online) await this.openUp();
	}
	async openUp() {
		if (this.net) return;
		try { await loadPeer(); } catch (e) { this.h.say(e.message); return; }
		const open = (tries) => {
			this.code = makeCode(); this.net = hostRoom(PREFIX, this.code, {
				open: () => { this.online = true; this.h.say(''); this.h.change(); }, error: (t, type) => { if (type === 'unavailable-id' && tries) { this.net.close(); open(tries - 1); return; } if (type !== 'peer-unavailable') this.h.say(t); },
				join: () => {}, leave: (id) => this.left(id), message: (id, m) => this.heard(id, m), fast: (id, b) => this.session?.onFast(id, b, performance.now()) });
		}; open(3);
	}
	heard(id, m) {
		const s = this.session;
		switch (m.t) {
			case 'join': {
				const pid = String(m.pid || '').slice(0, 24), name = clean(m.name) || 'Temp'; if (!pid) return;
				// Somebody we know: they dropped out, or came back in a new tab before we noticed the old one was gone.
				const back = []; this.seats.forEach((q, i) => { if (!q || q.bot || (q.pid.split('#')[0] !== pid && q.pid !== 'old:' + pub(pid + '#0')) || (!q.client && !q.away)) return; if (q.client && q.client !== id) { const old = q.client; q.client = 0; this.net.kick(old); } back.push(i); });
				if (back.length) { for (const i of back) { const q = this.seats[i]; if (q.pid.startsWith('old:')) q.pid = pid + '#0'; q.client = id; q.away = false; s?.seat(i, 'remote', id); if (s) s.q[i] = null; } this.h.say(name + ' is back.'); this.tell(); if (s) this.welcome(id); return; }
				if (this.phase === 'game') { this.pend.push({ id, pid, name, ...pick(m), ready: false }); this.h.say(name + ' is in the lift, watching.'); this.tell(); this.welcome(id); return; }
				const i = this.free(); if (i < 0) { this.net.send(id, { t: 'deny', text: 'The lift is full.' }); return; } this.seats[i] = { ...this.person(0, m), pid: pid + '#0', name, client: id }; if (this.seats.some((q, k) => q && k !== i && q.ch === this.seats[i].ch)) { const c = [0, 1, 2, 3].find((x) => !this.seats.some((q) => q && q.ch === x)); if (c !== undefined) Object.assign(this.seats[i], { ch: c, skin: 0 }); } this.h.say(name + ' got in.'); this.tell(); return;
			}
			case 'add': { const mine = this.seats.filter((q) => q && q.client === id), i = this.free(); if (i < 0 || !mine.length || this.phase !== 'lobby') return; this.seats[i] = { ...this.person(0, m), pid: mine[0].pid.split('#')[0] + '#' + mine.length, name: clean(m.name) || clean(mine[0].name.slice(0, 10) + ' ' + (mine.length + 1)), client: id }; this.tell(); return; }
			case 'drop': { const q = this.seats[num(m.i, 0, 3)]; if (q && q.client === id && !q.pid.endsWith('#0') && this.phase === 'lobby') { this.seats[num(m.i, 0, 3)] = null; this.tell(); } return; }
			case 'pick': { const w = this.pend.find((q) => q.id === id); if (w) { Object.assign(w, pick(m), { ready: !!m.ready }); this.tell(); return; } const q = this.seats[num(m.i, 0, 3)]; if (q && q.client === id && this.phase === 'lobby') { Object.assign(q, pick(m), { ready: !!m.ready, team: num(m.team, 0, 2) }); this.tell(); } return; }
			case 'hash': s?.onHash(id, m);
		}
	}
	left(id) {
		this.session?.dropClient(id); this.pend = this.pend.filter((q) => q.id !== id);
		this.seats.forEach((q, i) => { if (!q || !id || q.client !== id) return; if (this.phase === 'game') { q.away = true; q.client = 0; this.session.seat(i, 'bot'); this.session.q[i] = { ms: 0, bars: 0, away: 1 }; this.h.say(q.name + ' dropped out. The computer has their seat until they come back.'); } else { this.h.say(q.name + ' left.'); this.seats[i] = null; } }); this.tell();
	}
	free() { return this.seats.findIndex((q) => !q); }
	view(id) {
		const f = (q) => q && { pub: pub(q.pid), name: q.name, ch: q.ch, alt: q.alt, skin: q.skin, team: q.team, ready: q.ready, bot: q.bot, away: q.away, extra: !q.pid.endsWith('#0') }, sv = this.save;
		return { t: 'lobby', seats: this.seats.map(f), mine: this.minesOf(id), set: { ...this.set }, phase: this.phase, save: sv && { floor: sv.floor, mode: sv.mode, seats: sv.seats.map((q) => q && { name: q.name, ch: q.ch }) }, wait: this.pend.map((q) => ({ name: q.name, ch: q.ch, alt: q.alt, skin: q.skin, ready: q.ready, me: q.id === id })) };
	}
	minesOf(id) { return this.seats.map((q, i) => (q && q.client === id ? i : -1)).filter((i) => i >= 0); }
	tell() { if (this.net) for (const id of this.ids()) this.net.send(id, this.view(id)); this.wait = this.pend; this.h.change(); }
	ids() { return [...new Set([...this.seats.filter((q) => q && q.client).map((q) => q.client), ...this.pend.map((q) => q.id)])]; }
	addBot() { const i = this.free(); if (i < 0) return; const used = this.seats.map((q) => q && q.ch), ch = [0, 1, 2, 3, 4, 5, 6, 7].filter((c) => !used.includes(c)), names = ['Temp', 'Intern', 'Contractor', 'Cousin']; this.seats[i] = { ...this.person(0, { ch: ch[Math.floor(Math.random() * ch.length)] ?? 0 }), pid: 'bot' + i + '#0', name: names[i], bot: true, ready: true }; this.tell(); }
	addLocal(p = {}) { if (!this.isHost) { this.net.send({ t: 'add', ...p }); return; } const i = this.free(); if (i < 0) return; this.seats[i] = this.person(this.mine.length, p); this.mine.push(i); this.tell(); }
	remove(i) {
		const q = this.seats[i]; if (!q || this.phase !== 'lobby') return; if (!this.isHost) { this.net.send({ t: 'drop', i }); return; }
		if (q.client) { const id = q.client; this.net.send(id, { t: 'deny', text: 'The host took you off the list.' }); setTimeout(() => this.net?.kick(id), 300); } this.seats[i] = null; this.mine = this.mine.filter((k) => k !== i); this.tell();
	}
	choose(i, p) { // i is a seat, or -1 for somebody waiting to get in
		const q = i >= 0 ? this.seats[i] : this.wait.find((x) => x.me); if (!q) return; Object.assign(q, p); if (this.isHost) this.tell(); else { this.net.send({ t: 'pick', i, ch: q.ch, alt: q.alt, skin: q.skin, team: q.team, ready: q.ready }); this.h.change(); }
	}
	settings(o) { if (!this.isHost) return; Object.assign(this.set, o); this.tell(); }

	start() {
		if (!this.isHost || this.phase === 'game' || !this.seats.some(Boolean)) return; let st; const t = this.set;
		if (this.save) { st = this.resume(this.save); this.save = null; } else st = newGame({ seed: t.mode === 'daily' ? dayOf() : (Math.random() * 0x7fffffff) | 0, mode: t.mode, diff: t.mode === 'daily' ? 1 : t.diff, ff: t.ff, tut: t.mode === 'story' ? t.tut : 0, arena: t.arena, goal: t.goal, floor: t.floor || 0, players: this.seats.map((q, i) => q && { ch: q.ch, alt: q.alt, skin: q.skin, team: t.mode === 'versus' && t.teams ? q.team || (i & 1) + 1 : 0, bot: q.bot }) });
		t.floor = 0; this.mine = this.seats.map((q, i) => (q && !q.client && !q.bot && !q.away ? i : -1)).filter((i) => i >= 0); this.phase = 'game'; this.launch(st); this.tell();
	}
	resume(save) { // everybody gets their old seat back; strangers fill the gaps, then the computer
		const st = unpack(ints(b64(save.data))), people = this.seats.filter((q) => q && !q.bot), out = [null, null, null, null], old = save.seats, t = this.set;
		for (let i = 0; i < NP; i++) if (st[pb(i)] && old[i]) { const k = people.findIndex((q) => pub(q.pid) === old[i].pub); if (k >= 0) out[i] = people.splice(k, 1)[0]; }
		for (let i = 0; i < NP; i++) if (st[pb(i)] && !out[i]) out[i] = people.shift() || { ...this.person(0), pid: old[i] && !old[i].bot ? 'old:' + old[i].pub : 'bot' + i + '#0', name: old[i] ? old[i].name : 'Temp', bot: !old[i] || !!old[i].bot, away: !!old[i] && !old[i].bot };
		for (const q of people) { const i = out.findIndex((x) => !x); if (i >= 0) { out[i] = q; lateJoin(st, i, q); } }
		for (let i = 0; i < NP; i++) if (out[i]) { out[i].ch = st[pb(i) + P.ch]; out[i].skin = st[pb(i) + P.skin]; out[i].alt = st[pb(i) + P.alt]; } this.seats = out; t.mode = MODES.find((m) => MODE[m] === st[G.mode]) || 'story'; t.diff = st[G.diff]; t.ff = st[G.ff]; return st;
	}
	launch(st) { // a new epoch: everybody starts from exactly this state
		this.epoch = (this.epoch % 60000) + 1; const s = (this.session = new Session({ host: true, sendFast: (id, b) => this.net?.fast(id, b), sendState: (id, m) => this.net?.send(id, m) })); s.last = performance.now(); s.load(st, this.epoch);
		this.seats.forEach((q, i) => { if (!q) s.seat(i, 'none'); else if (q.client) s.seat(i, 'remote', q.client); else if (q.bot || q.away) { s.seat(i, 'bot'); if (q.away) s.q[i] = { ms: 0, bars: 0, away: 1 }; } else s.seat(i, 'local'); });
		const ids = this.net ? this.ids() : []; s.delay = ids.length ? 1 : 0; for (const id of ids) { s.addClient(id); this.net.send(id, { t: 'go', e: this.epoch, mine: this.minesOf(id), n: st[G.tick], d: new Uint8Array(pack(st).buffer) }); } this.h.started(s);
	}
	welcome(id) { const s = this.session, f = s.snapshot(); s.addClient(id); s.clients.get(id).ack = [f.n, f.n, f.n, f.n]; s.delay = Math.max(1, s.delay); this.net.send(id, { t: 'go', e: this.epoch, mine: this.minesOf(id), n: f.n, d: f.d }); }
	// Called now and then by the host: people waiting in the lift get out at the next break room.
	usher() {
		const s = this.session; if (!s || !this.pend.some((q) => q.ready)) return; const sc = s.state[G.scene]; if (![SC.shop, SC.vote, SC.results].includes(sc) || s.state[G.mode] === MODE.versus) return; const st = s.state.slice(); let any = 0;
		for (const w of this.pend.filter((q) => q.ready)) {
			let i = this.seats.findIndex((q, k) => !q && !st[pb(k)]); if (i < 0) { i = this.seats.findIndex((q) => q && q.bot); if (i >= 0) leave(st, i); } if (i < 0) { this.net.send(w.id, { t: 'note', text: 'All four seats are taken by people.' }); w.ready = false; continue; }
			const q = (this.seats[i] = { ...this.person(0, w), pid: w.pid + '#0', name: w.name, client: w.id }); lateJoin(st, i, q); this.pend = this.pend.filter((x) => x !== w); this.h.say(w.name + ' joined the shift.'); any = 1;
		} if (any) this.launch(st); this.tell();
	}
	letGo(i) { const s = this.session, q = this.seats[i]; if (!s || !this.isHost || !q || !(q.away || q.bot)) return; const st = s.state.slice(); leave(st, i); this.seats[i] = null; this.launch(st); this.tell(); }
	toLobby() {
		if (!this.isHost) return; this.phase = 'lobby'; this.session = null; this.seats = this.seats.map((q) => (q && q.away ? null : q)); this.seats.forEach((q) => { if (q) q.ready = q.bot; });
		for (const w of this.pend) { const i = this.free(); if (i >= 0) this.seats[i] = { ...this.person(0, w), pid: w.pid + '#0', name: w.name, client: w.id }; } this.pend = []; this.set.tut = 0; this.mine = this.minesOf(0).filter((i) => !this.seats[i].bot); this.tell(); this.h.stopped();
	}

	// ---- being a friend
	async join(code, p) {
		this.isHost = false; this.code = cleanCode(code); await loadPeer(); this.net = joinRoom(PREFIX, this.code, {
			open: () => { this.online = true; this.net.send({ t: 'join', pid: this.me.pid, name: this.me.name, ...p }); }, closed: (t) => this.h.closed(t), fast: (b) => this.session?.onFast(0, b, performance.now()),
			message: (m) => {
				if (m.t === 'lobby') { const was = this.phase; Object.assign(this, { seats: m.seats, mine: m.mine, set: m.set, phase: m.phase, save: m.save, wait: m.wait }); if (!this.inside) { this.inside = true; this.h.say(''); } if (was === 'game' && m.phase === 'lobby') { this.session = null; this.h.stopped(); } this.h.change(); }
				else if (m.t === 'go') { const s = (this.session = new Session({ host: false, sendFast: (_, b) => this.net.fast(b), sendState: (_, x) => this.net.send(x) })); s.last = performance.now(); s.load(unpack(ints(m.d)), m.e, m.n); this.mine = m.mine; for (let i = 0; i < NP; i++) s.seat(i, m.mine.includes(i) ? 'local' : 'remote'); this.phase = 'game'; this.h.started(s); }
				else if (m.t === 'fix') this.session?.onFix(m); else if (m.t === 'deny') { this.net.close(); this.h.closed(m.text); } else if (m.t === 'note') this.h.say(m.text);
			} });
	}
	close() { this.net?.close(); this.net = null; this.session = null; }
}
export const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export const to64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 4096) s += String.fromCharCode(...u.subarray(i, i + 4096)); return btoa(s); };
