// Puts it together: the world with its villages and everybody in them, by day and by night.
import { THREE, clamp, h01, stand, smooth, turnTo } from './kit.js';
import { Stage } from './stage.js';
import { Crowd } from './crowd.js';
import { buildVillage, place, facing, Pole, bank } from './village.js';
import { Tossing, OtherHand } from './hand.js';
import { Show } from './show.js';
import { Arrow } from './arrow.js';
import { SPOTS, PILE, VILLAGE_R } from '../data/looks.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export class World {
	constructor(canvas, o, sound) { this.stage = new Stage(canvas, o); this.crowd = new Crowd(this.stage.scene); this.sound = sound; this.show = new Show(this.stage, this.crowd, sound); this.v = []; this.cheer = [-9, -9, -9, -9]; this.mode = 'menu'; this.last = 0; this.yaws = new Map(); this.busy = []; }
	clear() { for (const v of this.v) { this.stage.scene.remove(v.mesh, v.pole.g); v.mesh.geometry.dispose(); if (v.hand) this.stage.scene.remove(v.hand.m.g); } this.v = []; if (this.toss) this.stage.scene.remove(this.toss.g); this.toss = null; this.unaim(); }
	// a table: how many, and which one is mine (mine is in front)
	table(n, me) { this.clear(); this.n = n; this.me = me; this.angles = Array.from({ length: n }, (_, i) => Math.PI / 2 - ((i - me) / n) * Math.PI * 2); this.stage.build(this.angles); this.v = this.angles.map((a, i) => ({ a, mesh: new THREE.Mesh(), pole: new Pole(this.stage.scene, a, i), hand: i === me ? null : new OtherHand(this.stage.scene, a, i, i + 1), pop: 10, old: [0, 0, 0, 0], made: -9 })); this.toss = new Tossing(this.stage, this.angles[me], me, (n, a, b) => { if (n === 'land') this.cheer[b] = this.t; this.sound.play(n, a, b); }); this.toss.hide(); }
	// my own orders by day: only drawn here
	aim(v, to) { const was = (this.arrows ??= {})[v], key = `${this.me} ${to}`; if (was?.key === key) return; was?.gone(); this.arrows[v] = to < 0 ? null : new Arrow(this.stage.scene, this.me, to, v, this.angles); }
	unaim() { for (const v in this.arrows) this.arrows[v]?.gone(); this.arrows = {}; }
	state(g, mood, now = this.t || 0) { this.g = g; this.v.forEach((v, i) => { this.stage.scene.remove(v.mesh); if (v.mesh.geometry) v.mesh.geometry.dispose(); v.old = g.old[i]; v.pop = g.pop[i]; v.friends = g.friend[i]; v.foes = g.grudge[i]; v.mood = mood ? Math.sign(mood[i]) : 0; v.mesh = buildVillage(v.a, i, g.old[i], g.pop[i], g.friend[i], g.grudge[i], this.angles); v.made = now; this.stage.scene.add(v.mesh); }); }
	day(coins) { this.wake = this.mode === 'night' && this.show.night ? { t: this.t, at: this.show.left() } : null; this.mode = 'day'; this.unaim(); this.stage.nightTo = 0; this.show.end(); this.toss.t = this.t; this.toss.day(coins); for (const v of this.v) { v.pole.set(-1, 0); v.pole.fall = 0; } this.busy = this.v.map(() => -9); }
	night(night, seats) { this.mode = 'night'; this.unaim(); this.stage.nightTo = 1; this.toss.hide(); this.show.begin(night, seats, this.me, this.angles, this.v.map((v) => v.pole)); this.v.forEach((v, i) => v.pole.set(night.res.banners[i], -9)); }
	ending(winner) { this.mode = 'end'; this.stage.nightTo = 0.35; this.toss.hide(); this.show.end(); this.winner = winner; }
	banner(i, v) { this.v[i].pole.set(v, this.t); }

	// where somebody of a village is: they stroll from place to place, in the manner of what they became
	folk(i, t) {
		const v = this.v[i], all = v.old[0] + v.old[1] + v.old[2] + v.old[3], pal = [], foe = []; (v.friends || []).forEach((x, j) => x && pal.push(j)); (v.foes || []).forEach((x, j) => x && foe.push(j));
		for (let k = 0; k < v.pop; k++) {
			const s = h01(k, i, 1), per = 5 + s * 5, q = t / per + s * 9, n = Math.floor(q), e = q - n; let gear = -1, x = ((k * 0.618 + 0.1) % 1) * all; if (all) for (let g = 0; g < 4; g++) { if (x < v.old[g]) { gear = g; break; } x -= v.old[g]; } if (all < 12 && k % 2) gear = -1;
			let u, w, mv = 0, yaw, pose = 'stand', face = v.mood > 0 ? 'happy' : v.mood < 0 ? 'sad' : ['happy', 'smug', 'flat', 'sly'][gear] || 'happy', hold = [null, 'spear', 'brick', 'lantern'][gear] ?? null;
			if (pal.length && k < 3) { const j = pal[k % pal.length], b = bank(v.a, this.angles[j], 1.7); u = b[0] + (k - 1) * 1.1; w = b[1] + 0.9; pose = k % 2 ? 'hop' : 'wave'; face = 'love'; yaw = this.toward(i, u, w, j); hold = null; }
			else if (foe.length && k >= 3 && k < 5) { const j = foe[k % foe.length], b = bank(v.a, this.angles[j], 0); u = b[0] + (k * 2 - 7) * 1.3; w = b[1] + 0.5; pose = k % 2 ? 'laugh' : 'angry'; face = 'smug'; yaw = this.toward(i, u, w, j); }
			else {
				const A = this.spot(k, i, n), B = this.spot(k, i, n + 1), m = clamp(e / 0.45), z = smooth(m); u = A[0] + (B[0] - A[0]) * z; w = A[1] + (B[1] - A[1]) * z; if (m < 1) { mv = 1.4; yaw = Math.atan2(B[0] - A[0], B[1] - A[1]); if (gear === 3) pose = 'sneak'; } else { yaw = (h01(k, n, 6) - 0.5) * 1.6; const r = h01(k, n, 7); if (r < 0.5) pose = [['eat', 'dance'], ['angry', 'cheer'], ['guard', 'push'], ['sneak', 'shrug']][gear]?.[r < 0.25 ? 0 : 1] || (r < 0.2 ? 'wave' : 'stand'); if (gear === 0 && pose === 'eat') { face = 'yum'; hold = 'mug'; } }
				yaw += facing(v.a);
			}
			if (this.mode === 'day' && i === this.me) for (let c = 0; c < 4; c++) { const a = t - this.cheer[c]; if (a >= 0 && a < 1.1 && Math.hypot(u - SPOTS[c][0], w - SPOTS[c][1]) < 3.4) { pose = 'cheer'; mv = 0; face = ['yum', 'angry', 'smug', 'sly'][c]; yaw = facing(v.a) + Math.atan2(SPOTS[c][0] - u, SPOTS[c][1] - w) * 0.4; } }
			if (this.mode === 'end' && i === this.winner) { pose = 'cheer'; face = 'love'; }
			const key = i * 100 + k, y0 = this.yaws.get(key) ?? yaw, y = turnTo(y0, yaw, 1 - Math.exp(-9 * this.dt)); this.yaws.set(key, y); let [px, pz] = place(v.a, u, w); const w0 = this.wake && this.wake.at[i][k], e0 = w0 ? smooth((t - this.wake.t) / 2) : 1; if (e0 < 1) { px = w0[0] + (px - w0[0]) * e0; pz = w0[1] + (pz - w0[1]) * e0; mv = 1.4; pose = 'stand'; } this.crowd.add({ x: px, z: pz, yaw: y, look: i, gear, pose, face, hold, t, k: s, move: mv, s: 1.22 });
		}
	}
	spot(k, i, n) { const a = h01(k, i, n * 7 + 1), b = h01(k, i, n * 7 + 2), r = h01(k, i, n * 7 + 3); return r < 0.45 ? [-8 + a * 16, 3.7 + b * 1.1] : r < 0.85 ? [-8 + a * 16, -2.3 - b * 0.9] : [(a < 0.5 ? -4.4 : 4.4) + b * 0.8, 1 + b]; }
	toward(i, u, w, j) { const [x, z] = place(this.v[i].a, u, w); return Math.atan2(Math.cos(this.angles[j]) * VILLAGE_R - x, Math.sin(this.angles[j]) * VILLAGE_R - z); }

	frame(now, elapsed, L) { // now in seconds: the one clock everything is drawn from
		const dt = clamp(now - this.last, 0, 0.1); this.last = this.t = now; this.dt = dt; const st = this.stage; this.crowd.begin(); st.fx.begin();
		if (this.v.length) {
			const a = this.angles[this.me], c = Math.cos(a), s = Math.sin(a), out = (r, h) => V(c * r, h, s * r);
			if (this.mode === 'day') { const tall = clamp(1.6 / st.cam.aspect, 1, 1.25); st.view(out(47.5 * tall, 17 * tall), out(14.6, -4), 3); }
			if (this.mode === 'menu') { const w = now * 0.05; st.view(V(Math.cos(w) * 46, 24, Math.sin(w) * 46), V(0, -5, 0), 2); }
			if (this.mode === 'end') { const w = this.angles[this.winner] + Math.sin(now * 0.15) * 0.25; st.view(V(Math.cos(w) * 41, 13, Math.sin(w) * 41), V(Math.cos(w) * 13, -2.6, Math.sin(w) * 13), 1.6); }
			if (this.mode === 'night') { this.show.frame(elapsed, now, dt, L); }
			const dusk = this.mode === 'night'; this.v.forEach((v, i) => { const k = clamp((now - v.made) / 0.7), b = 1 + Math.sin(k * 9) * 0.12 * (1 - k); v.mesh.scale.set(1, b, 1); v.mesh.position.y = 0; v.pole.frame(now); if (!dusk) this.folk(i, now); if (v.hand) v.hand.frame(now, dt, this.mode === 'day' && !(L.locked && L.locked[i]), now - this.busy[i] < 1.2); });
			if (this.toss) this.toss.frame(now, dt); for (const v in this.arrows) this.arrows[v]?.frame(now);
		}
		st.frame(now, dt); this.crowd.end(); st.fx.end(now, st.cam); st.draw();
	}
	label(i, out, h = 5.2) { const [x, z] = place(this.angles[i], 0, -4.5); return this.stage.project(x, z, h, out); }
	pileLabel(out) { const [x, z] = place(this.angles[this.me], PILE[0], PILE[1]); return this.stage.project(x, z, 2.3, out); }
	spotLabel(k, out) { const [x, z] = place(this.angles[this.me], SPOTS[k][0], SPOTS[k][1] + 1.7); return this.stage.project(x, z, 0.2, out); }
}
export { stand };
