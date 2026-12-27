// The place: a reef, two terraces, an edge, a wall going down, and the bottom. Always the same, so you can learn it.
// Rock is everything under reef(x,z) that lies behind wall(x,y), and everything under bottom(x,z).
import { clamp } from './math.js';
import { BOAT } from '../data/numbers.js';

const hash = (x, y) => { let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y) { // -1..1, smooth
	const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
	const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
	return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
export const EDGE = -100; // about where the wall begins, going out
export const LIMIT = { x: 92, near: 38, far: EDGE - 36.5, floor: -73 }; // where the current turns you back
export const LIP = 38; // about how deep the slope ends and the wall begins
// The way down, [z, metres below the reef]: long and easy, with two wide terraces to look around on. 9 m under the boat, 38 m at the edge.
const WAY = [[-12, 0], [-34, 7.5], [-58, 9.5], [-70, 15.5], [-84, 18.5], [-100, 28], [-104, 30]];
const way = (z) => { if (z >= WAY[0][0]) return 0; for (let i = 1; i < WAY.length; i++) if (z > WAY[i][0]) { const [z0, d0] = WAY[i - 1], [z1, d1] = WAY[i]; return d0 + ((d1 - d0) * (z0 - z)) / (z0 - z1); } return WAY.at(-1)[1]; };
const DOWN = Float64Array.from({ length: 520 }, (_, i) => { const z = -i / 4; return (way(z - 4) + way(z + 4) + 2 * way(z)) / 4; }); // rounded off, and looked up: this is asked all the time
const down = (z) => { if (z >= 0) return 0; const i = Math.min(518, -z * 4), k = i | 0; return DOWN[k] + (DOWN[k + 1] - DOWN[k]) * (i - k); };
// Rock towers: [x, z, radius, height]. A gully winds from the reef to the edge; gullyAt(z) is its middle.
export const TOWERS = [[-44, -42, 6, 8], [-60, -56, 7, 12], [-38, -64, 5, 10], [-74, -44, 8, 7], [-64, -80, 8, 14], [-46, -86, 5, 9], [44, -80, 7, 11], [68, -76, 9, 13], [26, -34, 6, 5], [78, -40, 7, 6]];
const tower = (x, z) => { let h = 0; for (const [a, b, r, t] of TOWERS) { const q = ((x - a) ** 2 + (z - b) ** 2) / (r * r); if (q < 3) h = Math.max(h, t * Math.exp(-q * q) * (1 + 0.12 * noise(x / 2.3, z / 2.3))); } return h; };
export const gullyAt = (z) => 6 + 14 * Math.sin((z + 18) / 17);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const gully = (x, z) => (z > -20 ? 0 : (6.5 * smooth(-20, -48, z) - 2.5 * smooth(-86, -100, z)) * (1 - smooth(4, 12.5, Math.abs(x - gullyAt(z)))));
export const reef = (x, z) => {
	const wob = 5 * noise(x / 24, 3.3) * smooth(-14, -30, z) * (1 - smooth(-84, -100, z)), rough = noise(x / 6 + 50, z / 6), d = down(z + wob), k = Math.min(1, d / 5);
	return -8.7 - d + 1.1 * noise(x / 9, z / 9) + 0.5 * noise(x / 3.1, z / 3.1) + Math.max(0, rough - 0.3) * (4 + k) + Math.max(0, z - 14) * 0.15 + tower(x, z) - gully(x, z);
};
export const wall = (x, y) => EDGE - 3.4 * noise(x / 21, 7.3) + Math.min(0, y + LIP) * 0.1 - 2.2 * noise(x / 8, y / 6.5) - 0.8 * noise(x / 2.6, y / 2.6);
export const bottom = (x, z) => -72.5 + 1.6 * noise(x / 11, z / 11) + 0.5 * noise(x / 3, z / 3);
export const edge = (x) => wall(x, -LIP); // where the floor stops
// Where the rock is at this depth, going out from the boat: a spot on the slope, or the wall.
export function face(x, y) {
	if (y < -LIP - 3) return wall(x, y); let a = -4, b = wall(x, y); if (reef(x, b) > y) return b; for (let i = 0; i < 8; i++) { const m = (a + b) / 2; if (reef(x, m) > y) a = m; else b = m; } return b;
}
// What stands free of the ground, as rows of balls [x, y, z, radius]: four arches to swim through, and an old wreck.
const arch = (x, z, turned, half, high) => { const c = Math.cos(turned), s = Math.sin(turned), foot = (q) => reef(x + q * half * c, z + q * half * s), l = foot(-1), r = foot(1), balls = []; for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI, q = -Math.cos(a); balls.push([x + q * half * c, l + ((r - l) * (q + 1)) / 2 - 0.6 + Math.sin(a) * high, z + q * half * s, 1.25 + 0.9 * Math.abs(q) ** 3 + 0.25 * noise(i * 0.9, x)]); } return balls; };
export const ARCHES = [arch(gullyAt(-42), -42, 0.1, 10, 5), arch(gullyAt(-79), -79, -0.25, 10, 5), arch(-50, -70, 1.1, 7, 7.5), arch(-22, -91, 0.3, 7.5, 7)];
export const WRECK = { x: -21, z: -52, h: 0.9, l: 7, y: reef(-21, -52) + 0.7 };
const SOLIDS = [...ARCHES, Array.from({ length: 9 }, (_, i) => { const q = (i / 4 - 1) * (WRECK.l - 1); return [WRECK.x - Math.sin(WRECK.h) * q, WRECK.y, WRECK.z - Math.cos(WRECK.h) * q, 1.75 - 0.6 * Math.abs(i / 4 - 1) ** 2]; })]
	.map((balls) => { const m = balls[balls.length >> 1]; return { balls, x: m[0], z: m[2], r: Math.max(...balls.map((b) => Math.hypot(b[0] - m[0], b[2] - m[2]) + b[3])), top: Math.max(...balls.map((b) => b[1] + b[3])) }; });
