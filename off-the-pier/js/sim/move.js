// How a person moves: walking, flying, swimming back. The host and the person's own screen run exactly this, so both agree.
// p: { x, y, z (feet), vx, vy, vz, on }; env: { puddles, props, crowd(x, y, z) }
import { DT, G, PLAYER, HOLD, LAND, SWIM } from '../data/numbers.js';
import { ROOM, LADDERS } from '../data/room.js';
import { ground, collide, onRamp, rampY, SLOPE } from './geo.js';

// the ground decides who slips, not the person on it
export function slick(puddles, x, y, z) { for (const q of puddles) { const dx = x - q.x, dz = z - q.z; if (dx * dx + dz * dz < q.r * q.r && Math.abs(y - q.y) < 0.55) return true; } return false; }

export function wish(a) { const s = Math.sin(a.yaw), c = Math.cos(a.yaw), l = Math.max(1, Math.hypot(a.mx, a.mz)); return [(a.mx * c + a.mz * s) / l, (-a.mx * s + a.mz * c) / l]; }

function hitWalls(p, bounce) { // speed into a wall is lost, or comes back a little
	const d = p.vx * p.nx + p.vz * p.nz; if (d < 0) { p.vx -= p.nx * d * (1 + bounce); p.vz -= p.nz * d * (1 + bounce); } return d;
}

export function walk(p, a, speed, env, down = false) {
	const wet = p.on && slick(env.puddles, p.x, p.y, p.z); p.slick = wet;
	let [wx, wz] = down ? [0, 0] : wish(a); const crowd = env.crowd && !down && p.on && env.crowd(p) ? PLAYER.crowd : 1; wx *= speed * crowd; wz *= speed * crowd;
	const dx = wx - p.vx, dz = wz - p.vz, d = Math.hypot(dx, dz), acc = (!p.on ? (Math.hypot(wx, wz) < 0.1 ? 1.5 : PLAYER.air) : wet ? (down ? 1.2 : PLAYER.slick) : down ? 14 : Math.hypot(wx, wz) < 0.1 ? PLAYER.stop : PLAYER.accel) * (p.give > 0 ? 0.25 : 1) * DT, k = d > acc ? acc / d : 1;
	if (p.give > 0) p.give--; // just pushed: your feet give way for a moment, so a push is never swallowed
	p.vx += dx * k; p.vz += dz * k;
	if (wet && onRamp(p.x, p.z)) p.vx -= G * SLOPE * 1.5 * DT; // a wet ramp is a slide
	p.vy -= G * DT; p.x += p.vx * DT; p.z += p.vz * DT; p.y += p.vy * DT;
	if (env.props) for (const t of env.props) { const ex = p.x - t.x, ez = p.z - t.z, r = PLAYER.r + t.r, q = Math.hypot(ex, ez); if (q < r && q > 1e-4 && p.y < t.y + t.h - 0.2 && p.y + PLAYER.h > t.y - t.h) { p.x += (ex / q) * (r - q); p.z += (ez / q) * (r - q); } }
	collide(p, PLAYER.r, down ? 1 : PLAYER.h); hitWalls(p, wet ? 0.4 : 0);
	const g = ground(p.x, p.z, p.y, 0.2, p.on ? PLAYER.step : 0.12); // when walking you stick to a slope going down
	if (p.y <= g || (p.on && p.vy <= 0 && p.y - g < 0.25)) { if (p.vy < 0) p.vy = 0; p.y = g; p.on = true; } else p.on = false;
}
export function jump(p) { if (!p.on) return false; p.vy = PLAYER.jump; p.on = false; return true; }

// Thrown or launched. True when the feet touch something.
export function fly(p, a, env) {
	const [wx, wz] = wish(a), was = Math.hypot(p.vx, p.vz); p.vx += wx * HOLD.steer * DT; p.vz += wz * HOLD.steer * DT;
	const now = Math.hypot(p.vx, p.vz), cap = Math.max(was, Math.min(HOLD.fast, 6)); if (now > cap) { p.vx *= cap / now; p.vz *= cap / now; } // steering turns you, it is not an engine
	p.vy -= G * DT; p.x += p.vx * DT; p.y += p.vy * DT; p.z += p.vz * DT; p.on = false;
	collide(p, PLAYER.r, PLAYER.h); p.wall = hitWalls(p, 0.35) < -5;
	const g = ground(p.x, p.z, p.y + Math.max(0, -p.vy * DT), 0.25, 0.1); if (p.vy > 0 || p.y > g) return false;
	p.y = g; const keep = slick(env.puddles, p.x, p.y, p.z) ? LAND.slide : LAND.keep; p.vx *= keep; p.vz *= keep; p.vy = 0; p.on = true; return true;
}

// Off the pier: bob, swim to a ladder, climb. A fixed path from where you fell in. True when back on the planks.
export const SWIM_ALL = SWIM.bob + SWIM.swim + SWIM.climb;
export function swim(p) { // p.sx, p.sz: where it began; p.age: ticks
	const t = p.age, lx = LADDERS.reduce((a, b) => (Math.abs(b - p.sx) < Math.abs(a - p.sx) ? b : a)), lz = ROOM.z + 0.5; p.vx = p.vy = p.vz = 0; p.on = false;
	if (t < SWIM.bob) { p.x = p.sx; p.z = p.sz; p.y = ROOM.water - 1.3 - Math.sin((t / SWIM.bob) * Math.PI) * 1.1; } else if (t < SWIM.bob + SWIM.swim) { let k = (t - SWIM.bob) / SWIM.swim; k = k * k * (3 - 2 * k); p.x = p.sx + (lx - p.sx) * k; p.z = p.sz + (lz - p.sz) * k; p.y = ROOM.water - 1.3 + Math.sin(t * 0.2) * 0.08; } else { const k = Math.min(1, (t - SWIM.bob - SWIM.swim) / SWIM.climb); p.x = lx; p.y = ROOM.water - 1.3 + (1.35 - ROOM.water) * Math.min(1, k * 1.15); p.z = lz - Math.max(0, (k - 0.85) / 0.15) * 1.3; }
	if (t < SWIM_ALL) return false; p.x = lx; p.y = 0; p.z = ROOM.z - 0.8; p.on = true; return true;
}
export { rampY };
