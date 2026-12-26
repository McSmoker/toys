// All sound, made on the spot. A small band that plays more the better you fight, and layered hits.
import { G, E, P, SC, T, NP, eb, pb } from '../sim/core.js';
import { MOVES, FIGHTERS } from '../sim/moves.js';
import { ENEMIES, PROPS, SHOTS } from '../sim/things.js';

const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
// One tune per floor. Patterns are 16 steps: numbers are scale steps, '.' is a rest. b bass, c chord roots (one a bar), l lead over 2 bars.
const SC_ = { dor: [0, 2, 3, 5, 7, 9, 10], min: [0, 2, 3, 5, 7, 8, 10], mix: [0, 2, 4, 5, 7, 9, 10], blu: [0, 3, 5, 6, 7, 10, 12], phr: [0, 1, 3, 5, 7, 8, 10], lyd: [0, 2, 4, 6, 7, 9, 11] };
const TUNES = [
	{ bpm: 108, key: 40, sc: 'dor', b: '0..0.7.0..4.6.7.', k: 'x..x..x.x..x....', s: '....x.......x..x', c: [0, 0, 3, 4], l: '7.6.4...3.4.0...7.6.7.9.7.......', w: 'square' },
	{ bpm: 116, key: 38, sc: 'mix', b: '0.0..0.4.0.5.4.3', k: 'x...x..xx...x...', s: '....x..x....x...', c: [0, 3, 0, 4], l: '4.4.5.4.2.0.....4.4.5.7.9.7.....', w: 'sawtooth' },
	{ bpm: 122, key: 43, sc: 'mix', b: '0.7.0.7.4.7.4.6.', k: 'x..x....x.x.....', s: '....x.......x.x.', c: [0, 5, 3, 4], l: '9.7.5.4.5...7...9.7.5.7.4.......', w: 'square' },
	{ bpm: 112, key: 41, sc: 'dor', b: '0..0..0.3..3.4.4', k: 'x.....x.x.x.....', s: '....x.......x...', c: [0, 3, 6, 4], l: '..7...7...6.4.....7...9.7.6.4.3.', w: 'triangle' },
	{ bpm: 128, key: 36, sc: 'phr', b: '0.0.0.1.0.0.3.1.', k: 'x...x...x...x...', s: '....x.......x..x', c: [0, 0, 1, 0], l: '0.3.4.3.1.......7.4.3.4.1.0.....', w: 'sawtooth' },
	{ bpm: 138, key: 40, sc: 'blu', b: '0.0.00.0.2.3.4.5', k: 'x..xx...x..xx...', s: '....x.......x...', c: [0, 0, 2, 1], l: '7.6.5.4.2.4.....7.6.5.7.9.......', w: 'sawtooth' },
	{ bpm: 104, key: 45, sc: 'lyd', b: '0...4...7.4.5.4.', k: 'x.....x...x.....', s: '....x.......x...', c: [0, 1, 4, 1], l: '7...9...8.7.4...3.4.7...9.......', w: 'triangle' },
	{ bpm: 118, key: 37, sc: 'min', b: '0..0..0.5..5..4.', k: 'x..x..x...x.....', s: '....x.......x.xx', c: [0, 5, 3, 4], l: '4...4.5.4.3.2...4...7.6.5.4.....', w: 'square' },
	{ bpm: 132, key: 38, sc: 'min', b: '0.00.0.00.03.4.6', k: 'x...x..xx...x.x.', s: '....x.......x..x', c: [0, 5, 2, 4], l: '7.9.7.6.7...4...7.9.B.9.7.6.4...', w: 'sawtooth' },
	{ bpm: 96, key: 43, sc: 'dor', b: '0.....4.3.....4.', k: 'x.......x.......', s: '....x.......x...', c: [0, 3, 5, 4], l: '4...7...6...4...3...4...0.......', w: 'triangle', calm: 1 }, // the lift, and the break room
];

const LEVEL = [0.9, 4, 6.5, 4.2, 4.5]; // drums and bass, hats and clav, horns, lead, percussion: each about as loud as the last

