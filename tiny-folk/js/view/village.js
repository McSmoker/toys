// A village is built from everything ever invested: long tables, spears and flags, walls, dark tents and lanterns.
import { THREE, Builder, stand, picture, h01, clamp, smooth, spot3 } from './kit.js';
import { PEOPLES, SPOTS, VILLAGE_R } from '../data/looks.js';
import { VALUES } from '../data/values.js';
import { levels } from '../sim/crowd.js';
const M = new THREE.Matrix4();
export const place = (a, u, v) => { const c = Math.cos(a), s = Math.sin(a), r = VILLAGE_R + v; return [c * r + s * u, s * r - c * u]; };
export const facing = (a) => Math.PI / 2 - a; // yaw that looks away from the meadow, at the village's own god
export function iconTex(v) { return (icons[v] ??= picture(256, 256, (c) => { c.fillStyle = v < 0 ? '#e9b93a' : VALUES[v].color; c.fillRect(0, 0, 256, 256); c.font = '150px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; if (v < 0) { c.fillStyle = '#b07a10'; c.font = 'bold 170px system-ui'; } c.fillText(v < 0 ? '?' : VALUES[v].icon, 128, 138); })); }
const icons = {};

function house(b, kind, k, col) {
	const w = 1.7 + h01(k, 1) * 0.4, dark = PEOPLES[col].dark, main = PEOPLES[col].color;
	if (kind === 0) { b.put('cyl', '#fff3dc', 0, 0.6, 0, w, 1.2, w).put('dome', '#ff9d3c', 0, 1.15, 0, w * 1.35, 1.7, w * 1.35).put('cyl', '#c96a2a', 0.5, 2, -0.2, 0.3, 0.7, 0.3).put('ball', '#7a4a2a', 0, 0.45, w * 0.47, 0.6, 0.95, 0.12).put('ball', '#ffe27a', 0.55, 0.8, w * 0.42, 0.3, 0.3, 0.1); }
	else if (kind === 1) { b.put('box', '#f0d9c4', 0, 0.65, 0, w, 1.3, w * 0.9).put('pyr', '#d93a3a', 0, 2.1, 0, w * 1.05, 1.7, w).put('box', '#6b3a2a', 0, 0.45, w * 0.46, 0.55, 0.9, 0.12); for (const s of [-1, 1]) b.put('cone', '#dfe5ee', s * w * 0.5, 1.6, w * 0.4, 0.22, 0.7, 0.22); b.put('cyl', '#8d5c34', 0, 3, 0, 0.07, 0.9, 0.07).put('flag', main, 0.03, 3.15, 0, 0.7, 0.6, 0.6); }
	else if (kind === 2) { b.put('box', '#9aa6b5', 0, 0.8, 0, w * 1.05, 1.6, w).put('box', '#7d8794', 0, 1.68, 0, w * 1.2, 0.24, w * 1.15); for (const s of [-1, 0, 1]) b.put('box', '#8a95a4', s * w * 0.45, 1.95, w * 0.45, 0.34, 0.34, 0.24).put('box', '#8a95a4', s * w * 0.45, 1.95, -w * 0.45, 0.34, 0.34, 0.24); b.put('box', '#4c5563', 0, 0.42, w * 0.5, 0.5, 0.85, 0.1).put('box', '#3b4250', 0.55, 1.1, w * 0.5, 0.3, 0.14, 0.1); }
	else if (kind === 3) { b.put('cyl', '#c9b2e2', 0, 0.75, 0, w * 0.9, 1.5, w * 0.9, 0, 0, 0.09).put('cone', '#6a3fae', -0.15, 2.3, 0, w * 1.3, 2, w * 1.3, 0, 0, 0.16).put('cone', '#5b3391', -0.55, 3.25, 0, 0.5, 0.9, 0.5, 0, 0, 0.8).put('ball', '#3a2358', 0, 0.45, w * 0.44, 0.55, 0.95, 0.12, 0, 0, 0.1).put('ball', '#ffd95e', -0.45, 1.15, w * 0.4, 0.3, 0.3, 0.1); }
	else b.put('cyl', '#fff3dc', 0, 0.55, 0, w * 0.95, 1.1, w * 0.95).put('cone', main, 0, 1.65, 0, w * 1.45, 1.3, w * 1.45).put('ball', dark, 0, 0.42, w * 0.45, 0.5, 0.85, 0.12);
}
export function table(b, food = 3, k = 0) { b.put('box', '#b97f4a', 0, 0.52, 0, 2, 0.14, 0.9).put('box', '#fff', 0, 0.6, 0, 1.1, 0.03, 0.94); for (const x of [-0.8, 0.8]) for (const z of [-0.3, 0.3]) b.put('cyl', '#8d5c34', x, 0.25, z, 0.12, 0.5, 0.12); for (let i = 0; i < food; i++) { const x = -0.7 + i * (1.4 / Math.max(1, food - 1)), c = ['#ff7f50', '#ffd23f', '#d94f70', '#8ed25e'][(i + k) % 4]; b.put('cup', '#fff', x, 0.66, 0, 0.4, 0.12, 0.4).put('ball', c, x, 0.78, 0, 0.32, 0.26, 0.32); } return b; }
export function wall(b, len, h, broken = 0) { const n = Math.max(2, Math.round(len / 0.9)); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (len / n); for (let y = 0; y < Math.ceil(h / 0.45); y++) b.put('box', ['#9aa6b5', '#8a95a4', '#a8b3c0'][(i * 2 + y) % 3], x + (y % 2 ? 0.12 : -0.12), 0.22 + y * 0.45, 0, len / n + 0.02, 0.44, 0.7); if (i % 2 === 0) b.put('box', '#a8b3c0', x, h + 0.35, 0, 0.5, 0.36, 0.72); } return b; }

export function buildVillage(a, look, old, pop, friends, foes, angles) {
	const b = new Builder(), at = (u, v, h = 0, yaw = 0, s = 1) => { const [x, z] = place(a, u, v); return b.at(stand(M, x, z, h, facing(a) + yaw, s)); }, [fe, sw, wa, tr] = old, all = fe + sw + wa + tr;
	// the four spots: a stone ring with something that says what it is for
	SPOTS.forEach(([u, v], i) => { at(u, v); b.put('cyl', '#fff1d0', 0, 0.03, 0, 3.5, 0.1, 3.5).put('ring', VALUES[i].color, 0, 0.09, 0, 3.7, 1.4, 3.7); });
	{ const [u, v] = SPOTS[0]; at(u, v - 1.9); b.put('cup', '#5a4a58', 0, 0.55, 0, 1.1, 0.9, 1.1).put('cyl', '#ffb347', 0, 0.98, 0, 0.98, 0.06, 0.98).put('ball', '#ff7f50', 0.2, 1.02, 0.1, 0.3).put('ball', '#8ed25e', -0.2, 1.02, -0.1, 0.24); for (let i = 0; i < 3; i++) b.put('cyl', '#8d5c34', Math.cos(i * 2.1) * 0.4, 0.08, Math.sin(i * 2.1) * 0.4, 0.16, 0.7, 0.16, 1.4, i * 2.1); }
	{ const [u, v] = SPOTS[1]; at(u, v - 1.9); b.put('cyl', '#8d5c34', 0, 0.6, 0, 0.16, 1.2, 0.16).put('ball', '#e8c98a', 0, 1.05, 0, 0.8, 0.9, 0.6).put('box', '#8d5c34', 0, 1.15, 0, 1.6, 0.14, 0.14).put('ball', '#e8c98a', 0, 1.7, 0, 0.55).put('ring', '#d93a3a', 0, 1.05, 0.28, 0.4, 0.5, 0.4, Math.PI / 2); }
	{ const [u, v] = SPOTS[2]; at(u, v - 1.9); for (const [x, y, z] of [[-0.6, 0.22, 0], [0.1, 0.22, 0], [0.8, 0.22, 0.1], [-0.25, 0.66, 0], [0.45, 0.66, 0], [0.1, 1.1, 0]]) b.put('box', ['#9aa6b5', '#8a95a4', '#a8b3c0'][Math.round(Math.abs(x * 10)) % 3], x, y, z, 0.68, 0.42, 0.5); }
	{ const [u, v] = SPOTS[3]; at(u, v - 1.9); b.put('cone', '#6a3fae', 0, 0.95, 0, 1.9, 1.9, 1.6).put('cone', '#2b1a45', 0, 0.55, 0.42, 0.8, 1.1, 0.8).put('ball', '#ffd95e', 0, 2, 0, 0.26); }
	// upgrades: what it is, beside its spot, and a gold star on a pole for each level
	levels(old).forEach((n, v) => {
		if (!n) return; const [u, w] = SPOTS[v]; for (let i = 0; i < n; i++) { at(u - 1.05 + i * 0.7, w - 2.7); b.put('cyl', '#8d5c34', 0, 1.5, 0, 0.09, 3, 0.09); for (const r of [0, Math.PI / 3]) b.put('pyr', '#ffd23f', 0, 3.15, 0, 0.62, 0.55, 0.2, 0, 0, r * 3); }
		at(u + 1.5, w - 2.1, 0, 0.3, 0.8 + n * 0.12);
		if (v === 0) b.put('cup', '#c96a3a', 0, 0.8, 0, 1.7, 1.6, 1.7).put('ring', '#ffd23f', 0, 1.6, 0, 1.75, 1.4, 1.75).put('ball', '#ffb347', 0, 1.6, 0, 1.4, 0.5, 1.4);
		if (v === 1) { b.put('cyl', '#8d5c34', 0, 1, 0, 0.6, 2.6, 0.6, Math.PI / 2).put('cone', '#aab3c2', 0, 1, 1.6, 0.8, 0.8, 0.8, Math.PI / 2); for (const x of [-0.5, 0.5]) for (const z of [-0.8, 0.8]) b.put('cyl', '#5a4a58', x, 0.4, z, 0.8, 0.16, 0.8, 0, 0, Math.PI / 2); }
		if (v === 2) b.put('box', '#8d5c34', 0, 0.12, 0, 1.7, 0.14, 1.7).put('box', '#160c26', 0, 0.2, 0, 1.3, 0.05, 1.3).put('box', '#a9743f', 0, 0.75, -0.75, 1.3, 0.12, 1.3, 1.2);
		if (v === 3) b.put('cyl', '#4a3a5e', 0, 0.7, 0, 0.14, 1.4, 0.14).put('cyl', '#ffffff', 0, 1.5, 0, 0.8, 0.5, 0.8).put('ball', '#ffffff', 0, 1.95, 0, 1.15, 0.75, 1.15).put('ball', '#4a3a5e', -0.2, 1.25, 0.32, 0.42, 0.18, 0.2).put('ball', '#4a3a5e', 0.2, 1.25, 0.32, 0.42, 0.18, 0.2);
	});
	// houses, in the style of what was bought
	const homes = clamp(3 + Math.floor(pop / 4), 3, 9), order = old.map((c, i) => [c, i]).sort((p, q) => q[0] - p[0]);
	const slots = [[-3.6, -4], [0, -4.6], [3.6, -4], [-7.4, -3.4], [7.4, -3.4], [-1.9, -6.6], [2, -6.6], [-5.5, -6], [5.6, -6]];
	for (let i = 0; i < homes; i++) { let kind = 4, x = ((i * 0.618 + 0.3) % 1) * all; if (all) for (const [c, v] of order) { if (x < c) { kind = v; break; } x -= c; } if (all < 6 && i > 1) kind = 4; at(slots[i][0], slots[i][1], 0, (h01(i, look) - 0.5) * 0.5, 0.92); house(b, kind, i, look); }
	// Feast: one long table that keeps getting longer, and strings of flags
	const tabs = Math.min(7, Math.ceil(fe / 4)); for (let i = 0; i < tabs; i++) { at(-8.4 + i * 2.02, 4.9 - (i - 1) * (i - 1) * 0.03 + (i > 2 ? 0 : 0)); table(b, 2 + (i % 3), i); }
	for (let i = 0; i < Math.min(5, Math.floor(fe / 6)); i++) { const u = -7 + i * 3.4; at(u, -1.8); b.put('cyl', '#b97f4a', -1.6, 1.5, 0, 0.12, 3, 0.12); for (let k = 0; k < 6; k++) b.put('cone', ['#ff6f9c', '#ffd23f', '#52b9ee', '#8ed25e'][k % 4], -1.35 + k * 0.55, 2.7 - Math.sin((k + 0.5) / 6 * Math.PI) * 0.5, 0, 0.36, 0.42, 0.1, Math.PI); }
	// Swords: tall flags, racks of spears
	for (let i = 0; i < Math.min(8, Math.ceil(sw / 4)); i++) { const u = (i % 2 ? 1 : -1) * (1.2 + Math.floor(i / 2) * 2.5) - 0.6; at(u, -2.2 - (i % 3) * 0.4); const h = 3.2 + (i % 3) * 0.7; b.put('cyl', '#8d5c34', 0, h / 2, 0, 0.13, h, 0.13).put('box', '#d93a3a', 0.5, h - 0.75, 0, 0.95, 1.4, 0.07).put('cone', '#d93a3a', 0.5, h - 1.62, 0, 0.8, 0.45, 0.07, Math.PI).put('ball', PEOPLES[look].color, 0.5, h - 0.7, 0.04, 0.5, 0.5, 0.08).put('cone', '#ffd23f', 0, h + 0.18, 0, 0.24, 0.4, 0.24); }
	for (let i = 0; i < Math.min(5, Math.floor(sw / 5)); i++) { at(-4.6 + i * 1.5, 0.2 + (i % 2) * 0.2 - 1.2); for (let k = 0; k < 3; k++) b.put('cyl', '#9a6b3f', (k - 1) * 0.3, 0.75, 0, 0.07, 1.5, 0.07, 0.12, 0, (k - 1) * 0.12).put('cone', '#dfe5ee', (k - 1) * 0.42, 1.62, 0.1, 0.2, 0.36, 0.1); }
	// Walls: they close round the back and the sides, and get higher
	if (wa) { const seg = Math.min(13, 2 + Math.floor(wa / 2)), h = 0.6 + Math.min(2.4, wa * 0.075); for (let i = 0; i < seg; i++) { const k = (i % 2 ? 1 : -1) * Math.ceil(i / 2), t = k * 0.235; if (Math.abs(k) === 0 && seg > 3) { at(0, -8.1); b.put('box', '#8a95a4', -1.2, h * 0.75, 0, 0.8, h * 1.5, 0.9).put('box', '#8a95a4', 1.2, h * 0.75, 0, 0.8, h * 1.5, 0.9).put('box', '#7d8794', 0, h * 1.45, 0, 3, 0.4, 0.9); continue; } at(Math.sin(t) * 10.4, -Math.cos(t) * 8.6 + 0.5, 0, -t); wall(b, 2.35, h); if (Math.abs(k) % 3 === 0 && wa > 12) b.put('cyl', '#9aa6b5', 0, h * 0.8, 0, 1.4, h * 1.6, 1.4).put('cone', '#5b8bd0', 0, h * 1.6 + 0.5, 0, 1.8, 1.1, 1.8); } }
	// Tricks: crooked posts with lanterns, dark tents, holes in the ground
	for (let i = 0; i < Math.min(8, Math.ceil(tr / 3)); i++) { const u = 8.6 - i * 2.2, v = i % 2 ? -1.4 : 4.5; at(u, v, 0, 0.3); b.put('cyl', '#4a3a5e', 0, 1, 0, 0.13, 2, 0.13, 0, 0, 0.12).put('cyl', '#4a3a5e', 0.15, 1.95, 0, 0.09, 0.7, 0.09, 0, 0, 1.4).put('ball', i % 2 ? '#ffd95e' : '#b6ff8a', 0.42, 1.62, 0, 0.42, 0.48, 0.42).put('cyl', '#4a3a5e', 0.42, 1.88, 0, 0.3, 0.07, 0.3); }
	for (let i = 0; i < Math.min(4, Math.floor(tr / 7)); i++) { at(8.8 - i * 1.7, -1.6 - i * 1.4, 0, -0.4); b.put('cone', i % 2 ? '#3d2466' : '#5b3391', 0, 1, 0, 1.8, 2, 1.8).put('cone', '#160c26', 0, 0.55, 0.45, 0.7, 1.1, 0.7).put('ball', '#fff', -0.12, 0.62, 0.78, 0.13).put('ball', '#fff', 0.12, 0.62, 0.78, 0.13); }
	// friends and foes, at the river
	friends.forEach((yes, j) => { if (!yes) return; at(...bank(a, angles[j], 1.7)); b.put('cyl', '#fff', -0.9, 0.9, 0, 0.16, 1.8, 0.16).put('cyl', '#fff', 0.9, 0.9, 0, 0.16, 1.8, 0.16); for (let k = 0; k < 7; k++) { const t = (k / 6) * Math.PI; b.put('ball', k % 2 ? PEOPLES[j].color : PEOPLES[look].color, -Math.cos(t) * 0.9, 1.8 + Math.sin(t) * 0.7, 0, 0.42); } });
	foes.forEach((yes, j) => { if (!yes) return; const [u, v] = bank(a, angles[j], 0), [x, z] = place(a, u, v), tx = Math.cos(angles[j]) * VILLAGE_R - x, tz = Math.sin(angles[j]) * VILLAGE_R - z; b.at(stand(M, x, z, 0, Math.atan2(tx, tz), 1.25)); rude(b, j); });
	return b.mesh();
}
// where the people at the river stand when they look at another village
export function bank(a, b, side = 0) { let d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); const s = Math.abs(d) > 3 ? 0 : d > 0 ? -1 : 1; return [s * 5.2 + (s ? 0 : 3.2) + side * (s || 1), -7.2 + Math.abs(s) * 0.7]; }
function rude(b, j) { // a stone portrait of the neighbour, tongue out
	const g = '#b4b0bf', c = PEOPLES[j].color; b.put('box', '#8f8b9b', 0, 0.2, 0, 1.4, 0.4, 1.2).put('ball', g, 0, 0.85, 0, 1, 1, 0.9).put('ball', c, 0, 1.75, 0, 1.2, 1.1, 1.05); for (const s of [-1, 1]) b.put('ball', '#fff', s * 0.24, 1.9, 0.45, 0.3, 0.34, 0.2).put('ball', '#2b2233', s * 0.14, 1.88, 0.55, 0.12, 0.14, 0.1).put('ball', g, s * 0.72, 1.75, 0.1, 0.3, 0.42, 0.2).put('cyl', g, s * 0.6, 1.2, 0.2, 0.18, 0.9, 0.18, 0, 0, s * 0.8);
	b.put('ball', '#2b2233', 0, 1.5, 0.46, 0.5, 0.2, 0.2).put('ball', '#ff5f7d', 0, 1.32, 0.58, 0.28, 0.5, 0.14); if (j === 0) for (const s of [-1, 1]) b.put('ball', c, s * 0.4, 2.35, 0, 0.24, 0.8, 0.2, 0, 0, -s * 0.5); if (j === 1) b.put('ball', '#5bd06a', 0.15, 2.45, 0, 0.5, 0.18, 0.3, 0, 0, 0.4).put('ball', '#5bd06a', -0.15, 2.45, 0, 0.5, 0.18, 0.3, 0, 0, -0.4); if (j === 2) for (const s of [-1, 1]) b.put('cone', '#fff6df', s * 0.6, 2.2, 0, 0.26, 0.5, 0.26, 0, 0, -s * 0.7); if (j === 3) b.put('ball', c, 0, 2.3, -0.15, 0.22, 0.6, 0.75);
}

// The pole with today's promise
export class Pole {
	constructor(scene, a, look) {
		this.g = new THREE.Group(); scene.add(this.g); const [x, z] = place(a, -10.4, 1.5); stand(M, x, z, 0, facing(a)); M.decompose(this.g.position, this.g.quaternion, this.g.scale);
		const b = new Builder().put('cyl', '#8d5c34', 0, 2.6, 0, 0.2, 5.2, 0.2).put('ball', PEOPLES[look].color, 0, 5.3, 0, 0.5); this.g.add(b.mesh());
		this.cloth = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6, 8, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); this.cloth.geometry.translate(1.3, 0, 0); this.base = this.cloth.geometry.attributes.position.array.slice(); this.g.add(this.cloth); this.v = -1; this.at = 0; this.fall = 0; this.cloth.visible = false; this.a = a;
	}
	set(v, t) { if (v === this.v) return; this.v = v; this.at = t; this.cloth.visible = v >= 0; if (v >= 0) { this.cloth.material.map = iconTex(v); this.cloth.material.needsUpdate = true; } }
	frame(t) { if (this.v < 0) return; const k = smooth((t - this.at) / 0.6), p = this.cloth.geometry.attributes.position; this.cloth.position.y = (1.5 + 2.4 * k) * (1 - this.fall * this.fall) + 0.2 * this.fall; this.cloth.rotation.set(this.fall * 1.3, 0, -this.fall * 1.9); for (let i = 0; i < p.count; i++) { const x = this.base[i * 3]; p.array[i * 3 + 2] = Math.sin(t * 4 - x * 1.8) * 0.14 * x * 0.6; } p.needsUpdate = true; }
}
export { spot3, h01 };
