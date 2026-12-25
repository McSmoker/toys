// Rollback. Every browser runs the same simulation. The host's list of inputs is the truth; everybody else guesses ahead
// of it, then rewinds and replays when a guess was wrong. No browser things in here, so Node can test it on a bad network.
//
//   const s = new Session({ host: true, state, sendFast(to, bytes), sendState(to, msg), onEvents(list, state) })
//   s.pump(nowMs)  as often as you like; it runs as many ticks as real time asks for
//   s.read = (seat) => buttons held right now, for a seat on this computer
import { SIZE, G, P, NP, pb, hash, pack, unpack } from '../sim/core.js';
import { step } from '../sim/flow.js';
import { newBot, botInput } from '../sim/bot.js';

const RING = 64, IN = 256, MASK = IN - 1, TICK = 1000 / 60, LATE = 26, LIMIT = 52;

export class Session {
	constructor(o) {
		Object.assign(this, { host: true, sendFast() {}, sendState() {}, onEvents() {}, onCorrect: null, onDesync: null }, o);
		this.ring = Array.from({ length: RING }, () => new Int32Array(SIZE)); this.inp = Array.from({ length: NP }, () => new Uint16Array(IN)); this.used = Array.from({ length: NP }, () => new Uint16Array(IN)); this.loc = Array.from({ length: NP }, () => new Uint16Array(IN)); this.locTop = [0, 0, 0, 0]; this.have = [0, 0, 0, 0];
		this.seats = ['none', 'none', 'none', 'none']; // none, local, remote, bot
		this.owner = [-1, -1, -1, -1]; this.bots = []; this.clients = new Map(); this.epoch = 0; this.base = 0; this.cur = 0; this.dirty = 1e9; this.delay = this.host ? 0 : 2; this.acc = 0; this.last = 0; this.speed = 1; this.rtt = 0; this.jit = 0; this.seq = 0; this.hostCur = 0; this.hostAt = 0; this.echo = 0; this.seen = []; this.hashes = new Map(); this.hashAt = 0; this.stats = { rollbacks: 0, deepest: 0, resim: 0, desyncs: 0, stalls: 0, subs: 0 }; this.q = [null, null, null, null]; this.read = () => 0; this.paused = false; this.ready = false;
		if (o.state) this.load(o.state, o.epoch || 1);
	}
	get state() { return this.ring[this.cur % RING]; }
	load(state, epoch, tick = state[G.tick]) {
		this.epoch = epoch; this.base = this.cur = tick; this.ring[tick % RING].set(state); this.have.fill(tick); this.locTop.fill(tick); for (const l of [this.inp, this.used, this.loc]) for (const a of l) a.fill(0); this.dirty = 1e9; this.seen.length = 0; this.hashes.clear(); this.hashAt = Math.ceil((tick + 1) / 60) * 60; this.ready = true; this.acc = 0; this.hostCur = tick; this.hostAt = this.last;
		for (const c of this.clients.values()) { c.ack = [tick, tick, tick, tick]; }
	}
	seat(i, kind, owner = -1, skill = 1) { this.seats[i] = kind; this.owner[i] = owner; if (kind === 'bot') { this.bots[i] = newBot(skill, this.cur * 7 + i + 1); } }