export class Audio {
	constructor(v) { this.vol = { master: 80, music: 60, sfx: 85, crowd: 60, mute: false, ...v }; this.ctx = null; this.tune = 9; this.step = 0; this.next = 0; this.heat = 0; this.want = 0; this.last = new Map(); this.boss = 0; this.duck = 0; }
	start() { // browsers only allow this after a click or a key
		if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; try { this.ctx = new AC({ latencyHint: 'interactive' }); } catch { return; } const c = this.ctx, gain = (to) => { const g = c.createGain(); g.connect(to); return g; };
		this.comp = c.createDynamicsCompressor(); this.comp.threshold.value = -14; this.comp.ratio.value = 5; this.comp.attack.value = 0.002; this.comp.release.value = 0.12; this.comp.connect(c.destination); this.master = gain(this.comp); this.bus = { music: gain(this.master), sfx: gain(this.master), crowd: gain(this.master) }; this.lay = [0, 1, 2, 3, 4].map(() => gain(this.bus.music));
		const n = c.sampleRate * 2, b = (this.noise = c.createBuffer(1, n, c.sampleRate)), d = b.getChannelData(0); let s = 12345; for (let i = 0; i < n; i++) { s = (s * 1103515245 + 12345) & 0x7fffffff; d[i] = s / 0x40000000 - 1; }
		// The crowd: a murmur that swells
		const cn = c.createBufferSource(); cn.buffer = b; cn.loop = true; const f1 = c.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 520; f1.Q.value = 0.7; this.crowdG = gain(this.bus.crowd); this.crowdG.gain.value = 0; this.crowdF = f1; cn.connect(f1); f1.connect(this.crowdG); cn.start();
		this.apply(); this.next = c.currentTime + 0.1; this.timer = setInterval(() => this.sched(), 40);
	}
	apply() { if (!this.ctx) return; const v = this.vol, t = this.ctx.currentTime, q = (x) => (x / 100) ** 1.6; this.master.gain.setTargetAtTime(v.mute ? 0 : q(v.master), t, 0.02); this.bus.music.gain.setTargetAtTime(q(v.music) * 0.5, t, 0.02); this.bus.sfx.gain.setTargetAtTime(q(v.sfx), t, 0.02); this.bus.crowd.gain.setTargetAtTime(q(v.crowd) * 0.5, t, 0.02); }

