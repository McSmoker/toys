// The match. 10 ticks a second, whole numbers only, 1 cell = 1024 units, angles 0 to 255. Only orders change it from outside.
import { C, HALF, hyp, atan2, turn, cos, sin, rnd } from './math.js';
import { path, nearest, clear, open } from './path.js';
import { spots, los, pane } from './cover.js';
import { combat, shells, throwShell, span } from './combat.js';
import { think } from './ai.js';
import { MAPS } from '../data/map.js';
import { RULES, SQUADS, WEAPONS, SHELLS, BUILD, SETUPS, DEPTS, PROPS } from '../data/rules.js';

// set: { seed, map, players: [{ name, dep, team, ai }], sandbox: 1 for scripted fights (no growth, score or spawning) }
export function createSim(set) {
	const M = MAPS[set.map || 'office'];
	const s = { v: 1, seed: set.seed, rng: set.seed >>> 0, tick: 0, map: set.map || 'office', w: M.w, h: M.h, sandbox: set.sandbox ? 1 : 0, nid: 1, pver: 0, over: false, winner: -1, props: [], points: [], teams: [], players: [], squads: [], shells: [], half: null, ev: [] };
	for (const [k, x, y] of M.props) s.props.push({ k, x, y, hp: PROPS[k].hp, d: 0 });
	for (const [name, x, y] of M.points) s.points.push({ name, x, y, own: -1, cap: 0, by: -1, war: 0 }); // cap: 0..need toward `by`, or left of `own`
	for (let t = 0; t < 2; t++) s.teams.push({ score: RULES.score });
	const seat = [0, 0];
	set.players.forEach((p, i) => {
		const h = M.homes[p.team][seat[p.team]++ % M.homes[p.team].length];
		s.players.push({ i, name: p.name, dep: p.dep, t: p.team, ai: p.ai ? 1 : 0, sit: 0, g: 0, stage: -1, slots: [], home: { x: h.x, y: h.y, f: h.f }, rally: { x: h.rx, y: h.ry, f: h.f }, st: { ko: 0, lost: 0, squads: 0, caps: 0, runs: 0 }, mem: {} });
	});
	derive(s);
	if (!s.sandbox) for (const p of s.players) grow(s, p);
	return s;
}

// Everything that can be worked out from the saved state.
export function derive(s) {
	const M = MAPS[s.map], n = s.w * s.h;
	s._wall = M.wall; s._home = M.home; s._room = M.room;
	s._blk = new Uint8Array(n); s._cov = new Uint8Array(n); s._pid = new Uint16Array(n); s._see = new Uint8Array(n); s._cost = [null, null];
	for (let i = 0; i < n; i++) if (M.wall[i]) s._blk[i] = s._see[i] = 1; else if (M.lot[i]) s._blk[i] = 3;
	s.props.forEach((p, i) => { if (!p.d) putProp(s, p, i); });
	s._by = new Map(); for (const q of s.squads) s._by.set(q.id, q);
}
function putProp(s, p, i) { const d = PROPS[p.k]; for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) { const c = (p.y + y) * s.w + p.x + x; s._blk[c] = 2; s._cov[c] = d.cov; s._pid[c] = i + 1; s._see[c] = d.tall ? 1 : d.glass ? 2 : 0; } }
export function hurtProp(s, i, dmg) {
	const p = s.props[i], d = PROPS[p.k];
	if (p.d || !d.hp) return;
	p.hp -= dmg;
	if (p.hp > 0) return;
	if (p.k === 'urn') for (const q of s.squads) if (q.set && q.set.p === i) { q.set = null; q.scd = SETUPS.urn.cd; s.ev.push({ t: 'spilled', id: q.id, o: q.o, x: q.x, y: q.y }); }
	clearProp(s, i);
	s.ev.push({ t: 'break', k: p.k, i, x: p.x * C + d.w * HALF, y: p.y * C + d.h * HALF });
}
function clearProp(s, i) {
	const p = s.props[i], d = PROPS[p.k];
	p.d = 1; p.hp = 0;
	for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) { const c = (p.y + y) * s.w + p.x + x; s._blk[c] = 0; s._cov[c] = 0; s._pid[c] = 0; s._see[c] = 0; }
	s._cost = [null, null]; s.pver++;
}
function addProp(s, k, x, y) {
	let i = s.props.findIndex((p) => p.d && (p.k === 'boxes' || p.k === 'urn'));
	if (i < 0) i = s.props.length;
	s.props[i] = { k, x, y, hp: PROPS[k].hp, d: 0 };
	putProp(s, s.props[i], i); s._cost = [null, null]; s.pver++;
	return i;
}