	// ---- inputs
	guess(i, t) { if (t < this.have[i]) return this.inp[i][t & MASK]; if (!this.host && this.seats[i] === 'local' && t < this.locTop[i]) return this.loc[i][t & MASK]; return this.have[i] > this.base ? this.inp[i][(this.have[i] - 1) & MASK] : 0; }
	truth(i, t, v) { if (t !== this.have[i]) return; this.inp[i][t & MASK] = v; this.have[i]++; if (t < this.cur && this.used[i][t & MASK] !== v) this.dirty = Math.min(this.dirty, t); }
	run(t, list) { const a = this.ring[t % RING], b = this.ring[(t + 1) % RING], v = [0, 0, 0, 0]; for (let i = 0; i < NP; i++) { v[i] = this.guess(i, t); this.used[i][t & MASK] = v[i]; } b.set(a); step(b, v, list); }
	fix() {
		if (this.dirty >= this.cur) { this.dirty = 1e9; return; }
		const from = Math.max(this.dirty, this.cur - RING + 2, this.base), n = this.cur - from; this.dirty = 1e9; this.stats.rollbacks++; this.stats.resim += n; this.stats.deepest = Math.max(this.stats.deepest, n);
		let old = null; if (this.onCorrect) { old = this.oldS ||= new Int32Array(SIZE); old.set(this.state); }
		for (let t = from; t < this.cur; t++) { const list = []; this.run(t, list); this.tell(list, t, true); } if (old) this.onCorrect(old, this.state);
	}
	// Sounds and sparks play once: something that already happened a few ticks earlier or later in a replay is the same thing.
	tell(list, t, again) {
		const out = []; for (const e of list) { const slot = e.type === 'hit' ? e.b & 255 : e.a, k = e.type + ':' + slot; if (this.seen.some((s) => s[0] === k && Math.abs(s[1] - t) <= (again ? 7 : 0) && (again || s[2] !== t))) { if (again) continue; } if (again && t < this.cur - 14) { this.seen.push([k, t, t]); continue; } this.seen.push([k, t, t]); out.push(e); }
		while (this.seen.length && this.seen[0][1] < this.cur - RING) this.seen.shift(); if (out.length) this.onEvents(out, this.state);
	}

	advance() {
		const t = this.cur;
		for (let i = 0; i < NP; i++) {
			const k = this.seats[i];
			if (this.host) {
				if (k === 'local') { const v = this.read(i); let n = 0; while (this.have[i] <= t + this.delay && n++ < 8) this.truth(i, this.have[i], v); }
				else if (k === 'bot') { if (this.have[i] <= t) { const v = botInput(this.state, i, this.bots[i]); while (this.have[i] <= t) this.truth(i, this.have[i], v); } }
				else if (k === 'remote') { while (this.have[i] < t - LATE) { this.stats.subs++; this.truth(i, this.have[i], this.have[i] > this.base ? this.inp[i][(this.have[i] - 1) & MASK] : 0); } }
				else while (this.have[i] <= t) this.truth(i, this.have[i], 0);
			} else if (k === 'local') { const v = this.read(i); if (this.locTop[i] < t) this.locTop[i] = t; while (this.locTop[i] <= t + this.delay) { this.loc[i][this.locTop[i] & MASK] = v; this.locTop[i]++; } }
		}
		this.fix(); const list = []; this.run(t, list); this.cur++; if (list.length) this.tell(list, t, false); this.check();
	}
	front() { let f = 1e9; for (let i = 0; i < NP; i++) f = Math.min(f, this.have[i]); return f; }
	check() { // a checksum every second, on ticks nobody is guessing about any more
		const f = Math.min(this.front(), this.cur); while (this.hashAt <= f) { const t = this.hashAt; this.hashAt += 60; if (t <= this.cur - RING + 1) continue; const h = hash(this.ring[t % RING]); this.hashes.set(t, h); if (this.hashes.size > 12) this.hashes.delete(this.hashes.keys().next().value); if (!this.host) this.sendState(0, { t: 'hash', e: this.epoch, n: t, h }); }
	}
	// Host: a client's checksum. On a mismatch it gets the whole state again.
	onHash(from, m) { if (m.e !== this.epoch) return; const h = this.hashes.get(m.n); if (h === undefined || h === m.h) return; this.stats.desyncs++; this.onDesync?.(from, m.n); this.sendState(from, this.snapshot(m.n)); }
	snapshot(t = null) { const f = Math.min(this.front(), this.cur), n = t && t > this.cur - RING + 2 && t <= f ? t : Math.max(f, this.cur - RING + 3, this.base); return { t: 'fix', e: this.epoch, n, d: new Uint8Array(pack(this.ring[n % RING]).buffer) }; }
	onFix(m) { // client: swap in the host's state at that tick and replay from there
		if (m.e !== this.epoch) return; const s = unpack(ints(m.d)); if (m.n > this.cur || m.n <= this.cur - RING + 2) { const have = this.have.slice(), top = this.locTop.slice(); this.ring[m.n % RING].set(s); this.cur = this.base = m.n; this.dirty = 1e9; this.hashAt = Math.ceil((m.n + 1) / 60) * 60; this.have = have.map((h) => Math.max(h, m.n)); this.locTop = top; } else { this.ring[m.n % RING].set(s); this.dirty = Math.min(this.dirty, m.n); this.fix(); }
	}

