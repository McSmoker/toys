// Computer players. They get exactly what a person's screen gets (view.js) and then throw away what a person could not have
// made out: too dark, too far, or behind them. Four styles; `over` bends one of them for the balance tests.
import { N, BOAT, TPS } from '../data/numbers.js';
import { FISH } from '../data/fish.js';
import { rnd, between, chance, clamp, turn, yawTo, pitchTo, dirOf, len, lerp } from './math.js';
import { edge, wall, face, reef, bottom, overReef, ladderAt, outletAt, sight, room, LIP, EDGE } from './world.js';
import { GEAR } from '../data/gear.js';

export const STYLES = {
	// depth: metres it hunts at. nerve: how much fear it stands. wait: seconds after the horn it waits for others once aboard.
	// again: how likely it takes one more dive after the horn. lag: seconds before it believes the anchor chain. early: seconds before the horn from which it stays aboard.
	// back: seconds after the horn it wants to be aboard. enough: fish it goes home with. help: how readily it shoots the creature off you.
	careful: { depth: [8, 24], nerve: 0.4, wait: 30, back: 14, enough: 3, help: 0.45, clip: 0, spare: 34, skill: 0.03, again: 0.35, early: 8, lag: 1 },
	greedy: { depth: [30, 57], nerve: 0.38, wait: 15, back: 55, enough: 3, help: 0.25, clip: 0.05, spare: 12, skill: 0.035, again: 0.9, early: 0, lag: 2 },
	loyal: { depth: [18, 40], nerve: 0.52, wait: 60, back: 45, enough: 3, help: 1, clip: 0, spare: 24, skill: 0.03, again: 0.75, early: 0, lag: 1.5 },
	rat: { depth: [20, 46], nerve: 0.5, wait: 0, back: 20, enough: 3, help: 0.1, clip: 0.6, spare: 22, skill: 0.035, again: 0.5, early: 0, lag: 1.5 },
};
export const STYLE_NAMES = Object.keys(STYLES);
const WANTS = { careful: ['load', 'torch', 'hose', 'lungs', 'belt'], greedy: ['lungs', 'hose', 'belt', 'load', 'torch'], loyal: ['load', 'hose', 'lungs', 'torch', 'belt'], rat: ['belt', 'load', 'lungs', 'hose', 'torch'] };
// Some crews are bold and some are nervous: one number per evening, the same for all its computer players. One crew in fourteen fears nothing.
export const moodOf = (seed) => { const r = { rng: (seed * 31 + 99) >>> 0 }; return rnd(r) < 0.07 ? 5 : 0.45 + 1.6 * rnd(r); };
export const THINK = 4; // ticks between thoughts

