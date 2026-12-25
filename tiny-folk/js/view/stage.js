// The round world, light, sky, camera and small effects.
import { THREE, Builder, R, gy, stand, spot3, picture, clamp, lerp, h01, smooth } from './kit.js';
import { VILLAGE_R } from '../data/looks.js';
const V3 = THREE.Vector3, col = (h) => new THREE.Color(h);
const SKY = { day: [col('#8fd8ff'), col('#fff1cf')], night: [col('#141a48'), col('#6b4a9a')] };

export class Stage {
	constructor(canvas, { low = false } = {}) {
		this.low = low; const r = (this.gl = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' })); r.shadowMap.enabled = !low; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NoToneMapping;
		const s = (this.scene = new THREE.Scene()); this.cam = new THREE.PerspectiveCamera(36, 1.6, 0.5, 260);
		this.hemi = new THREE.HemisphereLight('#e8f4ff', '#b59a78', 2.0); s.add(this.hemi); this.fill = new THREE.DirectionalLight('#ffd7b0', 0.5); this.fill.position.set(20, 10, 30); s.add(this.fill);
		const sun = (this.sun = new THREE.DirectionalLight('#fff0d0', 2.3)); s.add(sun, sun.target); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const c = sun.shadow.camera; c.left = c.bottom = -21; c.right = c.top = 21; c.near = 1; c.far = 120; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
		this.sky(); this.night = 0; this.nightTo = 0; this.pos = new V3(0, 60, 80); this.look = new V3(); this.want = { pos: new V3(0, 40, 60), look: new V3(), k: 3 }; this.shake = 0; this.world = null; this.fx = new Fx(s);
		this.lampA = new THREE.PointLight('#ffb866', 0, 30, 1.2); this.lampA.position.set(0, 7, 3); s.add(this.lampA);
		addEventListener('resize', () => this.size()); this.size();
	}
	size() { const w = innerWidth, h = innerHeight; this.w = w; this.h = h; this.gl.setPixelRatio(this.low ? Math.min(1, this.low === 2 ? 0.5 : 1) : Math.min(2, devicePixelRatio || 1)); this.gl.setSize(w, h); this.cam.aspect = w / h; const a = w / h; this.cam.fov = a > 1.6 ? 36 : clamp(36 * (1.6 / a), 36, 72); this.cam.updateProjectionMatrix(); }
	sky() {
		const g = new THREE.SphereGeometry(200, 20, 14), m = (this.skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { a: { value: SKY.day[0].clone() }, b: { value: SKY.day[1].clone() } }, vertexShader: 'varying float y; void main(){ y = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'uniform vec3 a,b; varying float y; void main(){ gl_FragColor = vec4(mix(b,a,smoothstep(-.35,.5,y)),1.); #include <colorspace_fragment>\n }' }));
		m.fragmentShader = m.fragmentShader.replace('); #include', ');\n#include'); const k = new THREE.Mesh(g, m); k.renderOrder = -10; k.frustumCulled = false; this.scene.add(k);
		const p = []; for (let i = 0; i < 260; i++) { const a = h01(i, 1) * 6.28, e = h01(i, 2) * 1.6 - 0.6; p.push(Math.cos(a) * Math.cos(e) * 180, Math.sin(e) * 180, Math.sin(a) * Math.cos(e) * 180); }
		const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#fff8d8', size: 1.1, transparent: true, opacity: 0, depthWrite: false })); this.scene.add(this.stars);
		this.clouds = new THREE.Group(); for (let i = 0; i < 7; i++) { const b = new Builder(), n = 3 + (i % 3); for (let k = 0; k < n; k++) b.put('ball', '#ffffff', (k - n / 2) * 2.3, h01(i, k) * 0.9, h01(k, i) * 1.4, 3.4 - Math.abs(k - n / 2) * 0.6, 2.2, 2.6); const c = b.mesh(); c.castShadow = c.receiveShadow = false; this.clouds.add(c); } this.scene.add(this.clouds);
	}
	// villages: angles in radians, one for each people
	build(angles) {
		if (this.world) { this.scene.remove(this.world); this.world.traverse((o) => o.geometry && o.geometry.dispose()); } const w = (this.world = new THREE.Group()); this.scene.add(w); this.angles = angles;
		// the ground: rings of points on the ball, coloured by what is there
		const rings = 74, seg = 128, pos = [], cl = [], idx = [], c = new THREE.Color(), A = col('#8ed25e'), B = col('#76c152'), M = col('#a9e06c'), P = col('#e9cf93'), D = col('#5fae4c');
		for (let i = 0; i <= rings; i++) { const r = i < 60 ? (i / 60) * 34 : 34 + (i - 59) * 1.55; for (let j = 0; j <= seg; j++) {
			const a = (j / seg) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; pos.push(x, i > 59 && r > 50 ? gy(x, z) - 2 : gy(x, z), z);
			const n = Math.sin(x * 0.55 + Math.sin(z * 0.4) * 2) * Math.sin(z * 0.5 - x * 0.2); c.copy(A).lerp(B, clamp(n * 0.5 + 0.5)); if (r < 9.4) c.copy(M).lerp(A, clamp(n * 0.4 + 0.3)); if (r > 29) c.lerp(D, clamp((r - 29) / 6));
			for (const t of angles) { const dx = Math.cos(t), dz = Math.sin(t), v = x * dx + z * dz, u = x * dz - z * dx; const path = Math.abs(u) - 0.75; if (v > 7.5 && v < 15 && path < 0.6) c.lerp(P, clamp(1 - path)); const e = Math.hypot(u / 9.4, (v - VILLAGE_R - 0.6) / 6.6); if (e < 1.06) c.lerp(P, clamp((1.06 - e) * 5) * 0.72); }
			cl.push(c.r, c.g, c.b); } }
		for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(idx); g.computeVertexNormals(); const gm = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })); gm.receiveShadow = true; w.add(gm);
		// the river round the meadow
		const rp = [], ri = [], rc = []; for (let j = 0; j <= 160; j++) { const a = (j / 160) * Math.PI * 2, wob = Math.sin(a * 5) * 0.14; for (const [r, k] of [[9.75 + wob, 0], [9.95 + wob, 1], [11.05 + wob, 1], [11.25 + wob, 0]]) { const x = Math.cos(a) * r, z = Math.sin(a) * r; rp.push(x, gy(x, z) + 0.05, z); c.set(k ? '#52b9ee' : '#d8f3ff'); rc.push(c.r, c.g, c.b); } }
		for (let j = 0; j < 160; j++) for (let k = 0; k < 3; k++) { const a = j * 4 + k, b = a + 4; ri.push(a, a + 1, b, b, a + 1, b + 1); }
		const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setAttribute('color', new THREE.Float32BufferAttribute(rc, 3)); rg.setIndex(ri); rg.computeVertexNormals(); const rm = new THREE.Mesh(rg, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); rm.receiveShadow = true; w.add(rm);
		const b = new Builder(), m = new THREE.Matrix4();
		for (const t of angles) { b.at(stand(m, Math.cos(t) * 10.5, Math.sin(t) * 10.5, 0, Math.PI / 2 - t)); for (let k = -4; k <= 4; k++) b.put('box', k % 2 ? '#b97f4a' : '#c98f58', 0, 0.42 - Math.abs(k) * Math.abs(k) * 0.018, k * 0.29, 1.8, 0.12, 0.27); for (const s of [-1, 1]) for (const k of [-3, 0, 3]) b.put('cyl', '#8d5c34', s * 0.88, 0.62 - Math.abs(k) * 0.05, k * 0.33, 0.12, 0.6, 0.12); }
		const free = (x, z, pad = 0) => angles.every((t) => { const v = x * Math.cos(t) + z * Math.sin(t), u = x * Math.sin(t) - z * Math.cos(t); return Math.hypot(u / (10.4 + pad), (v - VILLAGE_R - 0.8) / (8.2 + pad)) > 1 && !(v > 0 && v < VILLAGE_R && Math.abs(u) < 1.6); });
		for (let i = 0; i < 420; i++) {
			const r = 8.6 + h01(i, 5) * 34, a = h01(i, 6) * 6.283, x = Math.cos(a) * r, z = Math.sin(a) * r; if ((r > 9.3 && r < 12) || r < 8.6 || !free(x, z)) continue;
			b.at(stand(m, x, z, 0, h01(i, 7) * 6, 0.8 + h01(i, 8) * 0.7)); const k = h01(i, 9);
			if (r < 9.4 || k > 0.62) { const f = ['#ff7fae', '#ffffff', '#ffd23f', '#b98cff'][i % 4]; b.put('cyl', '#4f9a45', 0, 0.12, 0, 0.05, 0.25, 0.05).put('ball', f, 0, 0.3, 0, 0.24, 0.16, 0.24).put('ball', '#ffe27a', 0, 0.36, 0, 0.1); }
			else if (k > 0.5) b.put('rock', '#b9b4c4', 0, 0.2, 0, 0.9, 0.6, 0.7).put('rock', '#cbc6d4', 0.4, 0.12, 0.2, 0.4);
			else if (k > 0.24) b.put('cyl', '#9a6b45', 0, 0.5, 0, 0.32, 1, 0.32).put('ball', '#4fae57', 0, 1.7, 0, 1.7, 1.7, 1.7).put('ball', '#6cc765', 0.35, 2.2, 0.2, 1.1);
			else b.put('cyl', '#8a5f3e', 0, 0.35, 0, 0.3, 0.7, 0.3).put('cone', '#3f9a5d', 0, 1.3, 0, 1.6, 1.6, 1.6).put('cone', '#4fb06a', 0, 2.1, 0, 1.15, 1.3, 1.15);
		}
		w.add(b.mesh());
	}
	view(pos, look, k = 3, cut = false) { this.want.pos.copy(pos); this.want.look.copy(look); this.want.k = k; if (cut) { this.pos.copy(pos); this.look.copy(look); } }
	frame(t, dt) {
		const w = this.want, k = 1 - Math.exp(-w.k * dt); this.pos.lerp(w.pos, k); this.look.lerp(w.look, k); this.cam.position.copy(this.pos);
		const s = this.shake; if (s > 0.001) { this.cam.position.x += Math.sin(t * 91) * s; this.cam.position.y += Math.sin(t * 117 + 1) * s; } this.cam.lookAt(this.look); if (s > 0.001) this.cam.rotateZ(Math.sin(t * 73) * s * 0.03);
		this.night += (this.nightTo - this.night) * (1 - Math.exp(-1.6 * dt)); const n = smooth(this.night);
		this.skyMat.uniforms.a.value.copy(SKY.day[0]).lerp(SKY.night[0], n); this.skyMat.uniforms.b.value.copy(SKY.day[1]).lerp(SKY.night[1], n); this.stars.material.opacity = n; this.stars.rotation.y = t * 0.004;
		this.hemi.intensity = lerp(2.0, 1.55, n); this.hemi.color.set('#e8f4ff').lerp(col2, n); this.sun.intensity = lerp(2.3, 1.35, n); this.sun.color.set('#fff0d0').lerp(col3, n); this.lampA.intensity = n * 26;
		this.sun.target.position.copy(this.look); this.sun.position.copy(this.look).add(v1.set(-16, 34, 14)); this.clouds.children.forEach((c, i) => { const a = i * 0.9 + t * 0.006 * (1 + (i % 3) * 0.4); c.position.set(Math.cos(a) * (46 + i * 3), 9 + (i % 4) * 4, Math.sin(a) * (46 + i * 3)); });
	}
	draw() { this.gl.render(this.scene, this.cam); }
	project(x, z, h, out) { spot3(x, z, h, v1).project(this.cam); out.x = (v1.x * 0.5 + 0.5) * this.w; out.y = (0.5 - v1.y * 0.5) * this.h; out.ok = v1.z < 1; return out; }
	project3(v, out) { v1.copy(v).project(this.cam); out.x = (v1.x * 0.5 + 0.5) * this.w; out.y = (0.5 - v1.y * 0.5) * this.h; out.ok = v1.z < 1; return out; }
}
const col2 = col('#8fa0ff'), col3 = col('#b8c4ff'), v1 = new V3();

