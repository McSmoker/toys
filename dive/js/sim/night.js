// The rules of one evening. createNight(), then step(night, actions) twenty times a second. An action is [seat, { a, ... }].
// Everything that happened is in .log (the truth, for the harbour); what can be noticed this tick is in .ev.
import { N, TPS, DT, BOAT } from '../data/numbers.js';
import { FISH } from '../data/fish.js';
import { clamp, dist, turn, yawTo, dirOf, len, toSegment, xyz } from './math.js';
import { clear, hull, toWorld, ladderAt, outletAt, inRock } from './world.js';
import { swim, walk, tugOf, flySpear, loadOf } from './swim.js';
import { stock, fishTick, hooked } from './fish.js';
import { makeBeast, beastTick, hearNoise, smellBlood, hit as hitBeast, touches } from './beast.js';
import { harbour } from './truths.js';
import { createRun, settle, buy, lastDay } from './run.js';
import { kitOf } from '../data/gear.js';

const T = (sec) => Math.round(sec * TPS), ok = (...v) => v.every((x) => typeof x === 'number' && Number.isFinite(x));
export const late = (s) => clamp(s.clock / T(N.horn + N.dark), 0, 1);
export const alive = (d) => d.mode !== 'drowned';
export const aboard = (d) => d.mode === 'deck' || d.mode === 'climb';
export const bleedOf = (d) => d.belt.reduce((n, f) => n + FISH[f.k].bleed, 0);

export function createNight({ seed = 1, seats, skip = '', run = null }) {
	run ||= createRun(seats.length); const s = {
		run, bold: 1 + N.beast.bolder * (run.day - 1), offHose,
		seed, rng: Math.imul(seed, 2654435761) >>> 0, tick: 0, phase: 'out', pt: 0, clock: 0, ev: [], log: [], fish: [], fid: 0, drops: [], blood: [], lid: 0, horn: false, still: 0, end: null, haulRate: N.haul, lineMax: N.range + 1, drown, letGo,
		boat: { x: -14, z: 178, h: 0, v: 7.5, state: 'out', up: 0, by: -1, helm: 0, steer: 0, mt: 0 },
	};
	s.divers = seats.map((p, i) => { const kit = kitOf(run.gear[i]); return {
		i, name: p.name, mode: 'sit', x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, lx: BOAT.seats[i].x, lz: BOAT.seats[i].z, yaw: 0, pitch: 0, by: 0, bp: 0, kick: i, in: { yaw: 0, pitch: 0, f: 0, s: 0, u: 0, sprint: false }, own: false, sprinting: false,
		torch: false, light: 0, kit, hose: { on: false, out: false, x: 0, y: 0, z: 0, cur: kit.hose, taut: false, reel: false }, against: false, whom: -1, tug: null, air: kit.lungs, belt: [], crate: [], gun: 'ready', gt: 0, spear: null, last: null, hook: 0, line: 0, pull: 0, haul: false, use: false, doing: '', did: 0, shotAt: -99, stage: 0, stageT: 0, bud: 3, fix: null,
		left: false, home: false, callAt: 0, flickAt: 0, flick: 0, deep: 0, climbs: 0, climbT: 0, hauled: 0, cause: '',
	}; });
	s.beast = makeBeast(); stock(s);
	if (skip) { s.phase = 'dive'; Object.assign(s.boat, { x: 0, z: 0, state: 'anchored', v: 0 }); s.clock = skip === 'horn' ? T(N.horn - 10) : 0; for (const d of s.divers) d.mode = 'deck'; }
	place(s); return s;
}
const phase = (s, p) => { s.phase = p; s.pt = 0; s.ev.push({ k: 'phase', p }); };
function place(s) { for (const d of s.divers) if (d.mode === 'sit' || d.mode === 'deck') { const w = toWorld(s.boat, d.lx, d.lz); d.x = w.x; d.z = w.z; d.y = BOAT.deck + BOAT.eye - (d.mode === 'sit' ? 0.55 : 0); d.vx = d.vy = d.vz = 0; } }
const say = (s, d, k, o = {}) => s.ev.push({ k, p: d.i, x: d.x, y: d.y, z: d.z, ...o }), log = (s, k, o) => s.log.push({ k, t: s.tick, ...o });
const torch = (s, d, on) => { if (on && !d.light) d.light = ++s.lid; if (!on) d.light = 0; d.torch = on; };
const inTheWater = (s) => s.divers.filter((d) => d.mode === 'water' || d.mode === 'held').map((d) => d.i);

