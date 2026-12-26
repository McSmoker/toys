// Computer players. They live inside the match, see what everybody sees, and give the same orders a person can.
// Each squad thinks about once a second: run, dodge, throw, go round a gun, get behind something, or take a point.
import { C, hyp, atan2, turn, cos, sin, rnd } from './math.js';
import { order, plan, strength, moving, atHome, danger, held, boxCells, restRoom } from './sim.js';
import { coverAt, los } from './cover.js';
import { gunSees, span } from './combat.js';
import { distances, open, nearest } from './path.js';
import { SQUADS, WEAPONS, SHELLS, SETUPS } from '../data/rules.js';
import { MAPS } from '../data/map.js';
import { AI, WORTH } from '../data/ai.js';

const power = (q) => Math.floor((strength(q) * WORTH[q.k] * (100 + q.rank * 15)) / 10000);
const cellAt = (s, x, y) => (y >> 10) * s.w + (x >> 10);
const dist = (a, b) => hyp(a.x - b.x, a.y - b.y);

export function think(s, p) {
	const M = p.mem;
	M.goal ??= {}; M.at ??= {}; M.bold ??= rnd(s, 30);
	for (const q of s.squads) if (q.o === p.i && (s.tick + q.id * 3) % 10 === 0) mind(s, p, q, M);
	if (s.tick % 100 === 0) for (const m of [M.goal, M.at, M.post || {}, M.till || {}]) for (const k in m) if (!s._by.has(+k)) delete m[k];
}
const did = (s, M, q, wait) => { M.at[q.id] = s.tick + wait; };
const health = (q) => { let h = 0; for (const m of q.m) h += m.hp; return Math.floor((h * 100) / ((SQUADS[q.k].hp || 80) * q.m.length)); }; // of the people who are left
const hurtNear = (s, q, v) => s.squads.some((o) => o.t === q.t && o.st !== 'flee' && dist(o, q) < SETUPS.urn.r * C && o.m.length && health(o) < v && !atHome(s, o));
const free = (s, M, q) => (M.at[q.id] || 0) <= s.tick;

