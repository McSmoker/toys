// A running match, from Low Tide. Lockstep: numbered turns, one per tick, hold every player's orders. The host (or this browser, when
// playing alone) makes the turns; everyone applies the same turns to the same simulation.
import { createSim, step, checksum } from '../sim/sim.js';
import { save, load } from '../sim/snapshot.js';

const TICK = 100;
// Timers in background tabs are slowed to once a second or worse; a worker's timer is not.
function ticker(ms, f) {
	try {
		const w = new Worker(URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`], { type: 'text/javascript' })));
		w.onmessage = f;
		return () => w.terminate();
	} catch { const i = setInterval(f, ms); return () => clearInterval(i); }
}

export class Session {
	// role: 'solo' | 'host' | 'client' | 'replay'
	constructor({ set, role = 'solo', me = 0, snap = null, log = null, end = 0 }) {
		this.set = set; this.role = role; this.me = me;
		this.base = snap; // the state this recording starts from, or null for the beginning
		this.sim = snap ? load(snap) : createSim(set);
		this.from = this.sim.tick;
		this.log = log || []; // [[tick, [[player, order], ...]], ...]
		this.end = end;
		this.queue = []; // turns received and not yet simulated
		this.pending = []; // orders waiting for the next turn (host and solo)
		this.speed = set.speed || 1; this.paused = false; this.acc = 0; this.clock = performance.now(); this.stepAt = this.clock;
		this.h = { step: [], over: [], desync: [], send: null, turn: null };
		this.hashes = new Map(); this.desyncs = 0; this.over = false; this.lag = 0;
		this.keys = []; // replay keyframes [[tick, snapshot]]
		if (role === 'replay') { this.at = 0; this.keys.push([this.sim.tick, save(this.sim)]); }
		this.stopTimer = ticker(role === 'client' ? 250 : 25, () => this.pump(true));
	}
	on(ev, f) { this.h[ev].push(f); return this; }
	emit(ev, ...a) { for (const f of this.h[ev]) f(...a); }

	order(o) { // from this browser's player
		if (this.role === 'replay' || this.me < 0) return;
		if (this.role === 'client') this.h.send({ t: 'o', o }); else this.pending.push([this.me, o]);
	}
	inject(p, o) { this.pending.push([p, o]); } // host only: orders of others, and system orders with p = -1

	pump(fromTimer) {
		const now = performance.now();
		const dt = Math.min(1500, now - this.clock);
		this.clock = now;
		if (this.dead) return;
		if (this.h.ping && now - (this.pinged || 0) > 2000) { this.pinged = now; this.h.ping(); }
		if (this.role === 'client') {
			// behind: run faster. Hidden: nobody watches, so just keep up.
			const n = this.queue.length, hidden = typeof document !== 'undefined' && document.hidden;
			if (hidden || n > 40) { const until = now + (hidden ? 200 : 24); while (this.queue.length && performance.now() < until) this.advance(this.queue.shift()); return; }
			this.acc += dt * this.speed * (n > 12 ? 4 : n > 5 ? 2 : n > 3 ? 1.3 : n === 0 ? 0.9 : 1);
			let k = 0;
			while (this.queue.length && this.acc >= TICK && k++ < 12) { this.acc -= TICK; this.advance(this.queue.shift()); }
			if (!this.queue.length && this.acc > TICK) this.acc = TICK;
			return;
		}
		if (this.paused) return;
		this.acc += dt * this.speed;
		let k = 0;
		const until = now + 60;
		while (this.acc >= TICK && k++ < 60 && performance.now() < until) {
			this.acc -= TICK;
			if (this.role === 'replay') { if (!this.replayStep()) { this.paused = true; this.acc = 0; break; } continue; }
			const orders = this.pending;
			this.pending = [];
			if (this.h.turn) this.h.turn({ t: 'T', n: this.sim.tick, o: orders });
			this.advance(orders);
		}
		if (this.acc > TICK * 10) this.acc = TICK; // this computer cannot keep up; do not spiral
	}
	receive(msg) { // client: a numbered turn
		const want = this.sim.tick + this.queue.length;
		if (msg.n < want) return;
		if (msg.n > want) { this.h.send({ t: 'resync', why: 'gap' }); return; }
		this.queue.push(msg.o);
		if (typeof document !== 'undefined' && document.hidden) this.pump();
	}
	advance(orders) {
		const s = this.sim;
		if (orders.length && this.role !== 'replay') this.log.push([s.tick, orders]);
		step(s, orders);
		this.stepAt = performance.now();
		if (this.role !== 'solo' && this.role !== 'replay' && s.tick % 10 === 0) {
			const h = checksum(s);
			this.hash = h;
			if (this.role === 'client') this.h.send({ t: 'c', n: s.tick, h }); else { this.hashes.set(s.tick, h); if (this.hashes.size > 900) this.hashes.delete(this.hashes.keys().next().value); }
		}
		this.emit('step', s);
		if (s.over && !this.over) { this.over = true; this.emit('over', s); }
	}
	check(n, h) { // host: compare a player's checksum; false = that player needs the full state
		const mine = this.hashes.get(n);
		return mine === undefined || mine === h;
	}
	resync(text) { // client: throw the state away and take the host's
		this.sim = load(text);
		this.queue = this.queue.length ? [] : this.queue;
		this.log = []; this.base = text; this.from = this.sim.tick;
		this.over = !!this.sim.over;
		this.acc = 0;
	}
	snapshot() { return save(this.sim); }
	record() { return { v: 1, set: this.set, base: this.base, log: this.log, end: this.sim.tick, hash: checksum(this.sim) }; }
	alpha() { return this.paused && this.role !== 'client' ? 1 : Math.min(1, ((performance.now() - this.stepAt) * this.speed) / TICK); }

	// --- replay
	replayStep() {
		const s = this.sim;
		if (s.tick >= this.end) return false;
		while (this.at < this.log.length && this.log[this.at][0] < s.tick) this.at++;
		const o = this.at < this.log.length && this.log[this.at][0] === s.tick ? this.log[this.at][1] : [];
		this.advance(o);
		if (this.sim.tick % 1200 === 0 && !this.keys.some((k) => k[0] === this.sim.tick)) this.keys.push([this.sim.tick, save(this.sim)]);
		return true;
	}
	seek(tick) {
		tick = Math.max(this.from, Math.min(this.end, tick));
		let best = this.keys[0];
		for (const k of this.keys) if (k[0] <= tick && k[0] > best[0]) best = k;
		if (tick < this.sim.tick || best[0] > this.sim.tick) { this.sim = load(best[1]); this.at = 0; this.over = false; }
		while (this.sim.tick < tick && this.replayStep());
		this.sim.ev = [];
	}
	close() { this.dead = true; this.stopTimer(); }
}