function letGo(s, d) { // the line goes slack: whatever was on it swims off
	const f = d.hook && s.fish.find((x) => x.id === d.hook); if (f) { f.mode = 'flee'; f.t = 2; f.thr = d.i; f.on = -1; }
	d.hook = 0; d.haul = false; d.spear = null; if (d.gun === 'hooked' || d.gun === 'out') { d.gun = 'back'; d.gt = 0.6; }
}
// The hose comes off and stays where it was, with its little light. From then on you have one breath.
function offHose(s, d) { const h = d.hose; if (!h.on) return; h.on = h.taut = h.reel = false; h.x = d.x; h.y = d.y; h.z = d.z; clear(h, 0.25); }
const coil = (d) => { Object.assign(d.hose, { on: false, out: false, taut: false, reel: false, cur: d.kit.hose }); };
function hoseTick(s, d) {
	const h = d.hose; if (!h.out) return; const o = outletAt(s.boat), by = s.divers.find((x) => x !== d && x.doing === 'pull' && x.use && x.whom === d.i);
	if (h.on) {
		const n = dist(d, o); if (by && n > 2.4) { const v = d.against ? N.reelFought : N.reel; h.cur = Math.max(2, Math.min(h.cur, n) - v * DT); h.reel = true; if (by.tug) by.tug.n += v * DT; } else { h.reel = false; h.cur = Math.min(d.kit.hose, h.cur + N.payOut * DT); }
		h.taut = n > h.cur - N.taut; h.x = d.x; h.y = d.y; h.z = d.z; return;
	}
	if (!by) return; const n = dist(h, o), k = Math.min(1, (N.reelEmpty * DT) / (n || 1)); h.x += (o.x - h.x) * k; h.y += (o.y - h.y) * k; h.z += (o.z - h.z) * k; clear(h, 0.25);
	if (n < 2.4) { coil(d); by.use = false; by.doing = ''; log(s, 'empty', { who: by.i, whom: d.i }); s.ev.push({ k: 'empty', p: by.i, to: [by.i], n: d.i }); }
}
function whose(s, d) { // the hose you are looking along, from the reel
	const o = outletAt(s.boat); let best = -1, a = 99; for (const x of s.divers) if (x !== d && x.hose.out) { const q = Math.abs(turn(d.yaw, yawTo(x.hose.x - o.x, x.hose.z - o.z))); if (q < a) { a = q; best = x.i; } } return best;
}
function drown(s, d, cause) {
	letGo(s, d); offHose(s, d); torch(s, d, false); d.mode = 'drowned'; d.cause = cause; d.belt = []; d.use = false; d.doing = ''; d.did = 0; d.stage = 0; d.bud = 3; d.callAt = d.flickAt = s.tick + T(4); log(s, 'drown', { who: d.i, cause }); s.ev.push({ k: 'drowned', p: d.i, to: [d.i] });
}
function drop(s, d, all) {
	const list = all ? d.belt.splice(0) : d.belt.splice(-1); for (const f of list) s.drops.push({ id: ++s.fid, k: f.k, value: f.value, by: d.i, x: d.x, y: d.y - 0.4, z: d.z, t: s.tick });
	if (list.length) { log(s, 'drop', { who: d.i, n: list.length }); say(s, d, 'drop', { to: [d.i] }); }
}
function gain(s, d, item) { // on the belt; when it is full, the poorest makes room
	if (d.belt.length >= d.kit.belt) { const low = d.belt.reduce((a, b) => (b.value < a.value ? b : a)); if (low.value >= item.value) return false; d.belt.splice(d.belt.indexOf(low), 1); d.belt.push(low); drop(s, d, false); }
	d.belt.push(item); return true;
}
function hook(s, d, f) { f.mode = 'hook'; f.on = d.i; d.hook = f.id; d.gun = 'hooked'; d.spear = null; d.line = Math.max(1.6, dist(d, f)); s.ev.push({ k: 'hit', p: d.i, x: f.x, y: f.y, z: f.z, n: f.k }); }
function endShot(d, far) { d.spear = null; if (d.gun === 'out') { d.gun = 'back'; d.gt = Math.max(0.25, far / N.returnSpeed); } }
function leaves(s, by) {
	const b = s.boat, water = inTheWater(s); b.state = 'moving'; b.mt = 0; b.v = 0.3; b.by = by; b.helm = by; b.up = 1; log(s, 'engine', { who: by, water }); s.ev.push({ k: 'engine', p: by, x: b.x, y: 0, z: b.z }); for (const d of s.divers) if (d.hose.out) { if (d.hose.on) s.ev.push({ k: 'pop', p: d.i, to: [d.i] }); coil(d); } // the hoses go tight and come off
	hearNoise(s, { x: b.x, y: -5, z: b.z }, 1.1);
}

