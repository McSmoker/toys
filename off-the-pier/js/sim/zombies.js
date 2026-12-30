// The crowd. A walking zombie is a circle on the flow field; it is a Rapier body only while thrown, launched or killed.
import { DT, G, ZOMBIE as Z, TPS } from '../data/numbers.js';
import { ROOM } from '../data/room.js';
import { ground, collide } from './geo.js';
import { slick } from './move.js';
import { hyp, clamp, V, yawOf } from './math.js';

export const RUN = 0, ATK = 1, DOWN = 2, CLIMB = 3, STUM = 4, HELD = 5, LOOSE = 6, DEAD = 7;
export const standing = (z) => z.st === RUN || z.st === ATK || z.st === CLIMB || z.st === STUM;
export const alive = (z) => z.hp > 0;

export function spawn(g, x, z) {
	const q = { id: g.nextId(), x, y: 0, z, vx: 0, vy: 0, vz: 0, yaw: 0, st: RUN, t: 0, hp: Z.hp, hat: true, wet: 0, speed: Z.speed + (g.rnd() - 0.5) * 2 * Z.vary + Math.min(Z.quickest, (g.wave || 0) * Z.quicker), body: null, on: true, spin: 0, wob: g.rnd() * 9, rest: 0, nx: 0, nz: 0, by: 0 };
	g.zombies.set(q.id, q); return q;
}

// Knocked off its feet. Real bodies are kept for the best ones: cheap ones slide and tumble just as far.
export function knock(g, z, vx, vy, vz, { dmg = 0, by = 0, force = false, limp = 0 } = {}) {
	if (z.st === HELD || z.st === DEAD) return;
	const was = standing(z); if (dmg) hurt(g, z, dmg, by);
	if (z.st === LOOSE) { const v = z.body.linvel(); z.body.setLinvel(V(v.x * 0.4 + vx, Math.max(v.y, vy), v.z * 0.4 + vz), true); z.by = by; z.since = g.tick; return; }
	if (force || g.loose < Z.soft) return loosen(g, z, vx, vy, vz, by);
	z.st = DOWN; z.t = limp || 45 + ((g.rnd() * 40) | 0); z.vx = vx; z.vz = vz; z.vy = Math.max(z.vy, vy); z.on = false; if (!alive(z)) { z.st = DEAD; z.t = 150; } if (was) g.say('fall', { x: z.x, y: z.y, z: z.z, id: z.id });
}
export function loosen(g, z, vx, vy, vz, by = 0) {
	while (g.loose >= Z.loose) { let old = null; for (const o of g.zombies.values()) if (o.st === LOOSE && (!old || o.since < old.since)) old = o; if (!old) break; settle(g, old); }
	const R = g.R, lying = z.st === DOWN || z.st === DEAD, y = z.y + (lying ? 0.4 : 0.92), h = z.yaw / 2, s = Math.SQRT1_2, q = lying ? { w: Math.cos(h) * s, x: -Math.cos(h) * s, y: Math.sin(h) * s, z: Math.sin(h) * s } : { w: Math.cos(h), x: 0, y: Math.sin(h), z: 0 };
	z.body = g.w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(z.x, y, z.z).setRotation(q).setLinvel(vx, vy, vz).setAngularDamping(1.1).setLinearDamping(0.1).setCcdEnabled(true));
	const k = hyp(vx, vz), a = 3 + g.rnd() * 5; if (k > 0.5) z.body.setAngvel(V((vz / k) * a, (g.rnd() - 0.5) * 6, (-vx / k) * a), true);
	z.col = g.w.createCollider(R.ColliderDesc.capsule(0.5, 0.3).setMass(60).setFriction(0.7).setRestitution(0.25), z.body);
	z.st = LOOSE; z.since = z.born = g.tick; z.rest = 0; z.by = by; z.pv = { x: vx, y: vy, z: vz }; g.loose++;
}
export function settle(g, z) { // back to cheap, lying where it is
	const p = z.body.translation(), v = z.body.linvel(), r = z.body.rotation(); g.w.removeRigidBody(z.body); z.body = z.col = null; g.loose--;
	const fx = 2 * (r.x * r.y - r.w * r.z), fz = 2 * (r.y * r.z + r.w * r.x); z.yaw = hyp(fx, fz) > 0.4 ? Math.atan2(-fx, -fz) : yawOf(r); // lies with its head where it was
	z.x = p.x; z.y = Math.max(p.y - 0.35, p.z < ROOM.z ? 0 : -9); z.z = p.z; z.vx = v.x; z.vy = v.y; z.vz = v.z; z.on = false; z.st = alive(z) ? DOWN : DEAD; z.t = alive(z) ? 35 + ((g.rnd() * 40) | 0) : 100;
}
export function remove(g, z) { if (z.body) { g.w.removeRigidBody(z.body); g.loose--; z.body = null; } for (const p of g.players) if (p && p.hold === z) p.hold = null; g.zombies.delete(z.id); }

