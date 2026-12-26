// Draws a match. Reads it, never changes it.
import * as THREE from '../../vendor/three.module.js';
import { Batch, toyMaterial } from './batch.js';
import { Fx, C as COL, rgb } from './fx.js';
import { happen } from './events.js';
import { paintFloor, wallGeo, Marks } from './floor.js';
import { bodyGeo, legGeo, gunGeo, cartGeo, cartGunGeo, furnGeo, growGeo, STEPS, build } from './models.js';
import { MAPS } from '../data/map.js';
import { RULES, SQUADS, WEAPONS, SHELLS, SETUPS, PROPS, TEAMS } from '../data/rules.js';
import { los, pane } from '../sim/cover.js';
import { span } from '../sim/combat.js';
import { DX, DY } from '../sim/path.js';

const A = Math.PI / 128, K = 1 / 1024, TAU = Math.PI * 2;
export const teamRGB = TEAMS.map((t) => rgb(t.color));
export const COVER = [rgb(0xff5a4a), rgb(0xffd23a), rgb(0x58e070)];
const WHITE = COL.white, GREY = rgb(0x9aa2ae), HOT = rgb(0xffa31a);
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const near = (a, b, k) => { const d = b - a; return a + (d - Math.round(d / TAU) * TAU) * Math.min(1, k); }; // turn a towards b
export const QUALITY = { low: { px: 0.75, shadow: 0, fx: 0.5, aa: false }, medium: { px: 1, shadow: 1024, fx: 0.85, aa: true }, high: { px: 1.75, shadow: 2048, fx: 1, aa: true } };
const THIN = { screen: 1, panel: 1, glass: 2 }, MANY = new Set(['shelf', 'board', 'counter']);
const potGeo = () => build().cyl(0, -0.14, 0, 0.1, 0.15, 0.26, 0x5a3018).cyl(0, 0.12, 0, 0.12, 0.1, 0.05, 0x1c1c22).box(0.17, -0.08, 0, 0.05, 0.18, 0.05, 0x1c1c22).geo();
const weightGeo = () => build().ball(0, 0, 0, 0.17, 0x5ad0c0, { glow: 0.4 }).cyl(0, -0.18, 0, 0.13, 0.13, 0.06, 0x2a2a32).geo();

