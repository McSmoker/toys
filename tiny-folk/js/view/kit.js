// Small tools for making things in code: the round ground, a builder that melts many simple shapes into one mesh, easing.
import * as THREE from '../../vendor/three.module.js';
export { THREE };
export const R = 56; // the world is a ball this big; (x, z) is the place seen from above, the meadow is at 0, 0
export const gy = (x, z) => Math.sqrt(Math.max(1, R * R - x * x - z * z)) - R;
const UP = new THREE.Vector3(0, 1, 0), n_ = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), p_ = new THREE.Vector3(), s_ = new THREE.Vector3();
// A matrix that stands on the ground at (x, z), h above it, turned by yaw (0 looks at +z).
export function stand(m, x, z, h = 0, yaw = 0, s = 1) {
	n_.set(x, gy(x, z) + R, z).normalize(); q1.setFromUnitVectors(UP, n_); q2.setFromAxisAngle(UP, yaw);
	p_.copy(n_).multiplyScalar(R + h); p_.y -= R; if (s.isVector3) s_.copy(s); else s_.setScalar(s);
	return m.compose(p_, q1.multiply(q2), s_);
}
export const spot3 = (x, z, h = 0, out = new THREE.Vector3()) => { n_.set(x, gy(x, z) + R, z).normalize(); out.copy(n_).multiplyScalar(R + h); out.y -= R; return out; };

export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, k) => a + (b - a) * k;
export const smooth = (k) => { k = clamp(k); return k * k * (3 - 2 * k); };
export const outBack = (k) => { k = clamp(k) - 1; return 1 + 2.7 * k * k * k + 1.7 * k * k; };
export const outBounce = (x) => { x = clamp(x); if (x < 0.36) return 7.6 * x * x; if (x < 0.73) { x -= 0.545; return 7.6 * x * x + 0.75; } if (x < 0.91) { x -= 0.818; return 7.6 * x * x + 0.94; } x -= 0.955; return 7.6 * x * x + 0.985; };
export const h01 = (a, b = 0, c = 0) => { let t = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147483647) + 1013904223) | 0; t = Math.imul(t ^ (t >>> 13), 1274126177); t ^= t >>> 16; t = Math.imul(t, 2246822519); return ((t ^ (t >>> 15)) >>> 0) / 4294967296; };
export const turnTo = (a, b, k) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return a + d * k; };

const cache = new Map();
const geo = (key, make) => { if (!cache.has(key)) { let g = make(); if (g.index) g = g.toNonIndexed(); cache.set(key, g); } return cache.get(key); };
function rounded(r) { // a unit box with soft edges, stretched later
	const s = new THREE.Shape(), a = 0.5 - r; s.moveTo(-a, -0.5); s.lineTo(a, -0.5); s.quadraticCurveTo(0.5, -0.5, 0.5, -a); s.lineTo(0.5, a); s.quadraticCurveTo(0.5, 0.5, a, 0.5); s.lineTo(-a, 0.5); s.quadraticCurveTo(-0.5, 0.5, -0.5, a); s.lineTo(-0.5, -a); s.quadraticCurveTo(-0.5, -0.5, -a, -0.5);
	const g = new THREE.ExtrudeGeometry(s, { depth: 1 - 2 * r, bevelEnabled: true, bevelThickness: r, bevelSize: r * 0.6, bevelOffset: -r * 0.6, bevelSegments: 1, curveSegments: 2 }); g.translate(0, 0, -0.5 + r); return g;
}
export const SHAPES = {
	box: () => geo('box', () => rounded(0.08)), ball: () => geo('ball', () => new THREE.SphereGeometry(0.5, 14, 10)), rock: () => geo('rock', () => { const g = new THREE.IcosahedronGeometry(0.5, 1); return g; }),
	cyl: () => geo('cyl', () => new THREE.CylinderGeometry(0.5, 0.5, 1, 14)), cone: () => geo('cone', () => new THREE.ConeGeometry(0.5, 1, 14)), pyr: () => geo('pyr', () => new THREE.ConeGeometry(0.72, 1, 4, 1).rotateY(Math.PI / 4)), cup: () => geo('cup', () => new THREE.CylinderGeometry(0.5, 0.36, 1, 14)),
	ring: () => geo('ring', () => new THREE.TorusGeometry(0.5, 0.09, 8, 20).rotateX(Math.PI / 2)), dome: () => geo('dome', () => new THREE.SphereGeometry(0.5, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2)),
	flag: () => geo('flag', () => { const s = new THREE.Shape(); s.moveTo(0, 0.5); s.lineTo(1, 0.1); s.lineTo(0, -0.3); return new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false }); }),
};
export const MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
const m_ = new THREE.Matrix4(), e_ = new THREE.Euler(), c_ = new THREE.Color(), nm = new THREE.Matrix3(), v_ = new THREE.Vector3();
export class Builder {
	constructor() { this.pos = []; this.nor = []; this.col = []; this.base = new THREE.Matrix4(); }
	at(m) { this.base.copy(m); return this; }
	// shape, colour, place, size, turn
	put(shape, color, x, y, z, w = 1, h = w, d = w, rx = 0, ry = 0, rz = 0) {
		const g = SHAPES[shape](), p = g.attributes.position, n = g.attributes.normal; c_.set(color);
		m_.compose(p_.set(x, y, z), q1.setFromEuler(e_.set(rx, ry, rz)), s_.set(w, h, d)).premultiply(this.base); nm.getNormalMatrix(m_);
		for (let i = 0; i < p.count; i++) { v_.fromBufferAttribute(p, i).applyMatrix4(m_); this.pos.push(v_.x, v_.y, v_.z); v_.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); this.nor.push(v_.x, v_.y, v_.z); this.col.push(c_.r, c_.g, c_.b); }
		return this;
	}
	geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); return g; }
	mesh() { const m = new THREE.Mesh(this.geometry(), MAT); m.castShadow = m.receiveShadow = true; return m; }
}
// Pictures drawn on a canvas
export function picture(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