export const cellOf = (s, x, y) => (y >> 10) * s.w + (x >> 10);
export const midX = (s, c) => (c % s.w) * C + HALF, midY = (s, c) => Math.floor(c / s.w) * C + HALF;
export const squad = (s, id) => s._by.get(id);
export const moving = (q) => q.m.some((m) => m.p.length > 0);
export const atHome = (s, q) => s._home[cellOf(s, q.x, q.y)] === q.t + 1;
export const size = (q) => q.m.length;
export const full = (q) => SQUADS[q.k].n;
export const hpOf = (k) => SQUADS[k].hp || RULES.hp;
export const strength = (q) => { let h = 0; for (const m of q.m) h += m.hp; return Math.floor((h * 100) / (hpOf(q.k) * full(q))); };

// ------------------------------------------------------------------ squads
function centre(q) { let x = 0, y = 0; for (const m of q.m) { x += m.x; y += m.y; } const n = q.m.length || 1; q.x = Math.floor(x / n); q.y = Math.floor(y / n); }
export function addSquad(s, o, k, x, y, f, n = SQUADS[k].n) {
	const t = s.players[o].t, id = s.nid++, q = { id, o, t, k, m: [], x, y, sup: 0, pin: 0, hot: 999, st: 'idle', ord: null, f, gun: SQUADS[k].gun ? { st: 0, t: 0, f, w: 0 } : null, set: null, scd: 0, wait: 0, cd: 0, act: null, tgt: 0, foe: 0, mend: 0, xp: 0, rank: 0, fill: 0, look: rnd(s, 1000) };
	const at = nearest(s, t, x >> 10, y >> 10), tk = takenBy(s, 0), sp = spots(s, t, n, x, y, f, (c) => tk.has(c), at < 0 ? cellOf(s, x, y) : at);
	for (let i = 0; i < n; i++) q.m.push(person(s, q, sp[i] ? sp[i].c : at));
	s.squads.push(q); s._by.set(id, q); centre(q);
	if (q.gun) settle(s, q);
	return q;
}
function person(s, q, c) { return { id: s.nid++, x: midX(s, c), y: midY(s, c), hp: hpOf(q.k), f: q.f, sp: c, p: [], cd: 10 + rnd(s, 12), b: 0, amb: 0, off: rnd(s, 560) - 280, off2: rnd(s, 560) - 280 }; }
function takenBy(s, not) { const a = new Set(); for (const q of s.squads) if (q.id !== not) for (const m of q.m) a.add(m.sp); return a; }