// What holding E would do right now. Also shown on that player's screen, so it may not give away more than they can see.
export const pullWho = (s, d) => (d.doing === 'pull' && d.did > 0 ? d.whom : whose(s, d));
export function can(s, d) {
	const b = s.boat;
	if (d.mode === 'deck' && s.phase === 'dive') {
		const far = (q) => Math.hypot(d.lx - q.x, d.lz - q.z), n = (q) => far(q) < BOAT.near;
		if (n(BOAT.reel) && far(BOAT.reel) < far(BOAT.engine) && whose(s, d) >= 0) return 'pull';
		if (n(BOAT.anchor)) return b.state !== 'anchored' ? 'anchor' : s.horn ? 'haul' : 'tide';
		if (n(BOAT.engine)) return b.state === 'free' ? 'engine' : b.state === 'anchored' ? (s.horn ? 'stuck' : 'tide') : ''; return '';
	}
	if (d.mode !== 'water') return ''; const L = ladderAt(b);
	if (s.phase === 'dive' && d.y > -2.6 && Math.hypot(d.x - L.x, d.z - L.z) < N.ladderNear) return 'climb'; const h = d.hose; if (h.out && !h.on && dist(h, d) < N.hookNear) return 'hookup'; if (behind(s, d)) return 'clip'; if (s.drops.some((f) => dist(f, d) < N.takeNear)) return 'take'; return h.on && (h.taut || h.reel) ? 'unhook' : '';
}
function behind(s, d) { // the friend whose back is right in front of you
	if (!d.belt.length || d.gun === 'hooked') return null; let best = null, n = N.clipNear;
	for (const o of s.divers) { if (o === d || o.mode !== 'water' || o.belt.length >= o.kit.belt) continue; const q = dist(o, d); if (q >= n) continue; const D = dirOf(o.yaw, o.pitch); if ((d.x - o.x) * D.x + (d.y - o.y) * D.y + (d.z - o.z) * D.z < 0.1 * q) { best = o; n = q; } }
	return best;
}

