// The tiny people. Everybody on screen is drawn with a handful of instanced shapes, filled again each frame.
import { THREE, Builder, stand, picture, clamp, h01 } from './kit.js';
import { PEOPLES } from '../data/looks.js';
const PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs;
export const FACES = ['flat', 'happy', 'angry', 'shock', 'sad', 'sly', 'sleep', 'dizzy', 'love', 'smug', 'talk', 'yum'];

function drawFaces(c) {
	const S = 128; c.lineCap = c.lineJoin = 'round';
	FACES.forEach((name, i) => {
		c.save(); c.translate((i % 4) * S + 64, Math.floor(i / 4) * S + 64); c.fillStyle = c.strokeStyle = '#2b2233'; c.lineWidth = 6;
		const dot = (x, y, r, ry = r, col = '#2b2233') => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, 7); c.fill(); }, arc = (x, y, r, a, b) => { c.beginPath(); c.arc(x, y, r, a, b); c.stroke(); }, ln = (...p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let k = 2; k < p.length; k += 2) c.lineTo(p[k], p[k + 1]); c.stroke(); };
		const eye = (x, y, r, px = 0, py = 0, pr = r * 0.62) => { dot(x, y, r, r * 1.1, '#fff'); dot(x + px, y + py, pr); dot(x + px - pr * 0.35, y + py - pr * 0.4, pr * 0.3, pr * 0.3, '#fff'); };
		const both = (f) => { f(-1); f(1); }, cheeks = () => both((s) => { c.globalAlpha = 0.45; dot(s * 40, 14, 10, 7, '#ff5f6d'); c.globalAlpha = 1; });
		const open = (y, w, h, col = '#7a1f35') => { dot(0, y, w, h, '#2b2233'); dot(0, y + 1, w - 4, h - 4, col); };
		if (name === 'flat') { both((s) => eye(s * 23, -8, 17)); ln(-11, 27, 11, 27); }
		if (name === 'happy') { both((s) => eye(s * 23, -8, 17)); cheeks(); c.beginPath(); c.arc(0, 14, 19, 0.1, PI - 0.1); c.closePath(); c.fillStyle = '#7a1f35'; c.fill(); c.stroke(); }
		if (name === 'angry') { both((s) => { eye(s * 23, -4, 16, -s * 3, 2); c.lineWidth = 10; ln(s * 42, -32, s * 8, -16); c.lineWidth = 6; }); c.fillStyle = '#fff'; c.fillRect(-20, 20, 40, 15); c.strokeRect(-20, 20, 40, 15); ln(-7, 20, -7, 35); ln(7, 20, 7, 35); }
		if (name === 'shock') { both((s) => { eye(s * 24, -12, 22, 0, 0, 7); }); open(31, 13, 18); }
		if (name === 'sad') { both((s) => { eye(s * 23, -6, 16, 0, 4); ln(s * 38, -22, s * 14, -32); }); arc(0, 42, 15, PI + 0.4, -0.4); dot(36, 16, 6, 9, '#6cc8ff'); }
		if (name === 'sly') { both((s) => { eye(s * 23, -5, 16, 7, 2); c.fillStyle = '#2b2233'; c.beginPath(); c.ellipse(s * 23, -16, 20, 11, 0, 0, 7); c.fill(); }); c.beginPath(); c.moveTo(-14, 24); c.quadraticCurveTo(8, 34, 24, 14); c.stroke(); }
		if (name === 'sleep') { both((s) => arc(s * 23, -10, 13, 0.2, PI - 0.2)); open(28, 9, 10); }
		if (name === 'dizzy') { both((s) => { c.lineWidth = 5; c.beginPath(); for (let a = 0; a < 13.5; a += 0.3) c.lineTo(s * 26 + cos(a) * (1 + a * 1.5), -8 + sin(a) * (1 + a * 1.5)); c.stroke(); }); c.beginPath(); for (let x = -20; x <= 20; x += 2) c.lineTo(x, 28 + sin(x * 0.5) * 5); c.stroke(); }
		if (name === 'love') { both((s) => { c.fillStyle = '#ff3b6b'; c.beginPath(); c.moveTo(s * 24, 9); c.bezierCurveTo(s * 24 - 32, -12, s * 24 - 13, -34, s * 24, -17); c.bezierCurveTo(s * 24 + 13, -34, s * 24 + 32, -12, s * 24, 9); c.fill(); }); cheeks(); arc(0, 18, 14, 0.2, PI - 0.2); }
		if (name === 'smug') { both((s) => { c.lineWidth = 7; arc(s * 23, 0, 14, PI + 0.3, -0.3); }); cheeks(); c.beginPath(); c.arc(0, 14, 20, 0, PI); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.stroke(); }
		if (name === 'talk') { both((s) => eye(s * 23, -8, 17)); open(26, 11, 11); }
		if (name === 'yum') { both((s) => { c.lineWidth = 7; arc(s * 23, 0, 14, PI + 0.3, -0.3); }); cheeks(); open(24, 15, 10); dot(9, 33, 8, 10, '#ff7b8b'); }
		c.restore();
	});
}