// Where each squad of a group goes: side by side, across the way they look. Used by the order and by the preview.
export function layout(ids, x, y, f) { const n = ids.length, out = []; for (let i = 0; i < n; i++) { const k = i === 0 ? 0 : (i & 1 ? 1 : -1) * ((i + 1) >> 1) * 3 * (n > 1 ? 1 : 0); out.push([ids[i], x + cos(f + 64) * k, y + sin(f + 64) * k]); } return out; }
// The spots a squad would take. extra: cells already promised to others in the same order.
export function plan(s, q, x, y, f, extra) {
	const at = nearest(s, q.t, x >> 10, y >> 10);
	if (at < 0) return [];
	const tk = takenBy(s, q.id);
	return spots(s, q.t, q.m.length, x, y, f, (c) => tk.has(c) || (extra && extra.has(c)), at);
}
// Which way to look when the player did not say: at the nearest enemy, or away from home.
export function facing(s, team, x, y) {
	let best = null, bd = 15 * C;
	for (const q of s.squads) if (q.t !== team && q.st !== 'flee' && !atHome(s, q)) { const d = hyp(q.x - x, q.y - y); if (d < bd) { bd = d; best = q; } }
	return best ? atan2(best.y - y, best.x - x) : team ? 128 : 0;
}
export function goTo(s, q, x, y, f, danger) {
	const sp = plan(s, q, x, y, f);
	if (!sp.length) return false;
	unset(s, q);
	q.f = f;
	if (q.gun && q.gun.st) { q.gun.st = 0; q.wait = 7; }
	const left = q.m.slice();
	// the gunner takes the best place; the others the nearest that is left
	for (let i = 0; i < sp.length && left.length; i++) {
		let b = 0;
		if (!(q.gun && i === 0)) { let bd = 1e9; left.forEach((m, k) => { const d = hyp(m.x - midX(s, sp[i].c), m.y - midY(s, sp[i].c)); if (d < bd) { bd = d; b = k; } }); }
		const m = left.splice(b, 1)[0];
		send(s, q, m, sp[i].c, danger);
	}
	return true;
}
function send(s, q, m, c, danger) {
	m.sp = c;
	const from = cellOf(s, m.x, m.y), px = midX(s, c), py = midY(s, c);
	if (from === c || (!danger && clear(s, q.t, m.x, m.y, px, py))) { m.p = [c]; return; }
	m.p = path(s, q.t, from, c, danger) || [];
	if (!m.p.length) { m.sp = from; m.p = [from]; }
}
// Pack up whatever was set up. The urn goes with them.
function unset(s, q) {
	const S = q.set; if (!S) return;
	q.set = null;
	if (S.p >= 0 && !s.props[S.p].d) clearProp(s, S.p);
}
export const canSet = (q) => !!(SQUADS[q.k].set || SQUADS[q.k].build || q.gun);
// The exact cell a setup is measured from: where the player pressed, or the nearest one they can stand on. The preview asks too.
export function anchor(s, t, x, y) { const c = nearest(s, t, x >> 10, y >> 10); return c < 0 ? [x, y] : [midX(s, c), midY(s, c)]; }
function begin(s, q, f, px = q.x, py = q.y) { // arrived where they will set up
	const k = SQUADS[q.k].set, S = SETUPS[k], far = hyp(px - q.x, py - q.y) > 4 * C, [x, y] = anchor(s, q.t, far ? q.x : px, far ? q.y : py);
	q.f = f; q.set = { k, st: 1, t: S.time, f, p: -1, x, y };
	for (const m of q.m) m.f = f;
	s.ev.push({ t: 'setting', k, id: q.id, o: q.o, x: q.x, y: q.y });
}
function setting(s, q) {
	const S = q.set, K = SETUPS[S.k];
	if (S.st === 1) {
		if (q.pin === 2 || --S.t > 0) return;
		if (S.k === 'urn') {
			let c = -1; const busy = new Set(); for (const o of s.squads) for (const m of o.m) { busy.add(cellOf(s, m.x, m.y)); busy.add(m.sp); }
			for (const [d, a] of [[0, 0], [1, 0], [1, 32], [1, -32], [1, 64], [1, -64], [1, 96], [1, -96], [1, 128]]) { const x = (S.x + cos(S.f + a) * d) >> 10, y = (S.y + sin(S.f + a) * d) >> 10, i = y * s.w + x; if (!s._blk[i] && !s._home[i] && !busy.has(i)) { c = i; break; } }
			if (c < 0) { q.set = null; return; }
			S.p = addProp(s, 'urn', c % s.w, Math.floor(c / s.w)); S.x = midX(s, c); S.y = midY(s, c);
		}
		S.st = 2; s.ev.push({ t: 'ready', k: S.k, id: q.id, o: q.o, x: S.x, y: S.y });
	} else if (S.k === 'ambush' && q.pin === 2) { q.set = null; q.scd = K.cd; } // no nerve left to wait
}
function urns(s) { // after everybody has moved
	const K = SETUPS.urn;
	if (s.tick % K.every === 0) for (const { t, set: S } of s.squads) if (S && S.k === 'urn' && S.st === 2) for (const o of s.squads) if (o.t === t && o.st !== 'flee' && o.hot >= K.calm && hyp(o.x - S.x, o.y - S.y) <= K.r * C) {
		const hp = hpOf(o.k); if (!o.m.some((m) => m.hp < hp)) continue;
		o.mend = 1; for (const m of o.m) m.hp = Math.min(hp, m.hp + K.hp);
	}
}
function settle(s, q) { // a gun has arrived: put it down
	q.gun.st = 1; q.gun.t = WEAPONS[SQUADS[q.k].w].setup; q.gun.f = q.f;
}
export function face(s, q, f) {
	q.f = f;
	if (q.set && q.set.k === 'ambush' && !moving(q)) { begin(s, q, f, q.set.x, q.set.y); return; }
	if (q.gun && q.gun.st >= 2 && !moving(q)) { q.gun.st = 3; q.gun.t = WEAPONS[SQUADS[q.k].w].turn; q.gun.f = f; return; }
	goTo(s, q, q.x, q.y, f);
}
export function flee(s, q) {
	const p = s.players[q.o];
	unset(s, q);
	q.st = 'flee'; q.ord = null; q.act = null; q.tgt = 0; q.wait = 0; p.st.runs++;
	if (q.gun) q.gun.st = 0;
	const at = nearest(s, q.t, p.home.x >> 10, p.home.y >> 10), tk = takenBy(s, q.id), sp = spots(s, q.t, q.m.length, p.home.x, p.home.y, p.home.f, (c) => tk.has(c), at);
	q.m.forEach((m, i) => send(s, q, m, sp[i] ? sp[i].c : at));
	s.ev.push({ t: 'flee', id: q.id, o: q.o, x: q.x, y: q.y });
}

