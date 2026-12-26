// All sound is made here, with oscillators and noise. No files. Built on Low Tide's voices, with the brawler's layered hits.
export class Audio {
	constructor(prefs) { // { master, music, sfx, voice, mute }
		this.p = prefs; this.ctx = null; this.heat = 0; this.last = {}; this.near = () => [1, 0]; this.playing = false;
		for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => this.wake());
	}
	wake() {
		if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
		const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
		const c = (this.ctx = new A({ latencyHint: 'interactive' })), comp = c.createDynamicsCompressor();
		comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.12;
		this.out = c.createGain(); this.out.connect(comp).connect(c.destination); this.bus = {};
		for (const k of ['music', 'sfx', 'voice']) { this.bus[k] = c.createGain(); this.bus[k].connect(this.out); }
		const n = c.sampleRate * 2, b = (this.noise = c.createBuffer(1, n, c.sampleRate)), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
		this.volumes(); this.step = 0; this.at = c.currentTime + 0.1; this.timer = setInterval(() => this.music(), 60);
	}
	volumes() { if (!this.ctx) return; const p = this.p, t = this.ctx.currentTime; this.out.gain.setTargetAtTime(p.mute ? 0 : p.master, t, 0.03); this.bus.music.gain.setTargetAtTime(p.music * 0.45, t, 0.05); this.bus.sfx.gain.setTargetAtTime(p.sfx, t, 0.03); this.bus.voice.gain.setTargetAtTime(p.voice * 0.8, t, 0.03); }
	tone(o) { // { f, f2, t, d, v, type, bus, pan, a, lp, lp2, q }
		const c = this.ctx; if (!c) return; const t = o.t ?? c.currentTime, g = c.createGain(), s = c.createOscillator();
		s.type = o.type || 'square'; s.frequency.setValueAtTime(o.f, t); if (o.f2) s.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t + o.d);
		g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.v, t + (o.a || 0.003)); g.gain.exponentialRampToValueAtTime(0.0005, t + o.d);
		let n = s; if (o.lp) { const q = c.createBiquadFilter(); q.type = o.ft || 'lowpass'; q.frequency.setValueAtTime(o.lp, t); if (o.lp2) q.frequency.exponentialRampToValueAtTime(o.lp2, t + o.d); q.Q.value = o.q || 1; n = n.connect(q); }
		n.connect(g); this.pan(g, o); s.start(t); s.stop(t + o.d + 0.02);
	}
	hiss(o) { // filtered noise
		const c = this.ctx; if (!c) return; const t = o.t ?? c.currentTime, s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain();
		s.buffer = this.noise; s.loop = true; q.type = o.type || 'lowpass'; q.frequency.setValueAtTime(o.f, t); if (o.f2) q.frequency.exponentialRampToValueAtTime(Math.max(30, o.f2), t + o.d); q.Q.value = o.q || 0.8;
		g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.v, t + (o.a || 0.002)); g.gain.exponentialRampToValueAtTime(0.0005, t + o.d);
		s.connect(q).connect(g); this.pan(g, o); s.start(t, Math.random()); s.stop(t + o.d + 0.02);
	}
	pan(g, o) { const b = this.bus[o.bus || 'sfx']; if (o.pan && this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, o.pan)); g.connect(p).connect(b); } else g.connect(b); }

	// a sound somewhere on the floor; quieter away from the camera
	world(name, x, z, extra) {
		if (!this.ctx || this.p.mute) return;
		const [v, pan] = this.near(x, z); if (v < 0.04) return;
		const now = this.ctx.currentTime, gap = { hit: 0.05, chip: 0.05, ric: 0.15, labelers: 0.04, cart: 0.04 }[name] ?? 0.03;
		if (now - (this.last[name] || 0) < gap) return; this.last[name] = now;
		const r = 0.92 + Math.random() * 0.16, H = (f, f2, d, g, type, o) => this.hiss({ pan, f: f * r, f2, d, v: g * v, type, ...o }), T = (f, f2, d, g, type, o) => this.tone({ pan, f: f * r, f2, d, v: g * v, type, ...o });
		switch (name) {
			case 'temps': case 'stapler': H(3400, 900, 0.05, 0.3, 'bandpass'); T(620, 160, 0.05, 0.16, 'square', { lp: 1800 }); T(1900, 1500, 0.02, 0.07, 'square', { t: now + 0.035 }); this.heat += 0.004; break; // ka-chunk
			case 'closers': H(5200, 2200, 0.028, 0.22, 'bandpass'); T(980, 420, 0.03, 0.09, 'square', { lp: 3000 }); this.heat += 0.003; break; // tick-tick-tick
			case 'baristas': case 'sugar': H(6500, 3000, 0.05, 0.1, 'highpass'); break;
			case 'handymen': H(1500, 240, 0.11, 0.42, 'lowpass'); T(210, 60, 0.1, 0.36, 'triangle'); H(6000, 3000, 0.05, 0.14, 'highpass', { t: now + 0.05 }); this.heat += 0.007; break; // compressed air
			case 'labelers': H(2100, 420, 0.07, 0.36, 'bandpass'); T(132, 66, 0.07, 0.4, 'sawtooth', { lp: 900 }); this.heat += 0.007; break; // heavy, low
			case 'cart': T(420, 190, 0.07, 0.2, 'triangle'); T(840, 500, 0.04, 0.07, 'sine'); this.heat += 0.005; break; // twang
			case 'hit': H(900, 200, 0.06, 0.24, 'lowpass'); T(180, 80, 0.06, 0.2, 'sine'); break;
			case 'chip': if (extra === 'glass') T(3600, 3000, 0.07, 0.09, 'sine'); else if (extra === 'gong') { T(196, 192, 1.1, 0.16, 'sine'); T(293, 288, 0.8, 0.08, 'sine'); } else if (extra === 'copier' || extra === 'cabinet' || extra === 'counter') { T(1700, 1250, 0.09, 0.09, 'triangle'); T(2650, 2300, 0.05, 0.05, 'sine'); } else if (extra === 'plant') H(4200, 1800, 0.05, 0.12, 'bandpass'); else { H(1300, 500, 0.045, 0.26, 'bandpass', { q: 3 }); T(340, 190, 0.035, 0.13, 'triangle'); } break;
			case 'ric': T(2600, 900, 0.16, 0.05, 'sine'); break;
			case 'down': T(330, 92, 0.26, 0.2, 'sawtooth', { lp: 900, lp2: 300 }); H(500, 120, 0.13, 0.32, 'lowpass', { t: now + 0.17 }); break;
			case 'crash': H(1900, 140, 0.55, 0.55, 'lowpass'); H(4200, 1600, 0.22, 0.24, 'bandpass'); T(120, 38, 0.32, 0.45, 'sine'); break;
			case 'glass': H(7000, 3500, 0.35, 0.4, 'highpass'); [3100, 4200, 2600, 5200, 3700].forEach((f, i) => T(f, f * 0.9, 0.16, 0.07, 'sine', { t: now + i * 0.045 })); break;
			case 'crunch': H(2400, 300, 0.2, 0.36, 'bandpass'); break;
			case 'toss-coffee': H(700, 1900, 0.22, 0.16, 'bandpass', { a: 0.05 }); break;
			case 'toss-paperweight': T(150, 420, 0.13, 0.42, 'sine'); H(900, 200, 0.2, 0.34, 'lowpass'); T(1500, 420, 1.7, 0.035, 'sine', { t: now + 0.6 }); break; // thoomp, then a falling whistle
			case 'burst': T(140, 30, 0.42, 0.8, 'sine'); H(2600, 90, 0.5, 0.7, 'lowpass'); H(6500, 2500, extra === 'coffee' ? 1 : 0.2, 0.15, 'highpass', { t: now + 0.04 }); T(90, 50, 0.09, 0.4, 'square', { lp: 500 }); this.heat += 0.06; break;
			case 'pinned': T(740, 370, 0.16, 0.12, 'square', { lp: 2200 }); T(560, 280, 0.18, 0.12, 'square', { t: now + 0.12, lp: 2200 }); break;
			case 'flee': for (let i = 0; i < 5; i++) H(1100, 500, 0.04, 0.2, 'bandpass', { t: now + i * 0.07 }); break;
			case 'thunk': T(150, 48, 0.17, 0.55, 'sine'); H(900, 160, 0.09, 0.45, 'lowpass'); H(2600, 900, 0.04, 0.34, 'bandpass', { t: now + 0.09 }); T(320, 210, 0.06, 0.26, 'square', { t: now + 0.09, lp: 1400 }); break; // down, then the bolt
			case 'gurgle': T(150, 48, 0.15, 0.4, 'sine'); for (let i = 0; i < 5; i++) T(260 + i * 50, 420 + i * 60, 0.07, 0.12, 'sine', { t: now + 0.12 + i * 0.07 }); break;
			case 'sprung': T(220, 660, 0.12, 0.24, 'sawtooth', { lp: 2600 }); T(660, 990, 0.16, 0.18, 'square', { t: now + 0.07, lp: 3000 }); break;
			case 'clack': H(2600, 900, 0.04, 0.32, 'bandpass'); T(260, 180, 0.05, 0.24, 'square', { t: now + 0.07, lp: 1200 }); break;
			case 'wind': T(300, 620, 0.35, 0.05, 'sine'); break;
			case 'tape': H(3000, 5200, 0.4, 0.2, 'bandpass', { a: 0.06, q: 2 }); break;
			case 'thud': H(400, 90, 0.16, 0.4, 'lowpass'); break;
		}
	}
	ui(name) {
		if (!this.ctx) return; const t = this.ctx.currentTime, b = (f, d, i = 0, v = 0.09, type = 'square') => this.tone({ t: t + i, f, d, v, type, lp: 3000, bus: 'voice' });
		switch (name) {
			case 'click': b(660, 0.04); break;
			case 'move': b(440, 0.05); b(587, 0.07, 0.05); break;
			case 'place': b(330, 0.05); b(440, 0.05, 0.05); b(330, 0.08, 0.1); break;
			case 'attack': b(392, 0.05); b(294, 0.1, 0.05); break;
			case 'flee': b(784, 0.05); b(587, 0.05, 0.06); b(392, 0.12, 0.12); break;
			case 'no': b(196, 0.09); b(165, 0.14, 0.09); break;
			case 'select': b(520, 0.035, 0, 0.05); break;
			case 'alert': b(740, 0.09); b(740, 0.09, 0.14); break;
			case 'taken': b(523, 0.1, 0, 0.1, 'triangle'); b(659, 0.1, 0.09, 0.1, 'triangle'); b(784, 0.2, 0.18, 0.1, 'triangle'); break;
			case 'gone': b(494, 0.12, 0, 0.1, 'triangle'); b(370, 0.24, 0.12, 0.1, 'triangle'); break;
			case 'lost': b(330, 0.16, 0, 0.1, 'sawtooth'); b(262, 0.16, 0.14, 0.1, 'sawtooth'); b(196, 0.34, 0.28, 0.1, 'sawtooth'); break;
			case 'grown': [392, 523, 659, 880].forEach((f, i) => b(f, 0.14, i * 0.07, 0.08, 'triangle')); this.hiss({ f: 500, f2: 90, d: 0.25, v: 0.25, bus: 'voice' }); break;
			case 'made': b(587, 0.06); b(880, 0.09, 0.06); break;
			case 'win': [392, 523, 659, 784, 1047].forEach((f, i) => b(f, 0.35, i * 0.13, 0.12)); break;
			case 'lose': [392, 370, 330, 247].forEach((f, i) => b(f, 0.45, i * 0.22, 0.12, 'sawtooth')); break;
		}
	}
	// a few blips whose tune depends on who speaks
	voice(kind, who) {
		if (!this.ctx) return; const t = this.ctx.currentTime; if (t - (this.last.voice || 0) < 0.22) return; this.last.voice = t;
		const [base, wave] = { temps: [250, 'triangle'], closers: [215, 'sawtooth'], baristas: [330, 'triangle'], labelers: [165, 'sawtooth'], handymen: [140, 'sawtooth'], cart: [290, 'square'], mortar: [235, 'triangle'] }[who] || [220, 'triangle'], S = [1, 1.125, 1.26, 1.5, 1.68, 0.84], n = kind === 'select' ? 2 : 3 + ((Math.random() * 2) | 0), up = kind === 'flee' ? 1.3 : 1;
		for (let i = 0; i < n; i++) { const f = base * up * S[(Math.random() * S.length) | 0]; this.tone({ t: t + i * (kind === 'flee' ? 0.055 : 0.08), f, f2: f * (kind === 'attack' ? 0.8 : 1.12), d: 0.08, v: 0.22, type: wave, lp: 1500, lp2: 700, q: 6, bus: 'voice' }); }
	}
	music() { // a quiet office shuffle that grows teeth as the shooting heats up
		const c = this.ctx; this.heat = Math.max(0, Math.min(1, this.heat - 0.006));
		if (!c || this.p.mute || this.p.music <= 0 || !this.playing) { if (c) this.at = c.currentTime + 0.1; return; }
		this.hot = (this.hot || 0) + (this.heat - (this.hot || 0)) * 0.03; const beat = 60 / 104 / 4, H = this.hot, hz = (n) => 440 * 2 ** ((n - 69) / 12);
		if (this.at < c.currentTime - 1) this.at = c.currentTime + 0.05;
		while (this.at < c.currentTime + 0.25) {
			const s = this.step++, i = s % 16, bar = (s / 16) | 0, o = { bus: 'music', t: this.at + (i & 1 ? beat * 0.16 : 0) }, root = [38, 38, 43, 41][(bar >> 1) % 4], bass = [0, -1, -1, 7, -1, 0, 10, -1, 0, -1, 12, -1, 7, -1, 10, 11][i];
			if (bass >= 0) this.tone({ ...o, f: hz(root + bass), d: beat * 1.6, v: 0.24, type: 'triangle', lp: 700 + H * 900 });
			if (i % 8 === 0) this.tone({ ...o, f: 120, f2: 42, d: 0.14, v: 0.2 + H * 0.35, type: 'sine' });
			if (i % 8 === 4) this.hiss({ ...o, f: 1900, f2: 1100, d: 0.1, v: 0.05 + H * 0.2, type: 'bandpass' });
			this.hiss({ ...o, f: 8000, d: 0.025, v: i % 4 === 2 ? 0.05 : 0.02 + H * 0.03, type: 'highpass' });
			if (bar % 2 && [3, 6, 11].includes(i)) for (const k of [15, 19, 22]) this.tone({ ...o, f: hz(root + 12 + k), d: 0.12, v: 0.026, type: 'square', lp: 1500 });
			if (H > 0.25 && [0, 3, 6, 10, 12].includes(i)) this.tone({ ...o, f: hz(root + [24, 27, 22, 19, 31][(bar * 3 + i) % 5]), d: beat * 2, v: 0.06 * H, type: 'sawtooth', lp: 2200, lp2: 800 });
			this.at += beat;
		}
	}
}
