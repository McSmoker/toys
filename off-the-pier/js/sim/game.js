// The rules of the night. Fixed ticks, no drawing. Rapier is passed in, so Node and the browser run the same game.
import { TPS, DT, G, PLAYER, HOLD, LAND, SHOVE, HOSE, HELP, SWIM, ZOMBIE, WAVE, FRIENDLY } from '../data/numbers.js';
import { ROOM, BOXES, RAMP, PROPS, PROP, GATES, SPAWNS } from '../data/room.js';
import { CLASSES } from '../data/classes.js';
import { walk, jump, fly, swim, slick } from './move.js';
import { ground, collide, free, ray, onRamp } from './geo.js';
import { Flow } from './flow.js';
import * as Zo from './zombies.js';
import { V, rng, hyp, clamp, look, qyaw } from './math.js';

const num = (x, a, b, d = 0) => (Number.isFinite(x) ? clamp(x, a, b) : d), r2 = (x) => Math.round(x * 1000) / 1000;
export const eyeOf = (p) => V(p.x, p.y + (p.down ? PLAYER.sit : PLAYER.eye * CLASSES[p.cls].size), p.z);
// Where a held thing hangs: friends high on the right arm, zombies in front as a shield. The feet for people, the middle for the rest.
export function holdAt(h, kind) { const [f, r, u] = kind === 'p' ? [1.15, 0.85, 0.75] : [1.05, 0.12, kind === 'z' ? 1.0 : 1.15], s = Math.sin(h.yaw), c = Math.cos(h.yaw); return V(h.x - s * f + c * r, h.y + u, h.z - c * f - s * r); }
// How hard the hose pushes something in the middle of (x, y, z): 0 when it misses.
export function hoseAt(o, d, x, y, z) { const a = x - o.x, b = y - o.y, c = z - o.z, l = hyp(a, b, c); if (l > HOSE.r) return 0; const k = l < 0.01 ? 1 : (a * d.x + b * d.y + c * d.z) / l; return k < (l < 2.5 ? 0.85 : HOSE.cos) ? 0 : 1 - (l / HOSE.r) * 0.55; }

