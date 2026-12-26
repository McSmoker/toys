// Tracers, paper, splinters, steam, flashes, people being sent home. Fixed pools; reads events, never writes to the match.
import * as THREE from '../../vendor/three.module.js';
import { Batch, toyMaterial } from './batch.js';

const rgb = (c) => { const q = new THREE.Color(c); return [q.r, q.g, q.b]; }, R = Math.random;
export const C = { white: rgb(0xfffaf0), paper: rgb(0xfdf8ea), yellow: rgb(0xffe27a), dust: rgb(0xc9bca6), steam: rgb(0xf4f6fa), coffee: rgb(0x5a3018), wood: rgb(0xb98a58), wood2: rgb(0x7a5430), steel: rgb(0xaab2be), leaf: rgb(0x4e9e46), box: rgb(0xc99a5c), plastic: rgb(0xe4e6ea), red: rgb(0xd9392f), fire: rgb(0xffb04a), teal: rgb(0x5ad0c0), dark: rgb(0x2a2a32), green: rgb(0x7df090), glass: rgb(0xbfeef5) };
export const SPLINTER = { desk: [C.wood, C.wood2, C.paper], deskv: [C.wood, C.wood2, C.paper], chair: [C.steel, C.dark], plant: [C.leaf, C.leaf, C.plastic], boxes: [C.box, C.paper], copier: [C.plastic, C.steel, C.paper], cabinet: [C.steel, C.paper], screen: [C.dust, C.wood], panel: [C.dust, C.wood], cafe: [C.white, C.steel, C.red], board: [C.wood2, C.wood, C.paper], counter: [C.steel, C.white], shelf: [C.box, C.paper, C.steel], gong: [C.yellow, C.wood2], glass: [C.glass, C.white, C.glass], urn: [C.steel, C.coffee] };