function mind(s, p, q, M) {
	if (q.st === 'flee' || q.act) return;
	const K = SQUADS[q.k], me = [q.id], str = strength(q), go = (o) => order(s, p.i, { u: me, ...o });
	if (atHome(s, q)) {
		if (str < 90) return; // get everybody back first
	}
	const foes = [], pals = [];
	for (const e of s.squads) { if (e === q || e.st === 'flee' || atHome(s, e)) continue; const d = dist(q, e); if (d < 14 * C) (e.t === q.t ? pals : foes).push([e, d]); }
	foes.sort((a, b) => a[1] - b[1] || a[0].id - b[0].id);
	const close = foes.filter(([e, d]) => d < 11 * C && los(s, q.x, q.y, e.x, e.y));
	const ours = power(q) + pals.reduce((n, [e, d]) => n + (d < 10 * C ? power(e) : 0), 0), theirs = close.reduce((n, [e]) => n + power(e), 0), hot = q.hot < 20;
	const guns = foes.filter(([e, d]) => e.k === 'labelers' && e.gun.st >= 1 && d < 15 * C && e.pin < 2).map(([e]) => e);
	const inArc = guns.find((g) => g.gun.st === 2 && gunSees(g, q.x, q.y) && dist(g, q) < span(g).range * C && los(s, g.x, g.y, q.x, q.y));

	// 1. know when to run
	const out = K.wheels ? str < AI.runCart : str < AI.run || (q.pin === 2 && str < AI.runPinned && theirs > 0) || (hot && theirs * 100 > ours * AI.outgunned && str < 80);
	if (out && (hot || foes.length)) return go({ k: 'flee' });
	if (out && str < AI.run) return go({ k: 'flee' });
	// something set up: stay with it while it is of use
	if (q.set) {
		if (q.set.k === 'ambush' && !hot && (foes.length || (M.till?.[q.id] || 0) > s.tick) && q.pin < 2) return;
		if (q.set.k === 'urn' && !(hot && close.length && theirs * 10 > ours * 12) && (hurtNear(s, q, 96) || (M.till?.[q.id] || 0) > s.tick)) return;
	} else if (K.set && q.scd === 0 && !hot && !close.length && !atHome(s, q) && free(s, M, q)) {
		const wait = (f) => { (M.till ??= {})[q.id] = s.tick + (K.set === 'urn' ? 80 : AI.wait); did(s, M, q, 40); return go({ k: 'setup', x: q.x, y: q.y, f }); };
		const f = foes.length ? atan2(foes[0][0].y - q.y, foes[0][0].x - q.x) : q.f, g = M.goal[q.id], P = s.points[g];
		if (K.set === 'urn' && hurtNear(s, q, AI.urnFor) && (!foes.length || foes[0][1] > 8 * C)) return wait(f);
		if (K.set === 'ambush' && P && P.own === q.t && dist(q, P) < 3 * C && !moving(q) && foes.some(([e, d]) => d > 6 * C && moving(e)) && foes[0][1] > 6 * C && health(q) > 40) return wait(threat(s, q.t, P));
	}
	// a breather in a room we hold, when it is quiet and most people are still there
	if (!close.length && q.hot > 30 && health(q) < AI.rested && q.m.length * 5 >= K.n * 3 && !atHome(s, q)) {
		if (restRoom(s, q) >= 0) { if (!s.points.some((P) => P.own === q.t && P.war)) return; } else if (health(q) < AI.tired && free(s, M, q)) {
			let P = null, bd = 16 * C; for (const o of s.points) if (o.own === q.t && !o.war && !o.cap) { const d = dist(q, o); if (d < bd) { bd = d; P = o; } }
			if (P) { did(s, M, q, 40); return go({ k: 'move', x: P.x, y: P.y, f: threat(s, q.t, P), safe: 1 }); }
		}
	}
	if (q.gun && close.length && hot && close[0][1] < 5 * C && !gunSees(q, close[0][0].x, close[0][0].y) && str < 45) return go({ k: 'flee' });

	// 2. something is about to land here
	if (q.pin < 2 && !q.gun) for (const b of s.shells) if (b.tm !== q.t && b.t > 4 && hyp(b.x1 - q.x, b.y1 - q.y) < SHELLS[b.k].r + 600 && rnd(s, 100) < AI.dodge) {
		const a = atan2(q.y - b.y1, q.x - b.x1), x = q.x + cos(a) * 3, y = q.y + sin(a) * 3;
		if (open(s, q.t, cellAt(s, x, y))) { did(s, M, q, 25); return go({ k: 'move', x, y, f: q.f }); }
	}
	// 3. throw, build
	if (K.toss && !q.set && q.cd === 0 && q.pin < 2) {
		const S = SHELLS[K.toss], t = foes.find(([e, d]) => d < (S.range + 2) * C && !moving(e) && (e.gun || inCover(s, e, q) || e.pin === 2) && los(s, q.x, q.y, e.x, e.y));
		if (t && free(s, M, q)) { did(s, M, q, 25); return go({ k: 'toss', x: t[0].x, y: t[0].y }); }
	}
	if (K.build && q.cd === 0 && !moving(q) && q.pin === 0 && !atHome(s, q) && M.goal[q.id] !== undefined && (foes.length || rnd(s, 5) === 0)) {
		const f = foes.length ? atan2(foes[0][0].y - q.y, foes[0][0].x - q.x) : q.f, x = q.x + cos(f) + (cos(f) >> 1), y = q.y + sin(f) + (sin(f) >> 1);
		if (!inCover(s, q, { x: q.x + cos(f) * 8, y: q.y + sin(f) * 8 }) && boxCells(s, x, y, f).length > 1) { did(s, M, q, 30); return go({ k: 'build', x, y, f }); }
	}
	if (!free(s, M, q)) return;

	// 4. a gun: do not walk into it. Get round the side of it, or out of its sight.
	if (!q.gun && !K.wheels && guns.length) {
		const g = inArc || guns[0], r = Math.floor(WEAPONS[K.w].range * 716), d = dist(g, q);
		if (d > r || (inArc && d > 3 * C)) {
			const spot = round(s, q, g, r);
			if (spot && ours * 100 > theirs * 60) { did(s, M, q, inArc ? 30 : 45); return go({ k: 'move', x: spot[0], y: spot[1], f: atan2(g.y - spot[1], g.x - spot[0]), safe: 1 }); }
			if (inArc && hot) { // no way round: step back
				const a = atan2(q.y - g.y, q.x - g.x), n = nearest(s, q.t, (q.x + cos(a) * 6) >> 10, (q.y + sin(a) * 6) >> 10);
				did(s, M, q, 40); if (n >= 0) return go({ k: 'move', x: (n % s.w) * C + 512, y: Math.floor(n / s.w) * C + 512, f: (a + 128) & 255 });
			}
		}
	}
	// 5. in a fight
	if (close.length) {
		const [e, d] = close[0], a = atan2(e.y - q.y, e.x - q.x), W = WEAPONS[K.w];
		if (q.gun) {
			if (q.k === 'labelers' && !moving(q) && q.gun.st === 2 && !close.some(([o]) => gunSees(q, o.x, o.y))) { did(s, M, q, 25); return go({ k: 'face', f: a }); }
			if (moving(q) && d < 12 * C && (hot || d < 10 * C) && q.k === 'labelers') { did(s, M, q, 60); return go({ k: 'move', x: q.x, y: q.y, f: a }); }
			return;
		}
		if (d > Math.floor(W.range * 870) && ours * 10 >= theirs * 9 && (W.range < 8 || !hot)) { did(s, M, q, 25); return go({ k: 'attack', id: e.id }); }
		if (!moving(q) && !K.wheels && !inCover(s, q, e)) { // somewhere better, close by
			const better = plan(s, q, q.x, q.y, a), n = better.reduce((v, o) => v + o.q, 0);
			if (n >= q.m.length) { did(s, M, q, 50); return go({ k: 'move', x: q.x, y: q.y, f: a }); }
		}
		if (K.wheels && d > 5 * C && !moving(q)) { did(s, M, q, 20); return go({ k: 'attack', id: e.id }); }
		if (d < Math.floor(W.range * C) && (hot || q.foe)) return; // stay and shoot
	}
	// 6. points
	const i = choose(s, p, q, M), P = s.points[i];
	if (!P) return;
	const was = M.goal[q.id]; M.goal[q.id] = i;
	const far = dist(q, P), f = threat(s, q.t, P), back = q.gun ? (q.k === 'mortar' ? 8 : 1) : 0;
	let x = P.x - cos(f) * back, y = P.y - sin(f) * back;
	if (back) { const n = nearest(s, q.t, x >> 10, y >> 10); if (n < 0 || !los(s, P.x, P.y, (n % s.w) * C + 512, Math.floor(n / s.w) * C + 512)) { x = P.x; y = P.y; } }
	// a gun does not stand in the circle when somebody else can: it takes a good place in the room
	const post = q.k === 'labelers' && (P.own === q.t || s.squads.some((e) => e !== q && e.t === q.t && !e.gun && e.st !== 'flee' && dist(e, P) < 6 * C)) ? gunPost(s, q, i, f) : null;
	if (post) {
		x = post[0] * C + 512; y = post[1] * C + 512;
		if (hyp(x - q.m[0].x, y - q.m[0].y) < 1500 || (moving(q) && was === i && M.post?.[q.id] === post.join())) { if (!moving(q) && !hot && Math.abs(turn(q.gun.f, post[2])) > 12 && !close.length) { did(s, M, q, 60); return go({ k: 'face', f: post[2] }); } return; }
		(M.post ??= {})[q.id] = post.join(); did(s, M, q, 30); return go({ k: 'setup', x, y, f: post[2], w: foes.length > 1 && far < 9 * C ? 1 : 0, safe: 1 });
	}
	const there = hyp(x - q.x, y - q.y) < 2600;
	if (was !== i || (!there && !moving(q))) { did(s, M, q, 15); return go({ k: far > 9 * C || q.gun ? 'move' : 'amove', x, y, f, safe: 1 }); }
	if (there && !moving(q) && Math.abs(turn(q.f, f)) > 40 && q.hot > 60) { did(s, M, q, 60); return go({ k: q.gun ? 'face' : 'move', x, y, f }); }
}