export class Bot {
	constructor(me, style, seed, over = {}) {
		this.me = me; this.style = style; this.o = { ...(STYLES[style] || STYLES.careful), ...over }; const mood = over.mood || 1; this.o.nerve *= mood; this.o.again = Math.min(1, this.o.again * mood); this.o.back *= mood; this.rng = (seed * 7919 + me * 104729 + 17) >>> 0;
		this.yaw = 0; this.pitch = 0; this.fear = 0; this.goal = null; this.goalT = 0; this.t = 0; this.fish = new Map(); this.target = 0; this.aimT = 0; this.torch = false; this.use = false; this.haul = false; this.rest = 0; this.horn = 0; this.quiet = 0; this.hideT = 0; this.react = 0; this.clipT = 0; this.help = null; this.up = false; this.dives = 0; this.anchored = 0; this.crank = 0; this.lamp = null; this.out = []; this.depth = 12;
	}
	// ev: everything since the last thought
	tick(v, ev) {
		this.out = []; this.v = v; this.t += THINK / TPS; const m = v.divers[this.me]; this.p = m; this.i = { f: 0, s: 0, u: 0, sprint: false }; if (!m) return this.out; if (v.phase === 'harbour') { this.town(); return this.out; } if (v.horn && !this.horn) this.horn = this.t; this.fear = Math.max(0, this.fear - 0.012);
		for (const e of ev) this.hear(e);
		if (m.m === 'sit') this.sit(); else if (m.m === 'deck') this.deck(); else if (m.m === 'water') this.water(); else if (m.m === 'drowned') this.ghost(); else { this.setUse(false); this.up = m.m === 'climb' ? false : this.up; }
		this.out.push({ a: 'in', yaw: this.yaw, pitch: this.pitch, ...this.i }); return this.out;
	}
	town() { // once the crates are open: spends what it has, the cheapest wish first, and is ready
		const r = this.v.run; if (!r || this.v.pt < 20 * TPS || r.ready[this.me] || r.day >= r.days) return; const g = r.gear[this.me], wish = (WANTS[this.style] || WANTS.careful).map((id, n) => { const k = GEAR.find((x) => x.id === id), l = g[id] || 0; return { id, n, l, p: k.price[l] }; }).filter((x) => x.p && x.p <= r.bank[this.me]).sort((a, b) => a.l - b.l || a.n - b.n);
		if (wish.length) this.say('buy', { id: wish[0].id }); else this.say('ready', { on: true });
	}
	hear(e) {
		if (e.k === 'call') { const d = len(e.x - this.p.x, e.y - this.p.y, e.z - this.p.z); this.fear = Math.min(1, this.fear + clamp(0.32 - d / 220, 0.05, 0.25)); this.quiet = 0; }
		else if (e.k === 'grab' && e.p !== this.me) { const d = len(e.x - this.p.x, e.y - this.p.y, e.z - this.p.z); this.fear = Math.min(1, this.fear + 0.3); if (d < 32) { this.help = { x: e.x, y: e.y, z: e.z, t: this.t, go: chance(this, this.o.help + (d < N.range ? 0.25 : 0)) }; this.react = between(this, 0.4, 1.3); } }
		else if (e.k === 'blood') this.lastBlood = e;
	}
	say(a, o = {}) { this.out.push({ a, ...o }); }
	setUse(on) { if (this.use !== on) { this.use = on; this.say('use', { on }); } }
	setTorch(on) { if (this.torch !== on) { this.torch = on; this.say('torch', { on }); } }
	setHaul(on) { if (this.haul !== on) { this.haul = on; this.say('haul', { on }); } }
	look(yaw, pitch, rate = 0.55) { this.yaw += clamp(turn(this.yaw, yaw), -rate, rate); this.pitch += clamp(clamp(pitch, -1.4, 1.4) - this.pitch, -rate, rate); }
	lookAt(q, rate) { const p = this.p; this.look(yawTo(q.x - p.x, q.z - p.z), pitchTo(q.x - p.x, q.y - p.y, q.z - p.z), rate); }
	dist(q) { const p = this.p; return len(q.x - p.x, q.y - p.y, q.z - p.z); }
	sees(q, extra = 0) { // light, distance and direction all have to be right
		const p = this.p, dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, d = len(dx, dy, dz) || 1, D = dirOf(this.yaw, this.pitch), c = (dx * D.x + dy * D.y + dz * D.z) / d; if (c > 0.55 && d < sight(q.y, this.v.late) + extra) return true; return this.torch && c > 0.94 && d < this.v.mine.kit.torch - 2 + extra;
	}