function plain(geo, glow = 0) {
	const g = geo.index ? geo.toNonIndexed() : geo, n = g.attributes.position.count, x = new Float32Array(n * 2);
	g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3));
	for (let i = 0; i < n; i++) { x[i * 2] = 1; x[i * 2 + 1] = glow; }
	g.setAttribute('aExtra', new THREE.Float32BufferAttribute(x, 2)); g.deleteAttribute('uv'); return g;
}
const N_BIT = 700, N_PUFF = 420, N_LIE = 520;
export class Fx {
	constructor(scene) {
		this.scene = scene; this.scale = 1; this.shake = 0; this.hold = 0;
		this.shots = []; this.bits = []; this.puffs = []; this.lie = []; this.flashes = []; this.rings = []; this.pluses = [];
		const mat = (this.mat = toyMaterial());
		this.bShot = new Batch(scene, plain(new THREE.BoxGeometry(1, 0.05, 0.05), 1.2), mat, { max: 160, shadow: false });
		this.bBit = new Batch(scene, plain(new THREE.BoxGeometry(1, 0.12, 0.7)), mat, { max: N_BIT, shadow: false });
		this.bLie = new Batch(scene, plain(new THREE.BoxGeometry(1, 0.03, 0.7)), mat, { max: N_LIE, shadow: false });
		this.bPuff = new Batch(scene, plain(new THREE.IcosahedronGeometry(1, 1), 0.25), mat, { max: N_PUFF, shadow: false });
		const cross = new THREE.PlaneGeometry(1, 0.32).toNonIndexed(), up = new THREE.PlaneGeometry(0.32, 1).toNonIndexed(), both = new THREE.BufferGeometry();
		both.setAttribute('position', new THREE.Float32BufferAttribute([...cross.attributes.position.array, ...up.attributes.position.array], 3)); both.rotateX(-0.9);
		const star = new THREE.BufferGeometry(), v = []; for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, b = a + 0.2, c = a - 0.2; v.push(Math.cos(a) * (i & 1 ? 0.6 : 1), 0, Math.sin(a) * (i & 1 ? 0.6 : 1), Math.cos(c) * 0.28, 0, Math.sin(c) * 0.28, Math.cos(b) * 0.28, 0, Math.sin(b) * 0.28, 0, 0, 0, Math.cos(b) * 0.28, 0, Math.sin(b) * 0.28, Math.cos(c) * 0.28, 0, Math.sin(c) * 0.28); }
		star.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
		const flat = (this.flat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false }));
		flat.onBeforeCompile = (q) => { q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aTint; attribute vec2 aFx; varying vec3 vT; varying float vA;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = aTint; vA = 1.0 - aFx.x;'); q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vT; varying float vA;').replace('#include <color_fragment>', 'diffuseColor.rgb = vT; diffuseColor.a *= vA;'); };
		flat.customProgramCacheKey = () => 'flat';
		this.bFlash = new Batch(scene, plain(star), flat, { max: 120, shadow: false, order: 6 });
		this.bPlus = new Batch(scene, plain(both), flat, { max: 80, shadow: false, order: 7 });
		this.bRing = new Batch(scene, plain(new THREE.RingGeometry(0.88, 1, 40).rotateX(-Math.PI / 2)), flat, { max: 40, shadow: false, order: 4 });
	}
	// something small and solid: paper flutters, the rest falls. It stays on the floor for a while.
	bit(x, y, z, o) { if (this.bits.length < N_BIT * this.scale) this.bits.push({ x, y, z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, s: o.s || 0.1, c: o.c || C.paper, p: o.paper ? 1 : 0, a: R() * 6.28, w: (R() - 0.5) * 14, r: R() * 6.28, t: 0, stay: o.stay ?? 1 }); }
	puff(x, y, z, o) { if (this.puffs.length < N_PUFF * this.scale) this.puffs.push({ x, y, z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, s: o.s || 0.1, g: o.gr || 0, l: o.l || 0.6, c: o.c || C.dust, t: 0 }); }
	flash(x, y, z, s, c = C.yellow, l = 0.07, up = 0) { if (this.flashes.length < 110) this.flashes.push({ x, y, z, s, c, l, t: 0, a: R() * 6.28, up }); }
	ring(x, z, r, c = C.white, l = 0.4, r0 = 0.2) { this.rings.push({ x, z, r, r0, c, l, t: 0 }); }
	shot(a, b, o, done) { if (this.shots.length < 150) { const d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 0.01; this.shots.push({ a, b, d, at: 0, v: o.v || 42, len: o.len || 0.7, w: o.w || 1, c: o.c || C.white, spin: o.spin || 0, done }); } else done(); }
	plus(x, y, z) { if (this.pluses.length < 80) this.pluses.push({ x, y, z, t: 0 }); }
	burst(n, x, y, z, v, cols, o = {}) { n *= this.scale; for (let i = 0; i < n; i++) { const a = R() * 6.28, q = v * (0.35 + R() * 0.8); this.bit(x, y, z, { vx: Math.cos(a) * q + (o.dx || 0), vz: Math.sin(a) * q + (o.dz || 0), vy: (o.up || 2.2) * (0.5 + R()), s: (o.s || 0.1) * (0.6 + R() * 0.8), c: cols[(R() * cols.length) | 0], paper: o.paper, stay: o.stay }); } }
	papers(n, x, y, z, v = 1.4) { this.burst(n, x, y, z, v, [C.paper, C.paper, C.white, C.yellow], { paper: 1, up: 3, s: 0.2 }); }
	dust(n, x, z, v = 1, c = C.dust) { for (let i = 0; i < n * this.scale; i++) { const a = R() * 6.28; this.puff(x, 0.12, z, { vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: 0.3 + R() * 0.4, s: 0.08 + R() * 0.08, gr: 0.35, l: 0.5 + R() * 0.3, c }); } }
	kick(v) { this.shake = Math.min(1, Math.max(this.shake, v)); }

	update(dt) {
		let k = 0;
		const S = this.bShot; S.begin();
		for (const p of this.shots) {
			const was = p.at; p.at += p.v * dt;
			if (p.at - p.len >= p.d || (was === 0 && p.d < 0.6)) { p.done(); continue; }
			this.shots[k++] = p;
			const e = Math.min(p.at, p.d), b = Math.max(0, p.at - p.len), m = (e + b) / 2 / p.d, L = Math.max(0.12, e - b), fx = (p.b[0] - p.a[0]) / p.d, fy = (p.b[1] - p.a[1]) / p.d, fz = (p.b[2] - p.a[2]) / p.d, h = Math.hypot(fx, fz) || 1;
			const x = p.a[0] + (p.b[0] - p.a[0]) * m, y = p.a[1] + (p.b[1] - p.a[1]) * m, z = p.a[2] + (p.b[2] - p.a[2]) * m;
			S.put(x, y, z, fx, fy, fz, (-fx * fy) / h, h, (-fz * fy) / h, L, p.w, p.w, p.c, 0, 0.35);
		}
		this.shots.length = k; S.end(); k = 0;
		const B = this.bBit, L = this.bLie; B.begin();
		for (const p of this.bits) {
			p.t += dt;
			if (p.p) { p.vy = Math.max(-1.1, p.vy - 7 * dt); p.vx = p.vx * (1 - 2 * dt) + Math.sin(p.t * 7 + p.r) * 2.4 * dt; p.vz *= 1 - 2 * dt; } else p.vy -= 12 * dt;
			p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.a += p.w * dt * (p.p ? 0.4 : 1); p.r += p.w * dt * 0.7;
			if (p.y <= 0.03) {
				if (!p.p && p.vy < -2.5 && p.s > 0.05) { p.vy *= -0.35; p.vx *= 0.5; p.vz *= 0.5; p.y = 0.04; } else { if (p.stay) { this.lie.push([p.x, p.z, p.a, p.s, p.c, this.now || 0]); if (this.lie.length > N_LIE * this.scale) this.lie.shift(); this.dirty = 1; } continue; }
			}
			this.bits[k++] = p;
			const c = Math.cos(p.a), s = Math.sin(p.a), t = p.p ? Math.sin(p.r) * 0.9 : p.r, u = Math.cos(t), w = Math.sin(t);
			B.put(p.x, p.y, p.z, c * u, w, s * u, -c * w, u, -s * w, p.s, p.p ? p.s * 0.2 : p.s * 2.4, p.s, p.c, 0, 0);
		}
		this.bits.length = k; B.end(); k = 0;
		this.now = (this.now || 0) + dt;
		if (this.dirty) { this.dirty = 0; L.begin(); for (const q of this.lie) L.yaw(q[0], 0.02, q[1], q[2], q[3], q[4], 0.06, 0); L.end(); }
		const P = this.bPuff; P.begin();
		for (const p of this.puffs) { p.t += dt; if (p.t >= p.l) continue; this.puffs[k++] = p; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vx *= 1 - 2.5 * dt; p.vz *= 1 - 2.5 * dt; const q = p.t / p.l, s = (p.s + p.g * p.t) * (q > 0.5 ? (1 - q) * 2 : 1); P.yaw(p.x, p.y, p.z, 0, Math.max(0.001, s), p.c, 0, 0); }
		this.puffs.length = k; P.end(); k = 0;
		const F = this.bFlash; F.begin();
		for (const f of this.flashes) { f.t += dt; if (f.t >= f.l) continue; this.flashes[k++] = f; const q = f.t / f.l, s = f.s * (0.7 + q * 0.5), c = Math.cos(f.a), n = Math.sin(f.a); F.put(f.x, f.y, f.z, c, n * 0.55, -n * 0.8, 0, 0.8, 0.55, s, s, s, f.c, q * 0.5, 0); } // turned to the camera
		this.flashes.length = k; F.end(); k = 0;
		const G = this.bRing; G.begin();
		for (const r of this.rings) { r.t += dt; if (r.t >= r.l) continue; this.rings[k++] = r; const q = r.t / r.l, s = r.r0 + (r.r - r.r0) * Math.sqrt(q); G.yaw(r.x, 0.06, r.z, 0, s, r.c, q, 0); }
		this.rings.length = k; G.end();
		const Q = this.bPlus; k = 0; Q.begin(); for (const p of this.pluses) { p.t += dt; if (p.t > 1) continue; this.pluses[k++] = p; Q.yaw(p.x, p.y + p.t * 0.8, p.z, 0, 0.34 * Math.min(1, p.t * 8), C.green, p.t * p.t, 0); } this.pluses.length = k; Q.end();
		this.shake = Math.max(0, this.shake - dt * 3);
	}
	dispose() { for (const b of [this.bShot, this.bBit, this.bLie, this.bPuff, this.bFlash, this.bRing, this.bPlus]) b.dispose(); }
}
export { rgb };