// ------------------------------------------------------------------ orders
// { k, u: [squad ids], x, y, f, id, w }. Anything odd is ignored: orders come from other people's browsers.
const int = (v, lo, hi) => (Number.isInteger(v) ? Math.max(lo, Math.min(hi, v)) : null);
export function order(s, pi, o) {
	if (pi === -1) { // from the room itself
		if (o.k === 'sit' && s.players[o.p]) { s.players[o.p].sit = o.on ? 1 : 0; s.players[o.p].mem = {}; s.ev.push({ t: 'sit', p: o.p, on: o.on ? 1 : 0 }); }
		return;
	}
	const p = s.players[pi];
	if (!p || !o || s.over) return;
	const x = int(o.x, 0, s.w * C - 1), y = int(o.y, 0, s.h * C - 1), f = int(o.f, 0, 255), at = x !== null && y !== null;
	if (o.k === 'rally') { if (at) { p.rally = { x, y, f: f ?? facing(s, p.t, x, y) }; } return; }
	if (o.k === 'ping') { if (at) s.ev.push({ t: 'ping', p: pi, x, y }); return; }
	const ids = Array.isArray(o.u) ? [...new Set(o.u.slice(0, 12))] : [], qs = ids.map((id) => s._by.get(id)).filter((q) => q && q.o === pi && q.st !== 'flee');
	if (!qs.length) return;
	switch (o.k) {
		case 'move': case 'amove': {
			if (!at) return;
			const g = f ?? facing(s, p.t, x, y);
			for (const [id, a, b] of layout(qs.map((q) => q.id), x, y, g)) { const q = s._by.get(id); q.act = null; q.tgt = 0; q.st = 'idle'; if (q.gun) q.gun.w = 0; q.ord = { k: o.k, x: a, y: b, f: g }; goTo(s, q, a, b, g, o.safe ? danger(s, q.t) : null); }
			break;
		}
		case 'setup': { // one squad at a time: walk there, then set up looking in direction f. w: how wide a gun's arc is
			const q = qs.find(canSet); if (!at || !q || (SQUADS[q.k].set && q.scd > 0)) return;
			const g = f ?? facing(s, p.t, x, y), near = hyp((q.gun ? q.m[0] : q).x - x, (q.gun ? q.m[0] : q).y - y) < 1200;
			q.act = null; q.tgt = 0; q.st = 'idle';
			if (SQUADS[q.k].build) { q.ord = { k: 'build', x, y, f: g }; return; }
			if (q.gun) { const w = WEAPONS[SQUADS[q.k].w].modes ? int(o.w, 0, 2) ?? 0 : 0; q.ord = null; q.gun.w = w; if (near && q.gun.st >= 2 && !moving(q)) { face(s, q, g); return; } }
			else if (near && q.set && !moving(q)) { if (q.set.k === 'ambush') begin(s, q, g, x, y); return; }
			q.ord = { k: q.gun ? 'move' : 'setup', x, y, f: g }; goTo(s, q, x, y, g, o.safe ? danger(s, q.t) : null);
			if (!q.gun && !moving(q)) { q.ord = null; begin(s, q, g, x, y); }
			break;
		}
		case 'attack': { const e = s._by.get(o.id); if (e && e.t !== p.t) for (const q of qs) { unset(s, q); q.act = null; q.st = 'idle'; q.tgt = e.id; q.ord = { k: 'attack', id: e.id, x: e.x, y: e.y, f: q.f }; chase(s, q); } break; }
		case 'face': if (f !== null) for (const q of qs) { q.ord = null; face(s, q, f); } break;
		case 'stop': for (const q of qs) { q.ord = null; q.act = null; goTo(s, q, q.x, q.y, facing(s, q.t, q.x, q.y)); } break;
		case 'flee': for (const q of qs) if (!atHome(s, q)) flee(s, q); break;
		case 'toss': if (at) for (const q of qs) if (SQUADS[q.k].toss && !q.set) { q.ord = { k: 'toss', x, y, f: q.f }; q.act = null; break; } break; // one thrower at a time
		case 'build': if (at && f !== null) for (const q of qs) if (SQUADS[q.k].build) { q.ord = { k: 'build', x, y, f }; q.act = null; break; } break;
	}
}
// Get into range of the squad you were told to attack.
function chase(s, q) {
	const e = s._by.get(q.ord.id), W = span(q), R = Math.floor(W.range * C);
	if (!e || atHome(s, e)) { q.ord = null; q.tgt = 0; return; }
	const d = hyp(e.x - q.x, e.y - q.y), a = atan2(e.y - q.y, e.x - q.x), see = lineTo(s, q, e);
	if (d < Math.floor((R * 9) / 10) && see) {
		if (q.gun) { if (!moving(q) && q.gun.st >= 2 && Math.abs(turn(q.gun.f, a)) > W.arc - 4 && q.gun.st !== 3) face(s, q, a); else if (moving(q)) goTo(s, q, q.x, q.y, a); } else if (moving(q)) goTo(s, q, q.x, q.y, a);
		return;
	}
	if (moving(q) && hyp(e.x - q.ord.x, e.y - q.ord.y) < 3 * C) return;
	const spot = near(s, q, e, Math.floor((R * 3) / 4));
	q.ord.x = e.x; q.ord.y = e.y;
	if (spot) goTo(s, q, spot[0], spot[1], atan2(e.y - spot[1], e.x - spot[0]));
	else goTo(s, q, e.x, e.y, a);
}
const lineTo = (s, q, e) => e.m.some((m) => los(s, q.x, q.y, m.x, m.y));
export function near(s, q, e, r) { // the closest place at distance r from e that can see it
	let best = null, bd = 1e9;
	for (let a = 0; a < 256; a += 16) {
		const x = e.x + Math.trunc((cos(a) * r) / C), y = e.y + Math.trunc((sin(a) * r) / C);
		if (x < C || y < C || x >= (s.w - 1) * C || y >= (s.h - 1) * C || !open(s, q.t, cellOf(s, x, y)) || !los(s, x, y, e.x, e.y)) continue;
		const d = hyp(x - q.x, y - q.y);
		if (d < bd) { bd = d; best = [x, y]; }
	}
	return best;
}