function act(s, i, a) {
	const d = s.divers[i]; if (!d || !a) return; const wet = d.mode === 'water';
	switch (a.a) {
		case 'in': // a computer player: just the input
			if (!ok(a.yaw, a.pitch)) return; d.in = { yaw: a.yaw, pitch: clamp(a.pitch, -1.5, 1.5), f: clamp(+a.f || 0, -1, 1), s: clamp(+a.s || 0, -1, 1), u: clamp(+a.u || 0, -1, 1), sprint: !!a.sprint }; d.own = false; d.yaw = d.in.yaw; d.pitch = d.in.pitch; return;
		case 'at': { // a person: where their own browser says they are, believed as far as it is possible
			if (!ok(a.x, a.y, a.z, a.yaw, a.pitch, a.vx, a.vy, a.vz)) return; d.own = true; d.yaw = a.yaw; d.pitch = clamp(a.pitch, -1.55, 1.55); d.in.s = clamp(+a.s || 0, -1, 1); d.sprinting = !!a.sprint && wet; d.against = !!a.out; if (ok(a.kick)) d.kick = a.kick;
			if (a.m !== d.mode) return; if (d.mode === 'deck') { d.lx = clamp(a.x, -BOAT.w, BOAT.w); d.lz = clamp(a.z, -BOAT.l, BOAT.l); return; } if (!wet && d.mode !== 'drowned') return;
			const dx = a.x - d.x, dy = a.y - d.y, dz = a.z - d.z, n = len(dx, dy, dz), p = { x: a.x, y: Math.min(a.y, -0.2), z: a.z }; let bad = false; if (n > d.bud) { const k = d.bud / n; p.x = d.x + dx * k; p.y = Math.min(-0.2, d.y + dy * k); p.z = d.z + dz * k; bad = true; } d.bud = Math.max(0, d.bud - n);
			if (inRock(p)) { clear(p, N.radius); bad = true; } if (d.hose.on) { const o = outletAt(s.boat), l = dist(p, o), m = d.hose.cur + 1.5; if (l > m) { for (const c of ['x', 'y', 'z']) p[c] = o[c] + ((p[c] - o[c]) * m) / l; clear(p, N.radius); bad = true; } } d.x = p.x; d.y = p.y; d.z = p.z; const v = Math.min(1, 9 / (len(a.vx, a.vy, a.vz) || 1)); d.vx = a.vx * v; d.vy = a.vy * v; d.vz = a.vz * v; if (bad) d.fix = { n: a.n, x: p.x, y: p.y, z: p.z }; return;
		}
		case 'torch': if (alive(d)) { if (d.torch !== !!a.on) say(s, d, 'click'); torch(s, d, !!a.on); } return;
		case 'use': d.use = !!a.on; if (!d.use) { d.doing = ''; d.did = 0; } return;
		case 'haul': d.haul = !!a.on && d.gun === 'hooked'; return;
		case 'shoot': {
			if (!wet || d.gun !== 'ready' || !ok(a.x, a.y, a.z, a.yaw, a.pitch)) return; const o = dist(a, d) < 2.5 ? a : d, D = dirOf(a.yaw, a.pitch), v = N.spearSpeed; d.gun = 'out'; d.gt = 0; d.shotAt = s.tick;
			d.spear = d.last = { x: o.x, y: o.y, z: o.z, vx: D.x * v + d.vx * 0.5, vy: D.y * v + d.vy * 0.5, vz: D.z * v + d.vz * 0.5, gone: 0, own: !!a.own, from: xyz(o), dir: D }; say(s, d, 'shot'); hearNoise(s, d, 0.02); return;
		}
		case 'hit': { // a person saw their spear hit: is that plausible?
			const q = d.last; if (!wet || !q || !q.own || s.tick - d.shotAt > 40 || (d.gun !== 'out' && d.gun !== 'back') || !ok(a.x, a.y, a.z)) return; const r = N.range + 1, far = { x: q.from.x + q.dir.x * r, y: q.from.y + q.dir.y * r, z: q.from.z + q.dir.z * r }; if (toSegment(a, q.from, far) > 1.9) return;
			if (a.beast) { if (s.beast.body.concat(s.beast).some((b) => dist(b, a) < 5.5)) { endShot(d, dist(a, d)); d.last = null; hitBeast(s, i); } return; }
			const f = s.fish.find((x) => x.id === a.id); if (f && f.mode !== 'hook' && f.mode !== 'gone' && dist(f, a) < N.hitSlack + FISH[f.k].size * 0.5) { d.last = null; hook(s, d, f); } return;
		}
		case 'stop': if (d.spear && d.spear.own) { if (ok(a.p) && s.divers[a.p] && a.p !== i) say(s, d, 'bonk', { p: a.p }); endShot(d, d.spear.gone); } return;
		case 'cut': if (d.gun === 'hooked') { letGo(s, d); log(s, 'cut', { who: i }); } return;
		case 'drop': if (wet) drop(s, d, !!a.all); return;
		case 'jump': if (d.mode === 'deck' && s.phase === 'dive') { // over the side you are looking at
			const l = turn(s.boat.h, d.yaw), side = Math.abs(Math.sin(l)) * BOAT.hullL > Math.abs(Math.cos(l)) * BOAT.hullW, w = side ? toWorld(s.boat, -Math.sign(Math.sin(l)) * (BOAT.hullW + 0.75), d.lz) : toWorld(s.boat, d.lx, -Math.sign(Math.cos(l)) * (BOAT.hullL + 0.75));
			Object.assign(d, { mode: 'water', x: w.x, y: -0.9, z: w.z, vx: (w.x - d.x) * 0.5, vy: -2.4, vz: (w.z - d.z) * 0.5, by: d.yaw, bp: d.pitch, doing: '', did: 0, bud: 3 }); if (s.boat.state !== 'moving') Object.assign(d.hose, { on: true, out: true, cur: d.kit.hose, x: d.x, y: d.y, z: d.z }); say(s, d, 'splash'); log(s, 'jump', { who: i });
		} return;
		case 'call': if (d.mode === 'drowned' && s.tick >= d.callAt) { d.callAt = s.tick + T(N.ghost.wait); s.ev.push({ k: 'call', x: d.x, y: d.y, z: d.z }); log(s, 'fake', { by: i }); } return;
		case 'flick': if (d.mode === 'drowned' && s.tick >= d.flickAt) { d.flickAt = s.tick + T(N.ghost.wait); d.flick = T(N.ghost.flick); d.light = ++s.lid; log(s, 'flick', { by: i }); } return;
	}
}
function useTick(s, d) {
	const what = d.use ? can(s, d) : '', b = s.boat; if (what !== d.doing) { d.doing = what; d.did = 0; } if (!what) return; d.did += DT; const first = d.did < DT * 1.5, noisy = { x: b.x, y: -5, z: b.z };
	switch (what) {
		case 'climb': if (d.gun === 'hooked') letGo(s, d); d.mode = 'climb'; d.climbT = 0; d.doing = ''; d.did = 0; say(s, d, 'ladder'); break;
		case 'clip': if (d.did >= N.clip) { const o = behind(s, d), f = d.belt.reduce((a, c) => (c.value < a.value ? c : a)); d.belt.splice(d.belt.indexOf(f), 1); o.belt.push({ ...f, from: d.i }); log(s, 'clip', { who: d.i, whom: o.i, kind: f.k, id: f.id }); s.ev.push({ k: 'clipped', to: [d.i] }); d.did = 0; d.use = false; } break;
		case 'take': { const f = s.drops.find((x) => dist(x, d) < N.takeNear); if (d.did < 0.4) break; d.did = 0; const i = s.drops.indexOf(f); if (d.belt.length < d.kit.belt || d.belt.some((x) => x.value < f.value)) { s.drops.splice(i, 1); gain(s, d, { id: f.id, k: f.k, value: f.value, from: f.by === d.i ? -1 : f.by }); s.ev.push({ k: 'land', p: d.i, to: [d.i], n: f.k }); } break; }
		case 'unhook': if (d.did >= N.unhook) { offHose(s, d); d.air = d.kit.lungs; d.did = 0; d.use = false; log(s, 'unhook', { who: d.i }); s.ev.push({ k: 'unhook', p: d.i, to: [d.i] }); } break;
		case 'hookup': if (d.did >= N.hookUp) { const h = d.hose; h.on = true; h.cur = Math.max(2, Math.min(d.kit.hose, dist(d, outletAt(b)) + 0.5)); d.did = 0; d.use = false; s.ev.push({ k: 'hookup', p: d.i, to: [d.i] }); } break;
		case 'pull': if (first) { d.whom = whose(s, d); d.tug = { k: 'pull', t: s.tick, who: d.i, whom: d.whom, n: 0 }; s.log.push(d.tug); } if (!s.divers[d.whom].hose.out) { d.use = false; d.doing = ''; break; } if (s.tick % 12 === 0) say(s, d, 'reel'); break;
		case 'haul': {
			const two = s.divers.some((x) => x !== d && x.doing === 'haul' && x.use); b.up += (DT / N.haulUp) * (two ? N.haulTwo / 2 : 1); d.hauled += DT; if (first) log(s, 'haul', { who: d.i, water: inTheWater(s) }); if (s.tick % 14 === 0) { say(s, d, 'chain'); hearNoise(s, noisy, 0.02); }
			if (b.up >= 1) { b.up = 1; b.state = 'free'; log(s, 'anchorUp', { who: d.i, water: inTheWater(s) }); s.ev.push({ k: 'anchorUp', x: b.x, y: 0, z: b.z }); } break;
		}
		case 'anchor': if (d.did >= N.dropAnchor) { b.state = 'anchored'; b.up = 0; b.v = 0; b.mt = 0; d.did = 0; d.use = false; log(s, 'anchorDown', { who: d.i }); s.ev.push({ k: 'anchorDown', p: d.i, x: b.x, y: 0, z: b.z }); hearNoise(s, noisy, 0.15); } break;
		case 'engine': if (first) say(s, d, 'crank'); if (d.did >= N.engine) { d.did = 0; d.use = false; leaves(s, d.i); } break;
	}
}
function diverTick(s, d) {
	d.bud = Math.min(4.5, d.bud + (N.vmax + 1.5) * DT); const f = d.hook ? s.fish.find((x) => x.id === d.hook) : null; if (d.gun === 'hooked' && !f) letGo(s, d);
	let sprint = d.own && d.sprinting;
	if (d.mode === 'water') {
		let tug = null; d.pull = 0;
		if (f) {
			d.pull = hooked(s, f, d); tug = tugOf(d, f, d.pull, d.line);
			if (dist(f, d) < 1.7 && d.line < 1.5) { s.fish.splice(s.fish.indexOf(f), 1); d.hook = 0; d.haul = false; d.gun = 'load'; d.gt = d.kit.load; if (gain(s, d, { id: f.id, k: f.k, value: f.value, from: -1 })) { log(s, 'catch', { who: d.i, kind: f.k, value: f.value, deep: -d.y }); s.ev.push({ k: 'land', p: d.i, to: [d.i], n: f.k }); } }
		}
		if (!d.own && d.hose.reel) { const D = dirOf(d.in.yaw, d.in.pitch), o = outletAt(s.boat); d.against = d.in.f > 0.3 && D.x * (d.x - o.x) + D.y * (d.y - o.y) + D.z * (d.z - o.z) > 0.3 * dist(d, o); }
		if (!d.own) sprint = swim(d, d.in, DT, s.boat, { hose: d.hose.on ? d.hose.cur : 0, tug, load: loadOf(d.belt.map((x) => FISH[x.k])), time: s.tick * DT }); else hull(s.boat, d); d.sprinting = !!sprint;
		d.deep = Math.max(d.deep, -d.y); const top = d.y > N.surface; if (top || d.hose.on) d.air = Math.min(d.kit.lungs, d.air + N.airBack * DT); else d.air -= DT * (sprint ? N.airSprint : 1) * (d.haul ? N.airHaul : 1) * (d.stage >= 3 ? N.airFear : 1); if (d.air < -N.blackout) return drown(s, d, 'air');
		if (sprint && s.tick % 20 === 0) hearNoise(s, d, 0.004);
		if ((s.tick + d.i * 2) % T(N.bloodEvery) === 0) { const m = bleedOf(d); if (m) bleed(s, d.x, d.y - 0.5, d.z, m); if (d.hook) bleed(s, f.x, f.y, f.z, FISH[f.k].bleed * 0.6); }
	} else if (d.mode === 'drowned') { if (!d.own) swim(d, d.in, DT, null, { ghost: true, time: s.tick * DT }); if (d.flick > 0 && --d.flick === 0) d.light = 0; }
	else if (d.mode === 'climb') { d.climbT += DT; const L = toWorld(s.boat, BOAT.ladder.x - 0.2, BOAT.ladder.z); d.x += (L.x - d.x) * 0.3; d.z += (L.z - d.z) * 0.3; d.y = -0.7 + clamp(d.climbT / N.climb, 0, 1) * (BOAT.deck + BOAT.eye + 0.5); d.vx = d.vy = d.vz = 0; if (d.climbT >= N.climb) board(s, d); }
	else if (d.mode === 'deck') { if (!d.own) walk(d, d.in, DT, s.boat); d.air = Math.min(d.kit.lungs, d.air + 40 * DT); }
	hoseTick(s, d);
	if (d.gun === 'out' && d.spear) shotTick(s, d);
	else if (d.gun === 'back') { d.gt -= DT; if (d.gt <= 0) { d.gun = 'load'; d.gt = d.kit.load; s.ev.push({ k: 'load', p: d.i, to: [d.i] }); } }
	else if (d.gun === 'load' && !(sprint && d.mode === 'water')) { d.gt -= DT; if (d.gt <= 0) { d.gun = 'ready'; s.ev.push({ k: 'ready', p: d.i, to: [d.i] }); } } // no loading while you sprint
	useTick(s, d);
}
function board(s, d) {
	d.mode = 'deck'; d.lx = BOAT.w - 0.1; d.lz = BOAT.ladder.z; d.climbs++; d.stage = 0; coil(d); const n = d.belt.length; for (const f of d.belt) { d.crate.push(f); log(s, 'crate', { who: d.i, kind: f.k, value: f.value, from: f.from, id: f.id }); } if (n) say(s, d, 'crate', { n }); d.belt = []; log(s, 'board', { who: d.i, n });
}
function shotTick(s, d) {
	const p = d.spear, a = xyz(p), go = flySpear(p, DT);
	if (!p.own) {
		let best = null, bn = 99; for (const f of s.fish) { if (f.mode === 'hook' || f.mode === 'gone' || Math.abs(f.x - p.x) > 3 || Math.abs(f.y - p.y) > 3) continue; if (toSegment(f, a, p) < FISH[f.k].size * 0.42 + 0.1) { const q = dist(f, a); if (q < bn) { bn = q; best = f; } } } if (best) return hook(s, d, best);
		if (touches(s, a, p, 1.2)) { endShot(d, p.gone); hitBeast(s, d.i); return; }
		for (const o of s.divers) if (o !== d && o.mode === 'water' && toSegment(o, a, p) < 0.45) { say(s, o, 'bonk'); return endShot(d, p.gone); }
	}
	if (!go || p.y > 0 || inRock(p)) { if (go && p.y < 0) say(s, d, 'clink', { x: p.x, y: p.y, z: p.z }); endShot(d, p.gone); }
}
function bleed(s, x, y, z, m) { const p = { x, y, z, m, t: s.tick }; s.blood.push(p); smellBlood(s, p); s.ev.push({ k: 'blood', x, y, z, m }); }

