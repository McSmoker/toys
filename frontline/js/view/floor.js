// The office floor (one painted picture), the walls, and the marks on the floor: point circles, gun arcs, move spots, cover.
import * as THREE from '../../vendor/three.module.js';
import { build } from './models.js';

const PX = 20;
const rnd = (i, k) => { let v = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(k + 7, 0x85ebca6b); v = Math.imul(v ^ (v >>> 15), 0x2c1b3c6d); return ((v ^ (v >>> 13)) >>> 0) / 4294967296; };
// carpet by room: [x, y, w, h, colour, pattern]
const ROOMS = {
	office: [[0, 0, 84, 52, '#8f9aa6', 't'],
		[14, 0, 17, 17, '#b59a5c', 'c'], [53, 35, 17, 17, '#b59a5c', 'c'], // sales floor: mustard carpet
		[32, 0, 20, 17, '#4e6f5c', 'c'], [32, 35, 20, 17, '#4e6f5c', 'c'], // boardroom: club green
		[53, 0, 17, 17, '#a9aba6', 'o'], [14, 35, 17, 17, '#a9aba6', 'o'], // archive: bare concrete
		[14, 18, 17, 16, '#8a87a0', 'c'], [53, 18, 17, 16, '#8a87a0', 'c'], // corridor
		[32, 18, 20, 16, '#d9cba6', 'k']], // canteen: chequered tiles
	room: [[0, 0, 34, 24, '#8d9b9f', 'c']], empty: [[0, 0, 34, 24, '#8d9b9f', 'c']],
};
// Half the floor's paint: borders, stripes, stains and loose paper. All flat, so nobody takes it for cover.
function dress(g) {
	const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x * PX, y * PX, w * PX, h * PX); }, box = (x, y, w, h, l, c) => { g.strokeStyle = c; g.lineWidth = l * PX; g.strokeRect(x * PX, y * PX, w * PX, h * PX); };
	const blob = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x * PX, y * PX, r * PX, 0, 7); g.fill(); }, line = (p, l, c) => { g.strokeStyle = c; g.lineWidth = l * PX; g.lineJoin = g.lineCap = 'round'; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x * PX, y * PX) : g.moveTo(x * PX, y * PX))); g.stroke(); };
	const papers = (x, y, w, h, n, k) => { for (let i = 0; i < n; i++) { const a = x + rnd(i, k) * w, b = y + rnd(i, k + 1) * h; g.save(); g.translate(a * PX, b * PX); g.rotate(rnd(i, k + 2) * 6.28); g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(-4, -5, 10, 13); g.fillStyle = ['#efe9d8', '#e8e2cc', '#f0df9a'][i % 3]; g.fillRect(-5, -6, 10, 13); g.fillStyle = 'rgba(60,60,90,.35)'; for (let l = 0; l < 4; l++) g.fillRect(-3, -4 + l * 2.6, 6, 0.9); g.restore(); } };
	// sales floor: a rising arrow across the carpet, and paper everywhere
	line([[15.2, 15.6], [19.4, 12.4], [22, 13.6], [29, 6.8]], 0.55, 'rgba(255,240,190,.3)'); line([[26.9, 6.6], [29.2, 6.5], [29.2, 8.8]], 0.55, 'rgba(255,240,190,.3)');
	papers(15, 2, 15, 14, 34, 11);
	// boardroom: a gold border in the carpet, and a long runner under the table
	box(33, 1.9, 18, 14.2, 0.22, 'rgba(226,186,80,.75)'); box(33.5, 2.4, 17, 13.2, 0.08, 'rgba(226,186,80,.6)'); R(35.4, 4.4, 13.2, 5.2, 'rgba(20,40,34,.4)'); box(35.6, 4.6, 12.8, 4.8, 0.08, 'rgba(226,186,80,.6)');
	// archive: yellow lines along the aisles, arrows, cracks and dust
	for (const y of [38, 40.9, 41.1 + 0.9, 43.9 + 0.1, 46.9 - 1.9]) R(15.4, y - 0.04, 14.2, 0.1, 'rgba(240,196,40,.6)');
	for (let i = 0; i < 9; i++) blob(15 + rnd(i, 41) * 15, 36 + rnd(i, 42) * 14, 0.4 + rnd(i, 43), 'rgba(60,60,60,.07)');
	line([[15, 49], [16.4, 48.6], [17, 49.3], [18.8, 49]], 0.05, 'rgba(40,40,40,.4)'); line([[26, 36.2], [27.2, 36.5], [28, 36.1], [29.6, 36.4]], 0.05, 'rgba(40,40,40,.4)');
	for (const x of [15, 24.6]) for (const y of [39.6, 48.4]) { g.fillStyle = 'rgba(240,196,40,.55)'; g.beginPath(); g.moveTo((x + 1.3) * PX, y * PX); g.lineTo(x * PX, (y - 0.55) * PX); g.lineTo(x * PX, (y + 0.55) * PX); g.fill(); }
	// corridor: a worn runner down the lane, arrows to the canteen
	R(14, 24, 17, 4, 'rgba(74,62,50,.62)'); R(14, 24.2, 17, 0.14, 'rgba(240,210,150,.65)'); R(14, 27.66, 17, 0.14, 'rgba(240,210,150,.65)');
	for (const x of [17, 22, 27]) line([[x, 25.2], [x + 0.8, 26], [x, 26.8]], 0.2, 'rgba(240,210,150,.4)');
	// canteen: a big cup in the tiles, spilled coffee and rings
	for (const [x, y, r] of [[38.6, 20.2, 0.5], [39.2, 20.5, 0.28], [45, 23.2, 0.4], [34, 26.4, 0.35]]) blob(x, y, r, 'rgba(90,48,24,.4)');
	for (const [x, y] of [[41, 19.6], [44.4, 20.9], [37.8, 24.4]]) { g.strokeStyle = 'rgba(90,48,24,.4)'; g.lineWidth = 2; g.beginPath(); g.arc(x * PX, y * PX, 7, 0, 7); g.stroke(); }
	papers(38, 19, 9, 6, 6, 71); papers(34, 10, 16, 6, 5, 81); papers(15, 36, 15, 13, 9, 91);
}
export function paintFloor(s, M, teams) {
	const cv = document.createElement('canvas'), W = s.w * PX, H = s.h * PX; cv.width = W; cv.height = H;
	const g = cv.getContext('2d');
	for (const [x, y, w, h, col, pat] of ROOMS[s.map] || ROOMS.room) for (let j = y; j < Math.min(s.h, y + h); j++) for (let i = x; i < Math.min(s.w, x + w); i++) {
		g.fillStyle = col; g.fillRect(i * PX, j * PX, PX, PX);
		const r = rnd(j * s.w + i, 1);
		g.fillStyle = `rgba(${r > 0.5 ? '255,255,255' : '20,24,40'},${pat === 'k' ? ((i + j) & 1 ? 0.3 : 0) : Math.abs(r - 0.5) * 0.1})`; g.fillRect(i * PX, j * PX, PX, PX);
		if (pat === 'c') { g.fillStyle = (i + j) & 1 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.035)'; g.fillRect(i * PX, j * PX, PX, PX); g.fillStyle = 'rgba(0,0,0,.06)'; for (let k = 0; k < 4; k++) (i + j) & 1 ? g.fillRect(i * PX + k * 5, j * PX, 1, PX) : g.fillRect(i * PX, j * PX + k * 5, PX, 1); }
		if (pat === 'w') { g.fillStyle = 'rgba(50,30,10,.16)'; g.fillRect(i * PX, j * PX, PX, 1); g.fillRect(i * PX, j * PX + 10, PX, 1); g.fillRect(i * PX + ((j * 7 + i * 3) % 4) * 5, j * PX, 1, 10); }
		if (pat === 'o' && !(i % 4) ) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(i * PX, j * PX, 1.5, PX); }
		if (pat === 'o' && !(j % 4)) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(i * PX, j * PX, PX, 1.5); }
		if (pat === 't' || pat === 'k') { g.fillStyle = 'rgba(0,0,0,.09)'; g.fillRect(i * PX, j * PX, PX, 1); g.fillRect(i * PX, j * PX, 1, PX); }
	}
	if (s.map === 'office') for (const half of [0, 1]) { g.save(); if (half) { g.translate(W, H); g.rotate(Math.PI); } dress(g); g.restore(); }
	// the two offices: carpet in team colours, because a badge is needed there
	for (let i = 0; i < s.w * s.h; i++) if (M.home[i]) { const x = i % s.w, y = (i / s.w) | 0; g.fillStyle = teams[M.home[i] - 1]; g.globalAlpha = 0.34; g.fillRect(x * PX, y * PX, PX, PX); g.globalAlpha = 1; }
	// where the office will grow: tape on the floor
	for (const L of M.lots || []) for (const seat of L) for (const [x, y, w, h] of seat) { g.setLineDash([9, 7]); g.lineWidth = 3; g.strokeStyle = 'rgba(255,240,190,.75)'; g.strokeRect(x * PX + 5, y * PX + 5, w * PX - 10, h * PX - 10); g.setLineDash([]); }
	// soft shade along the walls
	for (let i = 0; i < s.w * s.h; i++) if (!M.wall[i]) {
		const x = i % s.w, y = (i / s.w) | 0;
		if (M.wall[i - s.w]) { const q = g.createLinearGradient(0, y * PX, 0, y * PX + 12); q.addColorStop(0, 'rgba(10,10,30,.34)'); q.addColorStop(1, 'rgba(10,10,30,0)'); g.fillStyle = q; g.fillRect(x * PX, y * PX, PX, 12); }
		if (M.wall[i - 1]) { const q = g.createLinearGradient(x * PX, 0, x * PX + 9, 0); q.addColorStop(0, 'rgba(10,10,30,.26)'); q.addColorStop(1, 'rgba(10,10,30,0)'); g.fillStyle = q; g.fillRect(x * PX, y * PX, 9, PX); }
	}
	// letters in the circles
	g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${PX * 3.4}px system-ui,sans-serif`;
	for (const p of s.points) { g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.arc((p.x / 1024) * PX, (p.y / 1024) * PX, PX * 3, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.42)'; g.fillText(p.name, (p.x / 1024) * PX, (p.y / 1024) * PX + PX * 0.2); }
	const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
	return t;
}
// Walls joined into long pieces, low enough to look over from above.
export function wallGeo(s, M) {
	const b = build(), done = new Uint8Array(s.w * s.h), H = 1.35, edge = (x, y) => x === 0 || y === 0 || x === s.w - 1 || y === s.h - 1;
	const is = (x, y) => x < s.w && y < s.h && M.wall[y * s.w + x] && !done[y * s.w + x];
	for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
		if (!is(x, y)) continue;
		let w = 1, h = 1; while (is(x + w, y)) w++; while (is(x, y + h)) h++;
		if (w >= h) h = 1; else w = 1;
		for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) done[(y + j) * s.w + x + i] = 1;
		const out = edge(x, y) && edge(x + w - 1, y + h - 1), T = out ? 0.98 : 0.42, cx = x + w / 2, cz = y + h / 2, tw = w > h ? w : T, th = h > w ? h : T;
		b.box(cx, 0, cz, tw, H, th, out ? 0x5a6678 : 0xe6dfd0).box(cx, H, cz, tw + 0.08, 0.08, th + 0.08, out ? 0x7a8798 : 0xfdf8ec).box(cx, 0, cz, tw + 0.05, 0.14, th + 0.05, 0x4a4f60);
	}
	return b.geo();
}

const VERT = 'attribute vec4 aC; varying vec4 vC; varying vec2 vP; attribute vec2 aP; void main(){ vC = aC; vP = aP; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FRAG = `varying vec4 vC; varying vec2 vP; uniform float uT;
void main(){ float a = vC.a; if (vP.y > 0.5) a *= 0.35 + 0.65 * step(0.5, fract(vP.x - uT)); gl_FragColor = vec4(vC.rgb, a);
#include <colorspace_fragment>
}`;
// Flat coloured shapes on the floor, rebuilt every frame: circles, wedges, dots, bars.
export class Marks {
	constructor(scene, max = 24000) {
		this.max = max; this.n = 0; this.scene = scene;
		const g = (this.g = new THREE.BufferGeometry()), at = (k) => new THREE.BufferAttribute(new Float32Array(max * k), k).setUsage(THREE.DynamicDrawUsage);
		this.p = at(3); this.c = at(4); this.q = at(2);
		g.setAttribute('position', this.p); g.setAttribute('aC', this.c); g.setAttribute('aP', this.q); // aP: distance along, and whether it is dashed
		this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 } }, vertexShader: VERT, fragmentShader: FRAG, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
		this.m.frustumCulled = false; this.m.renderOrder = 2; scene.add(this.m);
	}
	begin(t) { this.n = 0; this.m.material.uniforms.uT.value = t; }
	v(x, y, z, c, a, u = 0, h = 0) { const i = this.n++, p = this.p.array, k = this.c.array, q = this.q.array; p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; k[i * 4] = c[0]; k[i * 4 + 1] = c[1]; k[i * 4 + 2] = c[2]; k[i * 4 + 3] = a; q[i * 2] = u; q[i * 2 + 1] = h; }
	tri(ax, az, bx, bz, cx, cz, y, c, a, b = a, d = b) { if (this.n + 3 > this.max) return; this.v(ax, y, az, c, a); this.v(bx, y, bz, c, b); this.v(cx, y, cz, c, d); }
	quad(ax, az, bx, bz, cx, cz, dx, dz, y, c, a, b = a, dash = 0, u0 = 0, u1 = 0) { if (this.n + 6 > this.max) return; this.v(ax, y, az, c, a, u0, dash); this.v(bx, y, bz, c, a, u0, dash); this.v(cx, y, cz, c, b, u1, dash); this.v(ax, y, az, c, a, u0, dash); this.v(cx, y, cz, c, b, u1, dash); this.v(dx, y, dz, c, b, u1, dash); }
	ring(x, z, r0, r1, c, a, from = 0, to = Math.PI * 2, y = 0.04, seg = 40) { const n = Math.max(2, Math.ceil((seg * (to - from)) / 6.283)); for (let i = 0; i < n; i++) { const p = from + ((to - from) * i) / n, q = from + ((to - from) * (i + 1)) / n, cp = Math.cos(p), sp = Math.sin(p), cq = Math.cos(q), sq = Math.sin(q); this.quad(x + cp * r0, z + sp * r0, x + cp * r1, z + sp * r1, x + cq * r1, z + sq * r1, x + cq * r0, z + sq * r0, y, c, a); } }
	disc(x, z, r, c, a, edge = a, y = 0.035, seg = 20) { for (let i = 0; i < seg; i++) { const p = (i / seg) * 6.2832, q = ((i + 1) / seg) * 6.2832; this.tri(x, z, x + Math.cos(p) * r, z + Math.sin(p) * r, x + Math.cos(q) * r, z + Math.sin(q) * r, y, c, a, edge); } }
	line(x1, z1, x2, z2, w, c, a, dash = 0, y = 0.05) { const d = Math.hypot(x2 - x1, z2 - z1) || 1, nx = ((-(z2 - z1) / d) * w) / 2, nz = (((x2 - x1) / d) * w) / 2; this.quad(x1 - nx, z1 - nz, x1 + nx, z1 + nz, x2 + nx, z2 + nz, x2 - nx, z2 - nz, y, c, a, a, dash ? 1 : 0, 0, d * dash); }
	end() { this.g.setDrawRange(0, this.n); this.m.visible = this.n > 0; for (const a of [this.p, this.c, this.q]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; } }
	dispose() { this.scene.remove(this.m); this.g.dispose(); this.m.material.dispose(); }
}
