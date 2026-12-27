// Runs the night in the host's browser: fixed ticks, computer players, and for every seat only what that seat may know.
import { createNight, step } from '../sim/night.js';
import { viewFor, eventsFor } from '../sim/view.js';
import { Bot, STYLE_NAMES, THINK, moodOf } from '../sim/bots.js';
import { allReady, lastDay } from '../sim/run.js';
import { TPS } from '../data/numbers.js';

// Timers in background tabs are slowed to once a second or worse; a worker's timer is not. (from one-shot-rts)
function ticker(ms, f) {
	try { const w = new Worker(URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`], { type: 'text/javascript' }))); w.onmessage = f; return () => w.terminate(); } catch { const i = setInterval(f, ms); return () => clearInterval(i); }
}
const KNOWN = new Set(['at', 'torch', 'use', 'haul', 'shoot', 'hit', 'stop', 'cut', 'drop', 'jump', 'call', 'flick', 'buy', 'ready']);

export class Host {
	// seats: [{ name, bot }]; send(seat, { v, ev }) is called every tick for seats with a person in them
	constructor({ seed, seats, send, skip = '', run = null, next = null }) {
		this.next = next;
		this.night = createNight({ seed, seats, skip, run }); this.send = send; this.speed = 1; this.paused = false; this.inbox = []; this.seed = seed; this.styles = (this.night.run.seed ??= seed); this.ears = [[], [], [], []];
		this.bots = seats.map((p, i) => (p.bot || p.away ? this.makeBot(i) : null)); this.acc = 0; this.clock = performance.now(); this.stop = ticker(12, () => this.pump());
	}
	makeBot(i) { return new Bot(i, STYLE_NAMES[(this.styles + i * 3 + (this.styles >> 5)) % 4], this.seed + 31 * i + this.night.tick, { mood: moodOf(this.seed) }); }
	sit(i, person) { // a person drops out or comes back
		const d = this.night.divers[i]; d.own = false; d.use = false; d.haul = false; d.fix = null; if (person) { this.bots[i] = null; this.old(i); return; }
		const b = (this.bots[i] = this.makeBot(i)); b.yaw = d.yaw; b.pitch = d.pitch; b.torch = d.torch; b.up = d.mode === 'water'; b.depth = Math.max(8, -d.y); d.by = d.yaw; d.bp = d.pitch; this.ears[i] = [];
	}
	old(i) { this.catchUp = i; } // somebody who comes back also needs the blood that is already in the water
	act(i, a) { if (a && typeof a === 'object' && KNOWN.has(a.a) && this.inbox.length < 600) this.inbox.push([i, a]); }
	pump() {
		const now = performance.now(), dt = Math.min(1000, now - this.clock); this.clock = now; if (this.paused || this.dead) return;
		this.acc += (dt * this.speed * TPS) / 1000; let k = 0; while (this.acc >= 1 && k++ < 40) { this.acc--; this.tick(); } if (this.acc > 20) this.acc = 0;
	}
	tick() {
		const s = this.night, acts = this.inbox; this.inbox = []; if (s.phase === 'harbour' && this.next && !lastDay(s.run) && allReady(s.run)) { const f = this.next; this.next = null; setTimeout(() => { if (!this.dead) f(); }, 900); }
		this.bots.forEach((b, i) => { if (b && (s.tick + i) % THINK === 0) { for (const a of b.tick(viewFor(s, i), this.ears[i])) acts.push([i, a]); this.ears[i] = []; } }); step(s, acts);
		for (let i = 0; i < 4; i++) { const ev = eventsFor(s, i); if (this.bots[i]) { this.ears[i].push(...ev); continue; } if (this.catchUp === i) { this.catchUp = -1; for (const p of s.blood) ev.push({ k: 'blood', x: p.x, y: p.y, z: p.z, m: p.m, old: (s.tick - p.t) / TPS }); } if (s.phase !== 'harbour' || s.pt % 5 === 0 || ev.length) this.send(i, { v: viewFor(s, i), ev }); }
	}
	close() { this.dead = true; this.stop(); }
}