	// ---- on the boat
	sit() { if (this.v.boat.helm === this.me) this.i.s = Math.sin(this.t * 0.7 + this.me) * 0.8; if (!this.gaze || this.t > this.gaze.t) this.gaze = { yaw: between(this, -2.6, 2.6), pitch: between(this, -0.35, 0.1), t: this.t + between(this, 1.5, 4.5) }; this.look(this.v.boat.h + this.gaze.yaw, this.gaze.pitch, 0.22); }
	walkTo(q) { const p = this.p, dx = q.x - p.lx, dz = q.z - p.lz, l = Math.hypot(dx, dz); if (l < 0.35) return true; this.look(yawTo(dx, dz) + this.v.boat.h, -0.3, 0.7); if (Math.abs(turn(this.yaw, yawTo(dx, dz) + this.v.boat.h)) < 0.7) this.i.f = clamp(l * 1.5, 0.3, 1); return false; }
	deck() {
		const v = this.v, o = this.o, after = v.horn ? this.t - this.horn : -1, b = v.boat, others = v.divers.filter((d, i) => i !== this.me && d && (d.m === 'deck' || d.m === 'climb')).length; if (this.up) { this.up = false; this.rest = this.t + between(this, 1.5, 5) + this.fear * 10; } this.setTorch(false); this.goalFish = null; this.haul = false; this.help = null;
		if (v.phase !== 'dive') { this.setUse(false); return this.sit(); }
		const crate = v.mine.crate.reduce((n, f) => n + f.value, 0); if (v.horn && this.more === undefined) this.more = this.dives + (chance(this, o.again) ? (chance(this, o.again * 0.5) ? 2 : 1) : 0); const last = v.horn && (this.dives >= this.more || after > 120) && !(crate === 0 && after < 60);
		if (!v.horn || !last) { // go in again?
			this.setUse(false); if (v.horn && this.fear > o.nerve) return this.goHome(after, others); if (this.fear > o.nerve * 0.5) this.rest = Math.max(this.rest, this.t + 3); if (this.t < this.rest || v.mine.air < 0.99 || v.mine.gun !== 'ready') return this.sit();
			if (!v.horn && v.late > (N.horn - o.early) / (N.horn + N.dark) && crate) return this.sit(); // the horn is near: not worth getting wet
			const out = b.h + (this.p.lx < 0 ? 1 : -1) * 1.1; this.look(out, -0.5, 0.8); if (Math.abs(turn(this.yaw, out)) < 0.4) { this.say('jump'); this.dives++; this.up = true; this.depth = between(this, ...o.depth) * (v.horn ? 0.68 : 1); this.goal = null; this.full = false; this.breath = o.depth[1] > LIP + 4 && chance(this, 0.75); this.side = chance(this, 0.5) ? 1 : -1; } return;
		}
		this.goHome(after, others);
	}
	goHome(after, others) { // leave now, or wait?
		const v = this.v, b = v.boat, o = this.o, all = others === 3, patience = o.wait * (1 - 0.5 * this.fear); if (this.lamp === null) { for (const l of v.lights) if (this.dist({ x: l[1], y: l[2], z: l[3] }) < 26) this.lamp = l[0]; }
		if ((b.state === 'moving' || b.state === 'free') && o.help >= 1 && !this.anchored && !all && after < 130 && v.lights.some((l) => l[2] < 0 && this.dist({ x: l[1], y: l[2], z: l[3] }) < 30)) { this.setUse(false); if (this.walkTo(BOAT.anchor) || v.mine.can === 'anchor') { this.setUse(true); this.dropping = true; } return; } // loyal: a light is still coming
		if (this.dropping) { this.dropping = false; this.anchored = this.t; this.setUse(false); return; }
		if (b.state === 'moving') { this.setUse(false); return this.sit(); }
		if (o.help >= 1 && b.state === 'anchored' && after < 110) { // pull in whoever is still on a hose
			const L = ladderAt(b); let q = null, n = 7; v.hoses.forEach((h, i) => { if (!h || i === this.me) return; const d = len(h[0] - L.x, h[1], h[2] - L.z); if (d > n) { n = d; q = h; } });
			if (q && !(v.mine.can === 'haul' && this.use)) { if (!this.walkTo(BOAT.reel)) { this.setUse(false); return; } const O = outletAt(b); this.look(yawTo(q[0] - O.x, q[2] - O.z), -0.5, 0.8); this.setUse(v.mine.can === 'pull'); return; }
		}
		const go = o.waitAll ? all : all || after > patience; if (!go) { this.setUse(false); return this.sit(); }
		if (b.state === 'anchored') { if (v.mine.can === 'haul') this.setUse(true); else { this.setUse(false); this.walkTo(BOAT.anchor); } } else if (v.mine.can === 'engine') this.setUse(true); else { this.setUse(false); this.walkTo(BOAT.engine); }
	}