// Effects are sums of their age, so a night can be joined halfway: burst(kind, x, z, age, seed)
const KINDS = {
	dust: { n: 14, life: 1.1, shape: 'puff', cols: ['#f1e2c4', '#fff6e2', '#d9c49c'], out: 2.6, up: 1.1, g: 0, size: 0.75, grow: 1 }, poof: { n: 18, life: 0.9, shape: 'puff', cols: ['#ffffff', '#e8d4ff', '#ffe9f4'], out: 2.4, up: 2, g: 0, size: 0.95, grow: 1 },
	stars: { n: 12, life: 1.4, shape: 'star', cols: ['#ffe14d', '#fff3a8'], out: 3, up: 5, g: 8, size: 0.5 }, hearts: { n: 9, life: 2, shape: 'heart', cols: ['#ff4f7d', '#ff8fae'], out: 1.6, up: 1.8, g: -0.3, size: 0.55 }, crumbs: { n: 20, life: 1.1, shape: 'bit', cols: ['#ffd08a', '#ff7f7f', '#fff', '#8ed25e'], out: 3, up: 5.5, g: 13, size: 0.22 },
	leaves: { n: 18, life: 1.5, shape: 'bit', cols: ['#4fae57', '#6cc765', '#3d8f46'], out: 3, up: 4, g: 6, size: 0.3 }, smell: { n: 7, life: 2.4, shape: 'puff', cols: ['#fff3d6'], out: 0.7, up: 1.3, g: 0, size: 0.4, drift: 1.6 }, spark: { n: 10, life: 0.6, shape: 'star', cols: ['#ffe14d', '#fff'], out: 2.2, up: 3.2, g: 7, size: 0.3 }, gold: { n: 14, life: 1.2, shape: 'star', cols: ['#ffcf3f', '#fff3a8'], out: 1.6, up: 5, g: 7, size: 0.4 },
};
class Fx {
	constructor(scene) {
		const heart = new THREE.Shape(); heart.moveTo(0, -0.5); heart.bezierCurveTo(-0.9, 0.1, -0.4, 0.7, 0, 0.25); heart.bezierCurveTo(0.4, 0.7, 0.9, 0.1, 0, -0.5); const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.24 : 0.55, a = (i / 10) * 6.283 + 0.314; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
		const ex = (s) => new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false }), mk = (g) => { const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial(), 260); m.count = 0; m.frustumCulled = false; m.setColorAt(0, col('#fff')); scene.add(m); return m; };
		this.m = { puff: mk(new THREE.IcosahedronGeometry(0.5, 2)), heart: mk(ex(heart)), star: mk(ex(star)), bit: mk(new THREE.BoxGeometry(1, 0.5, 0.8)) }; this.live = []; this.c = new THREE.Color();
	}
	begin() { for (const k in this.m) this.m[k].count = 0; }
	fire(kind, x, z, h, t) { this.live.push({ kind, x, z, h, t, s: Math.floor(t * 1000) }); }
	burst(kind, x, z, h, age, seed, cam) {
		const K = KINDS[kind]; if (!K || age < 0 || age > K.life) return; const m = this.m[K.shape], k = age / K.life;
		for (let i = 0; i < K.n && m.count < 260; i++) { const a = h01(seed, i, 1) * 6.283, o = K.out * (0.4 + 0.6 * h01(seed, i, 2)) * (1 - (1 - k) * (1 - k)), y = 0.35 + K.up * (0.5 + 0.5 * h01(seed, i, 3)) * age - 0.5 * K.g * age * age; if (y < -0.2) continue; const px = x + Math.cos(a) * o + (K.drift || 0) * age, pz = z + Math.sin(a) * o; spot3(px, pz, h + y, v1); const s = K.size * (K.grow ? (0.4 + k) * (1 - k * k) : Math.min(1, (1 - k) * 3)) * (0.7 + 0.6 * h01(seed, i, 4)); q.copy(cam.quaternion); if (K.shape === 'bit') q.multiply(q2.setFromAxisAngle(ax, age * 9 + i)); if (K.shape === 'star') q.multiply(q2.setFromAxisAngle(az, age * 4 + i)); M.compose(v1, q, S.setScalar(s)); m.setMatrixAt(m.count, M); m.setColorAt(m.count, this.c.set(K.cols[i % K.cols.length])); m.count++; }
	}
	end(t, cam) { this.live = this.live.filter((f) => t - f.t < 2.5); for (const f of this.live) this.burst(f.kind, f.x, f.z, f.h, t - f.t, f.s, cam); for (const k in this.m) { const m = this.m[k]; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; } }
}
const M = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), S = new V3(), ax = new V3(1, 0.4, 0).normalize(), az = new V3(0, 0, 1);
export { picture };
