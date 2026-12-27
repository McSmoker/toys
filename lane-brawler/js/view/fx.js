// Sparks, dust, words, shaking. Listens to what the simulation says and never talks back.
import { center } from './font.js';
import { MOVES } from '../sim/moves.js';
const R = Math.random;
export class Fx {
	constructor() { this.calm = false; this.clear(); }
	clear() { this.p = []; this.txt = []; this.rings = []; this.shake = 0; this.kick = 0; this.flash = 0; this.banner = null; this.potPop = 0; this.cash = null; this.super = null; this.nopow = null; }
	add(o) { if (this.p.length > 320) this.p.shift(); this.p.push({ vx: 0, vy: 0, g: 0, t: 0, l: 20, s: 1, k: 'dot', c: '#fff', ...o }); }
	burst(n, x, y, sp, o, dir = 0) { for (let i = 0; i < n; i++) { const a = R() * 6.28, v = sp * (0.4 + R() * 0.8); this.add({ x, y, vx: Math.cos(a) * v + dir, vy: Math.sin(a) * v, ...o, l: (o.l || 18) * (0.6 + R() * 0.7), c: Array.isArray(o.c) ? o.c[(R() * o.c.length) | 0] : o.c }); } }
	ring(x, y, r, c = '#fff', l = 12) { this.rings.push({ x, y, r, c, l, t: 0 }); }
	word(s, x, y, c, sc = 1, l = 44) { this.txt.push({ s: String(s), x, y, c, sc, l, t: 0 }); if (this.txt.length > 14) this.txt.shift(); }
	say(s, sub = '', c = '#ffe08a', l = 80) { this.banner = { s, sub, c, l, t: 0 }; }
	jolt(k) { if (!this.calm) this.shake = Math.max(this.shake, k); }
	blink(k) { if (!this.calm) this.flash = Math.max(this.flash, k); }
	event(e) {
		const { x, y, a, b, c } = e;
		switch (e.type) {
			case 'hit': {
				const big = a & 3, dir = a & 8 ? 1 : -1, col = big > 1 ? ['#fff8d8', '#ffd050', '#ff8030'] : ['#fff8d8', '#ffe080'];
				this.add({ x, y, k: 'star', s: [9, 12, 17, 24][big], l: big > 1 ? 9 : 6, c: col[0], c2: col[1], a: R() * 6 }); this.burst(3 + big * 4, x, y, 1.8 + big, { k: 'line', l: 9 + big * 3, c: col, g: -0.05 }, dir * (1 + big));
				if (big > 1) { this.ring(x, y, 12 + big * 9, '#fff4c8', 9); this.kick = this.calm ? 0 : dir * big * 1.5; } this.jolt([0, 1, 3.2, 5.5][big]); break;
			}
			case 'block': this.burst(5, x, y, 1.8, { k: 'line', c: ['#a0d0f0', '#e0f4ff'], l: 8 }); this.ring(x, y, 12, '#a0d0f0', 7); break;
			case 'perfect': this.word('PERFECT', x, y + 22, '#80f0ff'); this.ring(x, y, 34, '#80f0ff', 14); this.ring(x, y, 18, '#fff', 9); this.burst(10, x, y, 3, { k: 'line', c: ['#fff', '#80f0ff'], l: 15 }); this.blink(2); break;
			case 'jump': case 'land': this.burst(4, x, 1, 1, { c: '#b8aec4', l: 13 }); break;
			case 'djump': this.ring(x, y + 4, 14, '#d8d0f0', 9); break;
			case 'dash': this.burst(8, x - a * 6, y + 2, 1.3, { c: '#d8cee4', l: 13 }, -a * 2.4); for (let i = 0; i < 5; i++) this.add({ x: x - a * (6 + R() * 14), y: y + 10 + i * 11 + R() * 6, vx: a * (3 + R() * 3), k: 'line', c: '#fff4d8', l: 6 + R() * 4 }); break;
			case 'thud': this.burst(8, x, 1, 1.7, { c: ['#b8aec4', '#8a7f9c'], l: 20 }); this.jolt(1.6); break;
			case 'bounce': this.burst(12, x, 1, 2.4, { c: ['#fff4d8', '#a89cb8'], l: 22 }); this.ring(x, 3, 26, '#fff4d8', 10); this.jolt(4); break;
			case 'shot': case 'skip': this.burst(3, x, y, 1, { c: '#fff0c0', l: 9 }); break;
			case 'fizz': this.burst(6, x, y, 1.6, { k: 'line', c: '#e8e0c8', l: 11 }); break;
			case 'super': this.super = { t: 0, n: MOVES[b].n, i: a }; this.blink(3); break;
			case 'counter': this.word('AFTER YOU', x, y + 32, '#ffd98a', 1, 50); this.ring(x, y, 30, '#ffd98a', 14); this.blink(2); break;
			case 'raise': this.potPop = 16; this.word('RAISE', x, y + 82, '#ffd050', 2, 40); break;
			case 'chip': this.potPop = 12; this.burst(2, x, y, 1.4, { k: 'coin', c: '#ffd050', g: -0.12, l: 26 }); break;
			case 'cash': this.cash = { v: b, t: 0, i: a }; this.burst(26, x, y, 3.4, { k: 'coin', c: ['#ffd050', '#fff0a0', '#e8a030'], g: -0.14, l: 50 }); this.ring(x, y, 50, '#ffd050', 16); this.jolt(6); this.blink(3); break;
			case 'lost': this.word('POT LOST  ' + b, x, y + 34, '#ff7a6a', 1, 70); this.burst(9, x, y + 10, 1.8, { k: 'coin', c: '#8a7f6a', g: -0.14, l: 34 }); break;
			case 'limit': this.word('BROKE FREE', x, y + 50, '#c8f0ff', 1, 50); break;
			case 'recover': this.ring(x, y + 24, 20, '#c8f0ff', 10); break;
			case 'tech': this.word('NOT TODAY', x, y + 34, '#c8f0ff'); this.ring(x, y, 24, '#fff', 10); break;
			case 'grab': this.ring(x, y, 14, '#ffd98a', 8); break;
			case 'ko': this.burst(14, x, y, 3.2, { k: 'line', c: ['#fff', '#ffd050'], l: 22 }); this.ring(x, y, 44, '#fff', 16); this.jolt(7); this.blink(4); if (!this.coop) this.say('K.O.', '', '#ff8a6a', 100); else if (a < 2) this.say('DOWN', '', '#ff8a6a', 70); break;
			case 'time': this.say('TIME'); break;
			case 'go': this.say('FIGHT', '', '#fff4d8', 34); break;
			case 'round': this.say('ROUND ' + a, '', '#ffe08a', 64); break;
			case 'enter': this.say('NEXT!', 'Doorman number ' + a, '#ffe08a', 60); break;
			case 'tell': this.ring(x, y + 12, 16, ['#fff', '#ff5a48', '#ff9a30', '#ffe040', '#c878ff', '#50e0ff', '#ff78b0', '#8ad05c'][a], 10); break;
			case 'area': this.clear(); this.boss = a > 2; this.say(['THE FISH ROW', 'LANTERN STREET', 'THE BACK GATES', 'THE NIGHT MANAGER'][a], a > 2 ? 'Side by side now. Watch the signs.' : 'Area ' + (a + 1) + ' of 3. One each.', '#ffe08a', 66); break;
			case 'clear': if (b) this.say('LANE CLEAR', '', '#8ad05c', 50); else this.say(this.boss ? 'CLOSED FOR GOOD' : 'BOTH LANES CLEAR', '', '#8ad05c', 90); break;
			case 'onward': this.say('ONWARD', '', '#ffe08a', 70); break;
			case 'wipe': this.say('BOTH DOWN', 'Once more from the start of this area.', '#ff8a6a', 140); break;
			case 'hop': this.burst(16, x, 2, 3, { c: ['#fff4d8', '#ffd050'], l: 22 }); for (let k = 0; k < 9; k++) this.add({ x: x - 14 + R() * 28, y: 10 + k * 14, vy: 7 + R() * 5, k: 'line', c: '#ffe08a', l: 14 }); this.ring(x, 4, 40, '#ffd050', 14); this.jolt(3); break;
			case 'dropin': for (let k = 0; k < 18; k++) this.add({ x: x - 16 + R() * 32, y: y - R() * 150, vy: -9 - R() * 4, k: 'line', c: ['#fff', '#ffe08a', '#80f0ff'][k % 3], l: 10 + R() * 14 }); this.say('INCOMING', '', '#80f0ff', 34); this.blink(2); break;
			case 'tagin': this.say('TAG IN', b > 1 ? 'The combo goes on: ' + b + ' hits' : '', '#ffd050', 60); this.ring(x, y, 90, '#fff', 20); this.ring(x, y, 60, '#ffd050', 16); this.ring(x, y, 30, '#80f0ff', 12); this.burst(34, x, y, 5, { k: 'line', c: ['#fff', '#ffd050', '#80f0ff'], l: 28 }); this.jolt(8); this.blink(5); break;
			case 'revive': this.word('BACK UP', x, y + 50, '#8ad05c', 2, 60); this.ring(x, y, 46, '#8ad05c', 18); this.burst(18, x, y, 2.6, { c: ['#8ad05c', '#e0ffd8'], l: 30, g: 0.05 }); break;
			case 'armor': this.burst(5, x, y, 2.6, { k: 'line', c: ['#c8d4e8', '#fff'], l: 10 }); break;
			case 'break': this.word('WIDE OPEN', x, y + 60, '#ffd050', 2, 70); this.ring(x, y, 80, '#c8d4e8', 18); this.burst(26, x, y, 4, { k: 'line', c: ['#c8d4e8', '#fff', '#8090b0'], l: 30, g: -0.1 }); this.jolt(7); this.blink(3); break;
			case 'nopow': this.nopow = { i: a, t: 24 }; break;
		}
	}
	tick() {
		for (const q of this.p) { q.t++; q.x += q.vx; q.y += q.vy; q.vy += q.g; if (q.y < 1) { q.y = 1; q.vy *= -0.4; q.vx *= 0.7; } }
		for (const q of this.txt) q.t++; for (const q of this.rings) q.t++;
		this.p = this.p.filter((q) => q.t < q.l); this.txt = this.txt.filter((q) => q.t < q.l); this.rings = this.rings.filter((q) => q.t < q.l);
		this.shake = this.shake < 0.3 ? 0 : this.shake * 0.84; this.kick *= 0.7; if (this.flash > 0) this.flash--; if (this.potPop > 0) this.potPop--;
		if (this.banner && ++this.banner.t > this.banner.l) this.banner = null; if (this.cash && ++this.cash.t > 90) this.cash = null;
		if (this.super && ++this.super.t > 50) this.super = null; if (this.nopow && --this.nopow.t <= 0) this.nopow = null;
	}
	draw(g, X, Y) {
		for (const q of this.rings) { const k = q.t / q.l; g.strokeStyle = q.c; g.globalAlpha = 1 - k; g.lineWidth = Math.max(1, 3 * (1 - k)); g.beginPath(); g.arc(X(q.x), Y(q.y), 3 + q.r * Math.sqrt(k), 0, 7); g.stroke(); }
		g.globalAlpha = 1;
		for (const q of this.p) {
			const x = X(q.x), y = Y(q.y), k = 1 - q.t / q.l; g.fillStyle = g.strokeStyle = q.c;
			if (q.k === 'star') for (const [c, m] of [[q.c2, 1], [q.c, 0.62]]) { g.fillStyle = c; g.beginPath(); for (let i = 0; i < 16; i++) { const r = q.s * m * (i & 1 ? 0.34 : i % 4 ? 0.72 : 1) * (0.5 + k * 0.6), a = q.a + (i * Math.PI) / 8; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); }
			else if (q.k === 'line') { g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x - q.vx * 3 * k, y + q.vy * 3 * k); g.stroke(); }
			else if (q.k === 'coin') { const w = Math.round(Math.abs(Math.sin(q.t * 0.4 + q.l)) * 4 + 1); g.fillRect(Math.round(x - w / 2), y - 2, w, 4); }
			else { const r = Math.ceil(2.6 * k); g.fillRect(Math.round(x - r / 2), Math.round(y - r / 2), r, r); }
		}
		for (const q of this.txt) if (q.t < q.l - 12 || q.t & 1) center(g, q.s, X(q.x), Y(q.y + q.t * 0.4), q.c, q.sc, '#120a14');
	}
}
