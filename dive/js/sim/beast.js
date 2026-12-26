// The thing in the deep. It smells blood and hears loud noise, swims to where that was, follows the trail, and before it
// may take you it has to pass four signs in order: its call, the small fish gone, silence, its shape. It has no dice for
// whether it comes, no jumps, and no knowledge it could not have smelled, heard or seen.
import { N, DT, TPS } from '../data/numbers.js';
import { FISH } from '../data/fish.js';
import { dist, len, clamp, between, toSegment } from './math.js';
import { clear, room, overReef, wall, edge } from './world.js';

const late = (s) => Math.min(1, s.clock / ((N.horn + N.dark) * TPS)), B = N.beast, H = B.home, GAP = B.length / B.nodes, inWater = (d) => d.mode === 'water';
export function makeBeast() {
	const b = { x: H.x + H.r, y: H.y, z: H.z, vx: 0, vy: 0, vz: -B.slow, mode: 'circle', a: 0, t: 0, long: 0, calm: 0, smell: 0, nose: null, tar: -1, fed: 0, hunts: 0, callAt: 0, called: -9999, seen: [0, 0, 0, 0], noise: null, drop: 0, bite: 0, body: [], held: -1 };
	for (let i = 1; i <= B.nodes; i++) b.body.push({ x: b.x, y: b.y, z: b.z + i * GAP }); return b;
}
// Swims towards p. Around the edge, not through the rock; at most v; never into a ring whose sign has not been given.
function go(s, p, v, free = false) {
	const b = s.beast; let tx = p.x, ty = p.y, tz = p.z; const up = p.z > wall(p.x, Math.min(p.y, -9)) - 1, me = overReef(b);
	if (up && !me && b.y < -9.5) { ty = -5.5; tz = edge(p.x) - 6; } else if (!up && me && p.y < -9) { tx = b.x * 0.7 + p.x * 0.3; ty = -5.5; tz = edge(b.x) - 7; }
	let dx = tx - b.x, dy = ty - b.y, dz = tz - b.z; const l = len(dx, dy, dz) || 1; v = Math.min(v, l * 2.5 + 0.4); dx *= v / l; dy *= v / l; dz *= v / l;
	const q = clamp(B.turn * DT * (v > B.go ? 3 : 1.6), 0, 1); b.vx += (dx - b.vx) * q; b.vy += (dy - b.vy) * q; b.vz += (dz - b.vz) * q;
	if (!free) for (const d of s.divers) { // the rings
		if (!inWater(d)) continue; const min = d.stage >= 4 ? B.lurk : B.rings[d.stage + 1] - 1.2, n = dist(b, d); if (n > min + 4 || n < 0.1) continue;
		const rx = (b.x - d.x) / n, ry = (b.y - d.y) / n, rz = (b.z - d.z) / n, out = b.vx * rx + b.vy * ry + b.vz * rz, want = n < min ? Math.min(B.go, (min - n) * 0.9) : -(n - min) * 1.1;
		if (out < want) { b.vx += rx * (want - out); b.vy += ry * (want - out); b.vz += rz * (want - out); if (n < min + 1.5) { b.vx -= rz * 0.35; b.vz += rx * 0.35; } }
	}
	const m = len(b.vx, b.vy, b.vz), top = Math.max(v, B.go); if (m > top) { b.vx *= top / m; b.vy *= top / m; b.vz *= top / m; }
	move(b, B.charge * DT);
}
function move(b, most) {
	const o = { x: b.x, y: b.y, z: b.z }; b.x += b.vx * DT; b.y += b.vy * DT; b.z += b.vz * DT; if (b.y > -2) b.y = -2; clear(b, b.y > -14 ? 1.1 : 1.7);
	const n = dist(o, b); if (n > most) { const k = most / n; b.x = o.x + (b.x - o.x) * k; b.y = o.y + (b.y - o.y) * k; b.z = o.z + (b.z - o.z) * k; }
	let p = b; for (const q of b.body) { const l = dist(p, q) || 1; if (l > GAP) { const k = GAP / l; q.x = p.x + (q.x - p.x) * k; q.y = p.y + (q.y - p.y) * k; q.z = p.z + (q.z - p.z) * k; } p = q; }
}
export function hearNoise(s, p, m) { const b = s.beast; b.smell += m * B.noise * (b.calm > 0 ? 0.25 : 1); if (!b.noise || m >= b.noise.m * 0.8 || s.tick - b.noise.at > 200) b.noise = { x: p.x, y: Math.min(p.y, -4), z: p.z, m, at: s.tick }; }
export function smellBlood(s, p) { const b = s.beast; b.smell += p.m * clamp(1.12 - dist(b, p) / 115, 0.13, 1) * B.smell * (1 + B.bold * late(s)) * (b.calm > 0 ? 0.2 : 1); }

