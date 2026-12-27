// One picture of the fight, read from the state. Nothing in here changes it.
import { G, F, Q, ST, PH, MODE, NF, NS, ONE, fb, qb, foe, bind } from '../sim/core.js';
import { FIGHTERS, MOVES } from '../sim/moves.js';
import { SHOTS } from '../sim/shots.js';
import { hitBox, hurtBox, shotBox, threat } from '../sim/fight.js';
import { Stage, W, H, FLOOR, WIDE, UP } from './stage.js';
import { sprite, prebake, bakeSome } from './sprites.js';
import { lookOf } from './looks.js';
import { poseKey } from './pose-key.js';
import { Fx } from './fx.js';
import { Hud } from './hud.js';
import { LaneHud } from './hud-lanes.js';
import { drawSign } from './signs.js';
import { center } from './font.js';
import { sign } from '../sim/ai.js';
import { Canvas, toCanvas, ramp } from './raster.js';

const shotPics = {};
function shotPic(id, t) {
	const f = (t >> 2) & 3, k = id + f; if (shotPics[k]) return shotPics[k];
	const c = new Canvas(90, 90, 45, 45), Y = ramp('f4c430'), O = ramp('e8752c');
	const duck = (s) => { c.blob(-s, -s, 8 * s, 5.5 * s, 0, Y); c.blob(5 * s, 5 * s, 4.6 * s, 4.4 * s, 0, Y); c.limb(9 * s, 4 * s, 12 * s, 3.4 * s, 1.6 * s, 1.1 * s, O); c.blob(-3 * s, 0, 4 * s, 2.6 * s, 0.4, Y); c.set(6 * s, 6 * s, 0x120a14); c.set(6 * s, 6 * s + 1, 0x120a14); };
	const tile = (x, y, a, s = 1, red = 0) => {
		const u = [Math.cos(a), Math.sin(a)], n = [-u[1], u[0]], p = (i, j) => [x + (u[0] * i + n[0] * j) * s, y + (u[1] * i + n[1] * j) * s];
		c.poly([p(-4, -5.5), p(4, -5.5), p(4, 5.5), p(-4, 5.5)], ramp('f4ecd8')); c.poly([p(-4, -5.5), p(-2.4, -5.5), p(-2.4, 5.5), p(-4, 5.5)], ramp('2f8a5c'), -1);
		for (const [i, j] of [[0.9, 2.4], [0.9, -2]]) { const q = p(i, j); c.blob(q[0], q[1], 1.3 * s, 1.3 * s, 0, ramp(red ? 'c83040' : '3060a8'), -1); }
	};
	if (id === 'duck' || id === 'duckm') duck(1);
	if (id === 'duckh') duck(2.3);
	if (id === 'tile' || id === 'tiles') tile(0, 0, -f * 0.8, 1.05, id === 'tiles');
	if (id === 'orphan') tile(0, 0, 0.2 - f * 0.5, 1.2, f & 1);
	if (id === 'orphanx') for (let j = -2; j <= 2; j++) tile(j % 2 ? 6 : -4, j * 11, 0.1 * j, 1.3, 1);
	if (id === 'wall') for (let j = -2; j <= 2; j++) for (const i of [-5, 5]) tile(i + (f === (j + 6) % 4 ? 1 : 0), j * 12, 0, 1.05, (i + j) & 1);
	const b = c.bake(false); return (shotPics[k] = { c: toCanvas(b.data, b.w, b.h), ox: b.ox, oy: b.oy });
}