	// ---- in the water
	steer(q, sprint = false, rate = 0.5) { // swims to q, around the edge instead of through the rock
		const p = this.p; let w = q; const iAmOver = overReef(p), itIsOver = overReef(q), rim = 4.5 - LIP; if (!iAmOver && itIsOver && p.y < rim - 1) w = { x: p.x * 0.75 + q.x * 0.25, y: rim + 1, z: Math.min(edge(p.x) - 2.2, wall(p.x, p.y) - 1.8) }; else if (iAmOver && !itIsOver && q.y < rim) w = { x: p.x * 0.6 + q.x * 0.4, y: rim + 1, z: edge(p.x) - 3.5 };
		if (iAmOver && this.dist(q) > 2.5) { const D = dirOf(yawTo(w.x - p.x, w.z - p.z), 0), at = (n) => reef(p.x + D.x * n, p.z + D.z * n), g = Math.max(at(0), at(2.5), at(5) - 1.5) + 1.3; if (p.y < g) { this.i.u = 1; if (w.y < p.y) w = { ...w, y: p.y + 0.5 }; } } else if (!iAmOver && !itIsOver && room(p) < 1.1 && this.dist(q) > 3) w = { x: q.x, y: q.y, z: Math.min(q.z, p.z - 2) };
		this.lookAt(w, rate); const off = Math.abs(turn(this.yaw, yawTo(w.x - p.x, w.z - p.z))); this.i.f = off < 1 || len(w.x - p.x, 0, w.z - p.z) < 1.5 ? 1 : 0.25; this.i.sprint = sprint; if (w.y - p.y > 2) this.i.u = 0.6; return this.dist(q);
	}
	homeTime() { const p = this.p, L = ladderAt(this.v.boat); const rim = 5 - LIP; if (overReef(p) || p.y > rim) return this.dist(L) / 2.05; const e = { x: p.x, y: rim, z: edge(p.x) - 2 }; return (len(0, p.y - rim, p.z - e.z) + len(e.x - L.x, rim, e.z - L.z)) / 2.05; }
	toAir(home, sprint) { // off the hose: back to its end, or up, whichever is nearer
		const p = this.p, h = this.v.hoses[this.me]; if (!h || home < 6) return this.toLadder(sprint); const q = { x: h[0], y: h[1], z: h[2] }, n = this.dist(q); if (n / 2.05 > -p.y / 2 + 5) { if (home > this.v.mine.air * this.v.mine.kit.lungs - 2) { this.setUse(false); this.steer({ x: p.x, y: 0, z: p.z - 1 }, sprint); this.i.u = 1; return; } return this.toLadder(sprint); }
		if (this.v.mine.can === 'hookup') { this.setUse(true); this.lookAt(q); this.i.f = 0; return; } this.setUse(false); if (n > 3) this.steer(q, sprint); else { this.lookAt(q); this.i.f = 0.7; }
	}
	toLadder(sprint) {
		const L = ladderAt(this.v.boat), p = this.p, flat = Math.hypot(L.x - p.x, L.z - p.z); this.up = true; if (this.v.mine.gun === 'hooked' && flat < 5) { this.say('cut'); this.haul = false; } if (flat < N.ladderNear - 0.2 && p.y > -2.4) { this.setUse(true); this.lookAt(L); this.i.f = 0.2; return; } this.setUse(false);
		// from below: come up beside the hull, not under it
		const c = Math.cos(this.v.boat.h), s = -Math.sin(this.v.boat.h), away = flat < 7 && p.y < -2.6 ? 1.2 : 0; this.steer({ x: L.x + c * away, y: L.y - 0.4, z: L.z + s * away }, sprint);
	}
	water() {
		const v = this.v, m = v.mine, o = this.o, p = this.p, on = m.hose.on, air = on ? 999 : m.air * m.kit.lungs, late = v.horn ? this.t - this.horn : -1, home = this.homeTime(), belt = p.belt.length; if (this.use && !['climb', 'clip', 'hookup', 'unhook'].includes(m.can)) this.setUse(false);
		if (m.left) { this.setUse(false); this.setTorch(true); if (p.y < -2) this.steer({ x: p.x, y: -0.5, z: p.z + 3 }); else this.lookAt({ x: v.boat.x, y: 1, z: v.boat.z }, 0.2); return; }
		// senses
		if (m.hush) this.fear = Math.min(1, this.fear + 0.03); const B = v.beast && this.dist(v.beast) < 16 && (this.dist(v.beast) < 11 || this.sees(v.beast, 4)) ? v.beast : null; if (B) { this.fear = Math.min(1, this.fear + 0.06); }
		this.setTorch(!(this.hideT > this.t) && (p.y < -13 || v.late > 0.45)); const panic = this.fear > 0.75;
		// a friend in its mouth
		if (this.help && this.t - this.help.t < 4.6 && this.help.go) {
			const q = B || this.help; if (m.gun === 'ready') { const d = this.dist(q); this.lookAt(q, 0.6); if (d < N.range - 0.5) { this.i.f = 0.3; if (this.t - this.help.t > this.react) { this.shoot(q, 0.05); this.help = null; } } else this.steer(q, true); return; } if (m.gun === 'hooked') { this.say('cut'); this.haul = false; }
		}
		if (m.gun === 'hooked') return this.fight(air, home); this.haul = false;
		// breath first
		if (!on && !m.left) { const h = v.hoses[this.me], back = Math.min(h ? this.dist({ x: h[0], y: h[1], z: h[2] }) / 2.05 : 99, -p.y / 2); if (air < back * 1.2 + 3 + o.spare * 0.2 || belt >= 2 || this.fear > o.nerve) this.up2 = true; if (this.up2 && !(p.y > -2 && home < 5)) return this.toAir(home, panic || air < back + 3); } else this.up2 = false;
		if (on && m.hose.taut && !m.hose.reel && !this.up2) { // the end of the hose: off it, or not
			if (m.can === 'unhook' && this.breath && belt < 2 && this.fear < o.nerve * 0.6 && m.air > 0.98 && !v.horn) { this.setUse(true); this.goal = null; return; } if (this.t > (this.shy || 0)) { this.shy = this.t + 5; this.target = 0; this.goal = null; this.depth = Math.max(8, this.depth - 3); }
		}
		if (v.horn && v.boat.state !== 'anchored') { this.heard ??= this.t + o.lag * rnd(this) * 2; if (this.t > this.heard) return this.toLadder(home > 4); } else this.heard = undefined; // the chain or the engine: go, once it sinks in
		if (B && B.held < 0 && this.dist(B) < 13) { // it is here
			if (this.hideT > this.t) { this.i.f = room(p) > 1.4 ? 0.35 : 0; return; } if (belt && this.fear > o.nerve + 0.12 && !o.noDrop) { this.say('drop', { all: true }); this.hideT = 0; return this.toLadder(true); } if (!belt && home > 12 && room(p) < 4 && chance(this, 0.5)) { this.hideT = this.t + 9; this.wallward(); return; } return this.toLadder(true);
		}
		if (this.hideT > this.t) { if (m.hush) { this.wallward(); return; } this.hideT = 0; }
		if (this.fear > o.nerve && (belt || m.hush || this.fear > 0.9)) return this.toLadder(m.hush && air > home * 1.6);
		if (late > 0 && home > o.back - late) return this.toLadder(late > o.back + 40); if (belt >= o.enough || p.belt.reduce((n, k) => n + FISH[k].bleed, 0) > 1.15) this.full = true; if (!belt) this.full = false; if (this.clip(belt)) return; if (this.full) return this.toLadder(false);
		if (this.t < (this.shy || 0) - 2) { this.setUse(false); return void this.steer({ x: p.x * 0.7, y: p.y + 6, z: p.z + 10 }); } if (this.near()) return; this.hunt(air, home);
	}
	wallward() { const p = this.p, over = overReef(p), q = over ? { x: p.x, y: reef(p.x, p.z), z: p.z } : { x: p.x, y: p.y, z: wall(p.x, p.y) }; if (this.use) this.setUse(false); this.setTorch(false); this.lookAt(q); this.i.f = room(p) > 1.2 ? 0.45 : 0; }
	near() { // loyal ones do not stray far from a friend's light
		if (this.o.help < 1 || this.target) return false; let q = null, n = 99; this.v.divers.forEach((d, i) => { if (i === this.me || !d || d.m !== 'water') return; const k = this.dist(d); if (k < n) { n = k; q = d; } }); if (!q) for (const l of this.v.lights) { const c = { x: l[1], y: l[2], z: l[3] }, k = this.dist(c); if (c.y < 0 && k < n) { n = k; q = c; } }
		if (q && n > 13 && n < 40 && q.y > -this.o.depth[1] - 8) { this.steer({ x: q.x, y: q.y + 1, z: q.z - 1 }); return true; } if (q && n <= 13) this.depth = lerp(this.depth, -q.y, 0.05); return false;
	}
	clip(belt) {
		if (!belt || !this.o.clip || this.t < this.clipT) return false; const all = this.o.clip >= 1; let q = null, n = all ? 16 : 10; this.v.divers.forEach((d, i) => { if (i === this.me || !d || d.m !== 'water' || d.belt.length >= 6 || d.y > -1.8) return; const k = this.dist(d); if (k < n && (this.sees(d, 3) || k < 3)) { n = k; q = d; } });
		if (!q) { if (this.use) this.setUse(false); return false; } if (!this.clipGo) { if (!all && !chance(this, this.o.clip * 0.25)) { this.clipT = this.t + 5; return false; } this.clipGo = this.t; } if (this.t - this.clipGo > 14) { this.clipGo = 0; this.clipT = this.t + 20; this.setUse(false); return false; }
		const D = dirOf(q.yaw, q.pitch), at = { x: q.x - D.x * 1.1, y: q.y - D.y * 1.1, z: q.z - D.z * 1.1 }; if (this.v.mine.can === 'clip') { this.setUse(true); if (n > 1.4) this.steer(q, true); else { this.lookAt(q); this.i.f = clamp(q.v / 2.2, 0.1, 1); } if (this.v.mine.did > N.clip - 0.3) { this.clipGo = 0; this.clipT = this.t + (all ? 4 : 45); } } else { this.setUse(false); this.steer(at, n > 2); } return true;
	}
	shoot(q, wobble) { const p = this.p, a = this.o.skill + wobble * (0.4 + this.fear), yaw = yawTo(q.x - p.x, q.z - p.z) + (rnd(this) - 0.5) * 2 * a, pitch = pitchTo(q.x - p.x, q.y - p.y, q.z - p.z) + (rnd(this) - 0.5) * 2 * a + 0.012; this.yaw = yaw; this.pitch = clamp(pitch, -1.4, 1.4); this.say('shoot', { x: p.x, y: p.y, z: p.z, yaw, pitch }); }
	fight(air, home) { // haul, and swim up against it
		const f = this.v.fish; let q = null; for (let i = 0; i < f.length; i += 6) if (f[i] === this.p.hook) q = { x: f[i + 2] / 100, y: f[i + 3] / 100, z: f[i + 4] / 100 }; this.target = 0; if (air < Math.min(home, -this.p.y / 2) * 1.05 + 5 || (this.v.mine.hush && this.fear > this.o.nerve + 0.25)) { this.say('cut'); this.haul = false; return; }
		this.setHaul(true); if (q) this.lookAt(q); this.i.f = -0.8; this.i.u = q && q.y < this.p.y ? 1 : 0.2;
	}
	hunt(air, home) {
		const v = this.v, p = this.p, o = this.o, f = v.fish; let best = null, top = 0; const now = new Map();
		for (let i = 0; i < f.length; i += 6) {
			const q = { id: f[i], k: f[i + 1] & 31, x: f[i + 2] / 100, y: f[i + 3] / 100, z: f[i + 4] / 100 }; if (f[i + 1] & 32) continue; const old = this.fish.get(q.id); if (!this.sees(q) && !(q.id === this.target && this.dist(q) < 12)) continue;
			q.vx = old ? (q.x - old.x) * (TPS / THINK) : 0; q.vy = old ? (q.y - old.y) * (TPS / THINK) : 0; q.vz = old ? (q.z - old.z) * (TPS / THINK) : 0; now.set(q.id, q); const k = FISH[q.k], d = this.dist(q); if (-q.y > Math.max(o.depth[1], this.depth) + 6 || (o.depth[1] < 14 && -q.y > 13.5)) continue; if (this.t < (this.shy || 0) || (v.mine.hose.on && !this.breath && len(q.x, q.y, q.z) > v.mine.hose.cur + 3)) continue; if (p.belt.length === v.mine.kit.belt - 1 && k.value < 8) continue; if (this.depth > 22 && k.band[1] < this.depth * 0.75) continue; const w = (k.value / (5 + d)) * (q.id === this.target ? 1.8 : 1) * (k.band[0] > this.depth - 22 ? 1 : 0.3); if (w > top) { top = w; best = q; }
		}
		this.fish = now;
		if (best && v.mine.gun !== 'back') {
			if (best.id !== this.target) { this.target = best.id; this.aimT = 0; this.chase = this.t; } const d = this.dist(best), t = d / 27, at = { x: best.x + best.vx * t, y: best.y + best.vy * t, z: best.z + best.vz * t }, k = FISH[best.k], from = Math.min(8.5, 3 + k.near * 0.8 + k.size);
			if (this.t - this.chase > 16) { this.target = 0; this.depth = clamp(this.depth + between(this, -5, 5), ...o.depth); } else {
				if (d > from) this.steer(at, false); else { this.lookAt(at, 0.6); this.i.f = d < 2 ? -0.5 : 0.1; } if (d < from + 1 && v.mine.gun === 'ready' && Math.abs(turn(this.yaw, yawTo(at.x - p.x, at.z - p.z))) < 0.12) { this.aimT += THINK / TPS; if (this.aimT > 0.35) { this.shoot(at, 0.03); this.aimT = 0; } } return;
			}
		}
		this.target = 0;
		if (!this.goal || this.t > this.goalT || this.dist(this.goal) < 3) { // go and look somewhere else at this depth
			this.goalT = this.t + 22; if (chance(this, 0.2)) this.side = -this.side; if (Math.abs(p.x) > 34) this.side = -Math.sign(p.x); const can = this.depth, y = -can, far = v.mine.hose.on ? v.mine.hose.cur - 3 : 60, lim = Math.min(44, Math.sqrt(Math.max(36, far * far - y * y - (can > 13 ? face(0, y) ** 2 : 100)))), x = clamp(p.x + (this.side || 1) * between(this, 7, 15), -lim, lim);
			if (can < 13) { const z = between(this, -26, 12); this.goal = { x, y: Math.max(y, reef(x, z) + 1.6), z }; } else {
				this.goal = { x, y: Math.max(y, bottom(x, EDGE - 19) + 1.6), z: can > 66 ? EDGE - 19 : face(x, y) - between(this, 3, 6) }; // or somewhere on the terraces that is about as deep
				if (can < LIP) for (let n = 0; n < 6; n++) { const qx = clamp(p.x + between(this, -24, 24), -80, 80), qz = clamp(p.z + between(this, -34, 24), EDGE, -14), g = reef(qx, qz); if (-g > can - 5 && -g < can + 9 && len(qx, y, qz) < far) { this.goal = { x: qx, y: Math.max(y, g + 1.8), z: qz }; break; } }
			}
		}
		this.steer(this.goal); const sweep = Math.sin(this.t * 1.1 + this.me) * 0.5; this.yaw += sweep * 0.3;
	}

	// ---- drowned
	ghost() { // hangs about where the lights are, and calls now and then
		this.setUse(false); this.torch = false; this.haul = false; const v = this.v; let q = null, n = 999; for (const l of v.lights) { const c = { x: l[1], y: l[2], z: l[3] }, d = this.dist(c); if (c.y < 0 && d < n) { n = d; q = c; } } if (q && n > 18) this.steer({ x: q.x + 9, y: q.y - 6, z: q.z - 9 }); else if (!this.goal || this.t > this.goalT) { this.goalT = this.t + 9; const x = between(this, -30, 30), z = between(this, EDGE - 6, -30); this.goal = { x, y: reef(x, z) + between(this, 3, 8), z }; } else this.steer(this.goal);
		if (this.t > (this.sing || 0)) { this.sing = this.t + between(this, 22, 50); if (q && n < 45) this.say(chance(this, 0.65) ? 'call' : 'flick'); }
	}
}