const bleeds = (d) => d.belt.reduce((n, f) => n + FISH[f.k].bleed, 0);
export const hidden = (d) => !d.torch && len(d.vx, d.vy, d.vz) < 1 && room(d) < 1.7;
function exposure(d) { // how fast it makes you out, per second
	const blood = bleeds(d) + (d.gun === 'hooked' ? 0.6 : 0); if (hidden(d)) return blood ? blood * B.seenHidden : -0.16;
	return (d.torch ? B.seenLit : 0) + blood * B.seenBlood + (len(d.vx, d.vy, d.vz) > 1.3 ? B.seenMove : 0) || -0.08;
}
function spot(s) { let best = -1, top = 0; s.divers.forEach((d, i) => { const n = dist(d, s.beast); if (!inWater(d) || n > B.see + (d.torch ? 8 : 0)) return; const e = exposure(d) + s.beast.seen[i] * 0.1 - n * 0.002; if (e > top) { top = e; best = i; } }); return best; }
const set = (b, mode) => { b.mode = mode; b.t = 0; b.bite = 0; }, sign = (s, d) => s.log.push({ k: 'sign', t: s.tick, who: d.i, n: d.stage });
function call(s) { const b = s.beast; b.called = s.tick; b.callAt = s.tick + between(s, ...B.callEvery) * TPS; s.ev.push({ k: 'call', x: b.x, y: b.y, z: b.z }); s.log.push({ k: 'call', t: s.tick, by: -1 }); for (const d of s.divers) if (inWater(d) && d.stage === 0) { d.stage = 1; d.stageT = 0; sign(s, d); } }
function follow(s) { // the next piece of the trail: the newest blood close to where the nose is
	const b = s.beast; let best = null; for (const p of s.blood) if (p.t > b.nose.t && dist(p, b.nose) < 9 && (!best || p.t > best.t)) best = p; return best;
}
function food(s, r) { let best = null, n = r; for (const f of s.drops) { const q = dist(f, s.beast); if (q < n) { n = q; best = f; } } return best; }
function leave(s, calm) { const b = s.beast; set(b, 'leave'); b.calm = Math.max(b.calm, calm); b.smell = 0; b.nose = null; b.noise = null; b.fed = 0; b.tar = -1; }

function start(s) {
	const b = s.beast; let best = null, top = 0; for (const p of s.blood) { const age = (s.tick - p.t) / TPS; if (age > 20) continue; const v = (p.m * (1.1 - Math.min(1, dist(p, b) / 130))) / (1 + age / 10); if (v > top) { top = v; best = p; } }
	const loud = b.noise && s.tick - b.noise.at < 15 * TPS ? b.noise : null; if (loud && (loud.m > 0.5 || !best)) best = { ...loud, t: s.tick }; if (!best) return; // nothing to go to: it stays
	b.nose = { x: best.x, y: best.y, z: best.z, t: best.t }; b.smell = 0; b.fed = 0; b.hunts++; b.seen = [0, 0, 0, 0]; b.long = 0; set(b, 'hunt'); s.log.push({ k: 'hunt', t: s.tick, why: loud && loud.m > 0.5 ? 'noise' : 'blood' }); call(s);
}
export function hit(s, by) { // a spear in its side
	const b = s.beast;
	if (b.mode === 'grab') { const v = s.divers[b.held]; v.mode = 'water'; v.belt = []; v.vx = v.vy = v.vz = 0; v.bud = 4; b.held = -1; s.log.push({ k: 'save', t: s.tick, who: by, whom: v.i }); s.ev.push({ k: 'release', p: v.i, x: b.x, y: b.y, z: b.z }); leave(s, B.calmHit); return; }
	if (b.mode !== 'circle' && b.mode !== 'leave') { b.seen = [0, 0, 0, 0]; set(b, 'flinch'); } s.ev.push({ k: 'hide', x: b.x, y: b.y, z: b.z });
}
export const touches = (s, a, c, r) => toSegment(s.beast, a, c) < r + 0.5 || s.beast.body.some((q, i) => i < 5 && toSegment(q, a, c) < r - i * 0.12);

