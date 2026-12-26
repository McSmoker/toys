// The god hand and the ten coins. Coins follow the hand, and always go where the ring is lit: what you see is where it lands.
import { THREE, Builder, R, stand, clamp, lerp, h01, spot3 } from './kit.js';
import { SPOTS, PILE, HAND, PEOPLES, VILLAGE_R } from '../data/looks.js';
import { VALUES, S, T } from '../data/values.js';
import { COINS } from '../data/numbers.js';
import { PURSE } from '../data/show.js';
import { place, facing, iconTex } from './village.js';
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), W = new THREE.Vector3(), E = new THREE.Euler();

let coinParts;
export function coinMesh(face = -1) { // rim, back with a "?", and a face that carries a value
	coinParts ??= { rim: new Builder().put('cyl', '#f2b51d', 0, 0, 0, 1, 0.2, 1).put('ring', '#ffd95e', 0, 0.09, 0, 0.94, 0.5, 0.94).put('ring', '#ffd95e', 0, -0.09, 0, 0.94, 0.5, 0.94).geometry(), disc: new THREE.CircleGeometry(0.42, 24), mat: new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#6b4200', emissiveIntensity: 0.6 }), faces: {} };
	const g = new THREE.Group(), r = new THREE.Mesh(coinParts.rim, coinParts.mat); r.castShadow = true; g.add(r);
	const f = (v) => (coinParts.faces[v] ??= new THREE.MeshBasicMaterial({ map: iconTex(v) })), a = new THREE.Mesh(coinParts.disc, f(-1)), b = new THREE.Mesh(coinParts.disc, f(face)); a.rotation.x = -Math.PI / 2; a.position.y = 0.125; b.rotation.x = Math.PI / 2; b.rotation.z = Math.PI; b.position.y = -0.125; g.add(a, b); g.userData.set = (v) => { b.material = f(v); }; return g;
}
class HandModel {
	constructor(scene, look) {
		const g = (this.g = new THREE.Group()), skin = '#fff3e2', b = new Builder().put('ball', skin, 0, 0, 0, 1.5, 0.62, 1.5).put('ball', '#ffdcc0', 0, -0.12, 0, 1.2, 0.5, 1.2).put('cyl', PEOPLES[look].color, 0, 0.02, 0.95, 1.05, 0.62, 0.62, Math.PI / 2).put('ring', '#fff', 0, 0.02, 1.2, 1.15, 0.9, 1.15, Math.PI / 2); g.add(b.mesh());
		const fin = new Builder().put('ball', skin, 0, 0, -0.32, 0.36, 0.36, 0.85).geometry(), tip = new Builder().put('ball', skin, 0, 0, -0.26, 0.33, 0.33, 0.66).geometry(); this.f = [];
		for (let i = 0; i < 5; i++) { const a = new THREE.Group(), j = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ vertexColors: true }), p = new THREE.Mesh(fin, mat), q = new THREE.Mesh(tip, mat); p.castShadow = q.castShadow = true; j.position.z = -0.62; j.add(q); a.add(p, j); if (i < 4) { a.position.set(-0.5 + i * 0.33, 0, -0.52 - (i === 1 || i === 2 ? 0.12 : 0)); a.rotation.y = 0.2 - i * 0.13; } else { a.position.set(-0.66, -0.05, 0.1); a.rotation.y = 1; } g.add(a); this.f.push([a, j]); }
		scene.add(g); this.grip = 0;
	}
	pose(x, z, h, yaw, lx, lz, grip, dt, s = 1) { this.grip += (grip - this.grip) * (1 - Math.exp(-18 * dt)); stand(M, x, z, h, yaw, s); M.decompose(this.g.position, this.g.quaternion, this.g.scale); this.g.quaternion.multiply(Q.setFromEuler(E.set(lz, 0, -lx))); const k = this.grip; this.f.forEach(([a, j], i) => { a.rotation.x = -(0.1 + k * (i < 4 ? 1.1 : 0.7)); j.rotation.x = -(0.15 + k * 1.2); }); }
}

