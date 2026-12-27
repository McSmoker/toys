// Health, power, the combo, and the pot, which is big on purpose: a friend has to be able to shout "take it!"
import { G, F, MODE, SEG, FULL, fb } from '../sim/core.js';
import { FIGHTERS } from '../sim/moves.js';
import { drawText, center, textW } from './font.js';
import { headGrid } from './rig.js';
import { W, H } from './stage.js';
const INK = '#120a14', box = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
export class Hud {
	constructor() { this.heads = new Map(); this.reset(); }
	reset() { this.lag = [1, 1]; this.last = [null, null]; this.shown = [0, 0]; }
	head(look, face) {
		const k = look.key + face; if (this.heads.has(k)) return this.heads.get(k);
		const q = headGrid(look, face), c = document.createElement('canvas'); c.width = q[0].length; c.height = q.length; const g = c.getContext('2d');
		q.forEach((r, y) => r.forEach((v, x) => { if (v >= 0) { g.fillStyle = '#' + v.toString(16).padStart(6, '0'); g.fillRect(x, y, 1, 1); } })); this.heads.set(k, c); return c;
	}
	draw(g, s, fx, looks, note) {
		for (const i of [0, 1]) this.bar(g, s, i, fx, looks[i]);
		if (s[G.mode] === MODE.versus) { const t = Math.max(0, Math.ceil(s[G.clock] / 60)); box(g, W / 2 - 15, 8, 30, 19, INK); center(g, t, W / 2, 11, t < 11 ? '#ff7a5a' : '#fff4d8', 2); }
		else if (s[G.mode] === MODE.lane) { center(g, 'BEATEN', W / 2, 8, '#d8cfe4', 1, INK); center(g, s[G.beaten], W / 2, 18, '#ffd98a', 2, INK); }
		for (const i of [0, 1]) this.combo(g, s, i);
		this.pot(g, s, fx);
		if (fx.super) { const q = fx.super, x = (W / 2) * Math.min(1, q.t / 6); box(g, 0, 60, W, 26, '#120a14d0'); box(g, 0, 59, W, 1, '#ffd050'); box(g, 0, 86, W, 1, '#ffd050'); center(g, q.n, q.i ? W - x : x, 66, '#fff4d8', 2, INK); }
		if (fx.banner) { const b = fx.banner, k = Math.min(1, b.t / 5); if (b.l - b.t > 8 || b.t & 1) { center(g, b.s, W / 2, 96 - (1 - k) * 12, b.c, b.t < 4 ? 5 : 4, INK); if (b.sub) center(g, b.sub, W / 2, 132, '#fff4d8', 1, INK); } }
		if (note) center(g, note, W / 2, H - 9, '#d8cfe4', 1, INK);
	}
	bar(g, s, i, fx, look) {
		const e = fb(i), d = FIGHTERS[s[e + F.ch]], L = 168, x = i ? W - 38 - L : 38, k = s[e + F.hp] / s[e + F.mhp];
		const put = (w, y, h, c) => box(g, i ? x : x + L - w, y, w, h, c); // both empty towards the edges, full ends meet in the middle
		this.lag[i] = k > this.lag[i] ? k : s[e + F.cc] ? this.lag[i] : Math.max(k, this.lag[i] - 0.012);
		box(g, x - 2, 9, L + 4, 12, INK); put(L, 11, 8, '#3a2436'); put(L * this.lag[i], 11, 8, '#e8604a'); put(L * k, 11, 8, k < 0.25 ? '#f0a03c' : '#8ad05c'); put(L * k, 11, 2, '#ffffff50');
		const lane = d.npc && s[G.mode] === MODE.lane, name = d.name + (lane ? ' ' + (s[G.beaten] + 1) : ''); drawText(g, name, i ? x + L - textW(name) : x, 24, '#fff4d8', 1, INK);
		if (s[G.mode] === MODE.versus) for (let n = 0; n < s[G.goal]; n++) { const wx = i ? x + 2 + n * 9 : x + L - 8 - n * 9; box(g, wx - 1, 23, 8, 8, INK); box(g, wx, 24, 6, 6, s[e + F.wins] > n ? '#ffd050' : '#4a3a50'); }
		g.save(); if (i) { g.translate(W, 0); g.scale(-1, 1); } g.drawImage(this.head(look, s[e + F.hp] <= 0 ? 3 : s[e + F.cc] ? 2 : 0), 0, 0); g.restore();
		if (lane) return;
		const pw = 40, py = H - 18, full = s[e + F.mp] >= FULL, low = fx.nopow?.i === i && fx.nopow.t & 4;
		for (let n = 0; n < 3; n++) { const X = i ? W - 10 - pw - n * (pw + 3) : 10 + n * (pw + 3), v = Math.max(0, Math.min(1, (s[e + F.mp] - n * SEG) / SEG)); box(g, X - 1, py - 1, pw + 2, 8, INK); box(g, X, py, pw, 6, low ? '#c03a3a' : '#2a2440'); box(g, i ? X + pw - pw * v : X, py, pw * v, 6, full ? (s[G.tick] & 8 ? '#fff0a0' : '#ffc040') : v >= 1 ? '#58c0f0' : '#3a6ea8'); }
		if (full) drawText(g, 'SUPER READY', i ? W - 10 - textW('SUPER READY') : 10, py - 11, '#ffd98a', 1, INK);
	}
	combo(g, s, i) { // seat i hits, the other one is counted
		const d = fb(1 - i), n = s[d + F.cc]; if (n > 1) this.last[i] = { n, dmg: s[d + F.cd], t: 60 };
		const q = this.last[i]; if (!q) return; if (n < 2 && --q.t <= 0) { this.last[i] = null; return; }
		const a = String(q.n), y = 48, x = i ? W - 12 - textW(a, 3) - 32 : 12; drawText(g, a, x, y, '#ffd050', 3, INK); drawText(g, 'HITS', x + textW(a, 3) + 6, y + 4, '#fff4d8', 1, INK); drawText(g, q.dmg, x + textW(a, 3) + 6, y + 14, '#ff9a70', 1, INK);
	}
	pot(g, s, fx) {
		for (const i of [0, 1]) {
			const e = fb(i); if (!s[e + F.pon]) { this.shown[i] = 0; continue; } this.shown[i] += Math.ceil((s[e + F.pot] - this.shown[i]) / 4);
			const v = String(this.shown[i] * 2), pop = fx.potPop > 8 ? 5 : 4, w = Math.max(90, textW(v, 5) + 16), x = i ? W - w - 12 : 12, y = 80;
			box(g, x - 2, y - 2, w + 4, 58, INK); box(g, x, y, w, 54, s[G.tick] & 8 ? '#e8b030' : '#c88a20'); box(g, x + 2, y + 2, w - 4, 50, '#3a1420'); center(g, 'THE POT PAYS', x + w / 2, y + 5, '#ffd98a'); center(g, v, x + w / 2, y + (pop > 4 ? 14 : 17), '#fff0a0', pop, INK);
		}
		if (fx.cash && (fx.cash.t < 74 || fx.cash.t & 1)) { center(g, 'CASHED IN', W / 2, 52, '#ffd98a', 2, INK); center(g, '+' + fx.cash.v, W / 2, 72, '#fff0a0', fx.cash.t < 5 ? 6 : 5, INK); }
	}
}