	pump(now) {
		if (!this.ready) { this.last = now; return 0; }
		let dt = now - this.last; this.last = now; if (dt < 0) dt = 0; if (this.paused) { return 0; } if (dt > 1000) dt = this.host ? 1000 : 1000; let speed = 1, n = 0, max = 6;
		if (this.host) { let lag = 0; for (let i = 0; i < NP; i++) if (this.seats[i] === 'remote') lag = Math.max(lag, this.cur - this.have[i]); if (lag > 12) speed = 1 - Math.min(0.18, (lag - 12) * 0.014); max = 60; }
		else { const want = this.hostCur + (now - this.hostAt + this.rtt / 2) / TICK, err = want - this.cur; this.err = err; speed = 1 + Math.max(-0.12, Math.min(0.1, err * 0.02)); if (err > 14) { this.acc += Math.min(40, err) * TICK * 0.5; max = 40; } const ahead = this.cur - this.front(); if (ahead > 30) speed *= Math.max(0.3, 1 - (ahead - 30) * 0.03); }
		speed *= this.slowmo || 1; this.speed = speed; this.acc += dt * speed; while (this.acc >= TICK && n < max) { if (!this.host && this.cur - this.front() >= LIMIT) { this.stats.stalls++; this.acc = 0; break; } this.acc -= TICK; this.advance(); n++; if (!this.host) this.sendUp(now); else if (n === 1 || n % 4 === 0) this.sendDown(now); } if (this.acc > TICK * 4) this.acc = 0;
		if (this.dirty < this.cur) this.fix(); if (!n && !this.host && now - (this.sentAt || 0) > 50) this.sendUp(now); return n;
	}

