// The place: a reef, an edge, a wall going down, and the bottom. Always the same, so you can learn it.
// Rock is everything under reef(x,z) that lies behind wall(x,y), and everything under bottom(x,z).
import { clamp } from './math.js';
import { BOAT } from '../data/numbers.js';

const hash = (x, y) => { let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y) { // -1..1, smooth
	const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
	const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
	return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
export const LIMIT = { x: 58, near: 38, far: -50, floor: -73 }; // where the current turns you back
export const reef = (x, z) => -8.7 + 1.1 * noise(x / 9, z / 9) + 0.5 * noise(x / 3.1, z / 3.1) + Math.max(0, noise(x / 6 + 50, z / 6) - 0.3) * 4.5 + Math.max(0, z - 14) * 0.15;
export const wall = (x, y) => -16.5 - 4 * noise(x / 21, 7.3) + (y + 9) * 0.1 - 2.6 * noise(x / 8, y / 6.5) - 0.8 * noise(x / 2.6, y / 2.6);
export const bottom = (x, z) => -72.5 + 1.6 * noise(x / 11, z / 11) + 0.5 * noise(x / 3, z / 3);
export const edge = (x) => wall(x, -8); // where the floor stops

// Moves p out of the rock so that it keeps r of room, and back inside the limits. True if it touched something.
export function clear(p, r) {
	let hit = false; p.x = clamp(p.x, -LIMIT.x, LIMIT.x);
	if (p.y > -70 + r && (p.z < -24 + (p.y + 9) * 0.1 - r || (p.y > -3.4 + r && p.z < 14))) return false; // open water, without asking the noise
	for (let i = 0; i < 4 && p.y < 0.5; i++) { // once is nearly always enough; corners need another look
		let moved = false; const top = p.y < -12 - r ? 0 : reef(p.x, p.z) + r;
		if (p.y < top) { const w = wall(p.x, p.y) - r; if (p.z > w) { hit = moved = true; if (top - p.y < p.z - w || p.y > -7) p.y = top; else p.z = w; } }
		const b = bottom(p.x, p.z) + r; if (p.y < b) { p.y = b; hit = moved = true; } if (!moved) break;
	}
	return hit;
}
export const inRock = (p) => (p.y < reef(p.x, p.z) - 0.02 && p.z > wall(p.x, p.y) + 0.02) || p.y < bottom(p.x, p.z) - 0.02;
// room to the nearest rock, roughly
export const room = (p) => { const up = p.y - reef(p.x, p.z), out = wall(p.x, p.y) - p.z; return Math.min(Math.max(up, out), p.y - bottom(p.x, p.z)); };
export const overReef = (p) => p.z > wall(p.x, Math.min(p.y, -8));

// Boat coordinates to the world and back.
export const toWorld = (b, lx, lz) => { const c = Math.cos(b.h), s = Math.sin(b.h); return { x: b.x + lx * c + lz * s, z: b.z - lx * s + lz * c }; };
export const toBoat = (b, x, z) => { const c = Math.cos(b.h), s = Math.sin(b.h), dx = x - b.x, dz = z - b.z; return { x: dx * c - dz * s, z: dx * s + dz * c }; };
export const ladderAt = (b) => { const p = toWorld(b, BOAT.ladder.x, BOAT.ladder.z); return { x: p.x, y: -0.7, z: p.z }; };
// Nobody swims through the hull: under it you are pushed down, beside it outwards.
export function hull(b, p, r = 0.35) {
	if (p.y < -BOAT.draft - r) return false; const l = toBoat(b, p.x, p.z), ox = BOAT.hullW + r - Math.abs(l.x), oz = BOAT.hullL + r - Math.abs(l.z); if (ox <= 0 || oz <= 0) return false;
	const down = p.y + BOAT.draft + r; if (down < ox && down < oz) { p.y = -BOAT.draft - r; return true; }
	if (ox < oz) l.x = Math.sign(l.x || 1) * (BOAT.hullW + r); else l.z = Math.sign(l.z || 1) * (BOAT.hullL + r); const w = toWorld(b, l.x, l.z); p.x = w.x; p.z = w.z; return true;
}
// How far you can see without a torch, by depth and by how late it is (0 = dusk, 1 = dark).
export const daylight = (y, late) => Math.exp(Math.min(0, y) / 17) * (1 - 0.72 * late);
export const sight = (y, late) => 2.4 + 19 * daylight(y, late);
