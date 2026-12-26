// Every coworker, weapon and piece of furniture, built from boxes and cylinders. Forward is +x, up is +y, one cell is 1.
// Each corner carries a colour, how much of it is the team's colour, and how much it glows.
import * as THREE from '../../vendor/three.module.js';

class Build {
	constructor() { this.p = []; this.n = []; this.c = []; this.x = []; }
	add(geo, color, o = {}) {
		const g = geo.index ? geo.toNonIndexed() : geo, m = new THREE.Matrix4();
		m.compose(new THREE.Vector3(o.x || 0, o.y || 0, o.z || 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)), new THREE.Vector3(1, 1, 1));
		g.applyMatrix4(m);
		const pos = g.attributes.position, c = new THREE.Color(color), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3();
		for (let i = 0; i < pos.count; i += 3) {
			a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); d.fromBufferAttribute(pos, i + 2);
			n.copy(b).sub(a).cross(d.clone().sub(a));
			if (n.lengthSq() < 1e-12) continue;
			n.normalize();
			for (const v of [a, b, d]) { this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z); this.c.push(c.r, c.g, c.b); this.x.push(o.team || 0, o.glow || 0); }
		}
		return this;
	}
	box(x, y, z, w, h, d, color, o = {}) { // centre x, z; y = bottom. taper: how much smaller the top is
		const g = new THREE.BoxGeometry(w, h, d);
		if (o.taper !== undefined) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * o.taper); p.setZ(i, p.getZ(i) * o.taper); } }
		return this.add(g, color, { ...o, x, y: y + h / 2, z });
	}
	cyl(x, y, z, rt, rb, h, color, o = {}) { return this.add(new THREE.CylinderGeometry(rt, rb, h, o.seg || 8), color, { ...o, x, y: y + h / 2, z }); }
	tube(x, y, z, r, len, color, o = {}) { return this.add(new THREE.CylinderGeometry(o.r2 ?? r, r, len, o.seg || 7), color, { ...o, x, y, z, rz: o.axis === 'z' ? 0 : -Math.PI / 2 + (o.up || 0), rx: o.axis === 'z' ? Math.PI / 2 : 0 }); }
	ball(x, y, z, r, color, o = {}) { const g = new THREE.IcosahedronGeometry(r, o.d ?? 1); g.scale(o.sx || 1, o.sy || 1, o.sz || 1); return this.add(g, color, { ...o, x, y, z }); }
	geo() {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
		g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aExtra', new THREE.Float32BufferAttribute(this.x, 2));
		return g;
	}
}
const B = () => new Build(), W = 0xffffff;
const SKIN = [0xf0c19a, 0xc98a5e, 0x8c5a3a, 0xf6d3b8], HAIR = [0x3a2418, 0x1f1a22, 0xa5662c, 0xd8b04a, 0x6a6a74];