// What enemy guns can see, as extra walking cost for this team. Kept only until the tick is over.
export function danger(s, team) {
	if (s._dt !== s.tick) { s._dt = s.tick; s._dg = [null, null]; }
	if (s._dg[team]) return s._dg[team];
	const out = new Uint8Array(s.w * s.h);
	for (const q of s.squads) {
		if (q.t === team || !q.gun || q.gun.st < 1 || q.k !== 'labelers' || !q.m.length) continue;
		const W = span(q), g = q.m[0], R = Math.ceil(W.range) + 1, cx = g.x >> 10, cy = g.y >> 10;
		for (let y = Math.max(0, cy - R); y <= Math.min(s.h - 1, cy + R); y++) for (let x = Math.max(0, cx - R); x <= Math.min(s.w - 1, cx + R); x++) {
			const c = y * s.w + x;
			if (s._blk[c]) continue;
			const px = x * C + HALF, py = y * C + HALF, d = hyp(px - g.x, py - g.y);
			if (d > R * C || Math.abs(turn(q.gun.f, atan2(py - g.y, px - g.x))) > W.arc + 4 || !los(s, g.x, g.y, px, py) || pane(s, g.x, g.y, px, py) >= 0) continue;
			out[c] = 70;
		}
	}
	return (s._dg[team] = out);
}

// ------------------------------------------------------------------ a tick
export function step(s, orders) {
	s.ev = [];
	if (s.over) { s.tick++; return; }
	for (const [p, o] of orders) order(s, p, o);
	const back = Math.floor(s.tick / 10) & 1, turnabout = (l) => (back ? l.slice().reverse() : l); // each second the others go first, so that being later in the list is no advantage
	for (const p of turnabout(s.players)) if (p.ai || p.sit) think(s, p);
	visitors(s);
	for (const q of turnabout(s.squads)) act(s, q);
	urns(s);
	combat(s);
	shells(s);
	bury(s);
	if (!s.sandbox) { points(s); score(s); for (const p of s.players) office(s, p); }
	s.tick++;
}

