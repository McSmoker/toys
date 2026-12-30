// The room as plain boxes and one ramp. People and cheap zombies walk on this, on every screen; only loose bodies use Rapier.
import { ROOM, BOXES, RAMP } from '../data/room.js';
import { PLAYER } from '../data/numbers.js';
import { clamp } from './math.js';

export const SLOPE = RAMP.y / (RAMP.x1 - RAMP.x0);
export const onRamp = (x, z, m = 0) => x > RAMP.x0 - m && x < RAMP.x1 && z > RAMP.z0 - m && z < RAMP.z1 + m;
export const rampY = (x) => clamp((x - RAMP.x0) * SLOPE, 0, RAMP.y);

// The highest thing under a circle that feet at this height can stand on.
export function ground(x, z, feet, r = 0.2, step = PLAYER.step) {
	let g = z < ROOM.z + r * 0.5 && feet > -0.6 ? 0 : -99;
	for (const b of BOXES) if (b[4] <= feet + step && b[4] > g && x > b[0] - r && x < b[3] + r && z > b[2] - r && z < b[5] + r) g = b[4];
	if (onRamp(x, z, r * 0.5)) { const y = rampY(x); if (y <= feet + step && y > g) g = y; }
	return g;
}

// Pushes a standing cylinder out of everything. Returns the top of the highest wall it pressed against, or -99.
export function collide(p, r, h, step = PLAYER.step) {
	let top = -99;
	const X = ROOM.x - r;
	p.nx = p.nz = 0;
	if (p.x < -X) { p.x = -X; p.nx = 1; } else if (p.x > X) { p.x = X; p.nx = -1; }
	if (p.z < -ROOM.z + r) { p.z = -ROOM.z + r; p.nz = 1; } else if (p.z > ROOM.sea - r) { p.z = ROOM.sea - r; p.nz = -1; }
	if (p.y < -0.6 && p.z < ROOM.z + r) { p.z = ROOM.z + r; p.nz = 1; }
	for (const b of BOXES) {
		if (p.y + step >= b[4] || p.y + h <= b[1]) continue;
		const cx = clamp(p.x, b[0], b[3]), cz = clamp(p.z, b[2], b[5]);
		let dx = p.x - cx, dz = p.z - cz, d = dx * dx + dz * dz;
		if (d >= r * r) continue;
		if (d > 1e-9) { d = Math.sqrt(d); dx /= d; dz /= d; p.x = cx + dx * r; p.z = cz + dz * r; } else { // the middle is inside: out by the shortest way
			const w = [p.x - b[0], b[3] - p.x, p.z - b[2], b[5] - p.z], k = w.indexOf(Math.min(...w)); dx = [-1, 1, 0, 0][k]; dz = [0, 0, -1, 1][k];
			if (k === 0) p.x = b[0] - r; else if (k === 1) p.x = b[3] + r; else if (k === 2) p.z = b[2] - r; else p.z = b[5] + r;
		}
		p.nx = dx; p.nz = dz; if (b[4] > top) top = b[4];
	}
	if (onRamp(p.x, p.z, r) && rampY(p.x) > p.y + step) { // the ramp's sides are walls
		const a = p.z - (RAMP.z0 - r), b = RAMP.z1 + r - p.z; if (a < b) { p.z -= a; p.nz = -1; } else { p.z += b; p.nz = 1; } p.nx = 0; top = Math.max(top, rampY(p.x));
	}
	return top;
}

export const free = (x, y, z, r, h) => { const p = { x, y, z }; collide(p, r, h, 0.1); return Math.abs(p.x - x) + Math.abs(p.z - z) < 1e-6 && ground(x, z, y + 0.1, r * 0.5, 0) <= y + 0.12; };

// How far a ray gets before it meets the room.
export function ray(o, d, max) {
	let best = max; const plane = (oo, dd, at, ok) => { const t = (at - oo) / dd; if (t > 0 && t < best && ok(t)) best = t; };
	if (d.y < 0) { plane(o.y, d.y, 0, (t) => o.z + d.z * t < ROOM.z); plane(o.y, d.y, ROOM.water, () => true); }
	if (d.x) plane(o.x, d.x, d.x > 0 ? ROOM.x : -ROOM.x, () => true);
	if (d.z) plane(o.z, d.z, d.z > 0 ? ROOM.sea + 30 : -ROOM.z, () => true);
	for (const b of BOXES) {
		let a = 0, z = best;
		for (let k = 0; k < 3; k++) { const oo = k === 0 ? o.x : k === 1 ? o.y : o.z, dd = k === 0 ? d.x : k === 1 ? d.y : d.z; if (Math.abs(dd) < 1e-8) { if (oo < b[k] || oo > b[k + 3]) { a = 1; z = 0; } continue; } let u = (b[k] - oo) / dd, v = (b[k + 3] - oo) / dd; if (u > v) [u, v] = [v, u]; if (u > a) a = u; if (v < z) z = v; }
		if (a <= z && a < best) best = a;
	}
	for (let t = 0.2; t < best; t += 0.2) { const x = o.x + d.x * t; if (onRamp(x, o.z + d.z * t) && o.y + d.y * t < rampY(x)) { best = t; break; } }
	return best;
}