	// ---- packets, the last several inputs in every one
	addClient(id) { const f = this.front(); this.clients.set(id, { ack: [f, f, f, f], ts: 0, at: 0, rtt: 0, seq: -1, got: 0, lost: 0, loss: 0, heard: this.last }); }
	dropClient(id) { this.clients.delete(id); }
	sendUp(now) { // client to host
		this.sentAt = now; const seats = []; for (let i = 0; i < NP; i++) if (this.seats[i] === 'local') { const top = this.locTop[i], from = Math.max(this.have[i], top - 40); seats.push([i, from, Math.max(0, top - from)]); }
		const d = new DataView(new ArrayBuffer(36 + seats.reduce((a, s) => a + 6 + s[2] * 2, 0))); let o = 0; d.setUint8(o, 1); d.setUint16(1, this.epoch & 65535); d.setUint32(3, Math.round(now) >>> 0); d.setUint16(7, this.seq++ & 65535); d.setUint16(9, Math.min(65535, this.rtt)); d.setInt32(11, this.cur); o = 15; for (let i = 0; i < NP; i++, o += 4) d.setInt32(o, this.have[i]); d.setUint8(o++, seats.length); for (const [i, from, n] of seats) { d.setUint8(o, i); d.setInt32(o + 1, from); d.setUint8(o + 5, n); o += 6; for (let k = 0; k < n; k++, o += 2) d.setUint16(o, this.loc[i][(from + k) & MASK]); } this.sendFast(0, new Uint8Array(d.buffer, 0, o));
	}
	sendDown(now) { for (const [id, c] of this.clients) {
		const parts = []; let size = 40, far = 0; for (let i = 0; i < NP; i++) { const from = Math.max(c.ack[i], this.base), n = Math.max(0, Math.min(60, this.have[i] - from)); if (this.have[i] - from > IN - 60) far = 1; parts.push([from, n]); size += 5 + n * 2; }
		if (far) { if (now - (c.fixAt || 0) > 1500 && now - c.heard < 1000) { c.fixAt = now; this.sendState(id, this.snapshot()); } continue; } // too far behind to catch up one input at a time
		const d = new DataView(new ArrayBuffer(size)); d.setUint8(0, 2); d.setUint16(1, this.epoch & 65535); d.setInt32(3, this.cur); d.setUint32(7, c.ts); d.setUint16(11, Math.min(65535, Math.round(now - c.at))); let o = 13; for (let i = 0; i < NP; i++) { const q = this.q[i]; d.setUint8(o++, q ? Math.min(255, q.ms >> 2) : 255); d.setUint8(o++, q ? q.bars | (q.away ? 8 : 0) : 15); } for (let i = 0; i < NP; i++) { const [from, n] = parts[i]; d.setInt32(o, from); d.setUint8(o + 4, n); o += 5; for (let k = 0; k < n; k++, o += 2) d.setUint16(o, this.inp[i][(from + k) & MASK]); } this.sendFast(id, new Uint8Array(d.buffer, 0, o));
	} }
	onFast(from, bytes, now) {
		const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength); if (d.byteLength < 13) return; const type = d.getUint8(0), ep = d.getUint16(1);
		if (type === 1 && this.host) {
			const c = this.clients.get(from); if (!c) return; c.heard = now; const seq = d.getUint16(7), gap = (seq - c.seq) & 65535; if (c.seq < 0 || gap < 1000) { if (c.seq >= 0 && gap > 1) c.lost += gap - 1; c.seq = seq; } c.got++; if (c.got >= 120) { c.loss = c.lost / (c.got + c.lost); c.got = c.lost = 0; } c.ts = d.getUint32(3); c.at = now; c.rtt = d.getUint16(9); if (ep !== (this.epoch & 65535)) return;
			let o = 15; for (let i = 0; i < NP; i++, o += 4) c.ack[i] = Math.max(c.ack[i], Math.min(this.have[i], d.getInt32(o))); const n = d.getUint8(o++); for (let s = 0; s < n && o + 6 <= d.byteLength; s++) { const i = d.getUint8(o), t0 = d.getInt32(o + 1), k = d.getUint8(o + 5); o += 6; for (let j = 0; j < k && o + 2 <= d.byteLength; j++, o += 2) if (i < NP && this.seats[i] === 'remote' && this.owner[i] === from && t0 + j <= this.cur + 90) this.truth(i, t0 + j, d.getUint16(o) & 0x1fff); }
			for (let i = 0; i < NP; i++) if (this.owner[i] === from) this.q[i] = quality(c, this.cur - this.have[i]);
		} else if (type === 2 && !this.host) {
			if (ep !== (this.epoch & 65535)) return; const hc = d.getInt32(3), ts = d.getUint32(7), hold = d.getUint16(11); if (hc >= this.hostCur) { this.hostCur = hc; this.hostAt = now; } if (ts) { const r = ((Math.round(now) >>> 0) - ts) - hold; if (r >= 0 && r < 5000) { this.rtt = this.rtt ? this.rtt * 0.92 + r * 0.08 : r; this.jit = this.jit * 0.92 + Math.abs(r - this.rtt) * 0.08; } } let o = 13; for (let i = 0; i < NP; i++) { const ms = d.getUint8(o++), b = d.getUint8(o++); this.q[i] = b === 15 ? null : { ms: ms * 4, bars: b & 7, away: b & 8 }; } for (let i = 0; i < NP; i++) { const t0 = d.getInt32(o), n = d.getUint8(o + 4); o += 5; if (t0 > this.have[i] && n) { /* a hole: wait for the next packet, which starts from what we have */ } for (let k = 0; k < n && o + 2 <= d.byteLength; k++, o += 2) this.truth(i, t0 + k, d.getUint16(o)); }
			this.delay = this.rtt + this.jit < 45 ? 1 : this.rtt + this.jit < 110 ? 2 : 3;
		}
	}
}
export const ints = (d) => { const u = d instanceof Uint8Array ? d : new Uint8Array(d.buffer || d, d.byteOffset || 0, d.byteLength); return new Int32Array(u.slice().buffer); };
export function quality(c, lag) { const ms = c.rtt, s = ms + c.loss * 900 + Math.max(0, lag - 14) * 12; return { ms, bars: s < 80 ? 4 : s < 150 ? 3 : s < 240 ? 2 : 1, away: 0 }; }
