// All sound is made on the spot. The building blocks come from ../one-shot-brawler, the tune is a small new one.
import { MOVES } from '../sim/moves.js';
const mtof = (m) => 440 * 2 ** ((m - 69) / 12), BPM = 124, KEY = 38, SCALE = [0, 2, 3, 5, 7, 9, 10];
const BASS = '0..0.0.4..3.4.6.0..0.0.7..6.4.3.', KICK = 'x..x..x.x..x....', SNARE = '....x.......x..x', LEAD = '7...6.4.7.8.....9...8.7.6.4.....', ROOT = [0, 0, 5, 4];
export class Audio {
	constructor() { this.ctx = null; this.on = true; this.last = new Map(); this.step = 0; this.next = 0; this.heat = 0.2; }
	start() { // browsers only allow this after a click or a key
		if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
		const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; try { this.ctx = new AC({ latencyHint: 'interactive' }); } catch { return; }
		const c = this.ctx, gain = (to, v) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }, comp = c.createDynamicsCompressor();
		comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.12; comp.connect(c.destination);
		this.master = gain(comp, this.on ? 0.7 : 0); this.sfx = gain(this.master, 0.8); this.music = gain(this.master, 0.22);
		const n = c.sampleRate * 2, d = (this.noise = c.createBuffer(1, n, c.sampleRate)).getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
		this.next = c.currentTime + 0.1; setInterval(() => this.sched(), 40);
	}
	toggle() { this.on = !this.on; if (this.master) this.master.gain.setTargetAtTime(this.on ? 0.7 : 0, this.ctx.currentTime, 0.02); }
	osc(type, f0, f1, t, len, g, to, o = {}) {
		const c = this.ctx, s = c.createOscillator(), a = c.createGain(); s.type = type; s.frequency.setValueAtTime(Math.max(20, f0), t); if (f1 !== f0) s.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + (o.glide || len));
		a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g, t + 0.002); a.gain.exponentialRampToValueAtTime(0.0008, t + len);
		if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; s.connect(f); f.connect(a); } else s.connect(a); a.connect(to); s.start(t); s.stop(t + len + 0.02);
	}
	nz(t, len, g, type, f0, f1, to, q = 1) {
		const c = this.ctx, s = c.createBufferSource(), a = c.createGain(), f = c.createBiquadFilter(); s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + len);
		a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0008, t + len); s.connect(f); f.connect(a); a.connect(to); s.start(t, Math.random() * 1.5); s.stop(t + len + 0.02);
	}
	tone(l, type = 'square', g = 0.09, len = 0.09, gap = 0.06) { const t = this.ctx.currentTime; l.forEach((n, i) => this.osc(type, mtof(n), mtof(n), t + i * gap, len, g, this.sfx, { lp: 4000 })); }
	thump(k) {
		const t = this.ctx.currentTime, S = this.sfx, j = 0.92 + Math.random() * 0.16; this.osc('sine', (k > 1 ? 190 : 240) * j, k > 1 ? 38 : 70, t, 0.09 + k * 0.05, 0.35 + k * 0.17, S, { glide: 0.05 + k * 0.02 });
		this.nz(t, 0.02 + k * 0.012, 0.34 + k * 0.08, 'highpass', 2400 * j, 1400, S); this.nz(t, 0.05 + k * 0.045, 0.3 + k * 0.12, 'bandpass', (k > 1 ? 700 : 1300) * j, 260, S, 0.9);
		if (k > 2) { this.osc('sine', 70, 28, t, 0.42, 0.6, S); this.nz(t, 0.35, 0.2, 'lowpass', 900, 90, S); }
	}
	sched() {
		const c = this.ctx, d = 60 / BPM / 4; if (c.state !== 'running') return; if (this.next < c.currentTime - 0.3) this.next = c.currentTime + 0.05;
		while (this.next < c.currentTime + 0.14) { this.note(this.step, this.next + (this.step & 1 ? d * 0.14 : 0), d); this.step = (this.step + 1) % 128; this.next += d; } this.heat += (0.2 - this.heat) * 0.004;
	}
	note(st, t, d) { // the lead only joins in when the fight gets warm
		const i = st & 15, M = this.music, n = (x, o) => { const v = parseInt(x, 10); return KEY + o * 12 + SCALE[v % 7] + 12 * Math.floor(v / 7); }, b = BASS[st & 31], l = LEAD[st & 31];
		if (KICK[i] === 'x') this.osc('sine', 150, 44, t, 0.16, 0.85, M, { glide: 0.07 }); if (SNARE[i] === 'x') this.nz(t, 0.12, 0.32, 'bandpass', 1900, 1200, M, 0.8); this.nz(t, i % 4 === 2 ? 0.07 : 0.025, 0.1, 'highpass', 8000, 8000, M);
		if (b !== '.') { const f = mtof(n(b, 0) + SCALE[ROOT[(st >> 4) & 3]]); this.osc('sawtooth', f, f, t, d * 1.7, 0.36, M, { lp: 500 + this.heat * 1600 }); }
		if (this.heat > 0.45 && l !== '.') this.osc('square', mtof(n(l, 2)), mtof(n(l, 2)), t, d * 2.2, 0.1, M, { lp: 2600 });
	}
	event(e) {
		if (!this.ctx || this.ctx.state !== 'running') return; const t = this.ctx.currentTime, k = e.type, S = this.sfx, a = e.a; if (t - (this.last.get(k) ?? -1) < (k === 'hit' ? 0.02 : 0.045)) return; this.last.set(k, t);
		switch (k) {
			case 'hit': this.thump(a & 3); this.heat = Math.min(1, this.heat + 0.07); break;
			case 'swing': { const h = MOVES[a].su > 9 || MOVES[a].rank === 3; this.nz(t, h ? 0.16 : 0.08, h ? 0.13 : 0.07, 'bandpass', h ? 500 : 900, h ? 1700 : 2400, S, 1.6); break; }
			case 'block': this.osc('triangle', 520, 300, t, 0.08, 0.22, S); this.nz(t, 0.05, 0.16, 'bandpass', 2400, 1200, S); break;
			case 'perfect': this.osc('square', 1900, 1900, t, 0.18, 0.07, S); this.osc('triangle', 2850, 2850, t, 0.3, 0.14, S); this.nz(t, 0.05, 0.3, 'highpass', 5000, 5000, S); break;
			case 'ko': this.thump(3); this.nz(t, 0.5, 0.4, 'lowpass', 2200, 80, S); break;
			case 'bounce': this.thump(2); break;
			case 'thud': this.osc('sine', 110, 45, t, 0.13, 0.35, S); this.nz(t, 0.08, 0.14, 'lowpass', 800, 200, S); break;
			case 'jump': case 'djump': this.osc('triangle', 220, 420, t, 0.1, 0.07, S); break;
			case 'land': this.nz(t, 0.05, 0.07, 'lowpass', 900, 300, S); break;
			case 'dash': this.nz(t, 0.1, 0.24, 'bandpass', 3200, 600, S, 1.2); this.osc('sine', 260, 90, t, 0.07, 0.16, S); break;
			case 'grab': this.nz(t, 0.06, 0.24, 'bandpass', 700, 400, S); break;
			case 'tech': this.tone([76, 83], 'triangle', 0.14); break;
			case 'shot': if (a <= 3) this.osc('square', 900, 1500, t, 0.09, 0.06, S, { lp: 3000 }); else { this.nz(t, 0.03, 0.3, 'highpass', 3000, 3000, S); this.osc('triangle', 1500, 1100, t, 0.04, 0.16, S); } break; // squeak or clack
			case 'super': this.osc('sawtooth', 110, 880, t, 0.5, 0.16, S, { lp: 2400 }); this.tone([62, 69, 74, 81], 'square', 0.08, 0.2, 0.07); break;
			case 'counter': this.tone([81, 88], 'triangle', 0.16, 0.16); break;
			case 'raise': this.tone([74, 78, 81], 'triangle', 0.16, 0.09, 0.045); break;
			case 'chip': this.osc('triangle', 2100, 2600, t, 0.05, 0.1, S); break;
			case 'cash': this.thump(3); this.tone([81, 86, 90, 93, 98], 'square', 0.09, 0.16, 0.05); break;
			case 'lost': this.tone([69, 65, 60], 'sawtooth', 0.07, 0.14, 0.09); break;
			case 'tell': { const n = [0, 79, 67, 86, 74, 91, 84, 62][a], up = a === 2 ? -5 : 5; this.osc('square', mtof(n), mtof(n), t, 0.07, 0.09, S, { lp: 3500 }); this.osc('square', mtof(n + up), mtof(n + up), t + 0.07, 0.1, 0.09, S, { lp: 3500 }); break; }
			case 'hop': this.osc('triangle', 200, 900, t, 0.24, 0.2, S); this.nz(t, 0.25, 0.2, 'bandpass', 600, 3000, S); break;
			case 'dropin': this.osc('sawtooth', 1400, 200, t, 0.3, 0.12, S, { lp: 3000 }); this.nz(t, 0.3, 0.25, 'bandpass', 4000, 500, S); break;
			case 'tagin': this.thump(3); this.tone([69, 76, 81, 88], 'square', 0.1, 0.2, 0.05); this.heat = 1; break;
			case 'revive': this.tone([69, 73, 76, 81], 'triangle', 0.16, 0.14, 0.06); break;
			case 'break': this.thump(3); this.nz(t, 0.4, 0.3, 'highpass', 3000, 5000, S); this.tone([81, 77, 74], 'square', 0.08, 0.12, 0.06); break;
			case 'armor': this.osc('triangle', 1700, 1500, t, 0.09, 0.16, S); break;
			case 'clear': this.tone([74, 78, 81, 86], 'square', 0.08, 0.14, 0.07); break;
			case 'onward': this.tone([62, 69, 74], 'square', 0.07, 0.14, 0.09); break;
			case 'area': this.tone(a > 2 ? [50, 49, 50, 44] : [62, 65, 69], 'square', 0.08, 0.16, a > 2 ? 0.14 : 0.07); break;
			case 'wipe': this.tone([64, 60, 57, 52], 'sawtooth', 0.07, 0.2, 0.12); break;
			case 'nopow': this.osc('square', 150, 90, t, 0.12, 0.08, S, { lp: 700 }); break;
			case 'go': this.tone([74, 81], 'square', 0.08, 0.14, 0.08); break;
			case 'enter': case 'round': this.tone([62, 65, 69], 'square', 0.07, 0.1, 0.07); break;
		}
	}
}
