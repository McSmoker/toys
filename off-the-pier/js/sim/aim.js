// What a shot hits and what a hand can reach. Runs on the shooter's own screen, with what that screen shows; the host only checks it.
import { ray } from './geo.js';
import { look } from './math.js';
function ball(o, d, x, y, z, r) { const a = x - o.x, b = y - o.y, c = z - o.z, t = a * d.x + b * d.y + c * d.z; if (t < 0) return 1e9; const q = a * a + b * b + c * c - t * t; return q > r * r ? 1e9 : t - Math.sqrt(r * r - q); }
function tube(o, d, x, z, y0, y1, r) { const ox = o.x - x, oz = o.z - z, a = d.x * d.x + d.z * d.z, b = ox * d.x + oz * d.z, c = ox * ox + oz * oz - r * r; if (a < 1e-9) return 1e9; const D = b * b - a * c; if (D < 0) return 1e9; const t = (-b - Math.sqrt(D)) / a, y = o.y + d.y * t; return t < 0 || y < y0 || y > y1 ? 1e9 : t; }
export const PART = { body: 0, head: 1, legs: 2 };
// targets: { id, x, y, z (feet), lying, s (size) }
export function trace(o, d, range, targets) {
	const wall = ray(o, d, range); let n = wall, id = 0, part = 0;
	for (const t of targets) { const s = t.s || 1; if (Math.hypot(t.x - o.x, t.z - o.z) > range + 1) continue; const put = (v, q) => { if (v < n) { n = v; id = t.id; part = q; } };
		if (t.lying) put(ball(o, d, t.x, t.y + 0.4, t.z, 0.6), 0); else { put(ball(o, d, t.x, t.y + 1.6 * s, t.z, 0.27 * s), 1); put(tube(o, d, t.x, t.z, t.y + 0.75 * s, t.y + 1.42 * s, 0.38 * s), 0); put(tube(o, d, t.x, t.z, t.y, t.y + 0.75 * s, 0.32 * s), 2); } }
	return { n, id, part };
}
export function pellets(gun, yaw, pitch, rnd) { const a = []; for (let i = 0; i < gun.pellets; i++) { const r = Math.sqrt((i + rnd()) / gun.pellets) * gun.spread, t = i * 2.4 + rnd(); a.push(look(yaw + Math.cos(t) * r, pitch + Math.sin(t) * r)); } return a; }
export function shoot(gun, o, yaw, pitch, targets, rnd) { // -> { hits: [[id, part, pellets]], ends: [distance], dirs }
	const m = new Map(), ends = [], dirs = pellets(gun, yaw, pitch, rnd); for (const d of dirs) { const t = trace(o, d, gun.range, targets); ends.push([t.n, t.id]); if (t.id) { const k = t.id * 4 + t.part; m.set(k, (m.get(k) || 0) + 1); } }
	return { hits: [...m].map(([k, n]) => [k >> 2, k & 3, n]), ends, dirs };
}
// The nearest thing to the middle of the view, forgiving. targets: { id, x, y, z (middle) }
export function reach(o, dir, targets, max, wide = 0.8) { let best = null, q = wide; for (const t of targets) { const x = t.x - o.x, y = t.y - o.y, z = t.z - o.z, l = Math.hypot(x, y, z); if (l > max || l < 0.05) continue; const c = (x * dir.x + y * dir.y + z * dir.z) / l, s = c + (1 - l / max) * 0.12; if (c > wide && s > q) { q = s; best = t; } } return best; }