function boatTick(s) {
	const b = s.boat, helm = s.divers[b.helm]; b.steer += ((helm && (helm.mode === 'sit' || helm.mode === 'deck') ? helm.in.s : 0) - b.steer) * 0.08;
	if (s.phase === 'out') { b.v = Math.min(7.5, 0.6 + Math.max(0, b.z) * 0.45); const want = -b.steer * 0.45 + clamp(b.x * 0.035, -0.5, 0.5) * (b.z < 60 ? 1.6 : 1); b.h += (want - b.h) * 0.06; }
	else if (b.state === 'moving') { b.mt++; const t = b.mt * DT; b.v = t < N.grace ? 0.3 + t * 0.33 : Math.min(8, b.v + 1.1 * DT); const want = yawTo(-b.x, 240 - b.z) - b.steer * 0.5; b.h += clamp(turn(b.h, want), -1, 1) * DT * Math.min(0.6, 0.12 + b.v * 0.1); }
	else b.v = 0;
	b.x -= Math.sin(b.h) * b.v * DT; b.z -= Math.cos(b.h) * b.v * DT; if (s.phase !== 'dive') return; s.clock++;
	if (!s.horn && s.clock >= T(N.horn)) { s.horn = true; s.ev.push({ k: 'horn' }); log(s, 'horn', {}); } if (s.clock >= T(N.horn + N.dark) && b.state !== 'moving') leaves(s, -1);
	s.still = s.divers.some(alive) ? 0 : s.still + DT; if (s.still > N.empty) return toHarbour(s); if (b.state === 'moving' && b.mt >= T(N.grace)) sail(s);
}
function sail(s) { // too late for the ladder
	for (const d of s.divers) { if (d.mode === 'climb') board(s, d); if (d.mode === 'deck') d.home = true; else if (alive(d)) { d.left = true; log(s, 'left', { who: d.i, far: dist(d, ladderAt(s.boat)) }); } } phase(s, 'home');
}
function toHarbour(s) { s.end = harbour(s); settle(s.run, s.end); phase(s, 'harbour'); }