// The camera. The one-lane modes and the boss see one lane; the areas see one street with two, the player's own in front.
const cam = (w, h, floor) => ({ w, h, floor, cx: 160, cy: 0, was: null });
const DEEP = 64, FAR = 0.2, LW = 840, LH = 470, LF = 430; // how much higher and smaller the lane behind is, and the sheet it is drawn on first
const ALL = new Set(['go', 'onward', 'area', 'wipe']), num = (e) => (e - fb(0)) / (fb(1) - fb(0));
export class View {
	constructor(canvas) {
		this.c = canvas; this.g = canvas.getContext('2d'); this.fx = new Fx(); this.fx2 = new Fx(); this.hud = new Hud(); this.lanes = new LaneHud(this.hud); this.mine = 0; this.both = false; this.onSize = null; this.sheet = document.createElement('canvas'); this.sheet.width = LW; this.sheet.height = LH;
		this.t = 0; this.boxes = false; this.baked = new Set(); this.looks = []; this.zero(); this.lay(null);
	}
	zero() { this.trail = [[], [], [], []]; this.hs = [0, 0, 0, 0]; this.hot = [0, 0, 0, 0]; this.sg = []; this.lift = [0, 0, 0, 0]; }
	set calm(v) { this.fx.calm = this.fx2.calm = v; } get calm() { return this.fx.calm; }
	// A wider picture for the street with two lanes
	lay(s) {
		const coop = !!s && s[G.mode] === MODE.coop, two = coop && s[G.area] < 3, w = two ? 640 : W, h = two ? 360 : H, n = coop ? s[G.area] * 2 : 0;
		if (this.c.width !== w || !this.cam) { this.c.width = w; this.c.height = h; this.g.imageSmoothingEnabled = false; this.cam = cam(w, h, two ? 326 : FLOOR); this.two = two; this.place = -1; this.onSize?.(); }
		if (this.place !== n) { this.place = n; this.stage = new Stage(n); if (s) this.centre(s); }
	}
	centre(s) { const c = this.cam, n = this.front(s); this.was = []; this.deep = [n, n ^ 1]; c.cx = this.goal(s, n) ?? 80; c.cy = 0; c.was = null; }
	front(s) { return this.two ? s[fb(this.mine) + F.ln] : 0; } // the lane this player is in
	fxOf(ln) { return ln ? this.fx2 : this.fx; }
	// Where the camera wants to be: on the front fight, moved over for the one behind as far as the front one stays well in the picture
	goal(s, n) {
		const w = this.cam.w, still = (e) => s[e + F.st] !== ST.hop && s[e + F.st] !== ST.drop, l = this.who(s, n).filter(still); if (!l.length) return null; let x = this.mid(s, l) - w / 2;
		const o = this.two ? this.who(s, n ^ 1).filter(still) : []; if (o.length) { const at = l.map((e) => s[e + F.x] / ONE), a = Math.max(...at) + 90 - w, b = Math.min(...at) - 90, want = (x + this.mid(s, o) - w / 2) / 2; if (a < b) x = Math.max(a, Math.min(b, want)); }
		return Math.max(-20, Math.min(WIDE - w + 20, x));
	}
	who(s, ln) { const l = []; for (let i = 0; i < NF; i++) if (s[fb(i) + F.on] && s[fb(i) + F.ln] === ln) l.push(fb(i)); return l; }
	mid(s, l) { const x = l.map((e) => s[e + F.x] / ONE); return (Math.min(...x) + Math.max(...x)) / 2; }
	// Where everybody was before the newest tick. On screens faster than 60 the picture is drawn in between.
	before(s) { const l = this.was; for (let i = 0; i < NF; i++) { const e = fb(i); l[e] = s[e + F.x]; l[e + 1] = s[e + F.y]; } for (let n = 0; n < NS; n++) { const q = qb(n); l[q] = s[q + Q.k] ? s[q + Q.x] : null; l[q + 1] = s[q + Q.y]; } this.cam.was = [this.cam.cx, this.cam.cy]; }
	at(e, now, k) { const w = this.was[e + k]; return (this.alpha >= 1 || w == null || Math.abs(now - w) > 60 * ONE ? now : w + (now - w) * this.alpha) / ONE; }
	begin(s) { this.was = []; this.alpha = 1; this.lay(s); for (const f of [this.fx, this.fx2]) { f.clear(); f.coop = s[G.mode] === MODE.coop; f.boss = s[G.area] > 2; } this.hud.reset(); this.lanes.reset(); this.zero(); this.dress(s); this.centre(s); }
	dress(s) { // who wears what, and paint their frames ahead of time
		for (let i = 0; i < NF; i++) {
			if (!s[fb(i) + F.on]) continue; const ch = s[fb(i) + F.ch], d = FIGHTERS[ch], l = lookOf(d.id, d.npc ? (i > 1 ? s[G.area] * 2 + i - 2 : s[G.beaten]) : i && s[fb(0) + F.ch] === ch ? 1 : 0); if (l.key === this.looks[i]?.key) continue;
			this.looks[i] = l; if (!this.baked.has(l.key)) { this.baked.add(l.key); prebake(l, MOVES.filter((m) => m && m.ch === ch)); }
		}
	}
	events(l) { for (const e of l) { if (e.type === 'area') this.zero(); if (!this.two) this.fx.event(e); else if (ALL.has(e.type)) { this.fx.event(e); this.fx2.event(e); } else this.fxOf(e.l).event(e); } }
	frame(s, { steps = 1, note = '', alpha = 1 } = {}) {
		this.alpha = alpha; this.lay(s); const g = this.g, coop = s[G.mode] === MODE.coop; bakeSome(2); this.dress(s);
		for (let k = 0; k < Math.min(steps, 4); k++) { this.fx.tick(); this.fx2.tick(); this.t++; }
		bind(s, null); // the sim's own questions (boxes, threat, sign) need to know which state is meant
		const c = this.cam, cw = c.w, ch = c.h; if (this.two) this.street(s, c, steps); else this.lane(s, c, steps);
		if (!coop) { this.hud.draw(g, s, this.fx, this.looks, note); return; }
		this.lanes.draw(g, s, { w: cw, h: ch, fx: this.fxOf(this.front(s)), ln: this.front(s) }, this.looks, this.mine);
		if (note) center(g, note, cw / 2, ch - 9, '#d8cfe4', 1, '#120a14');
		const k = s[G.phase] === PH.walk ? (s[G.pt] - 48) / 28 : s[G.phase] === PH.intro ? 1 - s[G.pt] / 16 : 0; if (k > 0) { g.fillStyle = `rgba(10,8,20,${Math.min(1, k)})`; g.fillRect(0, 0, cw, ch); }
	}
	// Move the camera; where it is for this picture, with the shaking
	look(s, c, n, steps) {
		const fx = this.fxOf(n), near = this.who(s, n).filter((e) => s[e + F.st] !== ST.hop && s[e + F.st] !== ST.drop);
		if (near.length) { const high = Math.max(...near.map((e) => s[e + F.y])) / ONE, ty = Math.max(0, Math.min(UP - 6, high - (c.floor - 148))), q = 1 - 0.8 ** steps, q2 = this.two ? 1 - 0.88 ** steps : q; c.cx += (this.goal(s, n) - c.cx) * q2; c.cy += (ty - c.cy) * q; }
		const sx = fx.shake * (Math.random() - 0.5) * 2, sy = fx.shake * Math.random() * 1.4, [cw, ch] = c.was || [c.cx, c.cy];
		return [Math.max(-38, Math.min(WIDE - c.w + 38, cw + (c.cx - cw) * this.alpha - sx - fx.kick)), ch + (c.cy - ch) * this.alpha + sy];
	}
	lane(s, c, steps) {
		const g = this.g, { w, h, floor } = c, [cx, cy] = this.look(s, c, 0, steps); this.stage.draw(g, cx, cy, floor); if (s[G.freeze] > 0) { g.fillStyle = '#0a0818c0'; g.fillRect(0, 0, w, h); }
		this.actors(s, 0, (x) => Math.round(x - cx), (y) => Math.round(floor - y + cy), steps, w); this.glare(this.fx, w, h);
	}
	glare(fx, w, h) { if (fx.flash) { this.g.fillStyle = `rgba(255,250,230,${fx.flash * 0.12})`; this.g.fillRect(0, 0, w, h); } }
	// One street, two lanes in depth. The lane this player is in comes to the front, also after hopping over.
	street(s, c, steps) {
		const g = this.g, { w, h, floor } = c, n = this.front(s), [cx, cy] = this.look(s, c, n, steps), mid = cx + w / 2;
		for (const k of [0, 1]) { const to = k === n ? 0 : 1; this.deep[k] += (to - this.deep[k]) * (1 - 0.8 ** steps); if (Math.abs(to - this.deep[k]) < 0.01) this.deep[k] = to; }
		for (let i = 0; i < 2; i++) { const e = fb(i), st = s[e + F.st], y = s[e + F.y] / ONE; this.lift[i] = st === ST.hop ? y : st === ST.drop ? Math.max(0, y - 70) * 2 : steps ? this.lift[i] * 0.5 ** steps : this.lift[i]; } // out through the top of the picture and in again
		this.stage.street(g, mid, cy, w, h, floor, DEEP, FAR);
		for (const k of [n ^ 1, n]) {
			const d = this.deep[k], z = 1 - FAR * d, fl = floor - DEEP * d + cy * z; if (k === n && s[G.freeze + n] > 0) { g.fillStyle = '#0a0818c0'; g.fillRect(0, 0, w, h); }
			if (!d) { this.actors(s, k, (x) => Math.round(x - cx), (y) => Math.round(fl - y), steps, w); continue; }
			const q = this.sheet.getContext('2d'); q.globalCompositeOperation = 'source-over'; q.clearRect(0, 0, LW, LH); q.imageSmoothingEnabled = false; this.g = q;
			this.actors(s, k, (x) => Math.round(x - mid + LW / 2), (y) => Math.round(LF - y), steps, LW); this.g = g;
			q.globalCompositeOperation = 'source-atop'; q.fillStyle = `rgba(34,28,66,${(this.both ? 0.12 : 0.36) * d})`; q.fillRect(0, 0, LW, LH);
			g.imageSmoothingEnabled = true; g.drawImage(this.sheet, w / 2 - (LW / 2) * z, fl - LF * z, LW * z, LH * z); g.imageSmoothingEnabled = false;
		}
		this.glare(this.fxOf(n), w, h); this.lost(s, n, mid, w, floor);
	}
	lost(s, n, mid, w, floor) { // a friend outside the picture: an arrow at the edge
		const e = fb(this.mine ^ 1), ln = s[e + F.ln], z = 1 - FAR * this.deep[ln], x = w / 2 + (s[e + F.x] / ONE - mid) * z; if (x > -4 && x < w + 4) return;
		const r = x > 0, X = r ? w - 12 : 12, y = floor - DEEP * this.deep[ln] - 44, g = this.g, tri = (k, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(X + (r ? k : -k), y); g.lineTo(X - (r ? k : -k), y - k); g.lineTo(X - (r ? k : -k), y + k); g.fill(); }; tri(9, '#120a14'); tri(6, '#80f0ff'); center(g, 'FRIEND', r ? w - 24 : 24, y + 12, '#80f0ff', 1, '#120a14');
	}
	actors(s, ln, X, Y, steps, w) {
		const g = this.g, fx = this.fxOf(ln), l = this.who(s, ln);
		g.fillStyle = '#1a143080';
		for (const e of l) { const r = Math.round(15 + (FIGHTERS[s[e + F.ch]].armor ? 8 : 0) - Math.min(9, s[e + F.y] / ONE / 14)), x = X(this.at(e, s[e + F.x], 0)); g.fillRect(x - r, Y(0), r * 2, 3); g.fillRect(x - r + 3, Y(1), r * 2 - 6, 5); }
		const rank = (e) => (s[G.mode] === MODE.coop && num(e) === this.mine ? 3 : s[e + F.st] === ST.attack ? 2 : [ST.ko, ST.down].includes(s[e + F.st]) ? 0 : 1); for (const e of [...l].sort((a, b) => rank(a) - rank(b) || b - a)) this.body(s, e, X, Y, steps); // whoever swings is in front, with a friend always you
		for (let n = 0; n < NS; n++) {
			const p = qb(n), d = SHOTS[s[p + Q.k]]; if (!d || s[p + Q.ln] !== ln) continue; const im = shotPic(d.id, s[p + Q.t]);
			g.save(); g.translate(X(this.at(p, s[p + Q.x], 0)), Y(this.at(p, s[p + Q.y], 1))); if (s[p + Q.fc] < 0) g.scale(-1, 1); g.drawImage(im.c, -im.ox, -im.oy); g.restore();
		}
		fx.draw(g, X, Y); for (const e of l) this.sign(s, e, X, Y, steps, w); if (this.boxes) this.drawBoxes(s, X, Y);
	}
	// What is coming, above whoever is about to do it. It pops in, and blinks once the attack is on its way.
	sign(s, e, X, Y, steps, w) {
		const i = num(e), k = sign(e), old = this.sg[i]; if (!k) { this.sg[i] = null; return; } const q = old && old.k === k ? old : (this.sg[i] = { k, t: 0 }); q.t += steps;
		const top = this.at(e, s[e + F.y], 1) + FIGHTERS[s[e + F.ch]].h + 27; drawSign(this.g, k, Math.max(12, Math.min(w - 12, X(this.at(e, s[e + F.x], 0)))), Math.max(12, Y(top)), q.t, s[e + F.st] === ST.attack);
	}
	body(s, e, X, Y, steps) {
		const g = this.g, i = num(e), st = s[e + F.st], away = s[foe(e) + F.x] > s[e + F.x] ? 1 : 2;
		const wary = (st === ST.back || st === ST.crouch) && s[e + F.inp] & away && threat(e), p = sprite(this.looks[i], poseKey(s, e, this.t, wary));
		const hurt = s[e + F.hs] > 0 && [ST.hurt, ST.fall, ST.ko].includes(st), jig = hurt ? ((this.t & 2) - 1) * Math.min(2, s[e + F.hs] / 4) : 0;
		if (hurt && s[e + F.hs] > this.hs[i]) this.hot[i] = 3; else if (steps && this.hot[i]) this.hot[i]--; this.hs[i] = s[e + F.hs]; // white for three ticks, then let the reaction be seen
		const put = (im, q, x, y, fc, al) => { g.save(); g.globalAlpha = al; g.translate(X(x), Y(y)); if (fc < 0) g.scale(-1, 1); g.drawImage(im, -q.ox, -q.oy); g.restore(); };
		const x = this.at(e, s[e + F.x], 0), y = this.at(e, s[e + F.y], 1) + this.lift[i], fc = s[e + F.fc], quick = [ST.adash, ST.bdash, ST.run, ST.hop, ST.drop].includes(st) || (st === ST.attack && MOVES[s[e + F.mv]].rank >= 4 && Math.abs(s[e + F.vx]) + Math.abs(s[e + F.vy]) > 700), l = this.trail[i];
		if (steps) { l.push(quick ? { p, x, y, fc, ln: s[e + F.ln] } : null); if (l.length > 7) l.shift(); }
		for (const k of [0, 3]) if (l[k]?.ln === s[e + F.ln]) put(l[k].p.c, l[k].p, l[k].x, l[k].y, l[k].fc, 0.24 + k * 0.06);
		const faint = (s[e + F.inv] > 0 || st === ST.getup) && this.t & 2 && ![ST.ko, ST.win, ST.hop, ST.drop].includes(st);
		put(hurt && this.hot[i] ? p.f : p.c, p, x + jig, y, fc, faint ? 0.55 : 1);
	}
	drawBoxes(s, X, Y) { // blue can be hit; red high, orange low, yellow overhead, purple throw
		const g = this.g, r = (b, c) => { if (!b) return; const x = X(b[0] / ONE), y = Y(b[3] / ONE), w = Math.round((b[1] - b[0]) / ONE), h = Math.round((b[3] - b[2]) / ONE); g.fillStyle = c + '38'; g.fillRect(x, y, w, h); g.strokeStyle = c; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); };
		for (let i = 0; i < NF; i++) { const e = fb(i); if (!s[e + F.on]) continue; const m = MOVES[s[e + F.mv]]; r(hurtBox(e), '#50a0ff'); r(hitBox(e), m?.grab ? '#d060ff' : { L: '#ff9a30', O: '#ffe040' }[m?.lv] || '#ff3a3a'); }
		for (let n = 0; n < NS; n++) if (s[qb(n) + Q.k]) r(shotBox(n), SHOTS[s[qb(n) + Q.k]].lv === 'L' ? '#ff9a30' : '#ff3a3a');
	}
}
