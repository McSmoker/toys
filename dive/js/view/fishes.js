// Twelve kinds of fish, built from a few shapes, each kind drawn in one go. They swim in the shader.
import * as THREE from 'three';
import { FISH } from '../data/fish.js';
import { lit, piece, join, ball, cone, cyl, box, tri } from './lit.js';

export function fishShape(k) { // head at -z, about one long before scaling
	const L = k.look, c = L.c, b = L.b, parts = [], l = 1, h = L.h / L.l;
	if (L.stand) { // the Verger: upright, robed, a pale blind face
		parts.push(piece(new THREE.LatheGeometry([[0.02, 0.5], [0.12, 0.46], [0.13, 0.36], [0.09, 0.28], [0.17, 0.1], [0.2, -0.15], [0.3, -0.5], [0.2, -0.46]].map((p) => new THREE.Vector2(...p)), 9), b, { c2: '#2c3a3c' }), piece(ball(0.115, 8, 7), c, { at: [0, 0.39, -0.045], scale: [0.85, 1.25, 0.7], glow: 0.35 }));
		for (const s of [-1, 1]) parts.push(piece(ball(0.02, 5, 4), '#101414', { at: [s * 0.04, 0.42, -0.12] }), piece(box(0.05, 0.55, 0.02), b, { at: [s * 0.17, 0.02, -0.08], rot: [0.15, 0, s * 0.12], c2: c })); for (let i = 0; i < 5; i++) parts.push(piece(box(0.03, 0.4, 0.008), L.glow, { at: [Math.cos(i * 1.3) * 0.2, -0.62, Math.sin(i * 1.3) * 0.2], glow: 0.7, c2: '#1a3030' })); return join(parts).scale(1.15, 1.15, 1.15);
	}
	const body = ball(0.5, 9, 9); { const p = body.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i), t = z + 0.5, thin = z > 0 ? 1 - 0.72 * (z * 2) ** 1.4 : 1 - 0.18 * (-z * 2) ** 3; p.setXYZ(i, p.getX(i) * h * (L.jaw ? 0.72 : 0.5) * thin, p.getY(i) * h * thin * (L.jaw && z < 0 ? 1.12 : 1) + (L.jaw ? -0.02 : 0), z * 0.84 * l - 0.04 + 0 * t); } body.computeVertexNormals(); }
	parts.push(piece(body, c, { c2: b, glow: L.glow ? 0.12 : 0 })); const H = h * 0.5;
	if (L.squid) { for (let i = 0; i < 6; i++) { const a = i * 1.05; parts.push(piece(cone(0.03, 0.55, 5), c, { at: [Math.cos(a) * 0.08, Math.sin(a) * 0.08, 0.55], rot: [Math.PI / 2, 0, 0] })); } parts.push(piece(ball(0.07, 7, 6), L.glow, { at: [0, 0, -0.02], scale: [1.5, 1.5, 2.4], glow: 1.6 }), piece(tri([0, 0, -0.45], [0.26, 0, -0.2], [0, 0, -0.1], [0, 0, -0.45], [-0.26, 0, -0.2], [0, 0, -0.1]), c)); }
	else parts.push(piece(tri([0, 0, 0.32], [0, H * 1.25, 0.62], [0, 0.0, 0.5], [0, 0, 0.32], [0, 0, 0.5], [0, -H * 1.25, 0.62]), c, { c2: b })); // tail
	if (L.wing) for (const s of [-1, 1]) parts.push(piece(tri([s * 0.05, 0, -0.2], [s * 0.6, 0.05, 0.12], [s * 0.05, 0, 0.12]), b)); else for (const s of [-1, 1]) parts.push(piece(tri([s * h * 0.2, -H * 0.2, -0.18], [s * (h * 0.2 + 0.2), -H * 0.6, 0.06], [s * h * 0.2, -H * 0.4, 0]), b));
	if (L.frill) { const t = []; for (let i = 0; i < 9; i++) { const z = -0.36 + i * 0.09, q = 0.12 + 0.05 * (i % 2); t.push([0, H * 0.6, z], [0, H + q, z + 0.09], [0, H * 0.5, z + 0.09], [0, -H * 0.6, z], [0, -H - q, z + 0.09], [0, -H * 0.5, z + 0.09]); } parts.push(piece(tri(...t), b, { glow: 0.08 })); } else if (!L.squid) parts.push(piece(tri([0, H * 0.8, -0.2], [0, H * 1.5, 0.05], [0, H * 0.5, 0.24]), c));
	if (L.jaw) { parts.push(piece(ball(0.2, 8, 6), b, { at: [0, -H * 0.42, -0.33], scale: [h * 1.5, h * 0.75, 0.9] })); for (let i = -2; i <= 2; i++) parts.push(piece(cone(0.018, 0.08, 4), '#f4eedd', { at: [i * h * 0.12, -H * 0.18, -0.47 + Math.abs(i) * 0.02] })); }
	if (!L.squid || 1) for (const s of [-1, 1]) parts.push(piece(ball(L.jaw ? 0.035 : 0.05, 6, 5), '#f6f1df', { at: [s * h * (L.jaw ? 0.3 : 0.2), H * 0.32, -0.3], glow: L.glass ? 0.5 : 0.05 }), piece(ball(L.jaw ? 0.022 : 0.032, 5, 4), '#0a0c0e', { at: [s * h * (L.jaw ? 0.36 : 0.255), H * 0.32, -0.31] }));
	return join(parts);
}
const shapes = []; export const shapeOf = (i) => (shapes[i] ||= fishShape(FISH[i]));
export const lengthOf = (k) => (k.look.stand ? k.size * 1.25 : k.size * 0.95 * Math.min(1.5, 0.6 + k.look.l * 0.45));
export class Fishes {
	constructor(scene) {
		this.o = new THREE.Object3D(); this.o.rotation.order = 'YXZ'; this.ph = new Map(); this.kinds = FISH.map((k, i) => { const n = k.n + 12, g = shapeOf(i).clone(), swim = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('swim', swim); const m = new THREE.InstancedMesh(g, lit({ fishy: 1, alpha: k.look.glass ? 0.45 : 1, smooth: !k.look.jaw }), n); m.frustumCulled = false; scene.add(m); return { m, swim, k, len: lengthOf(k), max: n }; });
	}
	frame(fish, dt, time) { // [{ id, k, x, y, z, yaw, pitch, v, hook, scale }]
		for (const q of this.kinds) q.m.count = 0; const seen = new Set();
		for (const f of fish) {
			const q = this.kinds[f.k], i = q.m.count; if (i >= q.max) continue; q.m.count++; seen.add(f.id); let p = this.ph.get(f.id); if (!p) this.ph.set(f.id, (p = { a: f.id, s: 0, r: 0, p: 0 })); p.s = Math.min(1, p.s + dt * 2.2); p.a += dt * (3 + Math.min(6, f.v) * 3.4) / Math.sqrt(q.k.size + 0.3); p.p += (f.pitch - p.p) * Math.min(1, dt * 6);
			const o = this.o; o.position.set(f.x, f.y, f.z); o.rotation.set(q.k.look.stand ? 0 : p.p, f.yaw, f.hook ? Math.sin(time * 13 + f.id) * 0.5 : 0); o.scale.setScalar(q.len * p.s); o.updateMatrix(); q.m.setMatrixAt(i, o.matrix); q.swim.setXYZW(i, p.a, q.k.look.stand ? 0.15 : Math.min(1, 0.35 + f.v * 0.2) * (f.hook ? 1.6 : 1), 1, 0.8 + 0.4 * Math.sin(time * 1.7 + f.id * 3));
		}
		for (const q of this.kinds) if (q.m.count) q.m.instanceMatrix.needsUpdate = q.swim.needsUpdate = true; for (const id of this.ph.keys()) if (!seen.has(id)) this.ph.delete(id);
	}
}
const mats = {}; // a caught fish: on a belt, in a crate, sinking
export function deadFish(i) { const k = FISH[i], m = new THREE.Mesh(shapeOf(i), (mats[k.look.glass ? 1 : 0] ||= lit({ alpha: k.look.glass ? 0.6 : 1 }))); m.scale.setScalar(lengthOf(k)); return m; }