export function step(s, acts) {
	s.ev = []; s.tick++; s.pt++;
	if (s.phase === 'harbour') { // ashore: spend it, and say when you are ready for the next day
		for (const [i, a] of acts) if (a && s.divers[i]) { if (a.a === 'buy' && buy(s.run, i, a.id)) s.ev.push({ k: 'bought', to: [i] }); if (a.a === 'ready' && !lastDay(s.run)) s.run.ready[i] = !!a.on; } return;
	}
	for (const [i, a] of acts) act(s, i, a);
	boatTick(s); if (s.phase === 'harbour') return; place(s); for (const d of s.divers) diverTick(s, d); place(s);
	fishTick(s); beastTick(s); const old = s.tick - T(N.bloodLife); while (s.blood.length && s.blood[0].t < old) s.blood.shift();
	for (const f of s.drops) { if ((s.tick + f.id) % 2 === 0) { f.y -= 0.9 * DT; clear(f, 0.2); } if ((s.tick + f.id) % T(N.bloodEvery) === 0 && s.tick - f.t < 28 * TPS) bleed(s, f.x, f.y, f.z, FISH[f.k].bleed * 0.8); }
	if (s.phase === 'out' && s.pt >= T(N.out)) { phase(s, 'dive'); s.boat.state = 'anchored'; for (const d of s.divers) d.mode = 'deck'; s.ev.push({ k: 'anchorDown', p: -1, x: s.boat.x, y: 0, z: s.boat.z }); }
	if (s.phase === 'home' && s.pt >= T(N.home)) toHarbour(s);
}