export function hurt(g, z, dmg, by = 0) {
	if (!alive(z)) return false; z.hp -= dmg; if (alive(z)) return false;
	z.hp = 0; g.kills++; const w = g.players[by - 1]; if (w) w.kills++; g.say('dead', { x: z.x, y: z.y, z: z.z, id: z.id }); return true;
}

export function step(g) {
	const all = [...g.zombies.values()], crowd = [], bodies = [];
	const goals = g.targets(); if (goals.length && g.tick % 15 === 0) g.flow.build(goals);
	for (const z of all) { if (z.wet > 0) z.wet--; if (z.st === LOOSE) { looseStep(g, z); continue; } if (z.st === HELD) continue; (standing(z) ? crowd : bodies).push(z); }
	// a grid of who is where, for elbows and for tripping
	const grid = new Map(), key = (x, z) => ((x + 40) | 0) * 128 + ((z + 40) | 0); for (const z of crowd) { const k = key(z.x, z.z), a = grid.get(k); if (a) a.push(z); else grid.set(k, [z]); }
	for (const z of crowd) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = grid.get(key(z.x + i, z.z + j)); if (a) for (const o of a) { if (o.id <= z.id || Math.abs(o.y - z.y) > 1.2) continue; const dx = z.x - o.x, dz = z.z - o.z, d = hyp(dx, dz) || 0.01, r = Z.r * 2 + 0.06; if (d < r) { const k = ((r - d) / d) * 0.25; z.x += dx * k; z.z += dz * k; o.x -= dx * k; o.z -= dz * k; } } }
	for (const z of crowd) {
		let near = null, nd = 1e9; for (const p of goals) { const d = hyp(p.x - z.x, p.z - z.z) + Math.abs(p.y - z.y) * 1.5; if (d < nd) { nd = d; near = p; } }
		const wet = z.on && slick(g.puddles, z.x, z.y, z.z), v = hyp(z.vx, z.vz); if (wet) z.wet = 300;
		if (z.st === STUM && --z.t <= 0) z.st = RUN;
		if (z.st !== CLIMB && z.on && v > 2.2) {
			if (wet && g.rnd() < Z.slip) { slip(g, z, 'slip'); continue; }
			let trip = false; for (const o of bodies) if (Math.abs(o.x - z.x) < 0.6 && Math.abs(o.z - z.z) < 0.6 && Math.abs(o.y - z.y) < 0.6) { trip = true; break; } if (trip && g.rnd() < Z.trip) { slip(g, z, 'trip'); continue; }
		}
		if (z.st === ATK) { z.t++; if (z.t === Z.wind && near) { const p = near, d = hyp(p.x - z.x, p.z - z.z); if (d < Z.reach + 0.35 && Math.abs(p.y - z.y) < 1.4) g.bite(z, p); } if (z.t > Z.wind + Z.rest) z.st = RUN; }
		let wx = 0, wz = 0; if (near) {
			const dx = near.x - z.x, dz = near.z - z.z, d = hyp(dx, dz) || 1, level = Math.abs(near.y - z.y) < 0.7;
			if (d < Z.reach && Math.abs(near.y - z.y) < 1.3) { if (z.st === RUN && z.on) { z.st = ATK; z.t = 0; } z.yaw = Math.atan2(-dx, -dz); if (d > 0.75 && z.st === ATK) { wx = dx / d; wz = dz / d; } } else { const f = d < 2.2 && level ? null : g.flow.at(z.x, z.z); if (f) { wx = f[0]; wz = f[1]; } else { wx = dx / d; wz = dz / d; } const a = Math.sin(g.tick * 0.05 + z.wob) * 0.35, c = Math.cos(a), s = Math.sin(a); [wx, wz] = [wx * c - wz * s, wx * s + wz * c]; }
		}
		const top = z.speed * (z.st === STUM ? 0.15 : z.st === ATK ? (z.t < Z.wind ? Z.lunge : 0.2) : 1), ax = wx * top - z.vx, az = wz * top - z.vz, al = hyp(ax, az), acc = (!z.on ? 6 : wet ? 6 : Z.accel) * DT, k = al > acc ? acc / al : 1; z.vx += ax * k; z.vz += az * k; if (wx || wz) { const want = Math.atan2(-wx, -wz); z.yaw += Math.atan2(Math.sin(want - z.yaw), Math.cos(want - z.yaw)) * 0.18; }
		body(g, z, true, wx, wz);
	}
	for (const z of bodies) { // lying, sliding, tumbling
		const wet = z.on && slick(g.puddles, z.x, z.y, z.z), v = hyp(z.vx, z.vz); if (wet) z.wet = 300; if (z.on && v > 0) { const k = Math.max(0, v - (wet ? 1.5 : 11) * DT) / v; z.vx *= k; z.vz *= k; } body(g, z, false, 0, 0); if (!g.zombies.has(z.id)) continue;
		if (z.on && --z.t <= 0) { if (z.st === DEAD) remove(g, z); else { z.st = RUN; z.vx = z.vz = 0; g.say('up', { x: z.x, y: z.y, z: z.z, id: z.id }); } } else if (!z.on && ++z.rest > 600) z.on = true;
	}
}
function slip(g, z, k) { const b = k === 'slip' ? 1.35 : 1; z.st = DOWN; z.t = 50 + ((g.rnd() * 50) | 0); z.vx *= b; z.vz *= b; z.vy = 2.2; z.on = false; g.say(k, { x: z.x, y: z.y, z: z.z, id: z.id }); }

