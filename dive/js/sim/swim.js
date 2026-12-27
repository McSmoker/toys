// How a diver moves. The host runs it for computer players; a person's own browser runs it for them, every frame, and the
// host checks the result. The look is yours at once; the body, and with it your direction, follows a little later.
import { N, BOAT } from '../data/numbers.js';
import { dirOf, turn, clamp, len } from './math.js';
import { clear, hull, outletAt, LIMIT, LIP } from './world.js';

// i: { yaw, pitch, f, s, u, sprint }; tug: pull of a fish on the line { x, y, z } in m/s2 or null
export function swim(d, i, dt, boat, { tug = null, ghost = false, load = 0, time = 0, hose = 0 } = {}) { // hose: how much of it is out at most, 0 = not on one
	const k = 1 - Math.exp(-dt * N.bodyTurn); d.by += turn(d.by, i.yaw) * k; d.bp += (i.pitch - d.bp) * k;
	const D = dirOf(d.by, d.bp), R = { x: Math.cos(d.by), z: -Math.sin(d.by) }; let f = i.f || 0, s = (i.s || 0) * N.side, u = (i.u || 0) * N.rise; if (f < 0) f *= 0.6;
	let ax = D.x * f + R.x * s, ay = D.y * f + u, az = D.z * f + R.z * s; const l = len(ax, ay, az); if (l > 1) { ax /= l; ay /= l; az /= l; }
	const going = Math.min(1, l), sprint = i.sprint && f > 0.3; d.kick = (d.kick + dt * (going ? (sprint ? 8.6 : 5.2) : 1.4)) % (Math.PI * 200);
	// fins push in strokes, not evenly
	const a = N.thrust * (sprint ? N.sprint : 1) * (ghost ? N.ghost.speed : 1) * (1 - load) * (1 + 0.22 * Math.sin(d.kick)); ax *= a; ay *= a; az *= a;
	if (!ghost) { if (d.y > -14) { const m = Math.exp(d.y / 7) * 0.22; ax += Math.sin(time * 0.75 + d.x * 0.05) * m; az += Math.cos(time * 0.6) * m * 0.7; } if (d.y < -LIP) ay -= Math.min(0.16, (-LIP - d.y) * 0.01); } // swell near the surface, and the deep pulls a little
	if (tug) { ax += tug.x; ay += tug.y; az += tug.z; }
	// the current at the edges of the place
	if (d.x > LIMIT.x - 8) ax -= (d.x - LIMIT.x + 8) * 0.5; if (d.x < 8 - LIMIT.x) ax += (8 - LIMIT.x - d.x) * 0.5; if (d.z > LIMIT.near - 6) az -= (d.z - LIMIT.near + 6) * 0.6; if (d.z < LIMIT.far + 8) az += (LIMIT.far + 8 - d.z) * 0.6;
	const e = Math.exp(-N.drag * dt), g = (1 - e) / N.drag; // exact, so it moves the same at any frame rate
	const px = d.x, py = d.y, pz = d.z; d.vx = d.vx * e + ax * g; d.vy = d.vy * e + ay * g; d.vz = d.vz * e + az * g; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
	if (d.y > -0.22) { d.y = -0.22; if (d.vy > 0) d.vy = 0; }
	d.z = clamp(d.z, LIMIT.far, LIMIT.near); if (hose && boat) leash(d, outletAt(boat), hose, dt); const hit = clear(d, N.radius); if (boat) hull(boat, d);
	if (hit && dt > 0) { const m = 0.9; d.vx = d.vx * (1 - m) + clamp((d.x - px) / dt, -5, 5) * m * 0.96; d.vy = d.vy * (1 - m) + clamp((d.y - py) / dt, -2, 2) * m; d.vz = d.vz * (1 - m) + clamp((d.z - pz) / dt, -5, 5) * m * 0.96; }
	return sprint;
}
// The end of the hose: no further out than this. When it gets shorter, you come along.
export function leash(d, o, most, dt) {
	const x = o.x - d.x, y = o.y - d.y, z = o.z - d.z, n = len(x, y, z); if (n <= most) return false; const q = Math.min(n - most, 7 * dt) / n; d.x += x * q; d.y += y * q; d.z += z * q;
	const out = -(d.vx * x + d.vy * y + d.vz * z) / n; if (out > 0) { d.vx += (x / n) * out; d.vy += (y / n) * out; d.vz += (z / n) * out; } return true;
}
export const loadOf = (belt) => Math.min(0.3, belt.reduce((n, k) => n + k.bleed, 0) * N.beltDrag * 2.2); // a full belt slows you

// Walking on deck, in boat coordinates.
export function walk(d, i, dt, boat) {
	const y = i.yaw - boat.h; d.by = i.yaw; d.bp = i.pitch; const f = i.f || 0, s = i.s || 0, l = Math.hypot(f, s) || 1, m = (N.walk * dt * Math.min(1, l)) / l;
	d.lx = clamp(d.lx + (-Math.sin(y) * f + Math.cos(y) * s) * m, -BOAT.w, BOAT.w); d.lz = clamp(d.lz + (-Math.cos(y) * f - Math.sin(y) * s) * m, -BOAT.l, BOAT.l); if (f || s) d.kick += dt * 7;
}
// How a hooked fish pulls: along the line, only when it is tight.
export function tugOf(d, fish, pull, line) {
	const dx = fish.x - d.x, dy = fish.y - d.y, dz = fish.z - d.z, l = len(dx, dy, dz) || 1; if (l < line - 0.5) return null; const k = pull / l; return { x: dx * k, y: dy * k, z: dz * k };
}
// One tick of a spear in the water. True while it flies.
export function flySpear(p, dt) {
	const e = Math.exp(-0.9 * dt); p.vx *= e; p.vy = p.vy * e - 1.2 * dt; p.vz *= e; const m = len(p.vx, p.vy, p.vz) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.gone += m; return p.gone < N.range;
}
