// The fish: where they live, how they swim, what they eat, what scares them, how they fight on the line.
import { DT, TPS, N } from '../data/numbers.js';
import { FISH } from '../data/fish.js';
import { rnd, between, len, clamp, dirOf, turn, dist } from './math.js';
import { clear, face, reef, wall, bottom, overReef, EDGE, LIP } from './world.js';

const EVERY = 5; // a fish thinks once in five ticks
function place(s, k) { // a fitting spot for this kind
	if (k.way === 'stand') return { x: between(s, -14, 14), y: -99, z: between(s, EDGE - 24, EDGE - 16) };
	let x = 0, y = 0; const [hi, lo] = k.band, low = k.way === 'lurk' || k.way === 'climb'; for (let n = 0; n < 14; n++) { // over the ground: anywhere it is as deep as this kind likes it
		x = (rnd(s) + rnd(s) - 1) * 84; y = -between(s, hi, lo); if (hi > LIP) break; const z = between(s, EDGE + 1, 24), g = reef(x, z); if (low ? -g > hi && -g < lo + 1 : g < y - 0.5 && g > y - 9) return { x, y: low ? g + 0.6 : y, z };
	}
	const w = face(x, y);
	return { x, y, z: w - (k.way === 'lurk' ? 0.9 : k.way === 'circle' ? between(s, 4, 13) : between(s, 1.5, 7)) };
}
export function spawn(s, i, far = 0) {
	const k = FISH[i]; let p = null;
	for (let n = 0; n < 12; n++) { p = place(s, k); if (!far || s.divers.every((d) => d.mode !== 'water' || dist(d, p) > far)) break; if (n === 11) return null; }
	clear(p, k.size * 0.45 + 0.15);
	return { id: ++s.fid, k: i, ...p, vx: 0, vy: 0, vz: 0, hx: p.x, hy: p.y, hz: p.z, gx: 0, gy: 0, gz: 0, mode: 'roam', t: 0, yaw: rnd(s) * 6.28, a: rnd(s) * 6.28, food: between(s, 15, 110), prey: 0, r: between(s, 3, 7), on: -1, stam: k.stam, value: Math.max(1, Math.round(k.value * between(s, 0.86, 1.14))), thr: 0 };
}
export function stock(s) {
	for (const k of FISH) {
		let lead = null;
		for (let n = 0; n < k.n; n++) {
			const f = spawn(s, k.i);
			if (k.group) {
				if (n % k.group === 0) lead = f; else { f.lead = lead.id; f.x = f.hx = lead.x + between(s, -1.5, 1.5); f.y = f.hy = lead.y + between(s, -0.7, 0.7); f.z = f.hz = lead.z + between(s, -1.5, 1.5); clear(f, 0.4); }
				f.ox = between(s, -1.4, 1.4); f.oy = between(s, -0.6, 0.6); f.oz = between(s, -1.4, 1.4);
			}
			s.fish.push(f);
		}
	}
}
const goal = (f, x, y, z, v) => { const dx = x - f.x, dy = y - f.y, dz = z - f.z, l = len(dx, dy, dz) || 1, m = v * Math.min(1, l / 0.6); f.gx = (dx / l) * m; f.gy = (dy / l) * m; f.gz = (dz / l) * m; };