// How a body is held: y up, tilt forward, roll, squash, head nod and roll, arms (0 down, PI up) and how far out, leg swing
const P = { y: 0, tilt: 0, roll: 0, sq: 1, nod: 0, hr: 0, al: 0.15, ar: 0.15, out: 0.25, leg: 0, spin: 0, item: 0 };
export function pose(name, t, k, move, gear) {
	const p = P; p.y = p.tilt = p.roll = p.nod = p.hr = p.leg = p.spin = 0; p.sq = 1; p.al = p.ar = 0.15; p.out = 0.25;
	const f = k * 6.28, b = sin(t * 2.4 + f); p.sq = 1 + b * 0.015; // breathing
	if (move > 0.05) { // everybody walks the way they live
		const w = t * (gear === 2 ? 7 : gear === 1 ? 10 : gear === 3 ? 12 : 9) + f, s = sin(w); p.leg = s * 0.75;
		if (gear === 0) { p.roll = s * 0.2; p.y = abs(s) * 0.09; p.al = p.ar = 0.5; p.out = 0.7; } else if (gear === 1) { p.leg = s * 1.1; p.y = abs(s) * 0.07; p.al = s * 1; p.ar = -s; p.tilt = -0.1; } else if (gear === 2) { p.y = abs(s) * 0.03; p.roll = s * 0.09; p.al = p.ar = 0.25; p.sq = 1 - abs(cos(w)) * 0.06; } else if (gear === 3) { p.tilt = 0.32; p.y = abs(s) * 0.05 - 0.02; p.al = p.ar = 1.1; p.nod = -0.2; } else { p.y = abs(s) * 0.06; p.al = s * 0.6; p.ar = -s * 0.6; }
	}
	const w = t * 9 + f;
	switch (name) {
		case 'eat': p.y = -0.16; p.al = 1.2 + sin(w) * 0.5; p.ar = 1.2 - sin(w) * 0.5; p.nod = 0.15 + abs(sin(w)) * 0.12; break;
		case 'cheer': { const j = abs(sin(t * 7 + f)); p.y = j * 0.38; p.al = p.ar = 2.7 + sin(w * 1.5) * 0.25; p.out = 0.5; p.sq = 0.92 + j * 0.13; break; }
		case 'dance': { const s = sin(t * 7); p.roll = s * 0.25; p.y = abs(s) * 0.14; p.al = 1.6 + s; p.ar = 1.6 - s; p.out = 0.6; p.leg = s * 0.5; p.hr = -s * 0.25; break; }
		case 'charge': p.tilt = 0.42; p.ar = 2.5; p.al = 0.9; p.leg = sin(t * 17 + f) * 1.2; p.y = abs(sin(t * 17 + f)) * 0.12; break;
		case 'angry': p.tilt = 0.12; p.ar = 2.3 + sin(w * 1.3) * 0.5; p.al = 0.6; p.y = abs(sin(w)) * 0.08; break;
		case 'sneak': { const s = sin(t * 6 + f); p.tilt = 0.45; p.nod = -0.35; p.al = 1.35 + s * 0.2; p.ar = 1.35 - s * 0.2; p.y = move > 0.05 ? abs(s) * 0.1 - 0.05 : -0.05; p.leg = move > 0.05 ? s * 0.8 : 0.2; break; }
		case 'shock': p.y = 0.05 + abs(sin(w * 2)) * 0.05; p.al = p.ar = 2.2; p.out = 1.1; p.tilt = -0.18; p.sq = 1.07; break;
		case 'flee': p.al = p.ar = 2.9 + sin(w * 2) * 0.3; p.out = 0.6; p.leg = sin(t * 19 + f) * 1.3; p.tilt = 0.25; p.y = abs(sin(t * 19 + f)) * 0.14; break;
		case 'dizzy': p.roll = sin(t * 3.2 + f) * 0.28; p.tilt = cos(t * 2.7 + f) * 0.18; p.hr = sin(t * 3.2 + f + 1) * 0.35; p.out = 0.6; break;
		case 'splat': p.sq = 1.12; p.al = p.ar = 2; p.out = 1.4; p.tilt = 0.1; p.y = 0.5; p.leg = 0; break;
		case 'laugh': p.tilt = -0.25 + sin(w * 2.2) * 0.09; p.y = abs(sin(w * 2.2)) * 0.05; p.al = p.ar = 1.1; p.nod = -0.2; break;
		case 'cry': p.tilt = 0.3; p.al = p.ar = 2.1; p.nod = 0.3; p.y = abs(sin(w * 1.5)) * 0.03; break;
		case 'wave': p.ar = 2.7; p.out = 0.35 + sin(w * 1.4) * 0.35; p.al = 0.15; break;
		case 'bow': p.tilt = 0.75; p.nod = 0.2; p.al = 0.4; p.ar = 1.2; break;
		case 'lie': p.tilt = -PI / 2; p.y = 0.33; p.al = p.ar = 0.6; p.out = 0.8; p.sq = 1 + b * 0.05; break;
		case 'carried': p.tilt = PI / 2; p.y = 0.3; p.leg = sin(w * 2) * 0.9; p.al = 1.8 + sin(w * 2) * 0.8; p.ar = 1.8 - sin(w * 2) * 0.8; break;
		case 'shrug': { const u = abs(sin(t * 2.2 + f)); p.al = p.ar = 0.7 + u * 0.4; p.out = 1.1; p.y = u * 0.04; p.hr = 0.25; break; }
		case 'guard': p.al = p.ar = 0.7; p.tilt = -0.08; p.hr = sin(t * 1.3 + f) * 0.12; break;
		case 'push': p.al = p.ar = 1.55; p.tilt = 0.3; p.leg = 0.5; break;
		case 'carry': p.al = p.ar = 2.85; p.out = 0.2; break;
		case 'climb': p.al = 2.4 + sin(w * 1.3) * 0.6; p.ar = 2.4 - sin(w * 1.3) * 0.6; p.leg = sin(w * 1.3) * 0.7; break;
		case 'tumble': p.spin = t * 12 + f; p.y = 0.5; p.al = p.ar = 2.2; p.out = 1.2; p.leg = 0.8; break;
		case 'float': p.tilt = 0.9; p.al = p.ar = 1.7; p.y = 0.15 + sin(t * 4 + f) * 0.08; p.leg = sin(t * 5) * 0.3; p.nod = -0.6; break;
		case 'shy': p.hr = 0.35; p.al = p.ar = 1.3; p.roll = sin(t * 2.5) * 0.12; break;
		case 'stare': p.tilt = 0.28; p.nod = -0.25; p.y = sin(t * 40) * 0.006; p.al = p.ar = -0.3; break;
		case 'hop': p.y = abs(sin(t * 8 + f)) * 0.3; p.al = p.ar = 1.8; break;
	}
	return p;
}