function act(s, q) {
	const K = SQUADS[q.k], R = RULES.sup, home = atHome(s, q);
	// nerves
	q.hot++;
	if (K.wheels || q.st === 'flee') q.sup = 0;
	else q.sup = Math.max(0, q.sup - (q.hot < R.hot ? R.decayHot : R.decay) - (home ? 20 : 0));
	const was = q.pin;
	q.pin = q.sup >= R.pin || (q.pin === 2 && q.sup > R.unpin) ? 2 : q.sup >= R.slow || (q.pin && q.sup > R.unslow) ? 1 : 0;
	if (q.pin === 2 && was < 2) s.ev.push({ t: 'pinned', id: q.id, o: q.o, x: q.x, y: q.y }); else if (q.pin === 1 && !was) s.ev.push({ t: 'slowed', id: q.id, o: q.o, x: q.x, y: q.y });
	if (q.cd > 0) q.cd--;
	if (q.scd > 0) q.scd--;
	q.mend = home ? 0 : rest(s, q);
	if (home) refill(s, q);
	if (q.wait > 0) { q.wait--; return; }
	if (q.act) { special(s, q); centre(q); return; }
	if (q.set) setting(s, q);
	// orders that take a while
	const O = q.ord;
	if (O && (s.tick + q.id) % 5 === 0) {
		if (O.k === 'attack') chase(s, q);
		else if (O.k === 'toss' || O.k === 'build') reach(s, q);
		else if (O.k === 'amove') {
			const e = s._by.get(q.foe);
			if (e && e.st !== 'flee' && !O.hold) { O.hold = 1; if (moving(q)) goTo(s, q, q.x, q.y, atan2(e.y - q.y, e.x - q.x)); } else if (O.hold && !e) { if (++O.hold > 4) { O.hold = 0; if (hyp(O.x - q.x, O.y - q.y) > 3 * C) goTo(s, q, O.x, O.y, O.f); else q.ord = null; } } else if (O.hold) O.hold = 1;
		}
	}
	// walking
	let sp = K.speed * (q.st === 'flee' ? RULES.retreatSpeed : R.speed[q.pin]), any = false;
	sp = Math.floor(sp / 100);
	for (const m of q.m) {
		if (!m.p.length) continue;
		any = true;
		let go = sp;
		while (go > 0 && m.p.length) {
			const c = m.p[0], last = m.p.length === 1, tx = midX(s, c) + (last || K.wheels ? 0 : m.off), ty = midY(s, c) + (last || K.wheels ? 0 : m.off2), dx = tx - m.x, dy = ty - m.y, d = hyp(dx, dy);
			if (d > 40) m.f = atan2(dy, dx);
			if (d <= go) { m.x = tx; m.y = ty; m.p.shift(); go -= d + 1; } else { m.x += Math.trunc((dx * go) / d); m.y += Math.trunc((dy * go) / d); go = 0; }
		}
	}
	if (any) {
		centre(q);
		if (!moving(q)) {
			if (q.st === 'flee') { q.st = 'idle'; s.ev.push({ t: 'safe', id: q.id, o: q.o }); }
			if (q.ord && q.ord.k === 'move') q.ord = null;
			if (q.ord && q.ord.k === 'setup') { const o = q.ord; q.ord = null; begin(s, q, o.f, o.x, o.y); }
			if (q.ord && q.ord.k === 'amove' && !q.ord.hold) q.ord = null;
			if (q.gun) settle(s, q);
		}
	}
	if (q.gun && q.gun.st && q.gun.st !== 2 && q.pin < 2 && --q.gun.t <= 0) { q.gun.st = 2; q.f = q.gun.f; s.ev.push({ t: 'ready', id: q.id, o: q.o, x: q.m[0].x, y: q.m[0].y }); }
	// somebody closed the way since: look for another
	if (q.pv !== s.pver) { q.pv = s.pver; for (const m of q.m) if (m.p.length) { let x = m.x, y = m.y, ok = true; for (const c of m.p) { const a = midX(s, c), b = midY(s, c); if (!open(s, q.t, c) || !clear(s, q.t, x, y, a, b)) { ok = false; break; } x = a; y = b; } if (!ok) { if (!open(s, q.t, m.sp)) { const n = nearest(s, q.t, m.sp % s.w, Math.floor(m.sp / s.w)); if (n >= 0) m.sp = n; } send(s, q, m, m.sp, null); } } }
}
// Walk to where a throw or a wall of boxes is possible, then do it.
function reach(s, q) {
	const O = q.ord, K = SQUADS[q.k], d = hyp(O.x - q.x, O.y - q.y), far = Math.floor((O.k === 'toss' ? SHELLS[K.toss].range : BUILD[K.build].reach) * C);
	if (d <= far && (O.k === 'build' || lineOver(s, q, O.x, O.y))) {
		if (q.cd > 0 || q.pin === 2) return;
		if (moving(q)) goTo(s, q, q.x, q.y, atan2(O.y - q.y, O.x - q.x));
		q.act = { k: O.k, x: O.x, y: O.y, f: O.f, t: O.k === 'toss' ? SHELLS[K.toss].wind : BUILD[K.build].time }; q.ord = null;
		if (O.k === 'toss') s.ev.push({ t: 'wind', id: q.id, x: q.x, y: q.y }); else s.ev.push({ t: 'hammer', id: q.id, x: O.x, y: O.y });
		return;
	}
	if (!moving(q)) { const p = near(s, q, { x: O.x, y: O.y }, Math.floor((far * 3) / 4)); if (p) goTo(s, q, p[0], p[1], atan2(O.y - p[1], O.x - p[0])); else q.ord = null; }
}
const lineOver = (s, q, x, y) => los(s, q.x, q.y, x, y);
export function boxCells(s, x, y, f) { // three cells across the way you look
	const out = [];
	for (const k of [0, 1, -1]) { const a = (x + cos(f + 64) * k) >> 10, b = (y + sin(f + 64) * k) >> 10, c = b * s.w + a; if (!out.includes(c) && a > 0 && b > 0 && a < s.w - 1 && b < s.h - 1 && !s._blk[c] && !s._home[c]) out.push(c); }
	return out;
}
function special(s, q) {
	const A = q.act, K = SQUADS[q.k];
	if (q.pin === 2) { if (A.k === 'build') return; q.act = null; return; }
	const a = atan2(A.y - q.y, A.x - q.x);
	for (const m of q.m) m.f = a;
	if (--A.t > 0) return;
	q.act = null;
	if (A.k === 'toss') { q.cd = SHELLS[K.toss].cd; const m = q.m[0]; throwShell(s, q, K.toss, m.x, m.y, A.x, A.y); return; }
	q.cd = BUILD[K.build].cd;
	const busy = new Set(); for (const o of s.squads) for (const m of o.m) { busy.add(cellOf(s, m.x, m.y)); busy.add(m.sp); }
	for (const c of boxCells(s, A.x, A.y, A.f)) if (!busy.has(c)) { addProp(s, K.build, c % s.w, Math.floor(c / s.w)); s.ev.push({ t: 'built', x: midX(s, c), y: midY(s, c), o: q.o }); }
	goTo(s, q, q.x, q.y, A.f); // step in behind it
}
// Which teams have somebody in each room. Worked out again every tick, before anybody moves.
function visitors(s) {
	const v = (s._in = s.points.map(() => [0, 0]));
	for (const q of s.squads) if (q.st !== 'flee') for (const m of q.m) { const r = s._room[cellOf(s, m.x, m.y)]; if (r) v[r - 1][q.t] = 1; }
}
// The room a squad may rest in: held by its team, with no enemy inside. Index of the point, or -1.
export const restRoom = (s, q) => { const r = s._room[cellOf(s, q.x, q.y)] - 1; return r >= 0 && s.points[r].own === q.t && !(s._in && s._in[r][1 - q.t]) ? r : -1; };
// Getting your breath back in a room you hold. It mends the people who are left; it never brings anybody back.
function rest(s, q) {
	const R = RULES.rest, hp = hpOf(q.k);
	if (q.st === 'flee' || q.hot < R.calm || !q.m.some((m) => m.hp < hp) || restRoom(s, q) < 0) return 0;
	if (s.tick % R.every === 0) for (const m of q.m) m.hp = Math.min(hp, m.hp + R.hp * (SQUADS[q.k].wheels ? 2 : 1));
	return 1;
}
function refill(s, q) {
	const K = SQUADS[q.k], hp = hpOf(q.k), p = s.players[q.o];
	for (const m of q.m) m.hp = Math.min(hp, m.hp + (K.heal || RULES.heal));
	if (q.m.length >= K.n || q.st === 'flee') { q.fill = 0; return; }
	if (++q.fill < K.refill) return;
	q.fill = 0;
	const sp = spots(s, q.t, 1, q.x, q.y, q.f, ((t) => (c) => t.has(c))(takenBy(s, 0)), nearest(s, q.t, p.home.x >> 10, p.home.y >> 10));
	if (!sp.length) return;
	const m = person(s, q, sp[0].c); q.m.push(m);
	if (moving(q)) { const last = q.ord; if (last) goTo(s, q, last.x, last.y, last.f); }
	s.ev.push({ t: 'joined', id: q.id, o: q.o, x: m.x, y: m.y, full: q.m.length === K.n ? 1 : 0 });
}

