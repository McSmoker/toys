// An arrow on the ground from a village to where its people are sent: raiders straight over the bridge, sneaks round the river.
import { THREE, spot3, clamp } from './kit.js';
import { PEOPLES } from '../data/looks.js';
import { S } from '../data/values.js';
import { TABLE } from '../data/numbers.js';
const BITS = 40, V = new THREE.Vector3();
function path(from, to, v, angles) { // places on the ground, from above
	const a = angles[from], at = (b, r) => [Math.cos(b) * r, Math.sin(b) * r], out = [];
	if (v === S) { const p = at(a, 11.5), q = to === TABLE ? at(a, 2.6) : at(angles[to], 12.5); for (let k = 0; k <= BITS; k++) out.push([p[0] + ((q[0] - p[0]) * k) / BITS, p[1] + ((q[1] - p[1]) * k) / BITS]); return out; }
	const d = Math.atan2(Math.sin(angles[to] - a), Math.cos(angles[to] - a)), s = Math.sign(d) || 1; for (let k = 0; k <= BITS; k++) out.push(at(a + s * 0.3 + (d - s * 0.6) * (k / BITS), 12.7)); return out;
}
export class Arrow {
	constructor(parent, from, to, v, angles) {
		const l = path(from, to, v, angles), pos = [], idx = [], head = Math.round(BITS * 0.82);
		l.forEach(([x, z], k) => {
			const n = l[Math.min(k + 1, BITS)], p = l[Math.max(k - 1, 0)], d = Math.hypot(n[0] - p[0], n[1] - p[1]) || 1, w = k < head ? 0.38 : 1.05 * (1 - (k - head) / (BITS - head)), nx = (-(n[1] - p[1]) / d) * w, nz = ((n[0] - p[0]) / d) * w;
			for (const s of [-1, 1]) { spot3(x + nx * s, z + nz * s, 0.75, V); pos.push(V.x, V.y, V.z); } if (k < BITS && !(v !== S && k < head && k % 4 === 3)) { const i = k * 2; idx.push(i, i + 1, i + 2, i + 2, i + 1, i + 3); } // sneaks: a broken line
		});
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); this.parts = idx.length / 6;
		this.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: PEOPLES[from].color, side: THREE.DoubleSide, transparent: true, depthWrite: false })); this.m.renderOrder = 3; this.parent = parent; parent.add(this.m); this.key = `${from} ${to}`;
	}
	frame(t, grow = 1, fade = 1) { this.m.visible = grow > 0 && fade > 0; this.m.geometry.setDrawRange(0, Math.round(clamp(grow) * this.parts) * 6); this.m.material.opacity = fade * (0.72 + 0.18 * Math.sin(t * 5)); }
	gone() { this.parent.remove(this.m); this.m.geometry.dispose(); this.m.material.dispose(); }
}