	// ---- voices
	osc(type, f0, f1, t, len, g, to, o = {}) { const c = this.ctx, s = c.createOscillator(), a = c.createGain(); s.type = type; s.frequency.setValueAtTime(Math.max(20, f0), t); if (f1 !== f0) s.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + (o.glide || len)); a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g, t + (o.at || 0.002)); a.gain.exponentialRampToValueAtTime(0.0008, t + len); if (o.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(o.lp, t); if (o.lp2) f.frequency.exponentialRampToValueAtTime(o.lp2, t + len); f.Q.value = o.q || 1; s.connect(f); f.connect(a); } else s.connect(a); a.connect(to); s.start(t); s.stop(t + len + 0.02); return s; }
	nz(t, len, g, type, f0, f1, to, q = 1) { const c = this.ctx, s = c.createBufferSource(), a = c.createGain(), f = c.createBiquadFilter(); s.buffer = this.noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + len); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(0.0008, t + len); s.connect(f); f.connect(a); a.connect(to); s.start(t, Math.random() * 1.5); s.stop(t + len + 0.02); }
	// A grunt: two buzzing tones through a mouth-shaped filter
	voice(pitch, len = 0.12, up = 0.8, g = 0.12, vow = 900) { const t = this.now(), c = this.ctx, o = c.createOscillator(), f = c.createBiquadFilter(), a = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(pitch, t); o.frequency.exponentialRampToValueAtTime(pitch * up, t + len); f.type = 'bandpass'; f.Q.value = 3; f.frequency.setValueAtTime(vow * 0.7, t); f.frequency.linearRampToValueAtTime(vow, t + len * 0.4); a.gain.setValueAtTime(0.001, t); a.gain.linearRampToValueAtTime(g * 2.2, t + 0.012); a.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(f); f.connect(a); a.connect(this.bus.sfx); o.start(t); o.stop(t + len + 0.02); }
	now() { return this.ctx.currentTime; }

	// ---- the band
	note(T, n, oct = 0) { const s = SC_[T.sc], d = parseInt(n, 16); return T.key + oct * 12 + s[d % 7] + 12 * Math.floor(d / 7); }
	sched() {
		const c = this.ctx; if (!c || c.state !== 'running') return; this.heat += (this.want - this.heat) * 0.06; const h = this.heat, t0 = c.currentTime, on = [1, h > 0.18, h > 0.4, h > 0.62, h > 0.82]; this.lay.forEach((g, i) => g.gain.setTargetAtTime(on[i] ? LEVEL[i] : 0, t0, 0.15)); if (this.next < t0 - 0.3) this.next = t0 + 0.05;
		while (this.next < t0 + 0.14) { const T = TUNES[this.tune], d = 60 / T.bpm / 4; this.play(T, this.step, this.next + (this.step & 1 ? d * 0.14 : 0), d); this.step = (this.step + 1) % 128; this.next += d; }
	}
	renderAll(n, sec, only) { this.lay.forEach((g, i) => { g.gain.value = only.includes(i) ? LEVEL[i] : 0; }); this.heat = only.length / 5; const T = TUNES[n], d = 60 / T.bpm / 4; for (let i = 0; i * d < sec; i++) this.play(T, i + 32, 0.02 + i * d, d); } // for the sound check in the tests
	play(T, st, t, d) {
		const i = st & 15, bar = (st >> 4) & 7, L = this.lay, C = T.c[bar & 3], fill = bar === 7 && i > 9;
		if (T.k[i] === 'x' || (this.boss && i % 4 === 0)) { this.osc('sine', 150, 44, t, 0.16, 0.85, L[0], { glide: 0.07 }); this.nz(t, 0.012, 0.25, 'highpass', 3000, 3000, L[0]); }
		if (T.s[i] === 'x' || fill) { this.nz(t, T.calm ? 0.07 : 0.13, T.calm ? 0.13 : 0.32, 'bandpass', 1900, 1200, L[0], 0.8); this.osc('triangle', 220, 150, t, 0.07, 0.22, L[0]); }
		const b = T.b[i]; if (b !== '.') { const n = this.note(T, b) + SC_[T.sc][C % 7]; this.osc('sawtooth', mtof(n), mtof(n), t, d * 1.7, 0.34, L[0], { lp: 900 + this.heat * 1500, lp2: 180, q: 6 }); this.osc('sine', mtof(n - 12), mtof(n - 12), t, d * 1.6, 0.26, L[0]); }
		this.nz(t, i % 4 === 2 ? 0.07 : 0.025, i & 1 ? 0.05 : 0.09, 'highpass', 8000, 8000, L[1]);
		if ('x.xx.x.x.xx.x.x.'[i] === 'x') { const n = T.key + 24 + SC_[T.sc][(C + [0, 4, 2, 6][(i + bar) & 3]) % 7]; this.osc('square', mtof(n), mtof(n), t, 0.06, 0.07, L[1], { lp: 2600, lp2: 500, q: 7 }); } // clav
		if ([3, 6, 11, 14].includes(i)) for (const k of [0, 2, 4, 6]) { const n = T.key + 24 + SC_[T.sc][(C + k) % 7] + (C + k > 6 ? 12 : 0); this.osc('sawtooth', mtof(n), mtof(n) * 0.995, t, 0.13, 0.055, L[2], { lp: 3200, lp2: 700 }); } // horns
		const l = T.l[st & 31]; if (l !== '.' && (bar >> 1) & 1 | (this.heat > 0.8)) { const n = this.note(T, l, 3); this.osc(T.w, mtof(n) * 0.97, mtof(n), t, d * 2.4, T.w === 'triangle' ? 0.16 : 0.075, L[3], { lp: 3500, glide: 0.04, at: 0.01 }); }
		if (i % 2 === 0 || i === 7) { this.nz(t, 0.04, 0.1, 'bandpass', i % 4 ? 5200 : 3600, 4000, L[4], 3); if (i === 0 && !(bar & 1)) this.nz(t, 0.9, 0.12, 'highpass', 5000, 7000, L[4]); }
	}
	// Called once a frame: which tune, and how hard to play
	mood(s) {
		if (!this.ctx) return; const sc = s ? s[G.scene] : -1; let tune = 9, want = 0.3;
		if (s && [SC.fight, SC.versus, SC.vsend, SC.train].includes(sc)) { tune = s[G.t4] ? 8 : s[G.mode] === 4 ? [2, 1, 7, 5, 4][s[G.arena]] ?? 0 : s[G.mode] === 5 ? 3 : s[G.floor]; let c = 0; for (let i = 0; i < NP; i++) if (s[pb(i)]) c = Math.max(c, s[pb(i) + P.combo]); want = s[G.boss] === 1 ? 0.72 + Math.min(0.28, c / 60) : s[G.wave] ? 0.34 + Math.min(0.66, c / 32) : 0.2; if (s[G.mode] === 4) want = 0.7 + Math.min(0.3, c / 20); }
		else if (sc === SC.story) want = 0.05; else if (sc === SC.choose) want = 0; else if (sc === SC.over) want = 0.45; this.want = want; this.boss = s && s[G.boss] === 1 ? 1 : 0; if (tune !== this.tune) { this.tune = tune; this.step = 0; }
		let fight = 0; if (s && sc === SC.fight) for (let n = NP; n < 60; n++) if (s[eb(n)] === T.enemy) fight++; this.cheer = (this.cheer || 0) * 0.985; const g = Math.min(0.5, 0.02 * fight * (tune === 9 ? 0 : 1) + this.cheer); this.crowdG.gain.setTargetAtTime(g, this.now(), 0.15); this.crowdF.frequency.setTargetAtTime(480 + this.cheer * 900, this.now(), 0.1);
	}

	// ---- effects
	thump(k, t = this.now()) { const S = this.bus.sfx, j = 0.92 + Math.random() * 0.16; this.osc('sine', (k > 1 ? 190 : 240) * j, k > 1 ? 38 : 70, t, 0.09 + k * 0.05, 0.35 + k * 0.17, S, { glide: 0.05 + k * 0.02 }); this.nz(t, 0.02 + k * 0.012, 0.34 + k * 0.08, 'highpass', 2400 * j, 1400, S); this.nz(t, 0.05 + k * 0.045, 0.3 + k * 0.12, 'bandpass', (k > 1 ? 700 : 1300) * j, 260, S, 0.9); if (k > 1) { this.osc('square', 95 * j, 40, t, 0.1, 0.16, S, { lp: 700 }); this.nz(t + 0.012, 0.16, 0.16, 'lowpass', 1600, 200, S); } if (k > 2) { this.osc('sine', 70, 28, t, 0.42, 0.6, S); this.nz(t, 0.35, 0.2, 'lowpass', 900, 90, S); } }
	tone(list, type = 'square', g = 0.09, len = 0.09, gap = 0.06) { const t = this.now(); list.forEach((n, i) => this.osc(type, mtof(n), mtof(n), t + i * gap, len, g, this.bus.sfx, { lp: 4000 })); }
	pitch(s, n) { const i = n < NP ? s[pb(n) + P.ch] : -1; return i >= 0 ? [260, 290, 340, 200, 165, 235, 125, 310][i] : 95 + ((s[eb(n) + E.k] * 37 + s[eb(n) + E.pal] * 29) % 190) * (ENEMIES[s[eb(n) + E.k]]?.boss ? 0.55 : 1); }
	event(e, s) {
		if (!this.ctx || this.ctx.state !== 'running') return; const t = this.now(), key = e.type + (e.type === 'hit' ? e.b & 255 : ''), lastAt = this.last.get(key) || 0; if (t - lastAt < (e.type === 'hit' ? 0.02 : 0.045)) return; this.last.set(key, t); const S = this.bus.sfx, a = e.a, b = e.b;
		const off = Math.abs((e.x - (s[G.cam] >> 8)) - 320) > 420; if (off && e.x) return;
		switch (e.type) {
			case 'hit': { const k = a & 3; this.thump(k); const v = b & 255; if (Math.random() < (k > 1 ? 0.8 : 0.3)) this.voice(this.pitch(s, v) * (0.92 + Math.random() * 0.16), k > 1 ? 0.2 : 0.09, k > 1 ? 0.55 : 0.85, k > 1 ? 0.17 : 0.1, 700 + Math.random() * 500); if (k > 1) this.cheer = Math.min(0.4, (this.cheer || 0) + 0.02 * k); if (a & 8) this.osc('sine', 880, 440, t, 0.12, 0.12, S); break; }
			case 'swing': { const mv = MOVES[a], h = mv && (mv.su > 9 || mv.slot[0] === 'H' || mv.str === 3); this.nz(t, h ? 0.16 : 0.08, h ? 0.13 : 0.07, 'bandpass', h ? 500 : 900, h ? 1700 : 2400, S, 1.6); if (h && b < NP && Math.random() < 0.55) this.voice(this.pitch(s, b) * 1.1, 0.1, 1.2, 0.09, 1000); break; }
			case 'tell': if (MOVES[a]?.su > 27) this.osc('square', 300, 520, t, 0.09, 0.035, S, { lp: 1500 }); break;
			case 'ko': this.thump(3); this.voice(this.pitch(s, b & 255), 0.42, 0.35, 0.2, 900); this.cheer = Math.min(0.5, (this.cheer || 0) + 0.08); break;
			case 'pko': this.thump(3); this.voice(this.pitch(s, a), 0.6, 0.3, 0.22, 800); this.tone([55, 51, 48], 'sawtooth', 0.09, 0.2, 0.13); break;
			case 'wall': this.thump(3); this.nz(t, 0.3, 0.3, 'lowpass', 700, 120, S); break; case 'slam': case 'stamp': this.thump(3); break; case 'tile': this.thump(2); this.nz(t, 0.25, 0.2, 'highpass', 1500, 3000, S); break;
			case 'thud': this.osc('sine', 110, 45, t, 0.13, 0.35, S); this.nz(t, 0.08, 0.14, 'lowpass', 800, 200, S); break; case 'bounce': this.osc('sine', 130, 60, t, 0.14, 0.4, S); this.nz(t, 0.06, 0.2, 'bandpass', 900, 300, S); break;
			case 'land': this.nz(t, 0.05, 0.07, 'lowpass', 900, 300, S); break; case 'jump': this.osc('triangle', 220, 420, t, 0.1, 0.07, S); break; case 'dodge': this.nz(t, 0.18, 0.13, 'bandpass', 1800, 500, S, 1.4); break; case 'step': this.nz(t, 0.03, 0.022, 'lowpass', 700, 300, S); break;
			case 'break': { const id = PROPS[a]?.id; if (['vase', 'monitor', 'cooler'].includes(id)) this.glass(0.5); else { this.nz(t, 0.18, 0.4, 'bandpass', 1100, 300, S, 0.7); this.osc('square', 160, 50, t, 0.12, 0.2, S, { lp: 900 }); } if (id === 'printer' || id === 'vending') this.tone([88, 81, 76], 'square', 0.04, 0.05, 0.04); break; }
			case 'glass': this.glass(1); this.cheer = 0.45; break; case 'shatter': this.glass(0.7); this.thump(2); break; case 'thunk': this.osc('triangle', 180, 90, t, 0.07, 0.22, S); this.nz(t, 0.04, 0.14, 'bandpass', 1500, 700, S); break;
			case 'boom': this.osc('sine', 90, 24, t, 0.6, 0.8, S); this.nz(t, 0.5, 0.5, 'lowpass', 2200, 80, S); break; case 'wave': if (a >= 0) { this.osc('sine', 80, 34, t, 0.3, 0.4, S); this.nz(t, 0.2, 0.16, 'lowpass', 600, 100, S); } break;
			case 'parry': this.osc('square', 1900, 1900, t, 0.18, 0.07, S); this.osc('triangle', 2850, 2850, t, 0.3, 0.12, S); this.nz(t, 0.05, 0.3, 'highpass', 5000, 5000, S); break; case 'block': this.osc('triangle', 520, 300, t, 0.08, 0.2, S); this.nz(t, 0.05, 0.16, 'bandpass', 2400, 1200, S); break; case 'crush': this.glass(0.4); this.thump(2); break;
			case 'arc': case 'shock': case 'zap': case 'zapon': for (let i = 0; i < 4; i++) this.osc('sawtooth', 900 + Math.random() * 1600, 200, t + i * 0.022, 0.03, 0.09, S); break; case 'zapwarn': case 'laser': this.osc('sine', 500, 1500, t, 0.35, 0.05, S); break;
			case 'steam': case 'hiss': this.nz(t, 0.5, 0.16, 'highpass', 3000, 5000, S); break; case 'splash': this.nz(t, 0.2, 0.2, 'bandpass', 1200, 400, S); break; case 'sizzle': case 'burn': this.nz(t, 0.25, 0.1, 'highpass', 4000, 6000, S); break; case 'heal': case 'revive': this.tone([72, 76, 79, 84], 'triangle', 0.11, 0.12, 0.05); break;
			case 'pick': if (a < 2) this.tone([88, 93], 'square', 0.05, 0.07, 0.05); else if (a === 5) this.tone([69, 73, 76, 81], 'square', 0.08, 0.13, 0.07); else this.tone([76, 81], 'triangle', 0.12, 0.09); break; case 'steal': this.tone([81, 78, 74, 70], 'square', 0.08, 0.08, 0.05); this.cheer = 0.4; break; case 'envdrop': this.tone([74, 69], 'triangle', 0.12, 0.1); break;
			case 'grab': this.nz(t, 0.06, 0.2, 'bandpass', 700, 400, S); break; case 'toss': case 'friendthrow': case 'itemthrow': case 'doublethrow': this.nz(t, 0.22, 0.16, 'bandpass', 500, 2200, S, 1.5); if (e.type === 'friendthrow') this.voice(this.pitch(s, b), 0.5, 1.5, 0.18, 1200); break; case 'lift': this.osc('triangle', 160, 260, t, 0.08, 0.14, S); break;
			case 'nopow': this.osc('square', 150, 90, t, 0.12, 0.08, S, { lp: 700 }); this.osc('square', 120, 70, t + 0.1, 0.14, 0.08, S, { lp: 600 }); break;
			case 'busy': this.osc('triangle', 300, 220, t, 0.05, 0.06, S); break;
			case 'spend': this.tone([57, 64, 69], 'sawtooth', 0.035, 0.16, 0.045); this.osc('sine', 70, 40, t, 0.3, 0.35, S); break;
			case 'special': { const n = MOVES[b].str; this.nz(t, 0.08 + n * 0.07, 0.07 + n * 0.035, 'bandpass', 1500 - n * 350, 1800 + n * 900, S, 1.5); this.tone(n === 1 ? [81] : n === 2 ? [76, 83] : [69, 76, 81, 88], 'square', 0.04, 0.07 + n * 0.02, 0.028); if (n > 1) this.voice(this.pitch(s, a) * (n === 3 ? 1.15 : 1), 0.08 * n, 1.05, 0.09 + n * 0.03); break; }
			case 'rule': if (b === 0 || b === 5 || b === 4) this.tone([84, 91], 'triangle', 0.04, 0.09, 0.05); else if (b === 2) this.osc('sine', 260, 620, t, 0.12, 0.16, S); break;
			case 'trap': this.osc('sine', 300, 700, t, 0.2, 0.12, S); break;
			case 'super': case 'duo': this.nz(t, 0.7, 0.2, 'bandpass', 300, 4000, S, 1); this.tone(e.type === 'duo' ? [57, 61, 64, 69, 73, 76] : [57, 64, 69, 76], 'sawtooth', 0.1, 0.24, 0.05); this.thump(2); break; case 'duobeat': this.thump(b === 99 ? 3 : 2); this.osc('sawtooth', 200, 60, t, 0.25, 0.2, S, { lp: 1200 }); break;
			case 'shoot': { const id = SHOTS[a]?.id; if (id === 'staple') { this.nz(t, 0.025, 0.2, 'highpass', 3500, 3500, S); this.osc('square', 700, 300, t, 0.03, 0.08, S); } else if (id === 'duck') this.osc('square', 700, 1000, t, 0.09, 0.07, S, { lp: 2500 }); else if (id === 'spark' || id === 'bolt') this.osc('sawtooth', 1400, 300, t, 0.12, 0.08, S); else this.nz(t, 0.1, 0.1, 'bandpass', 800, 1800, S); break; } case 'boing': this.osc('square', 500, 900, t, 0.1, 0.06, S, { lp: 2500 }); break;
			case 'phase': this.osc('sawtooth', 70, 50, t, 0.9, 0.3, S, { lp: 700 }); this.voice(90, 0.8, 0.7, 0.3, 600); this.thump(3); break; case 'crash': this.thump(3); this.glass(0.4); this.cheer = 0.45; break; case 'bossdown': this.osc('sine', 60, 22, t, 1.6, 0.9, S); this.tone([64, 68, 71, 76, 80, 83], 'square', 0.08, 0.35, 0.11); this.cheer = 0.5; break;
			case 'clear': this.tone([72, 76, 79], 'square', 0.06, 0.12, 0.07); break; case 'secret': this.tone([79, 78, 75, 69, 68, 76, 80, 84], 'triangle', 0.1, 0.1, 0.07); break; case 'teamj': this.tone([76 + Math.min(12, a), 83 + Math.min(12, a)], 'triangle', 0.09, 0.08, 0.04); break; case 'comboend': if (a > 9) this.tone([84, 79], 'triangle', 0.06, 0.08); break;
			case 'horn': for (const f of [310, 390]) this.osc('sawtooth', f, f, t, 0.4, 0.09, S, { lp: 1600 }); break; case 'tick': this.osc('square', 1200, 900, t, 0.03, 0.08, S); break; case 'clockstop': case 'clockup': case 'rewind': this.tone(e.type === 'rewind' ? [84, 77, 70, 63] : [70, 77, 84], 'triangle', 0.12, 0.14, 0.09); break;
			case 'ui': if (a === undefined) break; this.tone(b === 0 ? [81] : b === 3 ? [55, 50] : [76, 83], 'square', 0.045, 0.05, 0.05); break; case 'perk': this.tone([69, 73, 76, 81, 85], 'triangle', 0.12, 0.14, 0.05); break; case 'buy': this.tone([88, 93, 88], 'square', 0.05, 0.06, 0.05); this.nz(t + 0.2, 0.12, 0.25, 'lowpass', 500, 200, S); break; case 'ding': this.osc('triangle', 1318, 1318, t, 0.9, 0.2, S); this.osc('triangle', 1046, 1046, t + 0.25, 1.1, 0.2, S); break;
			case 'report': for (let i = 0; i < 8; i++) this.nz(t + i * 0.1, 0.02, 0.12, 'highpass', 3000, 3000, S); this.nz(t + 1, 0.1, 0.5, 'lowpass', 600, 200, S); break; case 'round': case 'fight': this.tone(e.type === 'fight' ? [76, 88] : [64, 71], 'square', 0.09, 0.2, 0.09); this.cheer = 0.4; break; case 'roundend': case 'ending': this.tone([64, 68, 71, 76], 'square', 0.08, 0.3, 0.12); this.cheer = 0.45; break; case 'gameover': this.tone([60, 56, 53, 48], 'sawtooth', 0.09, 0.35, 0.22); break;
			case 'tutok': case 'tutdone': this.tone([76, 80, 83, 88], 'triangle', 0.11, 0.12, 0.06); break; case 'taunt': case 'skill': this.voice(this.pitch(s, e.type === 'skill' ? a : a), 0.09, 1.2, 0.14); this.lateVoice(this.pitch(s, a)); break; case 'slip': this.osc('triangle', 500, 1400, t, 0.2, 0.1, S); break; case 'sickday': this.tone([60, 67, 72, 79], 'triangle', 0.12, 0.16, 0.08); break; case 'search': this.nz(t, 0.15, 0.12, 'bandpass', 2600, 3800, S); break;
		}
	}
	lateVoice(p) { setTimeout(() => this.ctx && this.voice(p * 0.9, 0.16, 0.8, 0.14, 1200), 110); }
	talk(who) { if (!this.ctx || this.ctx.state !== 'running') return; const p = [210, 150, 120, 260, 95, 180, 300][who % 7]; this.voice(p * (0.9 + Math.random() * 0.3), 0.05, 0.95, 0.07, 800 + Math.random() * 700); }
	glass(k) { const t = this.now(), S = this.bus.sfx; this.nz(t, 0.3 * k + 0.1, 0.45 * k, 'highpass', 3500, 6000, S); for (let i = 0; i < 9 * k; i++) this.osc('triangle', 2200 + Math.random() * 3800, 2000 + Math.random() * 2500, t + Math.random() * 0.25, 0.09 + Math.random() * 0.1, 0.06, S); }
	ui(k = 0) { if (this.ctx && this.ctx.state === 'running') this.tone(k === 1 ? [76, 83] : k === 2 ? [55, 50] : [81], 'square', 0.04, 0.05, 0.05); }
}
