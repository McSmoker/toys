// What you need to know in the areas: you on the left, your friend next to you, your opponent on the right, the combo, and what to do next.
import { G, F, PH, SEG, FULL, fb } from '../sim/core.js';
import { FIGHTERS } from '../sim/moves.js';
import { drawText, center, textW } from './font.js';
const INK = '#120a14', box = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const num = (e) => (e - fb(0)) / (fb(1) - fb(0));
export class LaneHud {
	constructor(hud) { this.hud = hud; this.reset(); }
	reset() { this.lag = [1, 1, 1, 1]; this.last = [null, null]; }
	draw(g, s, c, looks, mine) { // c.ln: the lane this player is in
		const { w, h, fx } = c, boss = s[G.area] > 2, on = (e) => s[e + F.on] && s[e + F.ln] === c.ln, pl = [fb(0), fb(1)].filter(on), op = [fb(2), fb(3)].find(on), pal = fb(mine ^ 1);
		this.player(g, s, fb(mine), 6, fx, looks, mine); this.player(g, s, pal, boss ? 156 : 164, fx, looks, mine); if (!on(pal)) this.theirs(g, s, fb(2 + s[pal + F.ln]), 196);
		if (op !== undefined) { if (boss) this.boss(g, s, op, w, h); else this.foe(g, s, op, w - 6, looks); this.combo(g, s, op, c); }
		if (fx.super) { const q = fx.super; box(g, 0, 40, w, 22, '#120a14d0'); box(g, 0, 39, w, 1, '#ffd050'); box(g, 0, 62, w, 1, '#ffd050'); center(g, q.n, (w / 2) * Math.min(1, q.t / 6), 44, '#fff4d8', 2, INK); }
		if (fx.banner) { const b = fx.banner, k = Math.min(1, b.t / 5), y = boss ? 84 : 56; if (b.l - b.t > 8 || b.t & 1) { center(g, b.s, w / 2, y - (1 - k) * 12, b.c, b.t < 4 ? 4 : 3, INK); if (b.sub) center(g, b.sub, w / 2, y + 28, '#fff4d8', 1, INK); } }
		else this.next(g, s, c, pl, mine);
	}
	theirs(g, s, o, x) { // how your friend's fight is going
		if (!s[o + F.on]) return; const k = Math.max(0, s[o + F.hp] / s[o + F.mhp]); box(g, x - 38, 39, 148, 11, '#0c0a16b8'); drawText(g, k ? 'against' : 'won', x - 32, 41, k ? '#b8aec4' : '#8ad05c', 1, INK); if (!k) return; box(g, x + 14, 42, 92, 5, INK); box(g, x + 15, 43, 90, 3, '#3a2436'); box(g, x + 15, 43, 90 * k, 3, '#e8604a');
	}
	bar(g, i, x, y, L, k, rev) { // rev: empties towards the left
		this.lag[i] = k > this.lag[i] ? k : Math.max(k, this.lag[i] - 0.008); const put = (v, a, b, col) => box(g, rev ? x : x + L - L * v, a, L * v, b, col);
		box(g, x - 2, y - 2, L + 4, 11, INK); put(1, y, 7, '#3a2436'); put(this.lag[i], y, 7, '#e8604a'); put(k, y, 7, k < 0.25 ? '#f0a03c' : '#8ad05c'); put(k, y, 2, '#ffffff50');
	}
	player(g, s, e, x, fx, looks, mine) {
		const i = num(e), me = i === mine, down = s[e + F.hp] <= 0, full = s[e + F.mp] >= FULL, low = fx.nopow?.i === i && fx.nopow.t & 4; box(g, x - 6, 0, 148, 39, '#0c0a16b8'); g.drawImage(this.hud.head(looks[i], down ? 3 : s[e + F.cc] ? 2 : 0), x - 6, -2);
		this.bar(g, i, x + 32, 8, 104, Math.max(0, s[e + F.hp] / s[e + F.mhp]), true); drawText(g, FIGHTERS[s[e + F.ch]].name + (s[e + F.cpu] ? ' (computer)' : me ? ' (you)' : ''), x + 32, 27, me ? '#ffd98a' : '#fff4d8', 1, INK);
		for (let n = 0; n < 3; n++) { const v = Math.max(0, Math.min(1, (s[e + F.mp] - n * SEG) / SEG)), X = x + 32 + n * 35; box(g, X - 1, 18, 35, 6, INK); box(g, X, 19, 33, 4, low ? '#c03a3a' : '#2a2440'); box(g, X, 19, 33 * v, 4, full ? (s[G.tick] & 8 ? '#fff0a0' : '#ffc040') : v >= 1 ? '#58c0f0' : '#3a6ea8'); }
	}
	foe(g, s, e, x, looks) {
		const i = num(e), L = 150, n = FIGHTERS[s[e + F.ch]].name; box(g, x - 36 - L, 0, L + 42, 32, '#0c0a16b8'); g.save(); g.translate(x + 6, -2); g.scale(-1, 1); g.drawImage(this.hud.head(looks[i], s[e + F.hp] <= 0 ? 3 : s[e + F.cc] ? 2 : 0), 0, 0); g.restore();
		this.bar(g, i, x - 32 - L, 8, L, Math.max(0, s[e + F.hp] / s[e + F.mhp]), false); drawText(g, n, x - 32 - textW(n), 19, '#fff4d8', 1, INK);
	}
	boss(g, s, e, w, h) {
		const L = 300, x = (w - L) / 2, y = h - 20, d = FIGHTERS[s[e + F.ch]], k = s[e + F.arm]; this.bar(g, 2, x, y, L, Math.max(0, s[e + F.hp] / s[e + F.mhp]), true); center(g, d.name.toUpperCase(), w / 2, y + 10, '#ffd98a', 1, INK);
		if (k > 0) { for (let n = 0; n < d.armor; n++) { box(g, x + n * 9 - 1, y - 9, 8, 6, INK); box(g, x + n * 9, y - 8, 6, 4, n < k ? '#c8d4e8' : '#3a3450'); } drawText(g, 'ARMOUR', x + d.armor * 9 + 4, y - 10, '#c8d4e8', 1, INK); } else if (s[e + F.hp] > 0 && s[G.tick] & 8) drawText(g, 'WIDE OPEN', x, y - 11, '#ffd050', 1, INK);
	}
	combo(g, s, op, c) { // shared: a friend's hits go on counting
		const n = s[op + F.cc]; if (n > 1) this.last[c.ln] = { n, dmg: s[op + F.cd], t: 60 }; const q = this.last[c.ln]; if (!q) return; if (n < 2 && --q.t <= 0) { this.last[c.ln] = null; return; }
		const a = String(q.n), x = 16 + textW(a, 3); drawText(g, a, 10, 46, '#ffd050', 3, INK); drawText(g, 'HITS', x, 49, '#fff4d8', 1, INK); drawText(g, q.dmg, x, 59, '#ff9a70', 1, INK);
	}
	next(g, s, c, pl, mine) { // one line on what to do now
		if (s[G.phase] !== PH.fight) return; if (s[G.area] > 2) { if (!s[G.lc0] && pl.some((e) => s[e + F.hp] <= 0)) center(g, 'BREAK THE ARMOUR TO GET YOUR FRIEND UP', c.w / 2, 50, '#ffd98a', 1, INK); return; }
		const own = fb(c.ln), o = c.ln ^ 1, other = fb(o);
		if (s[G.lc0 + c.ln] > 0 && !s[G.lc0 + o] && pl.some((e) => !s[e + F.cpu])) {
			if (s[G.tick] & 16) center(g, 'JUMP: HOP OVER', c.w / 2, 58, '#ffd050', 3, INK); center(g, s[other + F.hp] <= 0 && s[other + F.ln] === o ? 'Your friend is down. Drop in to get them up.' : 'Your friend is still fighting. Drop in.', c.w / 2, 86, '#fff4d8', 1, INK);
		} else if (!s[G.lc0 + c.ln] && pl.length === 1 && pl[0] === own && s[own + F.hp] <= 0) center(g, 'DOWN: YOUR FRIEND CAN GET YOU UP', c.w / 2, c.h - 16, '#ff9a70', 1, INK);
	}
}