// ------------------------------------------------------------------ people. Origin: between the hips. Legs are separate.
// shape: what you recognise them by from above.
function person(kind, v) {
	const b = B(), skin = SKIN[v % 4], hair = HAIR[(v * 3 + kind.length) % 5], big = kind === 'handymen', wide = kind === 'closers' ? 0.5 : big ? 0.56 : 0.42, H = 0.42;
	b.box(0, 0, 0, 0.28 + (big ? 0.06 : 0), H, wide, W, { team: kind === 'baristas' ? 0.8 : 0.92, taper: kind === 'closers' ? 1.12 : 0.92 });
	const top = H + 0.02;
	b.box(0.02, top, 0, 0.33, 0.33, 0.34, skin); // head
	b.box(0.19, top + 0.14, -0.08, 0.02, 0.06, 0.05, 0x1b1820).box(0.19, top + 0.14, 0.08, 0.02, 0.06, 0.05, 0x1b1820);
	// arms reaching forward to the weapon
	b.box(0.16, 0.2, -wide / 2 - 0.02, 0.36, 0.13, 0.13, W, { team: 0.75, rz: -0.12 }).box(0.16, 0.2, wide / 2 + 0.02, 0.36, 0.13, 0.13, W, { team: 0.75, rz: -0.12 });
	b.box(0.36, 0.19, -wide / 2 + 0.04, 0.1, 0.11, 0.1, skin).box(0.36, 0.19, wide / 2 - 0.04, 0.1, 0.11, 0.1, skin);
	const hairOn = (h = 0.1) => { b.box(-0.02, top + 0.27, 0, 0.38, h, 0.38, hair); b.box(-0.15, top + 0.08, 0, 0.1, 0.24, 0.38, hair); };
	switch (kind) {
		case 'temps': hairOn(); b.box(0.15, 0.08, 0, 0.02, 0.32, 0.09, 0xf4f0e6).box(0.165, 0.1, 0, 0.02, 0.24, 0.05, 0x2b2b38); // shirt and tie
			b.box(-0.19, 0.06, 0, 0.12, 0.3, 0.3, 0x8a6a48); // backpack
			b.box(0.5, 0.2, 0.06, 0.62, 0.07, 0.07, 0x4a4f5c).box(0.3, 0.14, 0.06, 0.2, 0.09, 0.08, 0x2c2f38).box(0.78, 0.18, 0.06, 0.1, 0.11, 0.1, 0xc9ced8); break;
		case 'closers': b.box(-0.03, top + 0.28, 0, 0.36, 0.07, 0.36, 0x1a1618).box(-0.17, top + 0.1, 0, 0.07, 0.24, 0.34, 0x1a1618); // slick hair
			b.box(0.19, top + 0.12, 0, 0.04, 0.09, 0.34, 0x101014); // sunglasses
			b.box(0.16, 0.04, 0, 0.02, 0.36, 0.13, 0xfdfaf0).box(0.175, 0.06, 0, 0.02, 0.28, 0.06, 0xd8b030);
			b.box(0, H - 0.05, -0.27, 0.26, 0.09, 0.1, W, { team: 0.7 }).box(0, H - 0.05, 0.27, 0.26, 0.09, 0.1, W, { team: 0.7 });
			b.box(0.42, 0.18, 0.06, 0.32, 0.12, 0.09, 0xd9392f).box(0.4, 0.08, 0.06, 0.08, 0.12, 0.07, 0x22222a).box(0.58, 0.19, 0.06, 0.06, 0.08, 0.07, 0xe8ecf2); break;
		case 'baristas': b.ball(-0.1, top + 0.36, 0, 0.14, hair).box(-0.02, top + 0.24, 0, 0.38, 0.09, 0.38, hair);
			b.box(0.155, 0, 0, 0.03, 0.36, 0.32, 0x2f7a4c); // apron
			b.cyl(-0.24, 0.02, 0, 0.13, 0.15, 0.44, 0xb8bcc6).cyl(-0.24, 0.46, 0, 0.05, 0.1, 0.07, 0x2c2f38); // urn on the back
			b.cyl(0.46, 0.12, 0.12, 0.09, 0.12, 0.2, 0x5a3018).cyl(0.46, 0.32, 0.12, 0.1, 0.09, 0.04, 0x1c1c22).box(0.4, 0.2, -0.14, 0.24, 0.07, 0.06, 0xe8e4da); break;
		case 'labelers': b.box(0, top + 0.26, 0, 0.38, 0.1, 0.38, 0x2d3a4c).box(0.22, top + 0.26, 0, 0.16, 0.04, 0.32, 0x2d3a4c); // cap
			b.box(0.02, top + 0.08, -0.19, 0.12, 0.16, 0.06, 0xf0a020).box(0.02, top + 0.08, 0.19, 0.12, 0.16, 0.06, 0xf0a020); // ear defenders
			b.box(0.15, 0.02, 0, 0.02, 0.3, 0.3, 0x3c4a5c); break;
		case 'handymen': b.cyl(0, top + 0.24, 0, 0.13, 0.24, 0.14, 0xffc81e).box(0.06, top + 0.24, 0, 0.5, 0.03, 0.44, 0xffc81e); // hard hat
			b.box(0, 0.1, 0, 0.36, 0.06, wide + 0.02, 0xe8ff50, { glow: 0.3 }).box(0, 0.28, 0, 0.36, 0.05, wide + 0.02, 0xe8ff50, { glow: 0.3 });
			b.box(0, -0.03, 0, 0.36, 0.08, wide + 0.04, 0x6a4424).box(0.46, 0.18, 0.06, 0.36, 0.15, 0.13, 0xf08a1e).box(0.44, 0.02, 0.06, 0.1, 0.18, 0.1, 0x26262e).box(0.68, 0.2, 0.06, 0.12, 0.07, 0.07, 0x9aa0ac); break;
		case 'mortar': b.box(0, top + 0.22, 0, 0.36, 0.13, 0.37, hair).box(0.19, top + 0.12, 0, 0.05, 0.1, 0.36, 0x9adcf0); // goggles
			b.box(0.15, 0, 0, 0.03, 0.4, 0.3, 0xe9e4d6).box(-0.18, 0.04, 0, 0.1, 0.32, 0.28, 0x7a5a3a).cyl(0.42, 0.12, 0, 0.09, 0.09, 0.16, 0x8a96a8); break;
	}
	return b.geo();
}
const PANTS = { temps: 0x39405a, closers: 0x23222c, baristas: 0x4a3a34, labelers: 0x3a4656, handymen: 0x4d5a3c, mortar: 0x4c4c58 };
const leg = (k) => B().box(0, -0.32, 0, 0.17, 0.33, 0.16, PANTS[k]).box(0.04, -0.34, 0, 0.25, 0.09, 0.17, 0x1d1a20).geo();