function think(s, f, byId) {
	const k = FISH[f.k], step = EVERY * DT; f.t -= step; f.a += step * (k.speed / f.r) * (f.id % 2 ? 1 : -1);
	let near = null, nd = 99, scared = false, fd = 999;
	for (const d of s.divers) { const q = dist(d, f); if (q < fd) fd = q; if (d.mode !== 'water' && d.mode !== 'held') continue; if (d.stage >= 2 && q < 24) scared = true; if (q < nd) { nd = q; near = d; } }
	f.far = fd > 38; // nobody can see it: it may move in bigger steps
	const B = s.beast, bd = B.mode === 'circle' ? 99 : dist(B, f); if (bd < 15) scared = true; // it is here: no diver needed
	// what comes from below: the small ones are gone long before you see why
	if (scared && k.size < 1.2 && f.mode !== 'hide' && f.mode !== 'gone') { f.mode = 'hide'; f.t = 0.9 + rnd(s) * 1.1; }
	if (f.mode === 'hide') {
		if (f.t <= 0) { f.mode = 'gone'; f.vx = f.vy = f.vz = 0; return; }
		if (overReef(f)) goal(f, f.x + (f.x - B.x) * 0.1, reef(f.x, f.z), f.z + 1, k.dash); else goal(f, f.x, f.y + 0.5, face(f.x, f.y) + 1, k.dash); return;
	}
	if (f.mode === 'gone') { if (scared) f.t = 0; else if (f.t < -3 - (f.id % 5)) f.mode = 'roam'; return; }
	if (bd < 11 && k.way !== 'stand' && f.mode !== 'flee') { f.mode = 'flee'; f.t = 1.6; f.thr = -1; }
	if (near) { // startled by a diver: closer and faster is worse, and some hate light
		const quick = len(near.vx, near.vy, near.vz), D = dirOf(near.yaw, near.pitch), lit = near.torch && nd < 13 && ((f.x - near.x) * D.x + (f.y - near.y) * D.y + (f.z - near.z) * D.z) / (nd || 1) > 0.95;
		let r = k.near * clamp(0.5 + quick * 0.24, 0.5, 1.3); if (k.flee === 'dark' && lit) r *= 1.45; if (k.way === 'light' && lit && f.mode !== 'flee') { f.mode = 'come'; f.t = 1.2; } if (s.tick - near.shotAt < 6 && nd < 9) r = Math.max(r, k.near * 1.25);
		if (nd < r && k.flee !== 'none') { f.mode = 'flee'; f.t = 1.1 + rnd(s) * 0.9; f.thr = near.i; }
	}
	const top = s.horn && k.band[0] >= 20 && k.way !== 'stand' ? k.band[0] * N.riseTo : k.band[0]; if (top < k.band[0] && f.hy < -top - 1) { f.hy += N.riseBy * step; if (f.hy < 1 - LIP) f.hz = wall(f.hx, f.hy) - (k.way === 'lurk' ? 0.9 : 4); else f.hz += N.riseBy * step * 2.6; } // after the horn the deep ones come up
	if (f.mode === 'flee') {
		if (f.t <= 0) { f.mode = 'roam'; f.hx = f.x; f.hy = clamp(f.y, -k.band[1], -top); f.hz = f.z; }
		const d = f.thr >= 0 ? s.divers[f.thr] : f.thr === -1 ? B : byId.get(f.by) || f, l = dist(d, f) || 1, dx = (f.x - d.x) / l, dy = (f.y - d.y) / l, dz = (f.z - d.z) / l, v = k.dash, side = f.id % 2 ? 1 : -1;
		switch (k.flee) {
			case 'scatter': goal(f, f.x + dx * 3 + side * dz * 3, f.y + dy + (f.id % 3) - 1, f.z + dz * 3 - side * dx * 3, v); break;
			case 'rock': if (overReef(f)) goal(f, f.x + dx * 3, reef(f.x, f.z) + 0.5, f.z + dz * 3, v); else goal(f, f.x + dx * 4, f.y - 1.5, face(f.x, f.y) - 0.6, v); break;
			case 'down': goal(f, f.x + dx * 2, f.y - 5, f.z + dz * 1.5, v); break;
			default: goal(f, f.x + dx * 4 + side * dz * 1.5, f.y + dy * 2, f.z + dz * 4 - side * dx * 1.5, v);
		}
		return;
	}
	if (f.mode === 'come') { if (f.t <= 0 || !near) f.mode = 'roam'; else return goal(f, near.x, near.y, near.z, nd > 3.2 ? k.speed * 1.5 : 0.05); }
	if (eats(s, f, k, step, byId)) return;
	const lead = f.lead ? byId.get(f.lead) : null; if (lead && lead.mode !== 'gone' && dist(lead, f) < 14) return goal(f, lead.x + f.ox, lead.y + f.oy, lead.z + f.oz, k.speed * 1.5);
	switch (k.way) {
		case 'circle': goal(f, f.hx + Math.cos(f.a) * f.r * 1.8, f.hy + Math.sin(f.a * 2) * 0.8, f.hz + Math.sin(f.a) * f.r * 0.8, k.speed); break;
		case 'climb': if (overReef(f)) goal(f, f.hx + Math.sin(f.a * 0.7) * 4, reef(f.x, f.z) + 2.4 + Math.sin(f.a) * 1.7, f.hz + Math.cos(f.a * 0.5) * 4, k.speed); else goal(f, f.hx + Math.sin(f.a * 0.7) * 3, f.hy + Math.sin(f.a) * 5, face(f.x, f.y) - 1.3, k.speed); break;
		case 'lurk': goal(f, f.hx + Math.cos(f.a) * 0.6, overReef(f) ? reef(f.x, f.z) + 0.6 : f.hy, f.hz, k.speed * 0.6); break;
		case 'jet': if (Math.sin(f.a * 5) > 0.3) goal(f, f.hx + Math.cos(f.a) * f.r, f.hy + Math.sin(f.a * 1.7) * 2.5, f.hz - 1 + Math.sin(f.a) * 2, k.speed * 2.6); else { f.gx *= 0.4; f.gy = -0.12; f.gz *= 0.4; } break;
		case 'stand': goal(f, f.hx, bottom(f.x, f.z) + 1.5, f.hz, k.speed); if (near && nd < 22) f.yaw += turn(f.yaw, Math.atan2(f.x - near.x, f.z - near.z)) * 0.09; break; // it turns to look at you
		default: goal(f, f.hx + Math.cos(f.a) * f.r, f.hy + Math.sin(f.a * 1.3) * 1.2, f.hz + Math.sin(f.a * 0.8) * f.r * 0.5, k.speed);
	}
	if (rnd(s) < 0.006 && k.way !== 'lurk' && k.way !== 'stand') { const p = place(s, k); if (Math.abs(p.x - f.x) < 26 && Math.abs(p.z - f.z) < 26) { f.hx = p.x; f.hy = p.y; f.hz = p.z; } }
}
// Food: the hungry chase what they eat, and blood in the water brings those who live off others' meals. True = it has a goal now.
const caught = (s, q, m) => { q.dead = true; q.mode = 'gone'; s.ev.push({ k: 'blood', x: q.x, y: q.y, z: q.z, m }); };
function eats(s, f, k, step, byId) {
	if (f.prey) {
		const q = byId.get(f.prey); if (!q || q.dead || q.mode === 'gone' || q.mode === 'hook' || f.t <= 0) { f.prey = 0; f.food = 14; return false; } const n = dist(q, f);
		if (n < 0.5 + k.size * 0.5) { caught(s, q, 0.12); f.prey = 0; f.food = between(s, 80, 150); return false; } if (n < 4.5 && q.mode === 'roam') { q.mode = 'flee'; q.t = 1.4; q.thr = -2; q.by = f.id; } goal(f, q.x, q.y, q.z, k.dash * 1.05); return true;
	}
	if (k.eats && (f.food -= step) <= 0) { f.food = 3; let n = 13; for (const q of s.fish) if (!q.dead && q.mode === 'roam' && k.eats.includes(FISH[q.k].id)) { const l = dist(q, f); if (l < n) { n = l; f.prey = q.id; } } if (f.prey) f.t = 6; }
	if (!k.scav) return false; let best = null, n = 18; for (const q of s.drops) { const l = dist(q, f); if (l < n) { n = l; best = q; } }
	if (best && n < 0.9 && s.tick - best.t > 20 * TPS) { s.drops.splice(s.drops.indexOf(best), 1); f.food = 120; return false; }
	if (!best) for (let i = s.blood.length - 1; i >= 0 && s.tick - s.blood[i].t < 8 * TPS; i--) { const l = dist(s.blood[i], f); if (l < n) { best = s.blood[i]; break; } } // the freshest it can smell
	if (best) goal(f, best.x, best.y, best.z, k.speed * 1.7); return !!best;
}
export function fishTick(s) {
	const byId = new Map(); for (let i = 0; i < s.fish.length; i++) { const f = s.fish[i]; byId.set(f.id, f); }
	for (let i = 0; i < s.fish.length; i++) {
		const f = s.fish[i], turn_ = (s.tick + f.id) % EVERY === 0; if (f.mode === 'hook' || (!turn_ && (f.far || f.mode === 'gone'))) continue; // the line decides, see hooked()
		if (turn_) think(s, f, byId); if (f.mode === 'gone') continue; if (f.far) { f.vx = f.gx; f.vy = f.gy; f.vz = f.gz; f.x += f.vx * DT * EVERY; f.y += f.vy * DT * EVERY; f.z += f.vz * DT * EVERY; clear(f, FISH[f.k].size * 0.45 + 0.12); continue; }
		const q = f.mode === 'flee' || f.mode === 'hide' ? 0.3 : 0.1; f.vx += (f.gx - f.vx) * q; f.vy += (f.gy - f.vy) * q; f.vz += (f.gz - f.vz) * q; f.x += f.vx * DT; f.y += f.vy * DT; f.z += f.vz * DT;
		if ((s.tick + f.id) % 3 === 0) { if (f.y > -0.8) f.y = -0.8; clear(f, FISH[f.k].size * 0.45 + 0.12); }
		if (FISH[f.k].way !== 'stand' && Math.abs(f.vx) + Math.abs(f.vz) > 0.15) f.yaw += turn(f.yaw, Math.atan2(-f.vx, -f.vz)) * 0.25;
	}
	if (s.fish.some((f) => f.dead)) s.fish = s.fish.filter((f) => !f.dead);
	if (s.tick % (TPS * 6) === 0) for (let i = 0; i < FISH.length; i++) if (FISH[i].way !== 'stand' && s.fish.reduce((n, f) => n + (f.k === i ? 1 : 0), 0) < FISH[i].n) { const f = spawn(s, i, 38); if (f) s.fish.push(f); } // others move in, out of sight
}
// A fish on the line of diver d. Returns how hard it pulls right now (m/s2). d.line is how much line is out.
export function hooked(s, f, d) {
	const k = FISH[f.k], l = dist(d, f) || 1, left = clamp(f.stam / k.stam, 0, 1), burst = 0.7 + 0.3 * Math.sin(s.tick * 0.31 + f.id), power = left > 0 ? 0.3 + 0.7 * left : 0.12;
	const dx = (f.x - d.x) / l, dy = (f.y - d.y) / l, dz = (f.z - d.z) / l, w = Math.sin(s.tick * 0.17 + f.id) * 0.7, down = k.flee === 'down' || k.size > 1.3 ? 1 : 0.35;
	const hx = dx - dz * w, hy = dy * 0.5 - down * (0.4 + 0.6 * left), hz = dz + dx * w, hl = len(hx, hy, hz) || 1, v = k.dash * 0.75 * power; f.vx += ((hx / hl) * v - f.vx) * 0.2; f.vy += ((hy / hl) * v - f.vy) * 0.2; f.vz += ((hz / hl) * v - f.vz) * 0.2;
	f.x += f.vx * DT; f.y += f.vy * DT; f.z += f.vz * DT; if (f.y > -0.4) f.y = -0.4; clear(f, 0.25);
	const pull = k.pull * power * burst, give = clamp(pull / 3.6, 0, 0.85); if (d.haul) d.line -= s.haulRate * (1 - give) * DT; else if (left > 0) d.line += pull * 0.55 * DT; d.line = clamp(d.line, 0.6, s.lineMax);
	const n = dist(d, f); if (n >= d.line - 0.3) f.stam -= DT * (d.haul ? 1.25 : 0.9);
	if (n > d.line) { const q = (d.line + (n - d.line) * 0.55) / (n || 1); f.x = d.x + (f.x - d.x) * q; f.y = d.y + (f.y - d.y) * q; f.z = d.z + (f.z - d.z) * q; clear(f, 0.2); }
	if (Math.abs(f.vx) + Math.abs(f.vz) > 0.1) f.yaw += turn(f.yaw, Math.atan2(-f.vx, -f.vz)) * 0.3;
	return pull;
}
