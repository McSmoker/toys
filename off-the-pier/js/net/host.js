// Runs the game in the host's browser. Everybody, the host too, only sees what is sent from here.
import { TPS } from '../data/numbers.js';
import { ORDER } from '../data/classes.js';
import { packSnap } from './pack.js';
// Timers in background tabs are slowed down; a worker's timer is not. (from one-shot-rts)
function ticker(ms, f) { try { const w = new Worker(URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`], { type: 'text/javascript' }))); w.onmessage = f; return () => w.terminate(); } catch { const i = setInterval(f, ms); return () => clearInterval(i); } }
export class Host {
	constructor(sim, { send, fast }) { this.sim = sim; this.send = send; this.fast = fast; this.old = {}; this.acc = 0; this.ms = 0; this.bytes = 0; this.clock = performance.now(); this.stop = ticker(8, () => this.pump()); }
	sit(i, name, cls) { // the class you asked for, if nobody has it; with three or four they repeat
		const used = this.sim.players.filter(Boolean).map((p) => p.cls), want = ORDER.includes(cls) ? cls : ORDER[0]; if (this.sim.players[i]) this.sim.leave(i);
		const p = this.sim.join(i, name, used.length && used.every((c) => c === want) ? ORDER.find((c) => c !== want) : want); this.send(i, { t: 'all', k: this.sim.tick, s: this.sim.pub(), mode: this.sim.modeOf(p) });
	}
	stand(i) { this.sim.leave(i); }
	input(i, m) { this.sim.input(i, m); }
	act(i, m) { if (!m || typeof m !== 'object') return; if (i !== 0) m.host = 0; this.sim.act(i, m); }
	pump() { const now = performance.now(), dt = Math.min(500, now - this.clock); this.clock = now; if (this.dead) return; this.acc += (dt * TPS) / 1000; let k = 0; while (this.acc >= 1 && k++ < 8) { this.acc--; this.tick(); } if (this.acc > 12) this.acc = 0; }
	tick() {
		const s = this.sim, t0 = performance.now(); s.step(); let st = null; if (s.tick % 6 === 0) { const pub = s.pub(); for (const k in pub) { const j = JSON.stringify(pub[k]); if (this.old[k] !== j) { this.old[k] = j; (st ??= {})[k] = pub[k]; } } }
		const ev = s.ev.splice(0); if (st || ev.length) for (const p of s.players) if (p) this.send(p.i, { t: 'n', k: s.tick, ...(st && { s: st }), ...(ev.length && { ev }) });
		const b = packSnap(s); this.fast(-1, [b]); if (s.tick % 3 === 0) { this.bytes = b.byteLength; this.fast(-2, [b]); } this.ms += (performance.now() - t0 - this.ms) * 0.02;
	}
	close() { this.dead = true; this.stop(); }
}