export class View {
	constructor(canvas, quality = 'medium') {
		this.canvas = canvas; this.q = QUALITY[quality] || QUALITY.medium;
		const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: this.q.aa, powerPreference: 'high-performance' }));
		r.setClearColor(0x1d2230); r.shadowMap.type = THREE.PCFShadowMap;
		this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(36, 1, 0.5, 200);
		this.scene.add(new THREE.HemisphereLight(0xeaf2ff, 0x8a7a68, 1.75));
		this.sun = new THREE.DirectionalLight(0xfff0d8, 2.1); this.scene.add(this.sun, this.sun.target);
		this.mat = toyMaterial(); this.see = toyMaterial({ transparent: true, opacity: 0.38, depthWrite: false }); this.look = { x: 20, z: 12, d: 24 }; this.time = 0; this.batches = new Map(); this.ghosts = []; this.anim = new Map();
		this.shakeOn = true; this.frames = 0; this.stop = 0;
		this.setQuality(quality);
	}
	setQuality(q) {
		this.q = QUALITY[q] || QUALITY.medium; const s = this.sun;
		this.r.shadowMap.enabled = this.q.shadow > 0; s.castShadow = this.q.shadow > 0;
		if (this.q.shadow) { s.shadow.mapSize.set(this.q.shadow, this.q.shadow); s.shadow.bias = -0.0012; s.shadow.normalBias = 0.03; if (s.shadow.map) { s.shadow.map.dispose(); s.shadow.map = null; } }
		this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
		if (this.fx) this.fx.scale = this.q.fx;
		this.resize();
	}
	resize() {
		const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; this.w = w; this.h = h;
		this.r.setPixelRatio(Math.min(this.q.px, (devicePixelRatio || 1) * Math.min(1, this.q.px))); this.r.setSize(w, h, false);
		this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
	}
	open(s) {
		this.close(); this.s = s; const M = (this.M = MAPS[s.map]);
		this.tex = paintFloor(s, M, TEAMS.map((t) => t.color));
		const f = (this.floor = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h, 21, 13).rotateX(-Math.PI / 2).translate(s.w / 2, 0, s.h / 2), new THREE.MeshLambertMaterial({ map: this.tex }))); f.receiveShadow = true; this.scene.add(f);
		this.walls = new Batch(this.scene, wallGeo(s, M), this.mat, { max: 1 }); this.walls.yaw(0, 0, 0, 0, 1); this.walls.end();
		this.fx = new Fx(this.scene); this.fx.scale = this.q.fx; this.marks = new Marks(this.scene);
		this.arcs = new Map(); this.pops = new Map(); this.ghosts = []; this.anim.clear(); this.grown = s.players.map(() => new Map()); this.shook = new Map(); this.aim();
	}
	close() {
		if (!this.s) return;
		this.scene.remove(this.floor); this.floor.geometry.dispose(); this.floor.material.dispose(); this.tex.dispose(); this.walls.dispose(); this.fx.dispose(); this.marks.dispose();
		for (const b of this.batches.values()) b.dispose();
		this.batches.clear(); this.wash = null; this.s = null;
	}
	batch(id, geo, o) { let b = this.batches.get(id); if (!b) { b = new Batch(this.scene, geo(), (o && o.mat) || this.mat, { max: 16, ...o }); this.batches.set(id, b); } return b; }

	// ------------------------------------------------ camera
	aim() {
		const { look: L, cam } = this, tilt = 0.9 + Math.min(1, Math.max(0, L.d - 14) / 40) * 0.2;
		if (this.s) { L.x = Math.max(2, Math.min(this.s.w - 2, L.x)); L.z = Math.max(2, Math.min(this.s.h, L.z)); }
		let sx = 0, sy = 0;
		if (this.shakeOn && this.fx && this.fx.shake > 0) { const k = this.fx.shake * this.fx.shake * 0.5; sx = Math.sin(this.time * 71) * k; sy = Math.cos(this.time * 83) * k; }
		cam.position.set(L.x + sx, Math.sin(tilt) * L.d + sy, L.z + Math.cos(tilt) * L.d); cam.lookAt(L.x + sx * 0.6, 0, L.z); cam.updateMatrixWorld();
		this.vp = (this.vp || new THREE.Matrix4()).multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
	}
	project(x, y, z) { const e = this.vp.elements, w = e[3] * x + e[7] * y + e[11] * z + e[15]; return [((e[0] * x + e[4] * y + e[8] * z + e[12]) / w * 0.5 + 0.5) * this.w, (0.5 - (e[1] * x + e[5] * y + e[9] * z + e[13]) / w * 0.5) * this.h, w]; }
	pick(px, py) { // screen to a point on the floor
		const v = new THREE.Vector3((px / this.w) * 2 - 1, 1 - (py / this.h) * 2, 0.5).unproject(this.cam), o = this.cam.position, d = v.y - o.y;
		if (d >= -1e-4) return null;
		const t = -o.y / d; return { x: o.x + (v.x - o.x) * t, z: o.z + (v.z - o.z) * t };
	}
	corners() { return [[0, 0], [this.w, 0], [this.w, this.h], [0, this.h]].map(([x, y]) => this.pick(x, y) || { x: this.look.x, z: this.look.z }); }
	inView(x, z) { const L = this.look; return Math.abs(x - L.x) < L.d * 0.95 && z > L.z - L.d * 0.9 && z < L.z + L.d * 0.6; }
	events(s, sound, word) { happen(this, s, sound, word); }

	// ------------------------------------------------ one frame
	// ui: sel (Set of ids), me, plan + planF + planAt (move preview), rally [{ x, y, c }]
	frame(s, a, dt, ui = {}) {
		if (!this.s) return;
		if (this.stop > 0) { this.stop -= dt; dt = 0; a = this.lastA ?? a; } // a very short freeze when something big lands
		this.lastA = a; this.s = s;
		const T = (this.time += dt), L = this.look, M = this.marks;
		this.aim();
		this.sun.position.set(L.x - 13, 26, L.z - 11); this.sun.target.position.set(L.x, 0, L.z); this.sun.target.updateMatrixWorld();
		if (this.q.shadow) { const c = this.sun.shadow.camera, r = Math.min(36, 7 + L.d * 0.75); if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 70; c.updateProjectionMatrix(); } }
		for (const b of this.batches.values()) b.begin();
		M.begin(T * 1.2);
		this.points(s, T);
		this.furniture(s, dt);
		this.offices(s, T);
		for (const q of s.squads) this.squad(s, q, a, dt, T, ui);
		this.fallen(dt);
		this.flying(s, a, T);
		if (ui.plan) this.plan(s, ui, T);
		if (ui.draw) ui.draw(M, T);
		for (const r of ui.rally || []) { const x = r.x * K, z = r.y * K; M.ring(x, z, 0.34, 0.46, r.c, 0.9); this.batch('fl', () => furnGeo('flag')).yaw(x, 0, z, 0, 0.62, WHITE); this.batch('cl', () => furnGeo('cloth')).yaw(x, 1.12, z, 0.3 + Math.sin(T * 3) * 0.2, 0.7, r.c); }
		M.end();
		for (const b of this.batches.values()) b.end();
		this.fx.update(dt);
		if (!this.noDraw) this.r.render(this.scene, this.cam);
		this.frames++;
	}
	points(s, T) {
		const M = this.marks, r = RULES.capture.r * K;
		this.rooms(s, T);
		for (const p of s.points) {
			const x = p.x * K, z = p.y * K, c = p.own < 0 ? GREY : teamRGB[p.own], k = p.cap / RULES.capture.need;
			M.ring(x, z, r - 0.14, r, c, p.own < 0 ? 0.7 : 1); M.disc(x, z, r - 0.14, c, 0.05, p.own < 0 ? 0.1 : 0.26, 0.03, 40);
			if (p.cap > 0 && p.by >= 0) M.ring(x, z, r + 0.08, r + 0.36, teamRGB[p.by], 1, -Math.PI / 2, -Math.PI / 2 + TAU * k);
			if (p.war) M.ring(x, z, r + 0.08, r + 0.3, HOT, 0.45 + 0.4 * Math.sin(T * 9));
			// the flag comes down before the other one goes up
			const up = p.own >= 0 ? 1 - k : k, col = p.own >= 0 ? c : p.by >= 0 ? teamRGB[p.by] : null;
			this.batch('fl', () => furnGeo('flag')).yaw(x, 0, z, 0, 1, WHITE);
			if (col) this.batch('cl', () => furnGeo('cloth')).yaw(x, 0.5 + up * 1.5, z, 0.25 + Math.sin(T * 2.6 + p.x) * 0.22, 1.05, col);
		}
	}
	// The floor of a room takes the colour of whoever holds it: it spreads out from the circle when it changes hands.
	rooms(s, T) {
		const M = this.marks, W = (this.wash ??= new Map());
		s.points.forEach((p, i) => {
			const r = this.M.rects[i]; if (!r) return;
			let w = W.get(i); if (!w) W.set(i, (w = { own: p.own, t: T - 9, was: -1 })); if (w.own !== p.own) { w.was = w.own; w.own = p.own; w.t = T; }
			const g = Math.min(1, (T - w.t) / 0.9), x = p.x * K, z = p.y * K, k = 1 - (1 - g) ** 2, own = p.own, L = (a, b) => a + (b - a) * k;
			if (g < 1 && w.was >= 0) M.quad(r[0], r[1], r[0] + r[2], r[1], r[0] + r[2], r[1] + r[3], r[0], r[1] + r[3], 0.018, teamRGB[w.was], 0.3 * (1 - k));
			if (own < 0) return;
			const a = L(x, r[0]), b = L(z, r[1]), c = L(x, r[0] + r[2]), d = L(z, r[1] + r[3]), C1 = teamRGB[own];
			M.quad(a, b, c, b, c, d, a, d, 0.02, C1, 0.3 + 0.25 * (1 - k));
			for (const [x1, z1, x2, z2] of [[a, b, c, b], [c, b, c, d], [c, d, a, d], [a, d, a, b]]) { const u = Math.sign(x2 - x1) * 0.18, v = Math.sign(z2 - z1) * 0.18; M.line(x1 - v + u, z1 + u + v, x2 - v - u, z2 + u - v, 0.2, C1, 0.75, 0, 0.022); }
		});
	}
	furniture(s, dt) {
		const sh = this.shook;
		s.props.forEach((p, i) => {
			const D = PROPS[p.k], x = p.x + D.w / 2, z = p.y + D.h / 2;
			if (p.d && p.k === 'glass') { this.batch('shards', () => furnGeo('shards'), { shadow: false }).yaw(x, 0, z, i * 1.3, 1.3, WHITE); return; }
			if (p.d) { if (p.k !== 'boxes') this.batch('rub', () => furnGeo('rubble'), { shadow: false }).yaw(x, 0, z, i * 1.7, D.cov === 2 ? 1.5 : 1); return; }
			let k = sh.get(i) || 0, j = 0, y = 0;
			if (k > 0) { k -= dt * 7; if (k <= 0) sh.delete(i); else { sh.set(i, k); j = Math.sin(k * 26) * k * 0.05; } }
			const key = 'b' + (p.y * s.w + p.x), n = sh.get(key);
			if (n > 0) { sh.set(key, n - dt * 3); y = n * 0.5; } else if (n !== undefined) sh.delete(key);
			const hurt = D.hp ? 1 - p.hp / D.hp : 0, tl = hurt * 0.09;
			if (THIN[p.k]) return this.thin(s, p, x + j * 0.5, z + j * 0.5, hurt, k > 0.6 ? 0.3 : 0);
			const kind = MANY.has(p.k) ? p.k + (p.k === 'counter' ? [2, 0, 1][p.y % 3] : (p.x * 5 + p.y * 3) % 3) : p.k;
			if (p.k === 'counter') this.batch('awn', () => furnGeo('awning')).yaw(x, 1.95, z, 0, 1, WHITE);
			this.batch('f' + kind, () => furnGeo(kind)).put(x + j, y, z + j * 0.6, 1, tl, 0, -tl, 1, 0, 1, 1 - hurt * 0.16, 1, WHITE, hurt * 0.42, k > 0.6 ? 0.25 : 0);
		});
	}
	// Partitions and glass: a post, and an arm to every neighbour of the same sort or a wall.
	thin(s, p, x, z, hurt, flash) {
		const w = s.w, c = p.y * w + p.x, G = p.k === 'glass', own = (o) => { const i = s._pid[o]; return i ? THIN[s.props[i - 1].k] === THIN[p.k] : this.M.wall[o] === 1; };
		let l = [own(c + 1), own(c + w), own(c - 1), own(c - w)]; if (!l.some(Boolean)) l = [1, 0, 1, 0];
		if (G && (l[0] || l[2])) l[1] = l[3] = 0;
		if (!G || (p.x + p.y) % 2) this.batch(p.k + 'P', () => furnGeo(p.k + 'P')).yaw(x, 0, z, 0, 1, WHITE, hurt * 0.4, flash);
		l.forEach((on, e) => { if (!on) return; const a = (e * Math.PI) / 2; this.batch(p.k + 'A', () => furnGeo(p.k + 'A')).yaw(x, 0, z, a, 1, WHITE, hurt * 0.4, flash); if (G) this.batch('glassW', () => furnGeo('glassW'), { mat: this.see, shadow: false, order: 3 }).yaw(x, 0, z, a, 1, WHITE, 0, hurt * 0.9 + flash); });
	}
	offices(s, T) {
		const lots = this.M.lots, seat = [0, 0]; if (!lots) return;
		for (const p of s.players) {
			const L = lots[p.t][seat[p.t]++], G = this.grown[p.i]; if (!L) continue;
			for (let i = 0; i <= p.stage && i < L.length; i++) {
				if (!G.has(i)) G.set(i, s.tick < 5 || this.frames < 3 ? -9 : T);
				const [x, y, w, h] = L[i], t = Math.min(1, (T - G.get(i)) / 0.9), k = t >= 1 ? 1 : 1 - Math.pow(1 - t, 3) * Math.cos(t * 9), id = STEPS[p.dep][i];
				this.batch(`o${id}${w}x${h}`, () => growGeo(id, w, h)).yaw(x + w / 2, 0, y + h / 2, p.t ? Math.PI : 0, 1, teamRGB[p.t], 0, t < 0.3 ? 0.5 : 0, Math.max(0.02, k));
				if (t < 0.4 && Math.random() < 0.6) this.fx.dust(2, x + Math.random() * w, y + Math.random() * h, 1);
			}
		}
	}
	squad(s, q, a, dt, T, ui) {
		const Q = SQUADS[q.k], tint = teamRGB[q.t], sel = ui.sel && ui.sel.has(q.id), M = this.marks, L = this.look, cx = q.x * K, cz = q.y * K;
		if (Math.abs(cx - L.x) > L.d * 1.25 + 4 || cz < L.z - L.d * 1.3 - 4 || cz > L.z + L.d * 0.75 + 4) return;
		if (q.gun) this.arc(s, q, sel);
		if (q.set) this.setup(s, q, sel, T);
		for (let i = 0; i < q.m.length; i++) {
			const m = q.m[i]; let n = this.anim.get(m.id);
			if (!n) this.anim.set(m.id, (n = { f: m.f * A, px: m.x, py: m.y, qx: m.x, qy: m.y, tick: s.tick, low: 0, step: Math.random() * 6, kick: 0, hurt: 0, hx: 0, hz: 0, run: 0 }));
			if (n.tick !== s.tick) { n.qx = n.px; n.qy = n.py; if (Math.abs(s.tick - n.tick) > 3) { n.qx = m.x; n.qy = m.y; } n.px = m.x; n.py = m.y; n.tick = s.tick; }
			const x = (n.qx + (n.px - n.qx) * a) * K, z = (n.qy + (n.py - n.qy) * a) * K, go = n.px !== n.qx || n.py !== n.qy;
			n.f = near(n.f, m.f * A, dt * 14); n.run += ((go ? 1 : 0) - n.run) * Math.min(1, dt * 12); if (go) n.step += dt * (q.st === 'flee' ? 21 : q.pin ? 8 : 14);
			n.kick = Math.max(0, n.kick - dt * 9); n.hurt = Math.max(0, n.hurt - dt * 5.5);
			// standing, kneeling behind something, flat on the floor
			const cov = !go && this.coverHere(s, m), want = Q.wheels ? 0 : q.pin === 2 ? 2 : q.pin === 1 || (cov && !q.act) || (q.gun && !go) || q.set ? 1 : 0;
			n.low += (want - n.low) * Math.min(1, dt * 11);
			if (cov) this.coverMarks(s, m, x, z, sel);
			M.disc(x, z, sel ? 0.4 : 0.34, tint, 0.62, 0.45); if (sel) M.ring(x, z, 0.3, 0.38, WHITE, 0.95, 0, TAU, 0.05, 20);
			const c = Math.cos(n.f), w = Math.sin(n.f), fl = n.hurt > 0.45 ? 0.85 : n.hurt * 0.4, back = n.kick * 0.07, X = x - c * back + n.hx * n.hurt * 0.14, Z = z - w * back + n.hz * n.hurt * 0.14;
			if (Q.wheels) { this.wheels(s, q, m, n, X, Z, go, tint, fl, dt, T); continue; }
			const S = 1.06, k1 = Math.min(1, n.low), k2 = Math.max(0, n.low - 1), bob = n.run * Math.abs(Math.sin(n.step)) * 0.09, pitch = n.run * (q.st === 'flee' ? 0.42 : 0.16) + k1 * 0.12 + k2 * 1.1, hip = (0.36 - k1 * 0.17 - k2 * 0.1 + bob) * S, cp = Math.cos(pitch), sp = Math.sin(pitch);
			this.batch(`p${q.k}${m.id & 3}`, () => bodyGeo(q.k, m.id & 3)).put(X, hip, Z, c * cp, -sp, w * cp, c * sp, cp, w * sp, S, S, S, tint, 0, fl);
			for (const e of [-1, 1]) {
				const sw = Math.sin(n.step + (e > 0 ? Math.PI : 0)) * n.run * 0.85 - k2 * 1.3 - k1 * (e > 0 ? 0.5 : -0.25) * (1 - n.run), cs = Math.cos(sw), sn = Math.sin(sw);
				this.batch('l' + q.k, () => legGeo(q.k)).put(X - w * e * 0.1, hip, Z + c * e * 0.1, c * cs, sn, w * cs, -c * sn, cs, -w * sn, S, S * (1 - k1 * 0.42), S, tint, 0, fl);
			}
			if (q.gun && i === 0) this.gun(q, m, n, x, z, tint, dt);
			if (q.st === 'flee' && Math.random() < dt * 5) { this.fx.puff(x, 0.1, z, { s: 0.09, gr: 0.4, l: 0.4 }); if (Math.random() < 0.3) this.fx.bit(x, 0.8, z, { vy: 2, vx: -c * 1.5, vz: -w * 1.5, s: 0.17, paper: 1 }); }
			if (q.pin === 2 && Math.random() < dt * 2.5) this.fx.bit(x + Math.random() - 0.5, 0.6, z + Math.random() - 0.5, { vy: 1.4, s: 0.15, paper: 1, stay: 0 });
		}
		if (q.mend) for (const m of q.m) if (m.hp < (Q.hp || RULES.hp) && Math.random() < dt * 1.6) this.fx.plus(m.x * K + (Math.random() - 0.5) * 0.5, 1.1, m.y * K);
		if (q.act && q.act.k === 'toss') M.ring(q.act.x * K, q.act.y * K, SHELLS.coffee.r * K - 0.1, SHELLS.coffee.r * K, HOT, 0.6);
		if (q.act && q.act.k === 'build' && Math.random() < dt * 14) this.fx.puff(q.act.x * K + Math.random() - 0.5, 0.3, q.act.y * K + Math.random() - 0.5, { vy: 0.6, s: 0.08, gr: 0.3, l: 0.4 });
		if (sel && q.o === ui.me && q.st !== 'flee') for (const m of q.m) if (m.p.length) M.ring((m.sp % s.w) + 0.5, Math.floor(m.sp / s.w) + 0.5, 0.2, 0.3, COL.green, 0.7, 0, TAU, 0.05, 16);
	}
	wheels(s, q, m, n, X, Z, go, tint, fl, dt, T) {
		const j = go ? Math.sin(T * 30) * 0.015 : 0, e = s._by.get(q.foe), hp = m.hp / SQUADS[q.k].hp;
		this.batch('cart', cartGeo).yaw(X, j, Z, n.f, 1.15, tint, (1 - hp) * 0.45, fl);
		n.gf = near(n.gf ?? n.f, e ? Math.atan2(e.y - m.y, e.x - m.x) : n.f, dt * 9);
		this.batch('cartG', cartGunGeo).yaw(X - Math.cos(n.f) * 0.2, 1.0 + j, Z - Math.sin(n.f) * 0.2, n.gf, 1.1, tint, 0, fl);
		if (hp < 0.4 && Math.random() < dt * 9) this.fx.puff(X, 1, Z, { vy: 0.9, s: 0.1, gr: 0.5, l: 0.9, c: COL.dark });
	}
	gun(q, m, n, x, z, tint, dt) {
		const G = q.gun, W = WEAPONS[SQUADS[q.k].w], set = G.st === 0 ? 0 : G.st === 1 ? 1 - G.t / W.setup : 1, o = (q.k === 'mortar' ? 0.65 : 0.5) * set - n.kick * 0.09;
		n.gf = near(n.gf ?? G.f * A, G.f * A, dt * 5);
		const f = G.st === 0 ? n.f : n.gf;
		this.batch('g' + q.k, () => gunGeo(q.k)).yaw(x + Math.cos(f) * o, G.st === 0 ? 0.55 : (1 - set) * 0.25, z + Math.sin(f) * o, f, 0.7 + set * 0.42, tint, 0, 0);
	}
	coverHere(s, m) { const c = (m.y >> 10) * s.w + (m.x >> 10); return s._cov[c + 1] || s._cov[c - 1] || s._cov[c + s.w] || s._cov[c - s.w]; }
	// A bright bar on each side where something shields this person: green for heavy, yellow for light.
	coverMarks(s, m, x, z, strong) {
		const cx = m.x >> 10, cy = m.y >> 10;
		for (let e = 0; e < 8; e += 2) { const c = s._cov[(cy + DY[e]) * s.w + cx + DX[e]]; if (!c) continue; const f = (e * Math.PI) / 4; this.marks.ring(x, z, 0.38, c === 2 ? 0.55 : 0.5, COVER[c], strong ? 1 : 0.85, f - 0.7, f + 0.7, 0.07, 26); }
	}
	// How far each ray of a wedge gets before a wall, a shelf or glass stops it. Kept until something changes.
	wedge(s, id, x, y, f, W) {
		const key = `${x},${y},${f},${W.arc},${W.range},${s.pver}`; let R = this.arcs.get(id); if (R && R.key === key) return R;
		R = { key, d: [] }; const n = Math.max(12, W.arc);
		for (let i = 0; i <= n; i++) { const a = (f - W.arc + (2 * W.arc * i) / n) * A, ca = Math.cos(a), sa = Math.sin(a); let d = 0.5; while (d < W.range) { const X = Math.round(x + ca * d * 1024), Y = Math.round(y + sa * d * 1024); if (!los(s, x, y, X, Y) || pane(s, x, y, X, Y) >= 0) break; d += 0.35; } R.d.push([ca, sa, Math.min(d, W.range)]); }
		this.arcs.set(id, R); return R;
	}
	drawWedge(R, x, z, k, c, al, edge, dash = 0) {
		const M = this.marks, at = (p, d) => [x + p[0] * d, z + p[1] * d];
		for (let i = 0; i + 1 < R.d.length; i++) {
			const p = R.d[i], o = R.d[i + 1], a1 = at(p, 0.6), b1 = at(o, 0.6), b2 = at(o, o[2] * k), a2 = at(p, p[2] * k), a3 = at(p, Math.max(0, p[2] * k - 0.12)), b3 = at(o, Math.max(0, o[2] * k - 0.12));
			M.quad(...a1, ...b1, ...b2, ...a2, 0.03, c, al, al * 0.45); M.quad(...a3, ...a2, ...b2, ...b3, 0.045, c, edge);
		}
		for (const p of [R.d[0], R.d[R.d.length - 1]]) M.line(...at(p, 0.6), ...at(p, p[2] * k), 0.1, c, edge, dash);
	}
	arc(s, q, sel) { // what a gun covers, cut off by walls
		const W = span(q), g = q.gun, m = q.m[0], M = this.marks, c = teamRGB[q.t]; if (!m) return;
		const x = m.x * K, z = m.y * K;
		if (W.shell) { if (sel) { M.ring(x, z, W.range - 0.12, W.range, c, 0.7, 0, TAU, 0.04, 64); M.ring(x, z, W.min - 0.1, W.min, c, 0.5); } return; }
		if (!g.st) return;
		const T0 = WEAPONS[SQUADS[q.k].w], ready = g.st === 2, k = ready ? 1 : g.st === 1 ? 1 - g.t / T0.setup : 1 - g.t / T0.turn, pop = this.popped(q.id);
		this.drawWedge(this.wedge(s, q.id, m.x, m.y, g.f, W), x, z, k, pop > 0 ? mix(c, WHITE, pop) : c, (ready ? 0.3 : 0.12) * (q.pin === 2 ? 0.4 : 1) + (sel ? 0.08 : 0) + pop * 0.4, ready ? 0.95 : 0.5, ready ? 0 : 1.5);
	}
	popped(id) { const t = this.pops.get(id); return t === undefined ? 0 : Math.max(0, 1 - (this.time - t) / 0.5); } // the flash when something is ready
	setup(s, q, sel, T) { // an ambush or an urn, on the floor for everybody to see
		const S = q.set, D = SETUPS[S.k], c = teamRGB[q.t], M = this.marks, k = S.st === 2 ? 1 : 1 - S.t / D.time, pop = this.popped(q.id), x = S.x * K, z = S.y * K;
		if (S.k === 'ambush') { const w = S.st === 2 ? 0.55 + 0.4 * Math.sin(T * 4) : 0.5; this.drawWedge(this.wedge(s, q.id, S.x, S.y, S.f, D), x, z, k, pop ? mix(c, WHITE, pop) : c, 0.28 + pop * 0.4 + (sel ? 0.1 : 0), w, 1.5); return; }
		M.ring(x, z, D.r * k - 0.14, D.r * k, c, 0.9, 0, TAU, 0.045, 48); if (S.st === 2) { M.disc(x, z, D.r, COL.green, 0.1 + pop * 0.4, 0.2, 0.03, 40); const r = (T * 0.5) % 1; M.ring(x, z, Math.max(0, D.r * r - 0.1), D.r * r, COL.green, 0.5 * (1 - r)); if (Math.random() < 0.1) this.fx.puff(x, 1.35, z, { vy: 0.7, s: 0.07, gr: 0.3, l: 0.9, c: COL.steam }); }
	}
	// what would be covered if it were set up here. kind: gun, ambush, urn, tube
	ghost(s, kind, x, y, f, W) {
		const M = this.marks, X = x * K, Z = y * K;
		if (kind === 'urn') { M.ring(X, Z, W.r - 0.14, W.r, COL.green, 0.95, 0, TAU, 0.05, 48); M.disc(X, Z, W.r, COL.green, 0.12, 0.25, 0.03, 40); return; }
		if (kind === 'tube') { M.ring(X, Z, W.range - 0.14, W.range, WHITE, 0.8, 0, TAU, 0.05, 64); M.ring(X, Z, W.min - 0.14, W.min, HOT, 0.9); M.disc(X, Z, W.min, HOT, 0.12, 0.2); return; }
		this.drawWedge(this.wedge(s, 'ghost', x, y, f, W), X, Z, 1, COL.yellow, 0.26, 0.95);
	}
	fallen(dt) { // people who have had enough: they tumble, lie there for a moment, and are gone
		let n = 0;
		for (const g of this.ghosts) {
			g.t += dt; if (g.t > 2.6) continue;
			this.ghosts[n++] = g;
			if (g.y > 0.16 || g.vy > 0) { g.vy -= 13 * dt; g.y = Math.max(0.16, g.y + g.vy * dt); g.x += g.vx * dt; g.z += g.vz * dt; g.spin = Math.min(1.5, g.spin + dt * 5); }
			const sink = Math.max(0, g.t - 2) * 0.9, c = Math.cos(g.f), w = Math.sin(g.f), cp = Math.cos(g.spin), sp = -Math.sin(g.spin), tint = teamRGB[g.tm];
			if (g.wheels) { this.batch('cart', cartGeo).put(g.x, 0.1 - sink, g.z, c, 0, w, -w * 0.5, 0.86, c * 0.5, 1.15, 1.15, 1.15, tint, 0.6, 0); continue; }
			const put = (b, x, z) => b.put(x, g.y - sink, z, c * cp, -sp, w * cp, c * sp, cp, w * sp, 1.06, 1.06, 1.06, tint, 0.12, g.t < 0.12 ? 0.9 : 0);
			put(this.batch(`p${g.k}${g.v}`, () => bodyGeo(g.k, g.v)), g.x, g.z);
			for (const e of [-1, 1]) put(this.batch('l' + g.k, () => legGeo(g.k)), g.x - w * e * 0.1, g.z + c * e * 0.1);
		}
		this.ghosts.length = n;
	}
	flying(s, a, T) {
		const M = this.marks;
		for (const b of s.shells) {
			const S = SHELLS[b.k], cof = b.k === 'coffee', t = Math.min(1, (b.n - b.t + a) / b.n), x = (b.x + (b.x1 - b.x) * t) * K, z = (b.y + (b.y1 - b.y) * t) * K, d = Math.hypot(b.x1 - b.x, b.y1 - b.y) * K, y = 0.7 + Math.sin(t * Math.PI) * (cof ? 1.2 + d * 0.22 : 4 + d * 0.3) - t * 0.5, r = S.r * K, X = b.x1 * K, Z = b.y1 * K, c = Math.cos(T * 14), w = Math.sin(T * 14);
			M.ring(X, Z, r - 0.12, r, HOT, 0.9); M.disc(X, Z, r * t, HOT, 0.28, 0.12);
			this.batch('shell' + b.k, cof ? potGeo : weightGeo).put(x, y, z, c, w, 0, -w, c, 0, 1.3, 1.3, 1.3, WHITE);
			if (Math.random() < 0.5) this.fx.puff(x, y, z, { s: 0.07, gr: 0.2, l: 0.35, c: cof ? COL.steam : COL.teal });
		}
	}
	plan(s, ui, T) { // where each person will stand, and how good the cover there is
		const M = this.marks, pulse = 0.5 + 0.5 * Math.sin(T * 6);
		for (const o of ui.plan) {
			const cx = o.c % s.w, cy = Math.floor(o.c / s.w), x = cx + 0.5, z = cy + 0.5, c = o.q ? COVER[o.q] : WHITE;
			M.disc(x, z, 0.3, c, o.q ? 0.95 : 0.4); M.ring(x, z, 0.36, 0.45, c, 0.6 + pulse * 0.4, 0, TAU, 0.05, 20);
			for (let e = 0; e < 8; e += 2) { const v = s._cov[(cy + DY[e]) * s.w + cx + DX[e]]; if (v) M.ring(x, z, 0.44, 0.6, COVER[v], 1, (e * Math.PI) / 4 - 0.7, (e * Math.PI) / 4 + 0.7, 0.07, 26); }
		}
		if (ui.planAt) { const x = ui.planAt[0] * K, z = ui.planAt[1] * K, f = ui.planF * A, c = Math.cos(f), w = Math.sin(f); M.line(x, z, x + c * 1.6, z + w * 1.6, 0.14, WHITE, 0.85); M.tri(x + c * 2.2, z + w * 2.2, x + c * 1.5 - w * 0.36, z + w * 1.5 + c * 0.36, x + c * 1.5 + w * 0.36, z + w * 1.5 - c * 0.36, 0.05, WHITE, 0.9); }
	}
	// pictures of squads for the cards, drawn from the models themselves
	icon(kind, team) {
		this.icons ??= new Map(); const id = kind + team; if (this.icons.has(id)) return this.icons.get(id);
		if (!this.ico) {
			const sc = new THREE.Scene(), d = new THREE.DirectionalLight(0xfff2dd, 2.4); d.position.set(3, 6, 4); sc.add(new THREE.HemisphereLight(0xf0f6ff, 0x8a7a68, 2.1), d);
			this.ico = { sc, t: new THREE.WebGLRenderTarget(192, 144, { samples: 4, colorSpace: THREE.SRGBColorSpace }), cam: new THREE.PerspectiveCamera(24, 4 / 3, 0.1, 40), buf: new Uint8Array(192 * 144 * 4) };
		}
		const I = this.ico, r = this.r, parts = [], add = (g, x, y, z, sc = 1) => { const b = new Batch(I.sc, g, this.mat, { max: 1, shadow: false }); b.yaw(x, y, z, 0.5, sc, teamRGB[team]); b.end(); parts.push(b); };
		const man = (x, z, v) => { add(bodyGeo(kind, v), x, 0.36, z); add(legGeo(kind), x - 0.05, 0.36, z + 0.1); add(legGeo(kind), x + 0.05, 0.36, z - 0.1); };
		if (kind === 'cart') { add(cartGeo(), 0, 0, 0, 0.95); add(cartGunGeo(), -0.17, 0.83, -0.1, 0.95); } else if (SQUADS[kind].gun) { man(-0.3, -0.05, 1); add(gunGeo(kind), 0.25, 0, 0.3, 0.95); } else { man(-0.42, -0.25, 1); man(0.12, 0.2, 2); }
		I.cam.position.set(1.5, 1.7, 3.2); I.cam.lookAt(0.02, 0.56, 0); I.cam.updateMatrixWorld();
		const sh = r.shadowMap.enabled; r.shadowMap.enabled = false;
		r.setRenderTarget(I.t); r.setClearColor(0, 0); r.clear(); r.render(I.sc, I.cam); r.readRenderTargetPixels(I.t, 0, 0, 192, 144, I.buf);
		r.setRenderTarget(null); r.setClearColor(0x1d2230, 1); r.shadowMap.enabled = sh;
		for (const p of parts) p.dispose();
		const c = document.createElement('canvas'); c.width = 192; c.height = 144;
		const x = c.getContext('2d'), im = x.createImageData(192, 144);
		for (let j = 0; j < 144; j++) im.data.set(I.buf.subarray(j * 768, j * 768 + 768), (143 - j) * 768);
		x.putImageData(im, 0, 0);
		const url = c.toDataURL(); this.icons.set(id, url); return url;
	}
}