const inCover = (s, q, from) => { let n = 0; for (const m of q.m) n += coverAt(s, m.x >> 10, m.y >> 10, atan2(from.y - m.y, from.x - m.x)); return n >= q.m.length; };

// The good gun place at a point that looks most towards where they will come from, and that no other gun has.
function gunPost(s, q, i, f) {
	let best = null, bv = 1e9;
	for (const g of MAPS[s.map].guns[i] || []) {
		const x = g[0] * C + 512, y = g[1] * C + 512;
		if (s.squads.some((e) => e !== q && e.t === q.t && e.gun && e.m.length && hyp(e.m[0].x - x, e.m[0].y - y) < 3 * C)) continue;
		const v = Math.abs(turn(g[2], f)) + Math.floor(hyp(q.m[0].x - x, q.m[0].y - y) / 256);
		if (v < bv) { bv = v; best = g; }
	}
	return best;
}
// A place beside or behind a gun, outside its arc, by the shortest way that stays out of it.
function round(s, q, g, r) {
	const D = danger(s, q.t), far = distances(s, q.t, cellAt(s, q.m[0].x, q.m[0].y), D); let best = null, bv = 1e9;
	for (const side of [44, -44, 72, -72, 104, -104, 128]) for (const k of [r, Math.floor(r / 2)]) {
		const a = (g.gun.f + side) & 255, x = g.x + Math.trunc((cos(a) * k) / C), y = g.y + Math.trunc((sin(a) * k) / C);
		if (x < C || y < C || x >= (s.w - 1) * C || y >= (s.h - 1) * C) continue;
		const c = cellAt(s, x, y);
		if (!open(s, q.t, c) || D[c] || !los(s, x, y, g.x, g.y)) continue;
		if (far[c] < bv) { bv = far[c]; best = [x, y]; }
	}
	return bv < AI.detour * 10 ? best : null;
}
// Where trouble will come from at a point: the nearest enemy, or else their side of the floor.
function threat(s, t, P) {
	let b = null, bd = 18 * C;
	for (const e of s.squads) if (e.t !== t && e.st !== 'flee' && !atHome(s, e)) { const d = dist(e, P); if (d < bd) { bd = d; b = e; } }
	if (b) return atan2(b.y - P.y, b.x - P.x);
	return t ? 128 : 0;
}
function choose(s, p, q, M) {
	const n = s.points.map(() => 0), foe = s.points.map(() => 0), t = q.t, lead = held(s, t) - held(s, 1 - t), cur = M.goal[q.id];
	for (const o of s.players) if (o.t === t && o.mem.goal) for (const e of s.squads) if (e.o === o.i && e !== q && o.mem.goal[e.id] !== undefined && e.st !== 'flee') n[o.mem.goal[e.id]]++;
	// people do not keep a list: count where their squads stand
	for (const e of s.squads) if (e !== q && e.st !== 'flee') { const o = s.players[e.o], man = !(o.ai || o.sit); s.points.forEach((P, i) => { if (dist(e, P) > 8 * C) return; if (e.t !== t) foe[i]++; else if (man) n[i]++; }); }
	let best = -1, bv = -1e9;
	s.points.forEach((P, i) => {
		let v = P.own === t ? (foe[i] || P.cap > 0 ? AI.defend : q.gun ? AI.guard : AI.idle) : P.own < 0 ? AI.empty : AI.take + (lead < 0 ? 15 : 0);
		if (P.name === 'D') v += 8;
		v -= Math.floor((dist(q, P) * AI.walk) / (10 * C));
		v -= Math.max(0, n[i] - foe[i]) * AI.crowd;
		if (i === cur) v += AI.keep;
		v += rnd(s, 12) + (M.bold > 15 && P.own === 1 - t ? 8 : 0);
		if (v > bv) { bv = v; best = i; }
	});
	return best;
}