function solid(p, r) { // the ball p is deepest in, if any: [ball, how far out its middle is]
	let best = null, in_ = 0; for (const o of SOLIDS) { if (p.y > o.top + r || Math.abs(p.x - o.x) > o.r + r || Math.abs(p.z - o.z) > o.r + r) continue; for (const b of o.balls) { const n = Math.hypot(p.x - b[0], p.y - b[1], p.z - b[2]), k = b[3] + r - n; if (k > in_) { in_ = k; best = [b, n]; } } } return best;
}

// Moves p out of the rock so that it keeps r of room, and back inside the limits. True if it touched something.
export function clear(p, r) {
	p.x = clamp(p.x, -LIMIT.x, LIMIT.x); let hit = ground(p, r);
	for (let i = 0; i < 6; i++) { // out of an arch or the wreck: straight away from it, or if the ground is in the way, sideways
		const q = solid(p, r); if (!q) break; const [b, n] = q; hit = true; let dx = p.x - b[0], dy = p.y - b[1], dz = p.z - b[2], l = n; const flat = i > 0 && dy < b[3] * 0.8; if (flat) { dy = 0; l = Math.hypot(dx, dz); } if (l < 0.01) { dx = l = 1; } const k = (b[3] + r + 0.001) / l; p.x = b[0] + dx * k; if (!flat) p.y = b[1] + dy * k; p.z = b[2] + dz * k; ground(p, r);
	}
	return hit;
}
function ground(p, r) {
	if (p.y > -70 + r && (p.z < EDGE - 7.5 + Math.min(0, p.y + LIP) * 0.1 - r || p.y > -8.7 - down(p.z + 5) + 6.5 + r + Math.max(0, p.z - 14) * 0.15 + tower(p.x, p.z))) return false; // open water, without asking the noise
	let hit = false; for (let i = 0; i < 4 && p.y < 0.5; i++) { // once is nearly always enough; corners need another look
		let moved = false; const top = p.y < -56 - r ? 0 : reef(p.x, p.z) + r;
		if (p.y < top) { const w = wall(p.x, p.y) - r; if (p.z > w) { hit = moved = true; if (top - p.y < p.z - w || p.y > -20) p.y = top; else p.z = w; } }
		const b = bottom(p.x, p.z) + r; if (p.y < b) { p.y = b; hit = moved = true; } if (!moved) break;
	}
	return hit;
}
export const inRock = (p) => (p.y < reef(p.x, p.z) - 0.02 && p.z > wall(p.x, p.y) + 0.02) || p.y < bottom(p.x, p.z) - 0.02 || !!solid(p, -0.02);
// room to the nearest rock, roughly
export const room = (p) => { const up = p.y - reef(p.x, p.z), out = wall(p.x, p.y) - p.z, q = solid(p, 2), n = Math.min(Math.max(up, out), p.y - bottom(p.x, p.z)); return q ? Math.min(n, q[1] - q[0][3]) : n; };
export const overReef = (p) => p.z > wall(p.x, Math.min(p.y, -LIP)); // above the reef or the slope, not past the edge
// Where animals gather, and so where the creature goes to eat.
const spot = (x, z, up = 4) => ({ x, y: reef(x, z) + up, z }), off = (x, y) => ({ x, y, z: wall(x, y) - 6 });
export const GROUNDS = [spot(gullyAt(-34), -34), spot(gullyAt(-62), -62), spot(gullyAt(-88), -88), spot(54, -48, 6), spot(-52, -52, 6), spot(-28, -74), spot(30, -72), spot(-74, -90), spot(74, -92), off(-45, -48), off(0, -52), off(45, -48)];

// Boat coordinates to the world and back.
export const toWorld = (b, lx, lz) => { const c = Math.cos(b.h), s = Math.sin(b.h); return { x: b.x + lx * c + lz * s, z: b.z - lx * s + lz * c }; };
export const toBoat = (b, x, z) => { const c = Math.cos(b.h), s = Math.sin(b.h), dx = x - b.x, dz = z - b.z; return { x: dx * c - dz * s, z: dx * s + dz * c }; };
export const outletAt = (b) => { const p = toWorld(b, BOAT.outlet.x, BOAT.outlet.z); return { x: p.x, y: BOAT.outlet.y, z: p.z }; };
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