function body(g, z, up, wx, wz) {
	const was = z.y; if (z.st === CLIMB) z.vy = Z.climb; else z.vy -= G * DT;
	z.x += z.vx * DT; z.z += z.vz * DT; z.y += z.vy * DT;
	for (const t of g.props) { if (t.held) continue; const dx = z.x - t.x, dz = z.z - t.z, r = Z.r + t.r, d = hyp(dx, dz); if (d < r && d > 1e-4 && Math.abs(z.y + 0.5 - t.y) < 0.9) { z.x += (dx / d) * (r - d); z.z += (dz / d) * (r - d); if (up && t.m < 30) t.body.applyImpulse(V(-dx * 1.2, 0, -dz * 1.2), true); } }
	const top = collide(z, up ? Z.r : 0.4, up ? Z.h : 0.6, 0.4), into = wx * z.nx + wz * z.nz;
	if (up && top > z.y && top - z.y <= Z.high && (z.st === CLIMB || (z.st === RUN && into < -0.3))) z.st = CLIMB; else if (z.st === CLIMB) { z.st = RUN; z.vy = top > -90 ? 0 : 1.5; z.vx = wx * 2.5; z.vz = wz * 2.5; }
	if (!up) { const d = z.vx * z.nx + z.vz * z.nz; if (d < 0) { z.vx -= z.nx * d * 1.4; z.vz -= z.nz * d * 1.4; } }
	const y = ground(z.x, z.z, Math.max(z.y, was), 0.2, 0.4); if (z.st !== CLIMB && z.y <= y) { if (z.vy < -11 && up) { z.y = y; z.vy = 0; z.st = DOWN; z.t = 60; } z.y = y; z.vy = 0; z.on = true; } else z.on = false;
	if (z.y < ROOM.water - 0.4) drown(g, z);
}
function drown(g, z) { hurt(g, z, 999, z.by); g.say('splash', { x: z.x, y: ROOM.water, z: z.z }); remove(g, z); }

function looseStep(g, z) {
	const b = z.body, p = b.translation(), v = b.linvel(), o = z.pv; z.x = p.x; z.y = p.y - 0.4; z.z = p.z; z.vx = v.x; z.vy = v.y; z.vz = v.z;
	if (!Number.isFinite(p.x + p.y + p.z)) { remove(g, z); return; }
	if (p.y < ROOM.water - 0.2) return drown(g, z);
	const dv = hyp(v.x - o.x, v.y - o.y + G * DT, v.z - o.z); z.pv = { x: v.x, y: v.y, z: v.z };
	if (dv > Z.hard && g.tick > z.born + 1) { g.say('bonk', { x: p.x, y: p.y, z: p.z, v: +dv.toFixed(1) }); hurt(g, z, (dv - Z.hard) * Z.bonk, z.by); }
	z.col.setFriction(slick(g.puddles, p.x, p.y - 0.35, p.z) ? 0.02 : 0.7);
	const s = hyp(v.x, v.y, v.z); if (s > 4) g.bowl(z, p, v, s, z); z.rest = s < 0.9 ? z.rest + 1 : 0;
	if (z.rest > 14 || g.tick - z.born > 6 * TPS || Math.abs(p.x) > ROOM.x + 1 || p.z < -ROOM.z - 1 || p.z > ROOM.sea + 1 || p.y > 40) { settle(g, z); z.x = clamp(z.x, -ROOM.x + 0.5, ROOM.x - 0.5); z.z = clamp(z.z, -ROOM.z + 0.5, ROOM.sea - 0.5); }
}