export function beastTick(s) {
	const b = s.beast; b.t += DT; b.smell -= b.smell * B.fade * DT; if (b.calm > 0) b.calm -= DT; const active = b.mode !== 'circle' && b.mode !== 'leave';
	for (const d of s.divers) { // the signs, one at a time, for each diver
		d.stageT += DT; if (!inWater(d)) { if (d.mode !== 'held') { d.stage = 0; b.seen[d.i] = 0; } continue; } const n = dist(b, d);
		if (active && d.stage > 0 && d.stage < 4 && n < B.rings[d.stage + 1] && d.stageT >= B.dwell[d.stage]) { d.stage++; d.stageT = 0; sign(s, d); }
		else if (d.stage > 1 && n > B.rings[d.stage] * 1.3 && d.stageT > 1.5) { d.stage--; d.stageT = 0; } else if (d.stage === 1 && !active && d.stageT > 6) d.stage = 0;
		if (active) { b.seen[d.i] = clamp(b.seen[d.i] + (n < B.see + 2 ? exposure(d) : -0.05) * DT, 0, 1); if (d.stage === 0) { if (s.tick - b.called < 20 * TPS) { d.stage = 1; d.stageT = 0; sign(s, d); } else call(s); } } // the call carries onto the boat, too
	}
	if (active && b.mode !== 'grab' && b.mode !== 'charge') { b.long += DT; if (s.tick > b.callAt && s.divers.every((d) => !inWater(d) || (dist(d, b) > 21 && d.stage < 3))) call(s); if (b.long > 75) return leave(s, B.calmEat); }
	switch (b.mode) {
		case 'circle': b.a += (B.slow / H.r) * DT; go(s, { x: H.x + Math.cos(b.a) * H.r, y: H.y + Math.sin(b.a * 0.6) * 3, z: H.z + Math.sin(b.a) * H.r }, B.slow); if (b.smell >= 1 && b.calm <= 0 && s.phase === 'dive') start(s); break;
		case 'leave': go(s, H, B.go); if (dist(b, H) < H.r + 3) { set(b, 'circle'); b.a = Math.atan2(b.z - H.z, b.x - H.x); } break;
		case 'hunt': {
			go(s, b.nose, B.go); const f = food(s, 15), i = spot(s); if (f) { b.drop = f.id; set(b, 'eat'); break; } if (i >= 0) { b.tar = i; set(b, 'stalk'); break; }
			const there = dist(b, b.nose) < 5; if (there || s.tick % 10 === 0) { const p = follow(s); if (p && dist(b, b.nose) < 22) b.nose = { x: p.x, y: p.y, z: p.z, t: p.t }; else if (there) set(b, 'search'); } if (b.t > 60) leave(s, 10); break;
		}
		case 'search': {
			const a = b.t * 0.7; go(s, { x: b.nose.x + Math.cos(a) * 8, y: Math.min(-3, b.nose.y - 1), z: b.nose.z + Math.sin(a) * 8 }, B.slow * 1.4);
			const f = food(s, 15), i = spot(s); if (f) { b.drop = f.id; set(b, 'eat'); } else if (i >= 0) { b.tar = i; set(b, 'stalk'); } else if (b.t > B.search) leave(s, 12); break;
		}
		case 'flinch': go(s, { x: b.x + b.vx, y: b.y - 6, z: b.z - 6 }, B.go); if (b.t > 3) { if (b.nose) set(b, 'search'); else leave(s, 10); } break;
		case 'eat': {
			const f = s.drops.find((x) => x.id === b.drop); if (!f) { const g = food(s, 12); if (g) b.drop = g.id; else set(b, 'search'); break; }
			if (dist(b, f) > 2.4) { b.bite = 0; go(s, f, B.go * 1.1); if (b.t > 14) { b.nose = { x: f.x, y: f.y, z: f.z, t: s.tick }; set(b, 'search'); } break; }
			if (!b.bite) b.bite = b.t; go(s, f, 0.6); if (b.t - b.bite < B.eat) break;
			s.drops.splice(s.drops.indexOf(f), 1); b.fed += FISH[f.k].bleed; b.nose = { x: f.x, y: f.y, z: f.z, t: s.tick }; b.seen = b.seen.map((x) => x * 0.3); s.log.push({ k: 'ate', t: s.tick, from: f.by }); if (b.fed >= B.full) leave(s, B.calmEat); else set(b, 'search'); break;
		}
		case 'stalk': {
			const d = s.divers[b.tar]; if (!inWater(d)) { b.nose = { x: d.x, y: Math.min(-5, d.y), z: d.z, t: s.tick }; set(b, 'search'); break; } const f = food(s, 14); if (f) { b.drop = f.id; set(b, 'eat'); break; }
			const n = dist(b, d); if (!hidden(d) || b.seen[b.tar] > 0.02) b.nose = { x: d.x, y: d.y, z: d.z, t: s.tick }; go(s, b.nose, n > 20 ? B.go : B.go * 0.8, false);
			const i = spot(s); if (i < 0 && b.t > 4) { set(b, 'search'); break; } if (i >= 0 && i !== b.tar && b.seen[i] > b.seen[b.tar] + 0.25) b.tar = i;
			if (d.stage === 4 && d.stageT >= B.dwell[4] && b.seen[d.i] >= 1) { b.tar = d.i; set(b, 'charge'); s.log.push({ k: 'charge', t: s.tick, who: b.tar }); } else if (b.t > B.patience) leave(s, 15); break;
		}
		case 'charge': {
			const d = s.divers[b.tar]; if (!inWater(d)) { b.nose = { x: d.x, y: -6, z: d.z, t: s.tick }; set(b, 'search'); break; }
			if (d.stage < 4 || d.stageT < B.dwell[4]) { set(b, 'stalk'); break; } // got away far enough that its shape has to be seen again first
			const f = food(s, 10); if (f && f.t > s.tick - 12 * TPS) { b.drop = f.id; b.seen[b.tar] = 0.3; set(b, 'eat'); break; }
			go(s, d, B.charge, true); if (dist(b, d) < B.reach && d.stage === 4) { set(b, 'grab'); b.held = b.tar; s.letGo(s, d); d.mode = 'held'; d.haul = false; s.log.push({ k: 'grab', t: s.tick, who: b.tar, near: s.divers.filter((x) => x !== d && inWater(x) && dist(x, d) < N.range + 2).length }); s.ev.push({ k: 'grab', p: b.tar, x: d.x, y: d.y, z: d.z }); } else if (b.t > 9) set(b, 'search'); break;
		}
		case 'grab': {
			const d = s.divers[b.held], deep = !overReef(b), k = 0.12, gy = deep ? -0.92 : b.y > -6 ? -0.25 : 0.05, gz = deep ? -0.4 : -1, l = Math.hypot(gy, gz); b.vx -= b.vx * k; b.vy += ((gy / l) * B.dragSpeed - b.vy) * k; b.vz += ((gz / l) * B.dragSpeed - b.vz) * k; move(b, B.charge * DT);
			const v = len(b.vx, b.vy, b.vz) || 1; d.x = b.x + (b.vx / v) * 1.7; d.y = Math.min(-0.3, b.y + (b.vy / v) * 1.7); d.z = b.z + (b.vz / v) * 1.7; clear(d, 0.4); d.vx = b.vx; d.vy = b.vy; d.vz = b.vz;
			if (b.t >= B.drag) { b.held = -1; s.drown(s, d, 'taken'); leave(s, B.calmCaught); } break;
		}
	}
}