function bury(s) {
	let gone = false;
	for (const q of s.squads) {
		if (q.m.some((m) => m.hp <= 0)) { if (q.gun && q.m[0].hp <= 0) { q.wait = 8; } q.m = q.m.filter((m) => m.hp > 0); centre(q); }
		if (q.m.length) continue;
		gone = true; unset(s, q); s._by.delete(q.id);
		const p = s.players[q.o]; p.st.lost++;
		for (const l of p.slots) if (l.id === q.id) { l.id = 0; l.t = SQUADS[l.k].train; }
		s.ev.push({ t: 'lost', id: q.id, k: q.k, o: q.o, x: q.lx, y: q.ly, rank: q.rank });
	}
	for (const q of s.squads) { q.lx = q.x; q.ly = q.y; }
	if (gone) s.squads = s.squads.filter((q) => q.m.length);
}

// ------------------------------------------------------------------ points, score, the office
function points(s) {
	const R = RULES.capture;
	s.points.forEach((P, i) => {
		const n = [0, 0], war = [0, 0];
		for (const q of s.squads) {
			if (q.st === 'flee' || !q.m.some((m) => hyp(m.x - P.x, m.y - P.y) <= R.r)) continue;
			war[q.t]++; if (!SQUADS[q.k].wheels) n[q.t]++;
		}
		P.war = war[0] && war[1] ? 1 : 0;
		if (P.war) return;
		const t = n[0] ? 0 : n[1] ? 1 : -1;
		if (t < 0 || t === P.own) { if (P.cap > 0 && (t < 0 ? s.tick % 2 === 0 : true)) P.cap = Math.max(0, P.cap - 4); if (!P.cap) P.by = -1; return; }
		if (P.by !== t) { if (P.cap > 0) { P.cap = Math.max(0, P.cap - R.one * 2); return; } P.by = t; }
		P.cap += Math.min(R.max, R.one + (n[t] - 1) * R.more);
		if (P.cap < R.need) return;
		P.cap = 0; P.by = -1;
		const was = P.own;
		P.own = was < 0 ? t : -1; // first it is nobody's, then it is yours
		s.ev.push({ t: was < 0 ? 'taken' : 'emptied', i, tm: t, x: P.x, y: P.y });
		if (was < 0) for (const q of s.squads) if (q.t === t && q.m.some((m) => hyp(m.x - P.x, m.y - P.y) <= R.r)) { s.players[q.o].st.caps++; q.xp += 40; }
	});
}
export const held = (s, t) => { let n = 0; for (const P of s.points) if (P.own === t) n++; return n; };
function score(s) {
	if (s.tick % RULES.drainPer) return;
	const d = held(s, 0) - held(s, 1);
	if (!d) return;
	const T = s.teams[d > 0 ? 1 : 0];
	T.score = Math.max(0, T.score - RULES.drain[Math.abs(d)]);
	const low = Math.min(s.teams[0].score, s.teams[1].score);
	if (!s.half && low * 2 <= RULES.score) s.half = { tick: s.tick, by: s.teams[0].score === s.teams[1].score ? -1 : s.teams[0].score < s.teams[1].score ? 0 : 1 }; // who was behind halfway
	if (T.score === 0) { s.over = true; s.winner = d > 0 ? 0 : 1; s.ev.push({ t: 'over', w: s.winner }); }
}
function grow(s, p) {
	const T = DEPTS[p.dep].track, st = T[++p.stage];
	for (const k of st.adds) p.slots.push({ k, id: 0, t: p.stage === 0 ? 1 + p.slots.length * 12 : 60 });
	s.ev.push({ t: 'grown', p: p.i, stage: p.stage });
}
function office(s, p) {
	const T = DEPTS[p.dep].track;
	p.g += RULES.grow.base + RULES.grow.point * held(s, p.t);
	if (T[p.stage + 1] && p.g >= T[p.stage + 1].at) grow(s, p);
	for (const l of p.slots) {
		if (l.id || --l.t > 0) continue;
		const q = addSquad(s, p.i, l.k, p.home.x, p.home.y, p.home.f);
		l.id = q.id; p.st.squads++;
		s.ev.push({ t: 'made', id: q.id, o: p.i, k: l.k });
		if (q.gun) q.gun.st = 0;
		if (!(p.ai || p.sit)) { q.ord = { k: 'amove', x: p.rally.x, y: p.rally.y, f: p.rally.f }; goTo(s, q, p.rally.x, p.rally.y, p.rally.f); }
	}
}

export function checksum(s) {
	let h = 2166136261;
	const a = (v) => { h = Math.imul(h ^ (v | 0), 16777619); h ^= h >>> 13; };
	a(s.tick); a(s.rng); a(s.nid); a(s.teams[0].score); a(s.teams[1].score); a(s.pver);
	for (const q of s.squads) { a(q.id); a(q.sup); a(q.xp); a(q.cd); a(q.tgt); if (q.gun) { a(q.gun.st); a(q.gun.f); a(q.gun.w); } a(q.scd); if (q.set) { a(q.set.st); a(q.set.t); a(q.set.f); a(q.set.p); a(q.set.x); a(q.set.y); } for (const m of q.m) { a(m.x); a(m.y); a(m.hp); a(m.cd); a(m.p.length); } }
	for (const p of s.points) { a(p.own); a(p.cap); a(p.by); }
	for (const p of s.players) { a(p.g); a(p.stage); a(p.sit); for (const l of p.slots) a(l.t); }
	for (const p of s.props) a(p.hp);
	for (const b of s.shells) { a(b.t); a(b.x1); }
	return h >>> 0;
}