export class Game {
	constructor(R, seed = 1, o = {}) {
		this.R = R; this.rnd = rng(seed); this.o = { waves: true, ...o }; this.tick = 0; this.ev = []; this.players = [null, null, null, null]; this.kept = [null, null, null, null]; this.zombies = new Map(); this.props = []; this.puddles = []; this.loose = 0; this.last = 100; this.flow = new Flow(); this.runs = 0;
		this.w = new R.World(V(0, -G, 0)); this.w.timestep = DT; this.build(); this.reset();
	}
	say(k, o = {}) { if (o.x !== undefined) { o.x = r2(o.x); o.y = r2(o.y); o.z = r2(o.z); } this.ev.push({ k, ...o }); }
	nextId() { do { this.last = this.last >= 16000 ? 100 : this.last + 1; } while (this.zombies.has(this.last)); return this.last; }
	build() {
		const R = this.R, w = this.w, box = (x0, y0, z0, x1, y1, z1) => w.createCollider(R.ColliderDesc.cuboid((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2).setTranslation((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).setFriction(0.7)), { x, z, sea } = ROOM;
		box(-x - 2, -6, -z - 2, x + 2, 0, z); box(-x - 2, -8, z, x + 2, -6, sea + 2); box(-x - 2, -6, -z - 2, -x, 45, sea + 2); box(x, -6, -z - 2, x + 2, 45, sea + 2); box(-x, -6, -z - 2, x, 45, -z); box(-x, -6, sea, x, 45, sea + 2);
		for (const b of BOXES) box(...b); const { x0, x1, z0, z1, y } = RAMP; w.createCollider(R.ColliderDesc.convexHull(new Float32Array([x0, 0, z0, x0, 0, z1, x1, 0, z0, x1, 0, z1, x1, y, z0, x1, y, z1])).setFriction(0.7));
		PROPS.forEach(([kind, px, pz], i) => { const d = PROP[kind], body = w.createRigidBody(R.RigidBodyDesc.dynamic().setLinearDamping(0.15).setAngularDamping(0.6).setCcdEnabled(true)), col = w.createCollider(R.ColliderDesc.cylinder(d.h, d.r).setMass(d.m).setFriction(0.6).setRestitution(0.3), body); this.props.push({ id: 10 + i, kind, r: d.r, h: d.h, m: d.m, body, col, home: [px, pz], x: px, y: d.h, z: pz, held: 0, by: 0, since: -99, gone: 0, pv: V() }); });
	}
	put(t) { t.held = 0; t.gone = 0; t.by = 0; t.body.setEnabled(true); t.body.setTranslation(V(t.home[0], t.h + 0.02, t.home[1]), true); t.body.setRotation(qyaw(0), true); t.body.setLinvel(V(), true); t.body.setAngvel(V(), true); t.pv = V(); }
	reset() { // start again
		for (const z of [...this.zombies.values()]) Zo.remove(this, z); this.puddles.length = 0; for (const p of this.players) if (p) p.hold = null; for (const t of this.props) this.put(t);
		this.wave = 0; this.kills = 0; this.over = 0; this.queue = this.next = 0; this.gap = 180; this.runs++; this.kept.fill(null); for (const p of this.players) if (p) { p.held = null; p.down = false; p.kills = p.downs = p.throws = 0; p.wet = p.fish = 0; this.enter(p); } this.say('reset');
	}
	// ---- people
	join(i, name, cls) {
		const had = this.kept[i]; this.kept[i] = null; const p = (this.players[i] = { i, id: i + 1, name, cls: (had && had.cls) || (CLASSES[cls] ? cls : 'bouncer'), ep: 0, mode: 'walk', in: { mx: 0, mz: 0, yaw: 0, pitch: 0, hose: false, help: false }, jn: null, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, on: true, age: 0, hold: null, held: null, immune: 0, wr: 0, wet: 0, fish: 0, down: false, hp: 1, help: 0, kills: 0, downs: 0, throws: 0, claim: null, seq: 0, far: 0 });
		this.enter(p); if (had) { p.down = had.down; p.hp = had.down ? 0 : had.hp; p.kills = had.kills; p.downs = had.downs; p.throws = had.throws; } return p;
	}
	enter(p) { const c = CLASSES[p.cls], [x, z] = SPAWNS[p.i]; Object.assign(p, { x, y: 0, z, vx: 0, vy: 0, vz: 0, hp: c.hp, ammo: c.gun.mag, reload: 0, shotAt: -999, shoveAt: -999, tank: HOSE.tank, hurtAt: -999, on: true, give: 0, help: 0, immune: 0, hosing: false }); this.mode(p, 'walk'); }
	leave(i) { const p = this.players[i]; if (!p) return; this.drop(p); if (p.held) this.drop(p.held); this.kept[i] = { cls: p.cls, down: p.down, hp: p.hp, kills: p.kills, downs: p.downs, throws: p.throws }; this.players[i] = null; }
	// Every change the host makes to how somebody moves gets a number. Their screen answers with it, so old positions are never believed.
	mode(p, m, o = {}) { p.mode = m; p.ep = (p.ep + 1) & 0xff; p.age = 0; p.claim = null; p.far = 0; if (m === 'swim') { p.sx = p.x; p.sz = clamp(p.z, ROOM.z + 0.5, ROOM.sea - 1); } this.say('mode', this.modeOf(p, o)); }
	modeOf(p, o = {}) { return { i: p.i, m: p.mode, ep: p.ep, age: p.age, vx: r2(p.vx), vy: r2(p.vy), vz: r2(p.vz), by: p.held ? p.held.id : 0, x: p.x, y: p.y, z: p.z, sx: p.sx, sz: p.sz, ...o }; }
	push(p, vx, vy, vz) { if (p.mode === 'held' || p.mode === 'swim') return; p.vx += vx; p.vy += vy; p.vz += vz; p.give = 10; if (vy > 1) p.on = false; const q = (p.pushed ??= V()); q.x += vx; q.y += vy; q.z += vz; }
	input(i, m) { // from the net: trust nothing
		const p = this.players[i]; if (!p || !m) return; const a = p.in; if (m.seq !== undefined) { const d = (m.seq - p.seq) & 0x7fff; if (d > 0x4000) return; p.seq = m.seq & 0x7fff; }
		a.mx = num(m.mx, -1, 1); a.mz = num(m.mz, -1, 1); a.yaw = num(m.yaw, -1e4, 1e4); a.pitch = num(m.pitch, -1.55, 1.55); a.hose = !!m.hose; a.help = !!m.help; p.yaw = a.yaw;
		if (Number.isFinite(m.jn)) { const n = p.jn === null ? 0 : (m.jn - p.jn) & 0xff; p.jn = m.jn & 0xff; if (n > 0 && n < 100) this.jumped(p, n, Number.isFinite(m.x)); }
		if (Number.isFinite(m.x) && m.ep === p.ep) p.claim = { x: m.x, y: num(m.y, -9, 60), z: num(m.z, -99, 99), vx: num(m.vx, -25, 25), vy: num(m.vy, -40, 25), vz: num(m.vz, -25, 25), on: !!m.on };
	}
	jumped(p, n, own) { if (p.mode === 'held') { p.wr += n; if (p.wr >= HOLD.wriggle) { const h = p.held; this.free(p); p.vy = 4.5; p.on = false; this.mode(p, 'walk'); this.say('wriggle', { x: p.x, y: p.y, z: p.z, i: p.i, by: h.i }); } } else if (p.mode === 'walk' && !own && !p.down) jump(p); }
	targets() { const all = this.players.filter((p) => p && p.mode !== 'swim'), up = all.filter((p) => !p.down); return up.length ? up : all; }
	env() { return { puddles: this.puddles, props: this.props.filter((t) => !t.held), crowd: (p) => { let n = 0; for (const z of this.zombies.values()) if (Zo.standing(z) && Math.abs(z.x - p.x) < 0.75 && Math.abs(z.z - p.z) < 0.75 && Math.abs(z.y - p.y) < 1) n++; return n > 0; } }; }

	// ---- hands
	act(i, m) {
		const p = this.players[i]; if (!p || !m) return; if (Number.isFinite(m.yaw)) { p.in.yaw = p.yaw = num(m.yaw, -1e4, 1e4); p.in.pitch = num(m.pitch, -1.55, 1.55); }
		switch (m.a) {
			case 'shot': return this.shot(p, m); case 'shove': return this.shove(p); case 'grab': return this.grab(p, m.id); case 'throw': return this.toss(p); case 'drop': return this.drop(p, true);
			case 'reload': { const g = CLASSES[p.cls].gun; if (!p.reload && p.ammo < g.mag) { p.reload = g.reload; this.say('reload', { i: p.i, x: p.x, y: p.y, z: p.z }); } return; }
			case 'class': return this.swap(p, m.cls); case 'again': if (this.over || m.host) this.reset(); return;
		}
	}
	swap(p, cls) { // with one or two of you a class is in use once: then you trade
		if (!CLASSES[cls] || p.cls === cls || p.held || p.mode !== 'walk' || p.down) return; const there = this.players.filter(Boolean), o = there.length === 2 && there.find((q) => q !== p && q.cls === cls); if (o && (o.down || o.held || o.mode !== 'walk')) return;
		const set = (q, c) => { const k = q.hp / CLASSES[q.cls].hp; this.drop(q); q.cls = c; q.hp = k * CLASSES[c].hp; q.ammo = CLASSES[c].gun.mag; q.reload = 0; q.tank = HOSE.tank; }; if (o) set(o, p.cls); set(p, cls); this.say('class', { i: p.i, cls, x: p.x, y: p.y, z: p.z, with: o ? o.i : -1 });
	}
	shot(p, m) { // the hits are what the shooter saw; here is only checked that it could be so
		const c = CLASSES[p.cls], g = c.gun; if (p.mode === 'swim' && p.age < 20) return; if (p.hold || p.ammo <= 0 || p.reload || this.tick - p.shotAt < g.wait * 0.7) return;
		p.ammo--; p.shotAt = this.tick; const o = eyeOf(p); this.say('shot', { i: p.i, x: o.x, y: o.y, z: o.z, yaw: r2(p.in.yaw), pitch: r2(p.in.pitch), n: this.tick & 255 }); if (!Array.isArray(m.hits)) return;
		let left = g.pellets; for (const h of m.hits.slice(0, 12)) {
			if (!Array.isArray(h)) continue; const id = h[0], part = num(h[1], 0, 2) | 0, n = Math.min(left, num(h[2], 0, 20) | 0); if (n < 1) continue;
			const z = this.zombies.get(id), f = !z && id >= 1 && id <= 4 && id !== p.id ? this.players[id - 1] : null, t = z || f || this.props.find((q) => q.id === id); if (!t || !this.could(o, t, g.range)) continue; left -= n;
			const dx = t.x - o.x, dz = t.z - o.z, l = hyp(dx, dz) || 1, k = (g.push * n) / g.pellets;
			if (z) this.struck(z, part, n, g, (dx / l) * k, (dz / l) * k, p); else if (f) { if (!f.down) this.harm(f, n * g.dmg * FRIENDLY, p); this.push(f, (dx / l) * k * 0.3, 0, (dz / l) * k * 0.3); } else if (!t.held) { t.body.applyImpulse(V((dx / l) * k * 9, k * 4, (dz / l) * k * 9), true); this.say('tink', { x: t.x, y: t.y, z: t.z }); }
		}
	}
	could(o, t, range) { const dx = t.x - o.x, dz = t.z - o.z, l = hyp(dx, dz); if (l > range + 3) return false; if (l < 2) return true; for (const h of [1.5, 0.7, 2.6]) { const dy = t.y + h - o.y, q = hyp(l, dy); if (ray(o, V(dx / q, dy / q, dz / q), q) > q - 1.8) return true; } return false; }
	struck(z, part, n, g, kx, kz, p) {
		const dmg = n * g.dmg * (part === 1 ? 2.2 : part === 2 ? 0.7 : 1), at = { x: z.x, y: z.y + (part === 1 ? 1.6 : part === 2 ? 0.4 : 1.1), z: z.z }; if (part === 1 && z.hat) { z.hat = false; this.say('hat', { x: z.x, y: z.y + 1.8, z: z.z, id: z.id, vx: r2(kx), vz: r2(kz) }); }
		const was = Zo.alive(z), dead = Zo.hurt(this, z, dmg, p.id); this.say('hit', { ...at, id: z.id, part, n, dead: dead ? 1 : 0, i: p.i }); if (z.st === Zo.HELD) { if (dead) for (const h of this.players) if (h && h.hold === z) this.drop(h); return; } if (!was && z.st !== Zo.LOOSE) return;
		if (dead || z.st === Zo.LOOSE) return Zo.knock(this, z, kx * 1.5 + z.vx * 0.4, 1.5 + hyp(kx, kz) * 0.45, kz * 1.5 + z.vz * 0.4, { by: p.id, force: true });
		if (!Zo.standing(z)) return; if (part === 2 && this.rnd() < 0.35 + n * 0.1) return Zo.knock(this, z, z.vx + kx * 0.3, 2, z.vz + kz * 0.3, { by: p.id, limp: 50 }); if (hyp(kx, kz) > 3.4) return Zo.knock(this, z, kx * 1.2, 2.4, kz * 1.2, { by: p.id }); z.st = Zo.STUM; z.t = 14 + n * 3; z.vx = kx; z.vz = kz;
	}
	shove(p) {
		if (p.down || p.hold || p.mode === 'held' || p.mode === 'swim' || this.tick - p.shoveAt < SHOVE.wait * 0.8) return; p.shoveAt = this.tick; this.say('shove', { i: p.i, x: p.x, y: p.y + 1.2, z: p.z, yaw: r2(p.in.yaw) }); const sx = -Math.sin(p.in.yaw), sz = -Math.cos(p.in.yaw); let n = 0;
		const front = (t, more = 0) => { const dx = t.x - p.x, dz = t.z - p.z, d = hyp(dx, dz) || 0.01; if (d > SHOVE.r + more || Math.abs(t.y - p.y) > 1.9) return null; const c = (dx * sx + dz * sz) / d; if (c < SHOVE.cos && d > 0.8) return null; const k = 1 - (d / SHOVE.r) * 0.3; return [(sx * 0.65 + (dx / d) * 0.35) * k, (sz * 0.65 + (dz / d) * 0.35) * k, d]; };
		for (const z of [...this.zombies.values()].map((z) => [z, front(z)]).filter((q) => q[1] && q[0].st !== Zo.HELD && q[0].st !== Zo.DEAD).sort((a, b) => a[1][2] - b[1][2])) { const [q, f] = z; Zo.knock(this, q, f[0] * SHOVE.push, SHOVE.up, f[1] * SHOVE.push, { by: p.id, dmg: SHOVE.dmg }); n++; }
		for (const f of this.players) if (f && f !== p) { const k = front(f); if (k) { this.push(f, k[0] * SHOVE.friend, SHOVE.friendUp, k[1] * SHOVE.friend); this.say('bump', { x: f.x, y: f.y + 1, z: f.z, i: f.i }); n++; } }
		for (const t of this.props) if (!t.held) { const k = front(t); if (k) { t.by = p.id; t.since = this.tick; t.body.setLinvel(V(k[0] * 9, 3, k[1] * 9), true); n++; } } if (n) this.say('thud', { x: p.x + sx, y: p.y + 1, z: p.z + sz, n, i: p.i });
	}
	hands(p) { return CLASSES[p.cls].toy === 'grab' && !p.down && !p.hold && p.mode !== 'swim' && p.mode !== 'held'; }
	grab(p, id) {
		if (!this.hands(p)) return; const f = id >= 1 && id <= 4 ? this.players[id - 1] : null, z = this.zombies.get(id), t = this.props.find((q) => q.id === id), o = f || z || t; if (!o || o === p) return; if (hyp(o.x - p.x, o.y - p.y, o.z - p.z) > HOLD.reach) return;
		if (f) { if (f.held || f.mode === 'swim' || this.tick < f.immune) return; for (let h = p; h; h = h.held) if (h === f) return; f.wr = 0; f.held = p; f.pushed = null; p.hold = f; this.mode(f, 'held'); }
		else if (z) { if (!Zo.alive(z) || z.st === Zo.HELD) return; if (z.st === Zo.LOOSE) Zo.settle(this, z); z.st = Zo.HELD; z.t = 0; p.hold = z; } else { if (t.held || t.gone) return; t.held = p.id; t.body.setEnabled(false); p.hold = t; }
		p.holdAt = this.tick; this.say('grab', { x: o.x, y: o.y + 1, z: o.z, i: p.i, id });
	}
	kind(o) { return o.mode ? 'p' : o.body !== undefined && o.home ? 't' : 'z'; }
	release(p, o) { // a free place on the way from the chest to the hand
		const k = this.kind(o), h = holdAt({ ...p, yaw: p.in.yaw }, k), low = k === 'p' ? 0 : k === 'z' ? 0.92 : o.h, tall = k === 'p' ? PLAYER.h : k === 'z' ? 1.8 : o.h * 2, r = k === 't' ? o.r : 0.4; let best = V(p.x, p.y + 0.02, p.z);
		for (let q = 1; q >= 0; q -= 0.125) { const x = p.x + (h.x - p.x) * q, z = p.z + (h.z - p.z) * q, y = Math.max(p.y + 0.02, h.y - low); if (free(x, y, z, r, tall)) { best = V(x, y, z); break; } } return V(best.x, best.y + (k === 't' ? o.h : 0), best.z);
	}
	free(f) { const h = f.held; if (h) { h.hold = null; f.held = null; } const at = h ? this.release(h, f) : f; f.x = at.x; f.y = at.y; f.z = at.z; f.vx = f.vy = f.vz = 0; f.on = false; f.wr = 0; f.immune = this.tick + HOLD.again; }
	drop(p, put = false) {
		const o = p.hold; if (!o) return; const k = this.kind(o); if (k === 'p') { this.free(o); this.mode(o, 'walk'); } else { const at = this.release(p, o); p.hold = null; if (k === 't') { o.held = 0; o.body.setEnabled(true); o.body.setTranslation(at, true); o.body.setLinvel(V(), true); o.body.setAngvel(V(), true); o.pv = V(); } else { Object.assign(o, at); o.yaw = p.in.yaw; o.vx = o.vz = 0; o.vy = 0; o.on = false; o.st = Zo.RUN; Zo.knock(this, o, -Math.sin(p.in.yaw) * 3, 1, -Math.cos(p.in.yaw) * 3, { by: p.id, force: !Zo.alive(o) }); } } if (put) this.say('put', { x: p.x, y: p.y + 1, z: p.z, i: p.i });
	}
	toss(p) {
		const o = p.hold; if (!o || p.down) return; const k = this.kind(o), d = look(p.in.yaw, clamp(p.in.pitch, -1.2, 1.35)), vx = d.x * HOLD.speed + p.vx * 0.4, vy = d.y * HOLD.speed + HOLD.lift, vz = d.z * HOLD.speed + p.vz * 0.4; p.throws++;
		if (k === 'p') { this.free(o); o.immune = 0; o.vx = vx; o.vy = vy; o.vz = vz; o.by = p.id; this.mode(o, 'fly', { from: p.id }); } else { const at = this.release(p, o); p.hold = null; o.by = p.id; o.since = this.tick; if (k === 't') { o.held = 0; o.body.setEnabled(true); o.body.setTranslation(at, true); o.body.setLinvel(V(vx, vy, vz), true); o.body.setAngvel(V(d.z * 9, 2, -d.x * 9), true); o.pv = V(vx, vy, vz); } else { Object.assign(o, at); o.yaw = p.in.yaw; o.st = Zo.STUM; Zo.loosen(this, o, vx, vy, vz, p.id); } }
		this.say('throw', { x: p.x, y: p.y + 1.4, z: p.z, i: p.i, id: o.id, vx: r2(vx), vy: r2(vy), vz: r2(vz) });
	}
	// ---- getting hurt
	harm(p, dmg, by) { if (p.down || p.mode === 'swim') return; p.hp -= dmg; p.hurtAt = this.tick; this.say('ouch', { x: p.x, y: p.y + 1.4, z: p.z, i: p.i, fx: by ? r2(by.x) : 0, fz: by ? r2(by.z) : 0 }); if (p.hp > 0) return; p.hp = 0; p.down = true; p.help = 0; p.downs++; this.drop(p); this.say('down', { x: p.x, y: p.y, z: p.z, i: p.i }); }
	bite(z, p) { const h = p.hold; if (h && this.kind(h) === 'z' && h !== z) { const dx = z.x - p.x, dz = z.z - p.z, d = hyp(dx, dz) || 1; if ((dx * -Math.sin(p.in.yaw) + dz * -Math.cos(p.in.yaw)) / d > 0.35) { this.say('block', { x: h.x, y: h.y + 1, z: h.z, i: p.i }); if (Zo.hurt(this, h, ZOMBIE.dmg, p.id)) this.drop(p); return; } } this.harm(p, ZOMBIE.dmg, z); }
	bowl(z, p, v, s, self) { // something loose and fast goes through the crowd
		for (const o of this.zombies.values()) if (o !== self && Zo.standing(o) && Math.abs(o.x - p.x) < 0.8 && Math.abs(o.z - p.z) < 0.8 && Math.abs(o.y + 0.9 - p.y) < 1.2) { const dx = o.x - p.x, dz = o.z - p.z; Zo.knock(this, o, v.x * 0.65 + dx * 4, 2.5 + s * 0.12, v.z * 0.65 + dz * 4, { by: z.by, dmg: s * 1.1 }); this.say('thump', { x: o.x, y: o.y + 1, z: o.z, v: r2(s) }); const b = z.body; if (b) b.setLinvel(V(v.x * 0.9, v.y, v.z * 0.9), true); }
		if (s > 6) for (const f of this.players) if (f && f.id !== z.by && f.mode !== 'held' && f.mode !== 'swim' && this.tick > (f.bumped || 0) && Math.abs(f.x - p.x) < 0.75 && Math.abs(f.z - p.z) < 0.75 && Math.abs(f.y + 0.9 - p.y) < 1.2) { f.bumped = this.tick + 30; this.push(f, v.x * 0.45, 3, v.z * 0.45); this.say('bump', { x: f.x, y: f.y + 1, z: f.z, i: f.i }); }
	}
	// ---- one tick
	step() {
		this.tick++; const env = this.env(); this.puddles = this.puddles.filter((q) => --q.t > 0); for (const p of this.players) if (p) this.person(p, env); for (const p of this.players) if (p && p.held && !p.held.held) this.carry(p.held);
		for (const p of this.players) if (p && p.hold && this.kind(p.hold) !== 'p') this.carry(p);
		if (this.o.zombies !== false) Zo.step(this); this.w.step(); this.things(); if (this.o.waves) this.waves();
		const all = this.players.filter(Boolean); if (!this.over && all.length && all.every((p) => p.down)) { this.over = this.tick; this.say('over', { wave: this.wave, kills: this.kills }); }
		for (const p of all) if (p.pushed) { const q = p.pushed; p.pushed = null; if (hyp(q.x, q.y, q.z) > 0.02) this.say('push', { i: p.i, vx: r2(q.x), vy: r2(q.y), vz: r2(q.z) }); }
	}
	carry(h) { const o = h.hold; if (!o) return; const k = this.kind(o), at = k === 'p' ? this.release(h, o) : holdAt({ ...h, yaw: h.in.yaw }, k); at.x = clamp(at.x, 0.3 - ROOM.x, ROOM.x - 0.3); at.z = clamp(at.z, 0.3 - ROOM.z, ROOM.sea - 0.3); o.x = at.x; o.y = k === 'z' ? at.y - 0.92 : at.y; o.z = at.z; if (k === 'z') { o.yaw = h.in.yaw; if (++o.t > HOLD.max) this.drop(h); } if (k === 'p') { o.vx = h.vx; o.vy = h.vy; o.vz = h.vz; if (o.hold) this.carry(o); } }
	person(p, env) {
		const c = CLASSES[p.cls], a = p.in; p.age++; p.yaw = a.yaw; if (p.wet > 0) p.wet--; if (p.fish > 0) p.fish--; if (p.reload > 0 && --p.reload === 0) p.ammo = c.gun.mag; if (!p.down && this.tick - p.hurtAt > PLAYER.regenWait) p.hp = Math.min(c.hp, p.hp + PLAYER.regen * DT);
		if (p.mode === 'walk') {
			const q = p.claim; p.claim = null; if (q) { const d = hyp(q.x - p.x, q.z - p.z); if (d < 1.6 && Math.abs(q.y - p.y) < 2.2) { p.far = 0; p.x = q.x; p.y = q.y; p.z = q.z; p.vx = q.vx; p.vy = q.vy; p.vz = q.vz; p.on = q.on; collide(p, PLAYER.r, p.down ? 1 : PLAYER.h); const g = ground(p.x, p.z, p.y + 0.6, 0.2); if (g > p.y && g - p.y < 0.6) p.y = g; } else if (++p.far > 12) { p.vx = p.vy = p.vz = 0; this.mode(p, 'walk', { fix: 1 }); } }
			walk(p, a, c.speed * (p.hold ? 0.85 : 1), env, p.down);
		} else if (p.mode === 'fly') {
			const v = [p.vx, p.vy, p.vz], s = hyp(...v), done = fly(p, a, env); if (p.wall) this.say('bonk', { x: p.x, y: p.y + 1, z: p.z, v: 8, i: p.i }); for (const z of this.zombies.values()) if (Zo.standing(z) && hyp(z.x - p.x, z.z - p.z) < LAND.sweep && z.y + 1.8 > p.y && z.y < p.y + 1.6) { Zo.knock(this, z, v[0] * 0.6 + (z.x - p.x) * 4, 3, v[2] * 0.6 + (z.z - p.z) * 4, { by: p.id, dmg: LAND.dmg }); this.say('thump', { x: z.x, y: z.y + 1, z: z.z, v: r2(s) }); }
			for (const f of this.players) if (f && f !== p && f.id !== p.by && f.mode === 'walk' && this.tick > (f.bumped || 0) && hyp(f.x - p.x, f.z - p.z) < 0.9 && Math.abs(f.y - p.y) < 1.5) { f.bumped = this.tick + 30; this.push(f, v[0] * 0.4, 3, v[2] * 0.4); this.say('bump', { x: f.x, y: f.y + 1, z: f.z, i: f.i }); }
			if (done || p.age > 8 * TPS) this.landed(p, s);
		} else if (p.mode === 'held') { if (!p.held || p.held.hold !== p) { p.held = null; this.mode(p, 'walk'); } else if (p.age > HOLD.max) { const h = p.held; this.free(p); this.mode(p, 'walk'); this.say('tired', { x: h.x, y: h.y + 1, z: h.z, i: h.i }); } }
		else if (swim(p)) { p.fish = SWIM.fish; p.wet = SWIM.wet; p.immune = this.tick + HOLD.again; this.mode(p, 'walk'); this.say('ashore', { x: p.x, y: p.y, z: p.z, i: p.i }); }
		if (p.mode !== 'swim' && p.y < SWIM.y) { this.drop(p); if (p.held) this.free(p); this.say('splash', { x: p.x, y: ROOM.water, z: p.z, i: p.i }); this.mode(p, 'swim'); }
		if (!Number.isFinite(p.x + p.y + p.z + p.vx + p.vy + p.vz)) { p.x = SPAWNS[p.i][0]; p.z = SPAWNS[p.i][1]; p.y = p.vx = p.vy = p.vz = 0; this.mode(p, 'walk'); }
		if (slick(this.puddles, p.x, p.y, p.z)) p.wet = Math.max(p.wet, 240);
		p.hosing = c.toy === 'hose' && a.hose && !p.down && p.mode !== 'swim' && (p.hosing ? p.tank > 0 : p.tank > 40); if (p.hosing) { p.tank--; this.hose(p); } else p.tank = Math.min(HOSE.tank, p.tank + HOSE.refill);
		if (a.help && !p.down && p.mode === 'walk' && !p.hold) { let f = null; for (const q of this.players) if (q && q.down && q.mode === 'walk' && hyp(q.x - p.x, q.y - p.y, q.z - p.z) < HELP.r && (!f || q === p.helping)) f = q; if (f !== p.helping) p.helping = f; if (f) { f.helped = this.tick; f.help += 1; if (f.help >= HELP.need) { f.down = false; f.hp = PLAYER.up; f.help = 0; f.hurtAt = this.tick; f.immune = 0; p.helping = null; this.say('getup', { x: f.x, y: f.y, z: f.z, i: f.i, by: p.i }); } } } else p.helping = null;
		if (p.down && p.help > 0 && this.tick - (p.helped || 0) > 1) p.help = Math.max(0, p.help - 3);
	}
	landed(p, s) {
		p.immune = this.tick + HOLD.again; let n = 0; for (const z of this.zombies.values()) { const dx = z.x - p.x, dz = z.z - p.z, d = hyp(dx, dz) || 0.01; if (d > LAND.r || Math.abs(z.y - p.y) > 1.6 || !(Zo.standing(z) || z.st === Zo.DOWN)) continue; const k = 1 - (d / LAND.r) * 0.5; Zo.knock(this, z, (dx / d) * LAND.push * k, 4 * k, (dz / d) * LAND.push * k, { by: p.id, dmg: LAND.dmg }); n++; }
		this.mode(p, 'walk', { land: 1 }); this.say('land', { x: p.x, y: p.y, z: p.z, i: p.i, n, v: r2(s) });
	}
	hose(p) { // water moves whatever it meets, wets it, and leaves a puddle where it comes down
		const o = eyeOf(p); o.y -= 0.25; const d = look(p.in.yaw, p.in.pitch), wall = ray(o, d, HOSE.r), hit = (x, y, z) => { const k = hoseAt(o, d, x, y, z); return k && hyp(x - o.x, y - o.y, z - o.z) < wall + 0.9 ? k : 0; }, up = Math.max(0, d.y) * 0.6 + 0.12;
		for (const z of this.zombies.values()) { if (z.st === Zo.HELD) continue; const k = hit(z.x, z.y + (Zo.standing(z) ? 1 : 0.3), z.z); if (!k) continue; z.wet = 300; const f = HOSE.push * k * DT; if (z.st === Zo.LOOSE) { const v = z.body.linvel(); z.body.setLinvel(V(v.x + d.x * f, v.y + (d.y * 0.8 + 0.1) * f, v.z + d.z * f), true); z.by = p.id; } else { z.by = p.id; if (hyp(z.vx, z.vz) < 9) { z.vx += d.x * f * 1.35; z.vz += d.z * f * 1.35; } if (z.st === Zo.CLIMB) { z.st = Zo.STUM; z.t = 20; z.vx += d.x * 3; z.vz += d.z * 3; } else if (z.st === Zo.RUN || z.st === Zo.ATK) { z.st = Zo.STUM; z.t = 6; } else if (z.st === Zo.STUM) { z.t = Math.max(z.t, 5); if (this.rnd() < 0.02 * k) Zo.knock(this, z, z.vx + d.x * 3, 2.5, z.vz + d.z * 3, { by: p.id }); } } }
		for (const f of this.players) if (f && f !== p && f.mode !== 'held' && f.mode !== 'swim') { const k = hit(f.x, f.y + 0.9, f.z); if (k) { f.wet = 300; const q = HOSE.friend * k * DT; if (hyp(f.vx, f.vz) < 12 || f.mode === 'fly') this.push(f, d.x * q * (f.on ? 1.7 : 1), f.on ? 0 : (d.y + 0.25) * q, d.z * q * (f.on ? 1.7 : 1)); } }
		for (const t of this.props) if (!t.held && !t.gone) { const k = hit(t.x, t.y, t.z); if (k) { const v = t.body.linvel(), q = ((HOSE.push * 22) / t.m) * k * DT; if (hyp(v.x, v.z) < 9) t.body.setLinvel(V(v.x + d.x * q, v.y + up * q, v.z + d.z * q), true); t.by = p.id; } }
		if (this.tick % HOSE.drop === 0) this.wetSpot(o, d, wall);
	}
	wetSpot(o, d, wall) {
		const l = Math.min(wall, HOSE.r * 0.8) - 0.15, x = o.x + d.x * l, z = o.z + d.z * l, y = ground(x, z, o.y + d.y * l + 0.3, 0.05); if (y < -1) return; let near = null; for (const q of this.puddles) if (Math.abs(q.y - y) < 0.4 && hyp(q.x - x, q.z - z) < q.r * 0.8) { near = q; break; }
		if (near) { near.r = Math.min(HOSE.max, near.r + HOSE.grow * 0.5); near.t = HOSE.life; return; } this.puddles.push({ x: r2(x), y: r2(onRamp(x, z) ? y : y), z: r2(z), r: HOSE.puddle, t: HOSE.life }); if (this.puddles.length > HOSE.many) this.puddles.shift();
	}
	things() {
		for (const t of this.props) {
			if (t.held) continue; if (t.gone) { if (--t.gone === 0) { this.put(t); this.say('back', { x: t.home[0], y: 0.5, z: t.home[1] }); } continue; } const p = t.body.translation(), v = t.body.linvel(), s = hyp(v.x, v.y, v.z); t.x = p.x; t.y = p.y; t.z = p.z; const dv = hyp(v.x - t.pv.x, v.y - t.pv.y, v.z - t.pv.z); t.pv = { x: v.x, y: v.y, z: v.z }; if (dv > 4) this.say('clang', { x: p.x, y: p.y, z: p.z, v: r2(dv) }); if (s > 4) this.bowl(t, p, v, s, t);
			t.col.setFriction(slick(this.puddles, p.x, p.y - t.h, p.z) ? 0.02 : 0.6);
			if (p.y < ROOM.water - 0.3 || !Number.isFinite(p.x + p.y + p.z) || Math.abs(p.x) > ROOM.x + 1 || p.z < -ROOM.z - 1) { this.say('splash', { x: num(p.x, -20, 20), y: ROOM.water, z: num(p.z, -14, 24) }); t.gone = 150; t.body.setLinvel(V(), true); t.body.setEnabled(false); t.y = -9; continue; }
			for (const q of this.players) if (q && q.mode === 'walk') { const dx = p.x - q.x, dz = p.z - q.z, d = hyp(dx, dz); if (d < t.r + PLAYER.r + 0.08 && d > 0.01 && Math.abs(p.y - q.y - 0.7) < 0.9) { const k = Math.max(0, (q.vx * dx + q.vz * dz) / d - (v.x * dx + v.z * dz) / d); if (k > 0.3) t.body.applyImpulse(V((dx / d) * k * t.m * 0.25, 0, (dz / d) * k * t.m * 0.25), true); } }
		}
	}
	waves() {
		if (this.over) return; const there = this.players.filter(Boolean).length; if (!there) return; let n = 0; for (const z of this.zombies.values()) if (Zo.alive(z)) n++; this.alive = n;
		if (this.gap > 0) { if (--this.gap === 0) { this.wave++; this.queue = Math.round((WAVE.first + WAVE.more * (this.wave - 1)) * (1 + WAVE.friend * (there - 1))); this.say('wave', { n: this.wave }); } return; }
		if (this.queue > 0) { if (--this.next <= 0 && this.zombies.size < ZOMBIE.max) { // a clump at a time from one gate: a crowd is what the toys are for
			this.next = WAVE.every; const g = [...GATES].sort((a, b) => this.nearest(b) - this.nearest(a)).slice(0, 3), [x, z] = g[(this.rnd() * g.length) | 0], back = Math.sign(-x) * (z > -13 ? 1 : 0);
			for (let i = 0; i < WAVE.clump && this.queue > 0 && this.zombies.size < ZOMBIE.max; i++) { Zo.spawn(this, x + back * (this.rnd() * 2.5), z + (this.rnd() - 0.5) * 2.4 + (back ? 0 : 1.2)); this.queue--; } } } else if (n <= 2) this.gap = WAVE.gap;
	}
	nearest([x, z]) { let d = 1e9; for (const p of this.players) if (p) d = Math.min(d, hyp(p.x - x, p.z - z)); return d; }
	pub() { return { wave: this.wave, kills: this.kills, over: this.over ? 1 : 0, left: (this.alive || 0) + this.queue, pud: this.puddles.map((q) => [q.x, q.y, q.z, Math.round(q.r * 20) / 20]), who: this.players.map((p) => p && { n: p.name, c: p.cls, k: p.kills, d: p.downs, t: p.throws }) }; }
}