const GUNS = {
	labelers: () => B().box(0, 0.42, 0, 0.5, 0.2, 0.2, 0x39424f).tube(0.5, 0.53, 0, 0.055, 0.62, 0x1d2128).tube(0.78, 0.53, 0, 0.085, 0.12, 0xd04028).cyl(-0.05, 0.62, 0, 0.19, 0.19, 0.12, 0xfdf6d8).cyl(-0.05, 0.74, 0, 0.06, 0.06, 0.03, 0xd04028).box(0, 0.44, 0.13, 0.3, 0.14, 0.06, W, { team: 1 }).box(0, 0.44, -0.13, 0.3, 0.14, 0.06, W, { team: 1 })
		.box(0.24, 0, 0.17, 0.06, 0.44, 0.06, 0x2a2e36, { rz: -0.4 }).box(0.24, 0, -0.17, 0.06, 0.44, 0.06, 0x2a2e36, { rz: -0.4 }).box(-0.26, 0, 0, 0.06, 0.46, 0.06, 0x2a2e36, { rz: 0.5 }).geo(),
	mortar: () => B().cyl(0, 0, 0, 0.36, 0.4, 0.08, 0x3a3e48).add(new THREE.CylinderGeometry(0.13, 0.13, 1.05, 10), 0xb9c4d2, { x: 0.14, y: 0.55, rz: -0.38 }).add(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 10), W, { x: 0.32, y: 1.0, rz: -0.38, team: 1 }).add(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 10), 0xd04028, { x: 0.05, y: 0.32, rz: -0.38 }).box(0.34, 0, 0.16, 0.05, 0.6, 0.05, 0x2a2e36).box(0.34, 0, -0.16, 0.05, 0.6, 0.05, 0x2a2e36).box(-0.35, 0, 0.35, 0.3, 0.24, 0.3, 0x9a7044).ball(-0.35, 0.3, 0.35, 0.1, 0x5ad0c0).geo(),
};
const cart = () => {
	const b = B();
	b.box(0, 0.22, 0, 1.25, 0.1, 0.78, 0x5a616e).box(-0.18, 0.32, 0, 0.86, 0.5, 0.74, W, { team: 0.95 }).box(-0.18, 0.82, 0, 0.9, 0.05, 0.78, 0xe9e4d6);
	for (let i = 0; i < 3; i++) b.box(-0.45 + i * 0.27, 0.86, -0.12 + (i % 2) * 0.2, 0.2, 0.14 + (i % 2) * 0.08, 0.3, [0xf6f0dc, 0xc99a5c, 0xfdfaf0][i]);
	b.box(0.5, 0.32, 0, 0.1, 0.42, 0.8, 0x3c424e).box(0.56, 0.4, 0, 0.03, 0.16, 0.5, 0xffd23a, { glow: 0.3 });
	for (const x of [-0.42, 0.42]) for (const z of [-0.36, 0.36]) b.tube(x, 0.15, z, 0.15, 0.1, 0x1b1b20, { axis: 'z', seg: 9 }).tube(x, 0.15, z * 1.03, 0.07, 0.11, 0xc8ccd6, { axis: 'z', seg: 6 });
	b.box(-0.72, 0.3, 0, 0.06, 0.6, 0.06, 0x9aa0ac).box(-0.74, 0.86, 0, 0.06, 0.06, 0.66, 0x9aa0ac);
	return b.geo();
};
const cartGun = () => B().cyl(0, 0, 0, 0.1, 0.14, 0.2, 0x2a2e36).box(0.05, 0.18, 0, 0.42, 0.18, 0.24, 0x39424f).tube(0.42, 0.3, 0.06, 0.04, 0.5, 0xc8a060).tube(0.42, 0.3, -0.06, 0.04, 0.5, 0xc8a060).box(-0.14, 0.2, 0.18, 0.2, 0.2, 0.14, 0xd9392f).geo();