const CAP = 420;
export class Crowd {
	constructor(scene) {
		this.group = new THREE.Group(); scene.add(this.group); this.parts = {}; this.list = [];
		const W = '#ffffff', part = (name, f, cap = CAP, mat) => { const b = new Builder(); f(b); const g = b.geometry(), m = new THREE.InstancedMesh(g, mat || new THREE.MeshLambertMaterial({ vertexColors: true }), cap); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = false; m.count = 0; m.setColorAt(0, new THREE.Color(1, 1, 1)); this.parts[name] = m; this.group.add(m); return m; };
		part('body', (b) => b.put('ball', W, 0, 0.42, 0, 0.62, 0.7, 0.56).put('cyl', '#e9e4ea', 0, 0.36, 0, 0.6, 0.07, 0.55));
		part('head', (b) => b.put('ball', W, 0, 0, 0, 0.8, 0.74, 0.74)); part('arm', (b) => b.put('ball', W, 0, -0.14, 0, 0.17, 0.36, 0.17), CAP * 2); part('foot', (b) => b.put('ball', W, 0, 0.0, 0.05, 0.22, 0.17, 0.32), CAP * 2);
		// what sets each people apart, at the head
		part('top0', (b) => { for (const s of [-1, 1]) b.put('ball', W, s * 0.3, 0.32, -0.02, 0.17, 0.62, 0.13, 0, 0, -s * 0.5).put('ball', '#ffd9e4', s * 0.3, 0.32, 0.05, 0.09, 0.42, 0.06, 0, 0, -s * 0.5); });
		part('top1', (b) => { b.put('cyl', '#3d9b4f', 0, 0.45, 0, 0.05, 0.25, 0.05).put('ball', '#5bd06a', -0.15, 0.6, 0, 0.32, 0.1, 0.18, 0, 0, -0.45).put('ball', '#5bd06a', 0.15, 0.6, 0, 0.32, 0.1, 0.18, 0, 0, 0.45); });
		part('top2', (b) => { for (const s of [-1, 1]) b.put('cone', '#fff6df', s * 0.38, 0.22, 0, 0.17, 0.36, 0.17, 0, 0, -s * 0.75); });
		part('top3', (b) => { b.put('ball', W, 0, 0.36, -0.12, 0.14, 0.4, 0.5, 0.5).put('ball', W, 0, 0.16, -0.32, 0.12, 0.4, 0.34, 0.3); for (const s of [-1, 1]) b.put('ball', W, s * 0.42, 0.0, -0.05, 0.08, 0.26, 0.2, 0, 0, s * 0.4); });
		// what they became, by value
		part('hat0', (b) => b.put('cyl', '#fff', 0, 0.38, 0, 0.42, 0.16, 0.42).put('ball', '#fff', 0, 0.54, 0, 0.6, 0.34, 0.56).put('cyl', '#ff8a1f', 0, 0.34, 0, 0.45, 0.07, 0.45));
		part('hat1', (b) => b.put('dome', '#b9c0cc', 0, 0.2, -0.05, 0.8, 0.5, 0.76, -0.2).put('ring', '#8b93a3', 0, 0.2, -0.05, 0.76, 0.6, 0.72, -0.2).put('ball', '#d93a3a', 0, 0.48, -0.1, 0.1, 0.32, 0.48));
		part('hat2', (b) => b.put('box', '#7d8794', 0, 0.36, 0, 0.66, 0.22, 0.6).put('box', '#99a3b0', -0.22, 0.5, 0, 0.16, 0.14, 0.58).put('box', '#99a3b0', 0.22, 0.5, 0, 0.16, 0.14, 0.58));
		part('hat3', (b) => b.put('dome', '#5b3391', 0, 0.1, -0.09, 0.9, 0.72, 0.8, -0.35).put('cone', '#5b3391', 0, 0.42, -0.26, 0.42, 0.55, 0.4, -0.9));
		part('cloak', (b) => b.put('cone', '#5b3391', 0, 0.4, -0.05, 0.86, 0.8, 0.78)); part('apron', (b) => b.put('ball', '#fff4e0', 0, 0.38, 0.12, 0.44, 0.5, 0.4)); part('plate', (b) => b.put('ball', '#c5ccd8', 0, 0.46, 0.03, 0.66, 0.42, 0.6)); part('vest', (b) => b.put('box', '#8a94a2', 0, 0.42, 0, 0.62, 0.36, 0.56));
		// things to hold; the hand is at 0
		const it = (n, f) => part('i_' + n, f, 120);
		it('spear', (b) => b.put('cyl', '#9a6b3f', 0, 0.2, 0, 0.06, 1.3, 0.06).put('cone', '#dfe5ee', 0, 0.98, 0, 0.18, 0.32, 0.1)); it('mug', (b) => b.put('cyl', '#b9773a', 0, 0.06, 0.06, 0.2, 0.24, 0.2).put('ball', '#fff', 0, 0.2, 0.06, 0.24, 0.14, 0.24)); it('lantern', (b) => b.put('cyl', '#4a3a5e', 0, -0.05, 0.05, 0.03, 0.2, 0.03).put('ball', '#ffd95e', 0, -0.24, 0.05, 0.24, 0.26, 0.24).put('cyl', '#4a3a5e', 0, -0.1, 0.05, 0.2, 0.05, 0.2));
		it('sack', (b) => b.put('ball', '#c8a36a', 0, -0.05, -0.2, 0.55, 0.6, 0.5).put('cone', '#a9854f', 0, 0.28, -0.14, 0.24, 0.2, 0.24, Math.PI)); it('flower', (b) => { b.put('cyl', '#3d9b4f', 0, 0.15, 0.05, 0.04, 0.4, 0.04).put('ball', '#ffd23f', 0, 0.38, 0.05, 0.15); for (let i = 0; i < 5; i++) b.put('ball', '#ff6fa8', cos(i * 1.257) * 0.13, 0.38 + sin(i * 1.257) * 0.13, 0.05, 0.15, 0.15, 0.08); }); it('brick', (b) => b.put('box', '#8b97a8', 0, 0, 0.12, 0.34, 0.22, 0.24));
		// faces
		const tex = picture(512, 512, drawFaces), g = new THREE.SphereGeometry(0.4, 12, 10, PI / 2 - 0.98, 1.96, PI / 2 - 0.86, 1.7).scale(1.01, 0.94, 0.95); this.cell = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 2), 2); g.setAttribute('aCell', this.cell);
		const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
		mat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aCell;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = (uv + aCell) * 0.25;'); };
		const f = (this.face = new THREE.InstancedMesh(g, mat, CAP)); f.frustumCulled = false; f.count = 0; f.renderOrder = 2; this.group.add(f);
		this.cols = PEOPLES.map((p) => ({ skin: new THREE.Color(p.skin), body: new THREE.Color(p.color), dark: new THREE.Color(p.dark) })); this.white = new THREE.Color(1, 1, 1);
	}
	begin() { for (const k in this.parts) this.parts[k].count = 0; this.face.count = 0; }
	part(name, m, c) { const p = this.parts[name]; if (p.count >= p.instanceMatrix.count) return; p.setMatrixAt(p.count, m); p.setColorAt(p.count, c); p.count++; }
	// o: x z h yaw look gear pose face hold t k(0..1) move s
	add(o) {
		const p = pose(o.pose, o.t, o.k, o.move || 0, o.gear), c = this.cols[o.look], s = (o.s ?? 1) * (0.94 + 0.12 * o.k); if (s < 0.02 || this.face.count >= CAP) return;
		stand(B, o.x, o.z, (o.h || 0) + p.y * s, o.yaw || 0, s); if (p.spin) { B.multiply(T.makeTranslation(0, 0.6, 0)).multiply(X.makeRotationX(p.spin)).multiply(T.makeTranslation(0, -0.6, 0)); }
		if (p.roll) B.multiply(X.makeRotationZ(p.roll)); if (p.tilt) B.multiply(X.makeRotationX(p.tilt));
		const wide = 1 / Math.sqrt(p.sq); B.multiply(X.makeScale(wide, p.sq, wide));
		this.part('body', B, c.body); if (o.gear >= 0) this.part(['apron', 'plate', 'vest', 'cloak'][o.gear], B, this.white);
		H.copy(B).multiply(X.makeTranslation(0, 1.0, 0.02)); if (p.nod) H.multiply(X.makeRotationX(p.nod)); if (p.hr) H.multiply(X.makeRotationZ(p.hr));
		this.part('head', H, c.skin); this.part('top' + o.look, H, o.look === 1 ? this.white : c.body); if (o.gear >= 0) this.part('hat' + o.gear, H, this.white);
		const f = this.face, i = f.count++; f.setMatrixAt(i, H); let q = FACES.indexOf(o.face || 'flat'); if (q < 0) q = 0; this.cell.setXY(i, q % 4, 3 - Math.floor(q / 4));
		for (const sd of [-1, 1]) {
			A.copy(B).multiply(X.makeTranslation(sd * 0.29, 0.62, 0)).multiply(X.makeRotationZ(sd * p.out * (abs(p.al) > 1.8 ? -1 : 1) * (abs(p.al) > 1.8 ? -1 : 1))).multiply(X.makeRotationX(-(sd < 0 ? p.al : p.ar))); this.part('arm', A, c.skin);
			if (sd > 0 && o.hold) { A.multiply(X.makeTranslation(0, -0.3, 0)).multiply(X.makeRotationX(o.hold === 'spear' ? (p.ar > 1.8 ? p.ar * 0.55 : p.ar) : p.ar)); this.part('i_' + o.hold, A, this.white); }
			A.copy(B).multiply(X.makeTranslation(sd * 0.15, 0.08 + Math.max(0, sd * p.leg) * 0.12, sd * p.leg * 0.24)); this.part('foot', A, c.dark);
		}
	}
	end() { for (const k in this.parts) { const p = this.parts[k]; p.visible = p.count > 0; p.instanceMatrix.needsUpdate = true; p.instanceColor.needsUpdate = true; } this.face.instanceMatrix.needsUpdate = true; this.cell.needsUpdate = true; this.face.visible = this.face.count > 0; }
}
const B = new THREE.Matrix4(), H = new THREE.Matrix4(), A = new THREE.Matrix4(), X = new THREE.Matrix4(), T = new THREE.Matrix4();
export const seedOf = (a, b) => h01(a, b, 3); export { clamp };