export class Tossing {
	constructor(stage, a, look, sound) {
		this.stage = stage; this.a = a; this.sound = sound; this.g = new THREE.Group(); stage.scene.add(this.g); this.hand = new HandModel(this.g, look); this.coins = []; this.on = false; this.p = { u: 0, v: 8 }; this.m = { u: 0, v: 8 }; this.vel = { u: 0, v: 0 }; this.trail = []; this.held = []; this.target = -1; this.glow = [0, 0, 0, 0]; this.h = 3; this.squash = [9, 9, 9, 9]; this.t = 0; this.change = () => {};
		const rg = new THREE.RingGeometry(1.55, 1.95, 40).rotateX(-Math.PI / 2); this.rings = SPOTS.map(([u, v], i) => { const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: VALUES[i].color, transparent: true, opacity: 0, depthWrite: false })); const [x, z] = place(a, u, v); stand(M, x, z, 0.17, facing(a)); M.decompose(m.position, m.quaternion, m.scale); this.g.add(m); return m; });
	}
	day(n, spread) { for (const c of this.coins) this.g.remove(c.g); this.held = []; this.coins = Array.from({ length: n }, (_, i) => { const g = coinMesh(); this.g.add(g); return { g, i, v: -1, slot: i, u: 0, w: 0, h: 0, from: null, spin: 0, x: 0, y: 0, z: 0, drop: 0 }; }); this.coins.forEach((c, i) => { const [u, v, h] = this.pileAt(i); c.from = [u, v, h + 9 + i * 0.5]; c.extra = i >= COINS; c.t0 = this.t + (c.extra ? PURSE.wait + (i - COINS) * PURSE.gap : 0.3 + i * 0.07); c.dur = 0.55; c.arc = 0; c.loud = 1; }); if (spread) spread.forEach((k, v) => { for (let i = 0; i < k; i++) this.toss(v, true); }); this.on = true; this.g.visible = true; this.since = this.t; }
	stop() { this.release(true); this.on = false; }
	hide() { this.on = false; this.g.visible = false; }
	get split() { const s = [0, 0, 0, 0]; for (const c of this.coins) if (c.v >= 0) s[c.v]++; return s; }
	get left() { return this.coins.filter((c) => c.v < 0).length; }
	pileAt(i) { const k = i % 5, r = Math.floor(i / 5); return [PILE[0] + (k - 2) * 1.12 + (r % 2) * 0.3, PILE[1] + (k % 2) * 0.25 - r * 0.2, 0.15 + r * 0.22]; }
	spotAt(v, i) { if (v === S || v === T) return [SPOTS[v][0] + (i % 2 ? 0.51 : -0.51), SPOTS[v][1] + 0.12 + (Math.floor(i / 2) % 2 ? -0.68 : 0.68), 0.2 + Math.floor(i / 4) * 0.21]; // raiders and sneaks work in twos, so their coins lie in twos
		const k = i % 4, a = k * 1.571 + 0.5; return [SPOTS[v][0] + Math.cos(a) * 0.68, SPOTS[v][1] + 0.12 + Math.sin(a) * 0.62, 0.2 + Math.floor(i / 4) * 0.21]; }
	// the place on the ground under a point of the screen, in village terms
	under(px, py) { const c = this.stage.cam; V.set((px / this.stage.w) * 2 - 1, 1 - (py / this.stage.h) * 2, 0.5).unproject(c).sub(c.position).normalize(); W.copy(c.position); W.y += R; const rr = R + 0.4, b = W.dot(V), d = b * b - W.lengthSq() + rr * rr; if (d < 0) return null; const t = -b - Math.sqrt(d); if (t < 0) return null; W.addScaledVector(V, t); const ca = Math.cos(this.a), sa = Math.sin(this.a); return { u: W.x * sa - W.z * ca, v: W.x * ca + W.z * sa - VILLAGE_R }; }
	move(px, py, t) { const p = this.under(px, py); if (!p) return; this.m = { u: clamp(p.u, -14, 14), v: clamp(p.v, -9, 12) }; this.trail.push([t, this.m.u, this.m.v]); while (this.trail.length > 2 && t - this.trail[0][0] > HAND.window) this.trail.shift(); }
	speed(t) { const a = this.trail[0], b = this.trail.at(-1); if (!a || !b || t - b[0] > 0.12 || b[0] - a[0] < 0.004) return [0, 0]; const d = Math.max(0.016, b[0] - a[0]); return [(b[1] - a[1]) / d, (b[2] - a[2]) / d]; }
	nearSpot(p, r) { let best = -1, bd = r; SPOTS.forEach(([u, v], i) => { const d = Math.hypot(p.u - u, p.v - v + 0.3); if (d < bd) { bd = d; best = i; } }); return best; }
	// Which spot a let-go coin would go to right now: the one under the hand, else the one the flick points at, else the nearest.
	aim(t) { const over = this.nearSpot(this.m, HAND.snap); if (over >= 0) return over; const [vu, vv] = this.speed(t), sp = Math.hypot(vu, vv); if (sp > HAND.flick) { let best = -1, bs = HAND.cone; SPOTS.forEach(([u, v], i) => { const du = u - this.m.u, dv = v - this.m.v, a = Math.acos(clamp((du * vu + dv * vv) / (Math.hypot(du, dv) * sp + 1e-6), -1, 1)); if (a < bs) { bs = a; best = i; } }); if (best >= 0) return best; } return this.nearSpot(this.m, HAND.near); }
	down(px, py, t) {
		if (!this.on) return false; this.move(px, py, t); this.pressed = true; this.p.u = this.m.u; this.p.v = this.m.v;
		const s = this.nearSpot(this.m, 2.1); let c = null;
		if (Math.abs(this.m.u - PILE[0]) < 4 && Math.abs(this.m.v - PILE[1]) < 1.9) { c = this.fromPile(); this.scoop = t + HAND.scoop * 1.6; } else if (s >= 0) c = this.topOf(s);
		if (c) this.grab(c); else this.sound('tap'); return !!c;
	}
	fromPile() { let c = null; for (const k of this.coins) if (k.v < 0 && !this.held.includes(k) && (!c || k.slot > c.slot)) c = k; return c; }
	topOf(v) { let c = null; for (const k of this.coins) if (k.v === v && !this.held.includes(k) && (!c || k.slot > c.slot)) c = k; return c; }
	grab(c) { c.v = -1; c.from = null; this.held.push(c); this.sound('grab', this.held.length); this.change(); }
	up(t) { if (!this.pressed) return; this.pressed = false; this.release(false, t); }
	release(back, t = this.t) {
		if (!this.held.length) return; const v = back ? -1 : this.aim(t), sp = Math.hypot(...this.speed(t));
		this.held.forEach((c, i) => this.fly(c, v, i * 0.055, clamp(sp / 40))); this.held = []; this.sound(v >= 0 ? 'toss' : 'drop'); this.change(true);
	}
	free(v) { const used = new Set(this.coins.filter((c) => c.v === v && !this.held.includes(c)).map((c) => c.slot)); let i = 0; while (used.has(i)) i++; return i; }
	fly(c, v, delay = 0, power = 0) { c.v = -2; c.slot = this.free(v); c.v = v; c.from = [c.u, c.w, c.h]; const [u, w] = v < 0 ? this.pileAt(c.slot) : this.spotAt(v, c.slot), d = Math.hypot(u - c.u, w - c.w); c.t0 = this.t + delay; c.dur = clamp(0.24 + d * 0.035 - power * 0.12, 0.2, 0.6); c.arc = 0.7 + d * 0.2; c.loud = 1; c.spin = (h01(c.i, Math.floor(this.t * 60)) > 0.5 ? 1 : -1) * Math.round(1 + d / 4); }
	toss(v, quiet) { const c = this.fromPile(); if (!this.on && !quiet) return; if (c) { this.fly(c, v); if (!quiet) { this.sound('toss'); this.change(true); } } }
	untoss(v) { const c = this.topOf(v); if (c && this.on) { this.fly(c, -1); this.sound('grab', 1); this.change(); } }
	frame(t, dt) {
		this.t = t; if (!this.g.visible) return; if (this.held.length && this.scoop && t > this.scoop && this.pressed) { if (Math.abs(this.m.u - PILE[0]) < 4 && Math.abs(this.m.v - PILE[1]) < 1.9) { const c = this.fromPile(); if (c) this.grab(c); this.scoop = t + HAND.scoop; } else this.scoop = 0; }
		const k = 1 - Math.exp(-HAND.follow * dt), pu = this.p.u, pv = this.p.v; this.p.u += (this.m.u - this.p.u) * k; this.p.v += (this.m.v - this.p.v) * k; if (dt > 0) { this.vel.u = lerp(this.vel.u, (this.p.u - pu) / dt, 1 - Math.exp(-dt / 0.06)); this.vel.v = lerp(this.vel.v, (this.p.v - pv) / dt, 1 - Math.exp(-dt / 0.06)); }
		const want = this.held.length ? HAND.hold : this.pressed ? HAND.press : HAND.hover; this.h += (want - this.h) * (1 - Math.exp(-HAND.height * dt)); const lu = clamp(this.vel.u * HAND.lean, -HAND.leanMax, HAND.leanMax), lv = clamp(this.vel.v * HAND.lean, -HAND.leanMax, HAND.leanMax), [x, z] = place(this.a, this.p.u, this.p.v + 0.5); this.hand.g.visible = this.on; this.hand.pose(x, z, this.h, facing(this.a), lu, lv, this.held.length ? 0.85 : this.pressed ? 0.8 : 0.12, dt, 1.05);
		this.target = this.held.length ? this.aim(t) : -1; const over = !this.held.length && this.on ? this.nearSpot(this.m, 2.1) : -1;
		this.rings.forEach((m, i) => { const w = this.target === i ? 1 : over === i ? 0.45 : 0; this.glow[i] += (w - this.glow[i]) * (1 - Math.exp(-16 * dt)); m.material.opacity = this.glow[i]; const s = 1 + 0.12 * this.glow[i] + 0.04 * Math.sin(t * 9) * this.glow[i]; m.scale.set(s, 1, s); this.squash[i] += dt; });
		for (const c of this.coins) {
			let rx = 0, rz = 0; const hi = this.held.indexOf(c);
			if (hi >= 0) { const a = hi * 2.4, r = hi ? 0.35 + (hi % 3) * 0.12 : 0, q = 1 - Math.exp(-(20 - Math.min(9, hi)) * dt); c.u += (this.p.u + Math.cos(a) * r - c.u) * q; c.w += (this.p.v + Math.sin(a) * r - 0.1 - c.w) * q; c.h += (this.h - 0.85 - (hi >> 2) * 0.2 - c.h) * q; rx = clamp(this.vel.v * 0.05, -0.9, 0.9) + 0.25; rz = clamp(-this.vel.u * 0.05, -0.9, 0.9); }
			else { const to = c.v < 0 ? this.pileAt(c.slot) : this.spotAt(c.v, c.slot); if (c.from) { const q = (t - c.t0) / c.dur; if (q < 1) { const e = clamp(q); c.u = lerp(c.from[0], to[0], e); c.w = lerp(c.from[1], to[1], e); c.h = lerp(c.from[2], to[2], c.arc ? e : e * e) + 4 * c.arc * e * (1 - e); rx = e * Math.PI * 2 * (c.spin || 0); } else { const b = (t - c.t0 - c.dur) / 0.2; if (c.loud) { c.loud = 0; if (c.v >= 0) { this.squash[c.v] = 0; const [px, pz] = place(this.a, to[0], to[1]); this.stage.fx.fire('spark', px, pz, to[2], t); } if (c.extra && c.v < 0) { c.extra = false; const [px, pz] = place(this.a, to[0], to[1]); this.stage.fx.fire('gold', px, pz, to[2], t); this.sound('gain'); } else this.sound('land', c.slot, c.v); } if (b < 1) { c.h = to[2] + 0.28 * 4 * b * (1 - b); rz = Math.sin(b * 6.28) * 0.25; } else c.from = null; } } if (!c.from) { c.u = to[0]; c.w = to[1]; c.h = to[2]; } }
			const [px, pz] = place(this.a, c.u, c.w); stand(M, px, pz, c.h, facing(this.a) + c.i); M.decompose(c.g.position, c.g.quaternion, c.g.scale); if (rx || rz) c.g.quaternion.multiply(Q.setFromEuler(E.set(rx, 0, rz)));
		}
	}
}
// Somebody else is busy: a small hand over their village, moving about in a way that says nothing
export class OtherHand { constructor(scene, a, look, k) { this.m = new HandModel(scene, look); this.a = a; this.k = k; } frame(t, dt, on, busy) { this.m.g.visible = on; if (!on) return; const f = this.k * 2.1, sp = 0.7, [x, z] = place(this.a, Math.sin(t * sp + f) * 5.5, 1 + Math.sin(t * sp * 1.7 + f) * 3.4); this.m.pose(x, z, 3 + Math.sin(t * 2 + f) * 0.4, facing(this.a), Math.cos(t * sp + f) * 0.2, 0, busy ? 0.8 : 0.35 + 0.3 * Math.sin(t * 1.3 + f), dt, 1); } }
export { spot3 };