// ------------------------------------------------------------------ furniture. Origin: the middle of its cells, on the floor.
const DESK = 0xb98a58, DESK2 = 0x8f6640;
function desk(b, seed) {
	b.box(0, 0.6, 0, 1.94, 0.09, 0.92, DESK).box(-0.86, 0, 0, 0.1, 0.6, 0.84, DESK2).box(0.86, 0, 0, 0.1, 0.6, 0.84, DESK2).box(0, 0.12, -0.36, 1.66, 0.48, 0.07, DESK2).box(0.62, 0.1, 0.06, 0.4, 0.5, 0.7, 0xa47a4c);
	b.box(-0.2, 0.69, -0.14, 0.24, 0.04, 0.2, 0x26262e).box(-0.2, 0.72, -0.16, 0.07, 0.14, 0.06, 0x26262e).box(-0.2, 0.82, -0.17, 0.62, 0.38, 0.06, 0x26262e).box(-0.2, 0.86, -0.13, 0.54, 0.3, 0.02, 0x64c8e8, { glow: 0.35 }).box(-0.2, 0.69, 0.22, 0.46, 0.03, 0.15, 0xe2e0d8);
	b.box(0.5, 0.69, 0.1, 0.3, 0.1, 0.36, 0xfbf7ea, { ry: 0.2 }).cyl(0.78, 0.69, -0.24, 0.06, 0.05, 0.13, seed ? 0xd9392f : 0xf2b632).box(-0.75, 0.69, 0.1, 0.2, 0.05, 0.28, 0xf5df82, { ry: -0.2 });
	return b;
}
const FURN = {
	desk: () => desk(B(), 0).geo(),
	deskv: () => { const g = desk(B(), 1).geo(); g.rotateY(Math.PI / 2); return g; },
	chair: () => { const b = B(), c = 0x3f6f78; for (let i = 0; i < 5; i++) b.box(Math.cos(i * 1.257) * 0.17, 0.03, Math.sin(i * 1.257) * 0.17, 0.32, 0.05, 0.06, 0x2a2a32, { ry: -i * 1.257 }); return b.cyl(0, 0.06, 0, 0.04, 0.04, 0.32, 0x8a8e98).box(0, 0.38, 0, 0.56, 0.12, 0.56, c).box(-0.27, 0.48, 0, 0.1, 0.52, 0.52, c, { rz: 0.1 }).box(0, 0.6, 0.3, 0.34, 0.05, 0.06, 0x2a2a32).box(0, 0.6, -0.3, 0.34, 0.05, 0.06, 0x2a2a32).geo(); },
	plant: () => { const b = B().cyl(0, 0, 0, 0.26, 0.2, 0.34, 0xe8e0d0).cyl(0, 0.33, 0, 0.22, 0.22, 0.03, 0x4a3424); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.12 + (i % 3) * 0.08; b.add(new THREE.ConeGeometry(0.13, 0.6 + (i % 3) * 0.1, 4), i % 2 ? 0x4e9e46 : 0x3a8240, { x: Math.cos(a) * r, y: 0.66 + (i % 3) * 0.07, z: Math.sin(a) * r, rz: -Math.cos(a) * 0.6, rx: Math.sin(a) * 0.6 }); } return b.geo(); },
	boxes: () => B().box(-0.14, 0, 0.05, 0.6, 0.44, 0.74, 0xc99a5c).box(-0.14, 0.44, 0.05, 0.1, 0.012, 0.75, 0xf0e2b4).box(0.24, 0, -0.18, 0.4, 0.34, 0.48, 0xb98848).box(-0.08, 0.44, -0.08, 0.46, 0.34, 0.44, 0xd6a968, { ry: 0.25 }).box(-0.08, 0.78, -0.08, 0.09, 0.012, 0.45, 0xf0e2b4, { ry: 0.25 }).box(0.26, 0.1, 0.24, 0.3, 0.14, 0.28, 0xe2bc80).geo(),
	copier: () => B().box(0, 0, 0, 0.84, 0.72, 0.8, 0xdfe2e8).box(0, 0.72, 0, 0.88, 0.1, 0.84, 0xaeb4c0).box(-0.04, 0.82, 0, 0.7, 0.07, 0.7, 0x59606e).box(0.28, 0.83, 0, 0.16, 0.08, 0.5, 0x2c3038, { rz: -0.3 }).box(0.29, 0.9, 0.1, 0.08, 0.02, 0.14, 0x62e070, { glow: 0.8 }).box(0.43, 0.3, 0, 0.04, 0.06, 0.6, 0x7a808c).box(0.43, 0.14, 0, 0.04, 0.06, 0.6, 0x7a808c).box(0, 0.5, 0.46, 0.5, 0.03, 0.22, 0xaeb4c0).box(0, 0.53, 0.46, 0.4, 0.05, 0.18, 0xfdfaf0).geo(),
	cabinet: () => { const b = B().box(0, 0, 0, 0.86, 1.12, 0.86, 0x7d8b84, { taper: 0.99 }).box(0, 1.12, 0, 0.9, 0.04, 0.9, 0x93a29a); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) b.box(0, 0.07 + i * 0.35, s * 0.435, 0.74, 0.3, 0.02, 0x95a59d).box(0, 0.24 + i * 0.35, s * 0.455, 0.22, 0.04, 0.03, 0x3a4040).box(s * 0.435, 0.07 + i * 0.35, 0, 0.02, 0.3, 0.74, 0x95a59d); return b.geo(); },
	// half pieces: a partition is a post and an arm towards each neighbour. Forward (+x) is towards the neighbour.
	screenP: () => B().box(0, 0, 0, 0.16, 0.84, 0.16, 0xe8e2d2).geo(),
	screenA: () => B().box(0.27, 0.06, 0, 0.48, 0.66, 0.09, 0x7fa8a0).box(0.27, 0.72, 0, 0.5, 0.07, 0.13, 0xe8e2d2).box(0.3, 0.4, 0.055, 0.14, 0.14, 0.02, 0xffe27a).box(0.2, 0.3, -0.055, 0.12, 0.16, 0.02, 0xfdf8ea).geo(),
	panelP: () => B().box(0, 0, 0, 0.2, 1.62, 0.2, 0xe8e2d2).box(0, 1.62, 0, 0.26, 0.06, 0.26, 0x4a4f60).geo(),
	panelA: () => B().box(0.27, 0.06, 0, 0.48, 1.42, 0.1, 0x4f7d80).box(0.27, 1.48, 0, 0.5, 0.08, 0.15, 0xe8e2d2).geo(),
	glassP: () => B().box(0, 0, 0, 0.1, 1.4, 0.1, 0x4a5262).geo(),
	glassA: () => B().box(0.25, 0, 0, 0.5, 0.1, 0.14, 0x4a5262).box(0.25, 1.36, 0, 0.5, 0.07, 0.12, 0x4a5262).geo(),
	glassW: () => B().box(0.25, 0.1, 0, 0.5, 1.26, 0.04, 0xa8e6f2, { glow: 0.25 }).geo(),
	shards: () => { const b = B(); for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 0.08 + i * 0.045; b.box(Math.cos(a) * r, 0.01, Math.sin(a) * r, 0.05 + (i % 3) * 0.06, 0.015, 0.04 + (i % 2) * 0.07, 0xc8f2f8, { ry: a, glow: 0.3 }); } return b.geo(); },
	...Object.fromEntries([0, 1, 2].map((v) => ['shelf' + v, () => {
		const b = B(), col = [0xc99a5c, 0xb0b8a8, 0xd6a968, 0x9a5a4a, 0x6a7f98, 0xe2d8b8];
		for (const x of [-0.46, 0.46]) for (const z of [-0.36, 0.36]) b.box(x, 0, z, 0.07, 1.5, 0.07, 0x59636f);
		for (let k = 0; k < 4; k++) { b.box(0, 0.06 + k * 0.46, 0, 1, 0.05, 0.8, 0x6d7885); if (k < 3) for (let j = 0; j < 3; j++) { const h = 0.24 + ((k * 3 + j * 5 + v * 7) % 4) * 0.04; b.box(-0.31 + j * 0.31, 0.11 + k * 0.46, 0, 0.27, h, 0.68, col[(k * 2 + j + v * 2) % 6]).box(-0.31 + j * 0.31, 0.17 + k * 0.46, 0.345, 0.14, 0.09, 0.01, 0xfdf8ea); } }
		if (v === 1) b.box(-0.1, 1.48, 0.05, 0.5, 0.24, 0.5, 0xc99a5c, { ry: 0.2 });
		return b.geo();
	}])),
	...Object.fromEntries([0, 1, 2].map((v) => ['board' + v, () => {
		const b = B().box(0, 0.62, 0, 1.02, 0.12, 0.98, 0x6b3a24).box(0, 0.74, 0, 1.02, 0.012, 0.6, 0x7d4a2e).box(0, 0, 0, 0.5, 0.62, 0.36, 0x3c2218).box(0, 0.6, 0.47, 1.02, 0.04, 0.06, 0xd8b030).box(0, 0.6, -0.47, 1.02, 0.04, 0.06, 0xd8b030);
		if (v === 0) b.box(0, 0.75, 0.24, 0.34, 0.02, 0.26, 0xfdf8ea, { ry: 0.15 }).cyl(0.32, 0.74, -0.2, 0.05, 0.04, 0.14, 0xbfeef5); if (v === 1) b.box(0, 0.75, -0.2, 0.38, 0.03, 0.28, 0x26262e).box(0, 0.78, -0.33, 0.38, 0.26, 0.03, 0x26262e, { rx: -0.2 }); if (v === 2) b.box(0.05, 0.75, 0, 0.28, 0.1, 0.28, 0x2a2e36).cyl(-0.3, 0.74, 0.22, 0.05, 0.04, 0.14, 0xfdf8ea);
		return b.geo();
	}])),
	...Object.fromEntries([0, 1, 2].map((v) => ['counter' + v, () => {
		const b = B().box(0, 0, 0, 0.82, 0.8, 1, 0xf4efe2).box(0.415, 0.12, 0, 0.02, 0.5, 1, 0xe2574a).box(-0.415, 0.12, 0, 0.02, 0.5, 1, 0xe2574a).box(0, 0.8, 0, 0.94, 0.08, 1.02, 0xb8c0cc);
		if (v === 0) b.box(0, 0.88, 0, 0.6, 0.36, 0.8, 0xc4ecf2, { glow: 0.15 }).box(0, 0.88, -0.2, 0.4, 0.14, 0.2, 0xd6a968).box(0, 1.24, 0, 0.64, 0.04, 0.84, 0xe8ecf2); if (v === 1) for (const z of [-0.28, 0, 0.28]) b.cyl(0.1, 0.88, z, 0.13, 0.11, 0.1, [0xfdf8ea, 0xf2b632, 0xfdf8ea][(z > 0) + (z >= 0)]); if (v === 2) b.box(0, 0.88, 0, 0.5, 0.56, 0.5, 0xc8ccd6).box(0.26, 1.0, 0, 0.03, 0.2, 0.36, 0xd9392f, { glow: 0.4 }).cyl(0, 1.44, 0, 0.14, 0.18, 0.14, 0x5a3018);
		return b.geo();
	}])),
	cafe: () => B().cyl(0, 0, 0, 0.24, 0.3, 0.05, 0x3a3e48).cyl(0, 0.05, 0, 0.05, 0.05, 0.55, 0x8a8e98).cyl(0, 0.6, 0, 0.47, 0.47, 0.07, 0xf6f0e0, { seg: 14 }).cyl(0, 0.67, 0, 0.36, 0.36, 0.01, 0xe2574a, { seg: 14 }).cyl(0.16, 0.68, 0.1, 0.07, 0.06, 0.12, 0xfdfaf0).box(-0.16, 0.68, -0.08, 0.24, 0.03, 0.18, 0xffe27a, { ry: 0.4 }).geo(),
	gong: () => { const b = B().box(0, 0, 0, 1.9, 0.3, 0.8, 0x6b3a24).box(0, 0.3, 0, 1.6, 0.12, 0.6, 0x8c5030); for (const s of [-1, 1]) b.box(s * 0.78, 0.4, 0, 0.13, 1.75, 0.13, 0xd9392f); return b.box(0, 2.08, 0, 1.9, 0.14, 0.16, 0xd9392f).add(new THREE.CylinderGeometry(0.6, 0.6, 0.08, 18), 0xf2b632, { y: 1.25, rx: Math.PI / 2, glow: 0.25 }).add(new THREE.CylinderGeometry(0.2, 0.2, 0.13, 12), 0xffe27a, { y: 1.25, rx: Math.PI / 2, glow: 0.4 }).geo(); },
	awning: () => { const b = B(); for (let i = 0; i < 4; i++) b.box(0, 0, -0.375 + i * 0.25, 1.15, 0.05, 0.25, i & 1 ? 0xfdf8ea : 0xe2574a).box(0.58, -0.14, -0.375 + i * 0.25, 0.03, 0.16, 0.25, i & 1 ? 0xfdf8ea : 0xe2574a).box(-0.58, -0.14, -0.375 + i * 0.25, 0.03, 0.16, 0.25, i & 1 ? 0xfdf8ea : 0xe2574a); return b.geo(); },
	urn: () => B().box(0, 0, 0, 0.8, 0.42, 0.8, 0x6b3a24).box(0, 0.42, 0, 0.88, 0.06, 0.88, 0xe8e2d2).cyl(0, 0.48, 0, 0.27, 0.3, 0.62, 0xc8ccd6, { seg: 12 }).cyl(0, 1.1, 0, 0.12, 0.28, 0.12, 0x9aa2ae, { seg: 12 }).ball(0, 1.27, 0, 0.07, 0x1c1c22).box(0.31, 0.62, 0, 0.12, 0.06, 0.06, 0x1c1c22).box(0.29, 0.8, 0, 0.02, 0.16, 0.2, 0x7df090, { glow: 0.9 }).cyl(0.3, 0.48, 0.28, 0.07, 0.05, 0.12, 0xfdfaf0).cyl(-0.3, 0.48, 0.28, 0.07, 0.05, 0.12, 0xfdfaf0).cyl(0.3, 0.48, -0.28, 0.07, 0.05, 0.12, 0xfdfaf0).geo(),
	rubble: () => { const b = B(); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.1 + i * 0.045; b.box(Math.cos(a) * r, 0.01, Math.sin(a) * r, 0.1 + (i % 3) * 0.11, 0.03 + (i % 2) * 0.03, 0.09 + (i % 2) * 0.1, [0x9a7044, 0xf4efe0, 0x5c616c][i % 3], { ry: a }); } return b.geo(); },
	flag: () => B().cyl(0, 0, 0, 0.2, 0.26, 0.1, 0x3a3e48).cyl(0, 0.1, 0, 0.035, 0.035, 2.5, 0xd8dce4).ball(0, 2.64, 0, 0.08, 0xffd23a).geo(),
	cloth: () => B().box(0.42, 0, 0, 0.8, 0.52, 0.04, W, { team: 1 }).geo(),
};
// the office as it grows, by department and step. Origin: the middle of its lot; built to fit it.
const GROW = {
	desks: (b, w, h) => { for (const s of [-1, 1]) { b.box(0, 0.5, s * h * 0.25, w * 0.62, 0.09, 0.9, DESK).box(-w * 0.28, 0, s * h * 0.25, 0.1, 0.5, 0.8, DESK2).box(w * 0.28, 0, s * h * 0.25, 0.1, 0.5, 0.8, DESK2).box(0, 0.7, s * h * 0.25, 0.6, 0.38, 0.07, 0x26262e).box(0.35, 0.59, s * h * 0.25 + 0.2, 0.3, 0.1, 0.3, 0xfbf7ea); } },
	phones: (b, w, h) => { b.box(0, 0.5, 0, w * 0.8, 0.09, h * 0.92, DESK); for (let i = 0; i < 5; i++) { const z = (i - 2) * h * 0.18; b.box(0, 0.59, z, 0.36, 0.12, 0.3, 0xd9392f).box(0, 0.7, z, 0.44, 0.08, 0.1, 0x8c1f1a).box(0, 0, z + h * 0.09, w * 0.8, 1.05, 0.06, W, { team: 0.7 }); } },
	tools: (b, w, h) => { b.box(-w * 0.36, 0, 0, 0.12, 1.9, h * 0.92, 0x8a6a44).box(0, 0, 0, w * 0.62, 0.62, h * 0.86, 0x59606e); for (let i = 0; i < 6; i++) b.box(-w * 0.28, 1 + (i % 2) * 0.4, (i - 2.5) * h * 0.14, 0.08, 0.34, 0.16, [0xf08a1e, 0xd9392f, 0xc8ccd6][i % 3]); b.box(0, 0.62, 0, 0.5, 0.16, 1.1, 0xf08a1e); },
	meeting: (b, w, h) => { b.box(0, 0.45, 0, w * 0.5, 0.1, h * 0.36, DESK2).cyl(0, 0, 0, 0.2, 0.3, 0.45, 0x2a2e36); for (let i = 0; i < 6; i++) b.box((i % 3 - 1) * w * 0.17, 0, (i < 3 ? -1 : 1) * h * 0.28, 0.4, 0.5, 0.4, W, { team: 0.8 }); glass(b, w, h); b.box(0, 0.6, -h * 0.46, w * 0.5, 0.9, 0.06, 0xfdfaf0).box(0.3, 0.9, -h * 0.455 + 0.05, 0.8, 0.06, 0.02, 0xd9392f, { rz: 0.5 }); },
	store: (b, w, h) => { for (let i = -1; i <= 1; i++) { b.box(0, 0, i * h * 0.3, w * 0.8, 1.5, 0.12, 0x59606e); for (let k = 0; k < 5; k++) b.box((k - 2) * w * 0.15, 0.1 + (k % 2) * 0.62, i * h * 0.3 + 0.24, 0.5, 0.5, 0.44, [0xc99a5c, 0xd6a968, W][k % 3], { team: k % 3 === 2 ? 0.8 : 0 }); } glass(b, w, h); },
	coffee: (b, w, h) => { b.box(0, 0, 0, w * 0.9, 0.72, h * 0.4, 0x5a3a24).box(0, 0.72, 0, w * 0.94, 0.08, h * 0.46, 0xe9e4d6).box(-w * 0.2, 0.8, 0, 0.9, 0.6, 0.6, 0xc8ccd6).box(-w * 0.2, 1, 0.31, 0.7, 0.2, 0.05, 0xd9392f, { glow: 0.3 }); for (let i = 0; i < 4; i++) b.cyl(w * (0.05 + i * 0.1), 0.8, 0, 0.09, 0.07, 0.18, 0xfdfaf0); b.box(0, 0, -h * 0.4, w * 0.9, 1.6, 0.14, W, { team: 0.8 }); },
	boiler: (b, w, h) => { b.cyl(-w * 0.2, 0, 0, 0.8, 0.8, 1.7, 0xb05a34, { seg: 12 }).cyl(-w * 0.2, 1.7, 0, 0.5, 0.8, 0.24, 0x8c4426, { seg: 12 }).cyl(w * 0.24, 0, 0, 0.55, 0.55, 1.3, 0x59606e, { seg: 12 }).tube(0, 1.2, 0, 0.12, w * 0.6, 0xd8b030).box(-w * 0.2 + 0.6, 0.5, 0, 0.5, 0.5, 0.5, 0x2a2e36).box(-w * 0.2 + 0.86, 0.6, 0, 0.03, 0.3, 0.3, 0xff9a3c, { glow: 1.2 }); },
	mail: (b, w, h) => { b.box(-w * 0.32, 0, 0, w * 0.2, 1.7, h * 0.92, W, { team: 0.8 }); for (let i = 0; i < 12; i++) b.box(-w * 0.21, 0.2 + (i % 3) * 0.5, ((i / 3 | 0) - 1.5) * h * 0.21, 0.04, 0.34, h * 0.16, i % 4 ? 0xf6f0dc : 0x2a2e36); b.box(w * 0.22, 0, h * 0.2, 0.8, 0.6, 0.8, 0xc99a5c).box(w * 0.22, 0.6, h * 0.2, 0.5, 0.4, 0.5, 0xd6a968).box(w * 0.2, 0, -h * 0.28, 1.1, 0.05, 1, 0xf2c14e); },
	tubes: (b, w, h) => { for (let i = 0; i < 4; i++) b.cyl(-w * 0.3 + i * w * 0.18, 0, -h * 0.3, 0.17, 0.17, 1.9 - i * 0.2, 0xb9c4d2, { seg: 9 }).cyl(-w * 0.3 + i * w * 0.18, 1.9 - i * 0.2, -h * 0.3, 0.21, 0.21, 0.1, 0xd9392f, { seg: 9 }); b.tube(0, 1.1, -h * 0.05, 0.14, w * 0.8, 0xb9c4d2).box(0, 0, h * 0.26, w * 0.7, 0.62, 0.9, 0x59606e).box(0, 0.62, h * 0.26, w * 0.5, 0.08, 0.6, W, { team: 0.9 }); for (let i = 0; i < 4; i++) b.ball(-0.6 + i * 0.4, 0.8, h * 0.26, 0.13, 0x5ad0c0); },
};
function glass(b, w, h) { for (const s of [-1, 1]) { b.box(0, 1.3, s * h * 0.48, w * 0.96, 0.07, 0.07, 0xe9e4d6).box(s * w * 0.48, 1.3, 0, 0.07, 0.07, h * 0.96, 0xe9e4d6); for (const t of [-1, 1]) b.box(s * w * 0.48, 0, t * h * 0.48, 0.1, 1.36, 0.1, 0xe9e4d6); } }
export const STEPS = { sales: ['desks', 'phones', 'meeting', 'coffee', 'mail'], facilities: ['desks', 'tools', 'store', 'boiler', 'tubes'] };

const cache = new Map(), get = (k, f) => { let g = cache.get(k); if (!g) cache.set(k, (g = f())); return g; };
export const bodyGeo = (kind, v) => get(`p${kind}${v & 3}`, () => person(kind, v & 3));
export const legGeo = (kind) => get('l' + kind, () => leg(kind));
export const gunGeo = (kind) => get('g' + kind, GUNS[kind]);
export const cartGeo = () => get('cart', cart), cartGunGeo = () => get('cartGun', cartGun);
export const furnGeo = (k) => get('f' + k, FURN[k]);
export const growGeo = (k, w, h) => get(`o${k}${w}x${h}`, () => { const b = B(); GROW[k](b, w, h); return b.geo(); });
export { Build, B as build };
