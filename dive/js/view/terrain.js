// The seabed you see is the seabed of the rules: the same reef(), wall() and bottom(), only drawn.
import * as THREE from 'three';
import { reef, wall, bottom, noise } from '../sim/world.js';
import { lit, piece, join, ball, cone, cyl, box } from './lit.js';

const C = (h) => new THREE.Color(h), mix = (a, b, k) => C(a).lerp(C(b), Math.max(0, Math.min(1, k)));
function grid(nu, nv, at, paint) {
	const p = new Float32Array((nu + 1) * (nv + 1) * 3), c = new Float32Array(p.length), idx = []; let k = 0;
	for (let v = 0; v <= nv; v++) for (let u = 0; u <= nu; u++) { const q = at(u / nu, v / nv), h = paint(...q); p.set(q, k); c.set([h.r, h.g, h.b], k); k += 3; if (u < nu && v < nv) { const a = v * (nu + 1) + u, b = a + nu + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); } }
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(p.length / 3), 1)); g.setIndex(idx); g.computeVertexNormals(); return new THREE.Mesh(g, lit());
}
const lip = (x) => { let y = reef(x, wall(x, -8)); for (let i = 0; i < 3; i++) y = reef(x, wall(x, y)); return { y, z: wall(x, y) }; };
export function terrain() {
	const group = new THREE.Group(), W = 74, rand = ((s) => () => ((s = (s * 16807) % 2147483647) / 2147483647))(4242), lips = new Map(), at = (x) => { if (!lips.has(x)) lips.set(x, lip(x)); return lips.get(x); };
	group.add(grid(130, 56, (u, v) => { const x = (u * 2 - 1) * W, l = at(x), z = l.z + (52 - l.z) * v ** 1.25; return [x, v ? reef(x, z) : l.y, z]; }, (x, y, z) => { const n = noise(x / 4, z / 4), m = noise(x / 1.7 + 9, z / 1.7); return mix(mix('#c9b48a', '#8f9b72', n + 0.4), m > 0.25 ? '#b0708a' : '#6a7f6a', Math.max(0, m) * 0.8 + (y > -7.4 ? 0.35 : 0)); }));
	group.add(grid(130, 74, (u, v) => { const x = (u * 2 - 1) * W, l = at(x), y = l.y + (-76 - l.y) * v; return [x, y, wall(x, y)]; }, (x, y, z) => mix(mix('#7d8a7a', '#5b6b7a', (-y - 10) / 25), noise(x / 3, y / 3) > 0.2 ? '#7a5560' : '#48525e', 0.5 + 0.5 * noise(x / 1.4, y / 1.4))));
	group.add(grid(80, 50, (u, v) => { const x = (u * 2 - 1) * 90, z = -14 - v * 105; return [x, bottom(x, z), z]; }, (x, y, z) => mix('#8b8d86', '#5d6468', noise(x / 5, z / 5))));
	// things that grow: all one piece each, drawn many times
	const dummy = new THREE.Object3D(), many = (g, mat, n, put, colors) => { const m = new THREE.InstancedMesh(g, mat, n); let k = 0; for (let i = 0; i < n * 3 && k < n; i++) if (put(dummy)) { dummy.updateMatrix(); m.setMatrixAt(k, dummy.matrix); m.setColorAt(k, C(colors[Math.floor(rand() * colors.length)])); k++; } m.count = k; m.frustumCulled = false; group.add(m); };
	const onReef = (o, s0, s1, sink = 0.1) => { const x = (rand() * 2 - 1) * 46, l = at(x), z = l.z + 0.3 + rand() ** 1.6 * 36; o.position.set(x, reef(x, z) - sink, z); o.rotation.set((rand() - 0.5) * 0.4, rand() * 6.3, (rand() - 0.5) * 0.4); o.scale.setScalar(s0 + rand() * (s1 - s0)); return true; };
	const onWall = (top, low, s0, s1) => (o) => { const x = (rand() * 2 - 1) * 46, y = -top - rand() * (low - top); o.position.set(x, y, wall(x, y) + 0.1); o.rotation.set(-Math.PI / 2 + (rand() - 0.5) * 0.7, 0, (rand() - 0.5) * 0.9); o.scale.setScalar(s0 + rand() * (s1 - s0)); return true; };
	const white = '#ffffff', brain = join([piece(ball(0.5, 8, 6), white, { scale: [1, 0.7, 1], c2: '#777777' })]), tubes = join([0, 1, 2, 3, 4].map((i) => piece(cyl(0.11, 0.07, 0.6 + 0.16 * ((i * 3) % 5), 6), white, { at: [Math.cos(i * 1.3) * 0.2, 0.35, Math.sin(i * 1.3) * 0.2], rot: [Math.sin(i * 1.3) * 0.3, 0, -Math.cos(i * 1.3) * 0.3], c2: '#666666' })));
	const branch = []; for (let i = 0; i < 9; i++) { const a = i * 2.4; branch.push(piece(cone(0.06, 0.7 + (i % 3) * 0.2, 5), white, { at: [Math.cos(a) * 0.16, 0.36, Math.sin(a) * 0.16], rot: [Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55], c2: '#888888' })); }
	const fan = []; for (let i = -4; i <= 4; i++) fan.push(piece(box(0.05, 1, 0.03), white, { at: [Math.sin(i * 0.27) * 0.5, 0.5 * Math.cos(i * 0.27), 0], rot: [0, 0, -i * 0.27], c2: '#777777' })); for (let r = 1; r < 5; r++) for (let i = -4; i < 4; i++) { const a = (i + 0.5) * 0.27; fan.push(piece(box(0.27 * r * 0.22, 0.03, 0.03), white, { at: [Math.sin(a) * r * 0.22, Math.cos(a) * r * 0.22, 0], rot: [0, 0, -a] })); }
	const weed = []; for (let i = 0; i < 5; i++) { const a = i * 1.26; weed.push(piece(box(0.1, 2.1, 0.015), white, { at: [Math.cos(a) * 0.12, 1, Math.sin(a) * 0.12], rot: [Math.sin(a) * 0.12, a, -Math.cos(a) * 0.12], c2: '#444444' })); }
	const hot = ['#ff7f5c', '#ffb14a', '#e85c8c', '#c26ae0', '#ffd86b', '#5cc9b0', '#f2f0d8'], dim = ['#7a6a8a', '#8a5a5a', '#5a7a80', '#9a8a6a'];
	many(brain, lit(), 150, (o) => onReef(o, 0.5, 2, 0), hot); many(tubes, lit(), 190, (o) => onReef(o, 0.6, 1.6), hot); many(join(branch), lit(), 260, (o) => onReef(o, 0.6, 1.7), hot); many(join(fan), lit({ sway: 0.05 }), 120, (o) => onReef(o, 0.7, 1.8), hot); many(join(weed), lit({ sway: 0.09 }), 260, (o) => onReef(o, 0.5, 1.3), ['#6f9a4a', '#4f8a5a', '#a09a4a']);
	many(join(fan), lit({ sway: 0.04 }), 130, onWall(10, 44, 0.8, 2.6), dim.concat(hot)); many(tubes, lit(), 150, onWall(10, 60, 0.6, 1.8), dim); many(brain, lit(), 130, onWall(14, 72, 0.4, 1.5), dim);
	many(join([piece(cyl(0.02, 0.05, 2.6, 5), white, { at: [0, 1.3, 0] }), piece(ball(0.09, 6, 5), white, { at: [0, 2.6, 0] })]), lit({ sway: 0.03 }), 110, (o) => { const x = (rand() * 2 - 1) * 50, z = -27 - rand() * 26; o.position.set(x, bottom(x, z), z); o.rotation.set((rand() - 0.5) * 0.3, 0, (rand() - 0.5) * 0.3); o.scale.setScalar(0.5 + rand()); return true; }, ['#cfc8b8', '#9aa0a0']);
	return group;
}
// The shore, far behind: a black ridge with a few lights, and the light that says you may come home.
export function shore() {
	const g = new THREE.Group(), pts = [], n = 60; for (let i = 0; i < n; i++) { const a = (i / n) * 2 - 1, b = ((i + 1) / n) * 2 - 1, h = (x) => 9 + 12 * (noise(x * 5, 3) + 1) * (1 - Math.abs(x) * 0.5) + 2.5 * noise(x * 19, 8), X = (x) => x * 330, Z = (x) => 305 - x * x * 110; pts.push(X(a), -2, Z(a), X(b), -2, Z(b), X(b), h(b), Z(b), X(a), -2, Z(a), X(b), h(b), Z(b), X(a), h(a), Z(a)); }
	const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts), 3)); geo.computeVertexNormals(); g.add(new THREE.Mesh(piece(geo, '#241f2c'), lit())); return g;
}
