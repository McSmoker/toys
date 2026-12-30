// One night on the meadow: everybody at the same time. Fixed ticks, whole numbers, the seeded random, no page.
// Each job is a few instincts. Nothing here knows about "Swords against Feast": a raid is raiders who ran to a table.
// The night is played to the end at once and written down; the page only plays the recording back.
import * as N from '../data/numbers.js';
import { F, S, W, T } from '../data/values.js';
import { rnd, seeded, root, hash } from './math.js';

const { LAND: L, SPEED: V, NIGHT: C } = N;
// What somebody is doing, as written in the recording.
export const DO = { sleep: 0, walk: 1, table: 2, eat: 3, flee: 4, charge: 5, grab: 6, carry: 7, held: 8, fight: 9, dizzy: 10, guard: 11, sneak: 12, wake: 13, lead: 14, led: 15, talk: 16, cheer: 17, home: 18, bump: 19, rally: 20, safe: 21, hit: 22, limp: 23 };
// Twenty-four directions, in thousandths. Village i of n stands at i * 24 / n.
const COS = [1000, 966, 866, 707, 500, 259, 0, -259, -500, -707, -866, -966, -1000, -966, -866, -707, -500, -259, 0, 259, 500, 707, 866, 966];
const cx = (k) => COS[((k % 24) + 24) % 24], cy = (k) => COS[(((k - 6) % 24) + 24) % 24];
const at = (k, r, u = 0) => [Math.trunc((cx(k) * r + cy(k) * u) / 1000), Math.trunc((cy(k) * r - cx(k) * u) / 1000)];
const MEADOW = -1, RING = 9;
const BEDS = [[-360, -290], [0, -350], [360, -290], [-640, -230], [640, -230], [-190, -500], [200, -500], [-520, -450], [530, -450]];
const TABLES = [0, -200, 200, 400];

// How far a people's upgrades go tonight: from its old coins, and only with enough of tonight's coins on it.
export const levels = (old, split) => old.map((c, v) => (!split || split[v] >= N.UP.coins ? Math.min(N.UP.most, Math.floor(c / N.UP.per)) : 0));

// g: the game before the night. splits: legal coins. aims: where everybody's raiders and sneaks were sent. Gives back the recording, what happened, and the new counts.
export function crowd(g, splits, record = true, aims = splits.map(() => [N.NOSE, N.NOSE])) {
	const n = g.n, r = seeded(g.seed, g.day, 77), dir = (i) => (i * 24) / n, P = [], events = [], frames = [], notes = [], pots = [];
	const pop = g.pop.slice(), risk = new Array(n).fill(0), up_ = g.old.map((o, i) => levels(o, splits[i]));
	const trap = up_.map((u) => u[W]), ram = up_.map((u) => u[S]), cooks = up_.map((u) => u[T]); // how many are left tonight; the ram is used up at the walls only
	const grid = () => Array.from({ length: n }, () => new Array(n).fill(0)), harm = grid(), clashes = [], packs_ = [], sat = [], needs = [];
	const tables = [], food = new Array(n).fill(0), keep = new Array(n).fill(0), stir = new Array(n).fill(0), share = new Array(n).fill(0), third = [];
	const guess = Array.from({ length: n }, () => g.old.map((o) => Math.floor(o[W] / Math.max(1, g.day - 1)))); // raiders judge walls by how high they look
	const pack = Array.from({ length: n }, () => ({ k: '', j: -1, x: 0, y: 0 })), gate = Array.from({ length: n }, (_, i) => at(dir(i), L.inside)), foot = Array.from({ length: n }, (_, i) => at(dir(i), L.outside)), edge = Array.from({ length: n }, (_, i) => at(dir(i), L.edge));
	const friend = (a, b) => a === b || g.friend[a][b], foe = (a, b) => g.grudge[a][b];
	let t = 0;
	const far = (a, b) => { const x = a.x - b.x, y = a.y - b.y; return x * x + y * y; }, farP = (a, b) => { const x = a.x - b[0], y = a.y - b[1]; return x * x + y * y; }, near = (a, b, d) => far(a, b) < d * d;
	const say = (k, p, a, b, more) => events.push({ t, k, i: p.id, a, b, x: p.x, y: p.y, ...more });
	const spare = (i) => pop[i] - risk[i] > N.FLOOR;

	// ------------------------------------------------ people
	const add = (side, job, x, y) => { const p = { id: P.length, side, from: side, cnt: side, job, x, y, z: side, br: 0, bz: 0, do: DO.home, wait: 0, by: -1, has: -1, mate: -1, help: -1, won: 0, risk: 0, ri: 0, seat: -1, goal: -1, hunt: -1, limp: false, tempt: 0, bounced: 0, why: '', whom: -1, ox: rnd(r, 101) - 50, oy: rnd(r, 101) - 50, claim: -1, pace: 100, cook: 0, soup: false, born: t, calm: 0, ate: 0, base: job, bx: 0, by_: 0, own: false, nth: 0, aim: -1, hid: -1, chaser: -1, talk: -1, host: -1, left: 0, full: 0, to: -1, way: 0, bed: -1 }; P.push(p); return p; };
	for (let i = 0; i < n; i++) {
		let k = 0, bed = 0; const awake = splits[i][F] + splits[i][S] + splits[i][W] + splits[i][T];
		for (let v = 0; v < 4; v++) for (let c = 0; c < splits[i][v]; c++, k++) { const [x, y] = at(dir(i), L.village - 330 - (k % 3) * 70, (k - (awake - 1) / 2) * 70 | 0), p = add(i, v, x, y); p.wait = C.open + (k % 4) * 3 + rnd(r, 5); p.nth = c; }
		for (; k < pop[i]; k++, bed++) { const [u, v] = BEDS[bed % 9], q = Math.floor(bed / 9), [x, y] = at(dir(i), L.village + v + 60, u + q * 75 - 40), p = add(i, -1, x, y); p.do = DO.sleep; p.bx = x; p.by_ = y; p.own = true; }
	}
	const alarm = (p) => { p.risk = 1; if (p.cnt >= 0) risk[p.cnt]++; }, easy = (p) => { if (p.risk) { p.risk = 0; if (p.cnt >= 0) risk[p.cnt]--; } };
	// Somebody comes through a gate for good: from now on they count here.
	function arrive(p, j, k, whom) {
		const was = p.cnt; easy(p); if (was === j) return; if (was >= 0) pop[was]--; pop[j]++; p.cnt = j; p.side = j; say(k, p, j, was, { w: whom, n: pop[j] });
	}
	function free(p) { p.by = -1; p.do = DO.flee; easy(p); p.claim = -1; p.seat = -1; p.job = p.base; p.calm = 0; if (p.base < 0) p.job = -1; }
	function drop(p, k, who) { if (p.has < 0) return; const c = P[p.has]; p.has = -1; alone(p); if (p.job === T) p.goal = -1; free(c); say('freed', c, who, p.side, { c: c.cnt, how: k }); if (who !== p.side && who !== c.side) note([who, p.side, c.side]); }
	const alone = (p) => { if (p.mate >= 0) { P[p.mate].help = -1; p.mate = -1; } if (p.help >= 0) { P[p.help].mate = -1; p.help = -1; } };
	const note = (l) => { const m = l.reduce((a, i) => a | (1 << i), 0); if (l.length > 2 && !third.some((x) => x.m === m && t - x.t < 60)) third.push({ t, m }); };

	// ------------------------------------------------ getting about
	function step(p, x, y, v) { const dx = x - p.x, dy = y - p.y, d2 = dx * dx + dy * dy; if (d2 <= v * v) { p.x = x; p.y = y; return true; } const d = root(d2); p.x += Math.trunc((dx * v) / d); p.y += Math.trunc((dy * v) / d); return false; }
	function out(p, v) { // from a village over its bridge
		const j = p.z; if (!p.br) { if (step(p, gate[j][0] + (p.ox >> 1), gate[j][1] + (p.oy >> 1), v)) p.br = 1; } else if (step(p, foot[j][0] + (p.ox >> 1), foot[j][1] + (p.oy >> 1), v)) { p.z = MEADOW; p.br = 0; }
		return false;
	}
	function go(p, z, x, y, v) {
		if (p.z === z) { p.br = 0; return step(p, x, y, v); }
		if (p.z === RING) { if (z >= 0) return ring(p, z, x, y, v); const j = sector(p); if (step(p, foot[j][0], foot[j][1], v)) p.z = MEADOW; return false; }
		if (p.z !== MEADOW) return out(p, v);
		if (p.br && p.bz !== z) p.br = 0;
		p.bz = z; if (!p.br) { if (step(p, foot[z][0] + (p.ox >> 1), foot[z][1] + (p.oy >> 1), v)) p.br = 1; } else if (step(p, gate[z][0] + (p.ox >> 1), gate[z][1] + (p.oy >> 1), v)) { p.z = z; p.br = 0; }
		return false;
	}
	const sector = (p) => { let b = 0; for (let j = 1; j < n; j++) if (farP(p, gate[j]) < farP(p, gate[b])) b = j; return b; };
	// Round the outside of the river, to a village's side door.
	function ring(p, z, x, y, v) {
		if (p.z === z) return step(p, x, y, v);
		if (p.z === MEADOW) return go(p, z, x, y, v);
		if (p.z !== RING) { p.ri = dir(p.z); p.z = RING; p.way = 0; p.br = 0; }
		let d = (((dir(z) - p.ri) % 24) + 36) % 24 - 12; if (d === -12) d = p.id % 2 ? 12 : -12; if (d === 12 && !(p.id % 2)) d = -12;
		if (Math.abs(d) <= 1) { if (step(p, x, y, v)) { p.z = z; return true; } return false; }
		const k = p.ri + Math.sign(d), e = L.ring + (p.ox >> 1); if (step(p, Math.trunc((cx(k) * e) / 1000), Math.trunc((cy(k) * e) / 1000), v)) p.ri = ((k % 24) + 24) % 24; return false;
	}
	// Places that are asked for all the time are worked out once.
	const spots = Array.from({ length: n * 36 }, (_, k) => at(dir(Math.floor(k / 36)), L.village - 440 - (k % 4) * 45, (Math.floor((k % 36) / 4) - 4) * 95)), homeSpot = (p, j) => spots[j * 36 + ((p.id * 53) % 9) * 4 + (p.id % 4)];
	const posts = Array.from({ length: n * 7 * 12 }, (_, k) => { const i = Math.floor(k / 84), m = Math.floor((k % 84) / 12), q = k % 12; return at(dir(i), L.inside - 25 + Math.floor(q / 6) * 80, Math.trunc(((q % 6) * 2 - (m - 1)) * 48)); });
	const musters = Array.from({ length: n * 12 }, (_, k) => at(dir(Math.floor(k / 12)), L.edge - 40 - (k % 3) * 60, (((k % 12) % 4) * 2 - 3) * 45));

	// ------------------------------------------------ the instincts
	const isRaider = (p) => p.job === S && p.by < 0, up = (p) => p.do !== DO.dizzy && p.do !== DO.bump;
	const grabbable = (p, i) => p.side !== i && p.by < 0 && p.do !== DO.home && p.do !== DO.safe && (p.job === F || p.job === 5 || p.job === 6) && (p.cnt < 0 || spare(p.cnt));
	function feast(p) {
		const i = p.side, tb = tables.find((q) => q.i === i);
		if (p.calm > t) { // running for the nearest gate somebody friendly guards, else home
			let best = i, bd = 1e12; for (let j = 0; j < n; j++) if (friend(i, j) && (j === i || walls[j].length)) { const d = farP(p, gate[j]) - (walls[j].length ? 160000 : 0); if (d < bd) { bd = d; best = j; } }
			if (p.z >= 0 && p.z !== RING) { const [x, y] = homeSpot(p, p.z); step(p, x, y, V.walk); p.do = DO.safe; if (p.hid !== p.z && p.z !== i && p.chaser >= 0 && p.chaser !== p.z) { p.hid = p.z; say('hide', p, p.z, p.chaser); note([i, p.z, p.chaser]); } return; }
			p.do = DO.flee; const [x, y] = homeSpot(p, best); go(p, best, x, y, V.flee); return;
		}
		if (tb && !tb.down) { // carrying the table out together
			p.do = DO.table; const a = [((p.nth % 2) * 2 - 1) * 55, ((p.nth >> 1) - 1) * 55]; if (p.z !== MEADOW) { out(p, V.table); return; }
			if (!tb.x) tb.slot = TABLES[tables.filter((q) => q.slot !== undefined).length], tb.x = 1;
			if (step(p, tb.slot + a[0], a[1], V.table)) { tb.down = t; say('table', p, i, -1, { s: tb.slot }); } return;
		}
		if (p.seat < 0) p.seat = seat(tb ? tables.indexOf(tb) : 0);
		const [x, y] = chair(p.seat); if (p.z === MEADOW && p.x === x && p.y === y) { p.do = DO.eat; return; }
		p.do = DO.walk; go(p, MEADOW, x, y, V.walk);
	}
	const taken = new Set();
	function seat(k) { for (let e = 0; e < 40; e++) for (let q = 0; q < Math.max(1, tables.length); q++) for (let s = e * 6; s < e * 6 + 6; s++) { const c = ((k + q) % Math.max(1, tables.length)) * 1000 + s; if (!taken.has(c)) { taken.add(c); return c; } } return 0; }
	const chairs = new Map(), chair = (c) => { const k = (tables[Math.floor(c / 1000)]?.slot || 0) * 10000 + c; if (!chairs.has(k)) chairs.set(k, chairAt(c)); return chairs.get(k); };
	function chairAt(c) { const tb = tables[Math.floor(c / 1000)], s = c % 1000, col = s % 3, side = Math.floor(s / 3) % 2, row = Math.floor(s / 6); return [((tb && tb.slot) || 0) + (col - 1) * 64 + (row % 2) * 22, (side ? 1 : -1) * (88 + row * 70)]; }
	const leave = (p) => { if (p.seat >= 0) { taken.delete(p.seat); p.seat = -1; } };

	function plan(i) { // where the pack goes: the best thing it can see
		const men = raiders.filter((p) => p.side === i && idle(p)), pairs = men.length >> 1; if (!men.length) { pack[i].k = ''; return; }
		const c = { x: Math.trunc(men.reduce((s, p) => s + p.x, 0) / men.length), y: Math.trunc(men.reduce((s, p) => s + p.y, 0) / men.length) };
		let best = -1, was = pack[i].k + pack[i].j, to = { k: '', j: -1, x: edge[i][0], y: edge[i][1] };
		const look = (k, j, x, y, worth) => { let v = Math.floor((worth * 1000) / (root(farP(c, [x, y])) + 900)); if (k + j === was) v = Math.floor((v * 5) / 4); if (v > best && worth > 0) { best = v; to = { k, j, x, y }; } };
		let meal = 0, others = false; for (const p of prey) if (grabbable(p, i) && p.z === MEADOW && p.x * p.x + p.y * p.y < 810000) { if (!g.friend[i][p.side]) others = true; meal += (g.friend[i][p.side] ? 2 : 10) * (foe(i, p.side) ? 2 : 1); }
		look('table', 0, 0, 0, Math.min(meal, (men.length + 2) * 14));
		for (let j = 0; j < n; j++) if (j !== i) { const beds = Math.min(asleep[j], pop[j] - risk[j] - N.FLOOR, pairs) * 2; if (beds > 0) look('village', j, gate[j][0], gate[j][1], Math.max(0, men.length - Math.floor((guess[i][j] * 3) / 2)) > 0 ? Math.floor(((beds * 4 + Math.min(12, pop[j] - N.FLOOR)) * (g.friend[i][j] ? 1 : 6) * (foe(i, j) ? 2 : 1)) / 4) : 0); }
		if (pairs) for (const p of raiders) if (p.side !== i && p.has >= 0 && p.z === MEADOW && !g.friend[i][p.side]) look('thief', p.id, p.x, p.y, P[p.has].side === i ? 60 : 25);
		const a = aims[i][0]; // sent somewhere: they go there while there is anything to take, and past every soup on the way
		if (a >= 0 && a < n && spare(a) && asleep[a]) to = { k: 'village', j: a, x: gate[a][0], y: gate[a][1], sent: true }; else if (a === N.TABLE && meal) to = { k: 'table', j: 0, x: 0, y: 0 };
		to.others = others; pack[i] = to; // while there is anybody else, friends are left alone
	}
	// Whoever still runs with the pack: awake, hands free, not done for tonight.
	const toFlip = (l) => Math.ceil(l.length / N.FEAST.brave) + l.reduce((m, o) => Math.max(m, up_[o.side][F]), 0); // a grand table stands firmer
	const idle = (p) => p.side >= 0 && p.job === S && p.by < 0 && p.wait <= t && up(p) && p.has < 0 && p.help < 0 && p.goal < 0 && p.hunt < 0 && p.won < N.SWORDS.trips;
	// A pack does everything together, and all of it can be counted. Packs meet: each loses as many as the biggest
	// pack against it has, so only the biggest runs on, with the difference.
	// A pack reaches a table: every two raiders take one person, and the table flips if there is a raider for every few people at it.
	// Then dinner is over for tonight.
	function packs() {
		const w = N.SWORDS;
		for (let k = clashes.length - 1; k >= 0; k--) {
			const c = clashes[k]; if (t < c.end) { for (const p of c.men) step(p, c.x + p.ox * 2, c.y + p.oy * 2, V.charge); continue; }
			clashes.splice(k, 1); let best = c.sides[0]; for (const i of c.sides) if (c.left[i] > c.left[best]) best = i;
			for (const i of c.sides) c.men.filter((p) => p.side === i).forEach((p, q) => { p.wait = 0; p.do = DO.charge; if (q >= c.left[i]) knock(p, best === i ? c.sides.find((j) => j !== i) : best); });
			say('beaten', c.men[0], best, c.sides.find((j) => j !== best), { x: c.x, y: c.y, left: c.left[best] });
		}
		if (t < C.rally || t >= C.bell) return;
		const band = Array.from({ length: n }, () => []); for (const p of raiders) if (idle(p)) band[p.side].push(p);
		for (;;) { // the two packs closest to each other first
			let bd = w.meet * w.meet, one = null, two = null; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (!friend(i, j)) for (const p of band[i]) for (const q of band[j]) if (p.z === q.z) { const d = far(p, q); if (d < bd) { bd = d; one = p; two = q; } }
			if (!one) break; const x = (one.x + two.x) >> 1, y = (one.y + two.y) >> 1, a = one.side, b = two.side, near_ = (p) => p.z === one.z && farP(p, [x, y]) < w.group * w.group, sides = [a, b], men = [], size = new Array(n).fill(0), left = new Array(n).fill(0);
			for (let i = 0; i < n; i++) if (i !== a && i !== b && band[i].some(near_) && sides.some((j) => !friend(i, j))) sides.push(i); // everybody close by joins in
			for (const i of sides) { const l = band[i].filter(near_); size[i] = l.length; men.push(...l); band[i] = band[i].filter((p) => !l.includes(p)); }
			const power = (i) => size[i] + up_[i][S]; for (const i of sides) left[i] = Math.max(0, Math.min(size[i], power(i) - Math.max(...sides.map((j) => (friend(i, j) ? 0 : power(j)))))); // a ram counts like that many more raiders
			sides.sort((i, j) => power(j) - power(i) || i - j); clashes.push({ sides, x, y, men, left, end: t + w.clash }); for (const p of men) { p.do = DO.fight; p.wait = t + w.clash + 1; }
			say('clash', one, sides[0], sides[1], { x, y, size: sides.map((i) => [i, size[i], up_[i][S]]) }); if (sides.length > 2) note(sides); if (x * x + y * y < 640000) for (const o of tables) if (o.down && !sides.includes(o.i)) { note([a, b, o.i]); break; }
		}
		for (let i = 0; i < n; i++) {
			const two = (c) => { // the two closest take it on; the closer one leads
				const l = band[i].filter((p) => p.z === c.z || c.z === RING).sort((p, q) => far(p, c) - far(q, c) || p.id - q.id); if (l.length < 2) return null; l[0].mate = l[1].id; l[1].help = l[0].id; band[i] = band[i].filter((p) => p !== l[0] && p !== l[1]); return l[0]; };
			const seize = (c) => { const p = two(c); if (!p) return false; c.by = p.id; if (c.do !== DO.sleep) c.do = DO.held; alarm(c); leave(c); p.goal = c.id; p.left = w.grab; return true; };
			// somebody with their hands full cannot fight: a pair is enough
			for (const l of [raiders, sneaks]) for (const o of l) if (o.has >= 0 && o.side !== i && (l === raiders ? o.z === MEADOW : o.z === RING) && (!friend(i, o.side) || P[o.has].side === i) && !raiders.some((q) => q.side === i && q.hunt === o.id)) { const d = l === raiders ? w.rob : w.catch; if (band[i].length > 1 && band[i].some((p) => near(p, o, d))) { const p = two(o); if (p) p.hunt = o.id; } }
			// the table
			const food_ = prey.filter((o) => o.z === MEADOW && o.by < 0 && o.x * o.x + o.y * o.y < 810000), can = (o) => o.by < 0 && grabbable(o, i) && !(g.friend[i][o.side] && pack[i].others);
			const c = !pack[i].sent && band[i].find((p) => p.z === MEADOW && food_.some((o) => can(o) && near(p, o, w.strike)));
			if (c) {
				const men = band[i].filter((p) => p.z === MEADOW && near(p, c, w.group)), all = food_.length, need = toFlip(food_), flip = men.length + up_[i][S] >= need, hit = new Set(); let got = 0;
				const like = (o) => Math.floor((Math.floor(far(c, o) / 100) * (g.friend[i][o.side] ? 6 : 1) * 12) / Math.max(6, pop[o.side] - 8) / (foe(i, o.side) ? 3 : 1));
				while (got < men.length >> 1) { let b = null, m = 1e12; for (const o of food_) if (can(o)) { const v = like(o); if (v < m) { m = v; b = o; } } if (!b || !seize(b)) break; hit.add(b.side); got++; }
				const over = flip ? [...new Set([...food_.filter((o) => o.side !== i && o.job !== 6 && !friend(i, o.side)).map((o) => o.side), ...hit])] : []; // whose dinner is over for tonight
				for (const o of P) if (o.by < 0 && (o.job === F || o.job === 5) && over.includes(o.side) && o.do !== DO.home) { o.calm = 1e9; o.chaser = i; o.do = DO.flee; food[o.side] = 0; }
				if (got || men.length === 1) say('strike', c, i, hit.size ? [...hit][0] : -1, { n: men.length, up: up_[i][S], need, m: all, got, flip: flip ? 1 : 0, over });
				if (band[i].length < 2) for (const p of band[i]) p.won = w.trips; // nobody left to carry with
			}
			// the bedrooms
			const j = pack[i].k === 'village' ? pack[i].j : -1; while (j >= 0 && trap[j] && spare(i)) { const p = band[i].find((q) => q.z === j); if (!p) break; band[i] = band[i].filter((q) => q !== p); fall(p, j); }
			if (j >= 0 && spare(j) && band[i].filter((p) => p.z === j).length > 1) { const p = band[i].find((q) => q.z === j); let b = null, m = 1e12; for (const o of beds_[j]) if (o.do === DO.sleep && o.by < 0) { const d = far(p, o); if (d < m) { m = d; b = o; } } if (b) seize(b); }
		}
	}
	// A trapdoor beside the beds: whoever comes for a sleeper falls in and stays. It does not care who is a friend.
	function fall(p, j) { trap[j]--; const from = p.side; alone(p); p.goal = p.bed = -1; p.job = 7; p.do = DO.walk; p.wait = 0; p.side = j; say('trap', p, j, from); arrive(p, j, 'caught', j); }
	function knock(p, by) { alone(p); p.job = 7; p.limp = true; p.goal = p.hunt = -1; p.do = DO.dizzy; p.wait = t + N.SWORDS.dizzy; say('dizzy', p, p.side, by); } // out for tonight
	function raid(p) {
		const i = p.side, w = N.SWORDS;
		if (p.help >= 0) { const o = P[p.help], x = o.x + (o.y > 0 ? 45 : -45), y = o.y + (o.x > 0 ? -45 : 45); if (o.has < 0 && o.goal < 0 && o.hunt < 0) { alone(p); return; } step(p, x, y, 70); p.z = o.z; p.ri = o.ri; p.br = o.br; p.bz = o.bz; p.do = o.has >= 0 ? DO.carry : o.goal >= 0 ? DO.grab : DO.charge; return; }
		if (p.has >= 0) { // carrying somebody home, slowly, and slower still without a second pair of hands
			p.do = DO.carry; const c = P[p.has], [x, y] = homeSpot(p, i); go(p, i, x, y, p.mate >= 0 ? V.carry : V.drag); c.x = p.x; c.y = p.y; c.z = p.z;
			if (p.z === i) { p.has = -1; c.by = -1; c.do = DO.home; leave(c); c.job = 7; arrive(c, i, 'raid', i); for (const o of [p, P[p.mate]]) if (o) { o.wait = t + w.rest; o.do = DO.cheer; o.won++; } alone(p); } return;
		}
		if (p.goal >= 0) { // got hold of somebody
			const c = P[p.goal]; if (c.by !== p.id || p.mate < 0) { if (c.by === p.id) free(c); p.goal = -1; alone(p); return; }
			if (!near(p, c, w.reach)) { p.do = DO.charge; step(p, c.x, c.y, V.charge); return; } p.do = DO.grab; c.do = DO.held; if (--p.left > 0) return;
			p.goal = -1; p.has = c.id; harm[i][c.side]++; say('grab', c, i, c.side, { bet: g.friend[i][c.side] ? 1 : 0, by: p.id }); return;
		}
		if (p.hunt >= 0) { // after somebody with their hands full
			const o = P[p.hunt]; if (o.has < 0 || p.mate < 0 || (o.z !== MEADOW && o.z !== RING)) { p.hunt = -1; alone(p); return; }
			p.do = DO.charge; if (!near(p, o, 95)) { step(p, o.x, o.y, V.charge); return; } p.hunt = -1; if (o.z === RING) { p.z = RING; p.br = 0; p.ri = o.ri; } rob(p, o); return;
		}
		if (p.won >= w.trips) { p.do = DO.cheer; const [x, y] = homeSpot(p, i); go(p, i, x, y, V.walk); return; } // enough for one night
		for (const o of raiders) if (o.side === i && o.mate < 0 && o !== p && o.has >= 0 && o.z === p.z && near(p, o, 500) && !raiders.some((h) => h !== p && h.to === o.id && h.side === i && h.do === DO.charge && far(h, o) < far(p, o))) { p.to = o.id; p.do = DO.charge; if (near(p, o, 80)) { o.mate = p.id; p.help = o.id; } else step(p, o.x, o.y, V.charge); return; }
		p.to = -1;
		const k = pack[i]; if (t < C.rally || !k.k) { p.do = DO.rally; const h = musters[i * 12 + (p.nth % 12)]; go(p, MEADOW, h[0], h[1], V.walk); return; }
		p.do = DO.charge; const v = Math.floor((V.charge * (100 + (k.k === 'village' && foe(i, k.j) ? N.FOE_SPEED : 0))) / 100); if (k.k === 'village') { const [x, y] = homeSpot(p, k.j); go(p, k.j, x, y, v); } else go(p, MEADOW, k.x + p.ox * 2, k.y + p.oy * 2, v);
	}
	function rob(p, q) { // whoever they were carrying is ours now, or free if it was one of us; the robbed are out for tonight
		const i = p.side, c = P[q.has], from = q.side, pal = P[q.mate]; drop(q, 'robbed', i); say('robbed', q, i, from, { c: c.cnt });
		for (const o of [q, pal]) if (o) { if (o.job === S) knock(o, i); else { o.do = DO.dizzy; o.wait = t + N.SWORDS.stun; o.goal = -1; say('dizzy', o, i, from); } }
		if (c.side !== i && (c.cnt < 0 || spare(c.cnt))) { c.by = p.id; c.do = DO.held; alarm(c); p.goal = c.id; p.left = N.SWORDS.grab; p.do = DO.grab; } else alone(p);
	}
	function guard(p) {
		const i = p.side, w = N.WALLS; if (p.wait > t) { p.do = DO.hit; return; }
		let q = null, bd = 1e12; for (const o of raiders) if (o.side !== i && up(o) && o.do !== DO.fight && (!friend(i, o.side) || (o.has >= 0 && P[o.has].side === i))) { if (!(o.z === i || (farP(o, foot[i]) < w.out * w.out))) continue; if (o.aim >= 0 && o.aim !== p.id && P[o.aim].side === i && P[o.aim].goal === o.id && near(P[o.aim], o, 300)) continue; const d = far(p, o); if (d < bd) { bd = d; q = o; } }
		if (q) {
			q.aim = p.id; p.goal = q.id; p.do = DO.charge; if (!near(p, q, w.reach)) { p.z === q.z || q.z === RING ? step(p, q.x, q.y, V.guard) : go(p, q.z, q.x, q.y, V.guard); return; }
			p.wait = t + w.again; p.do = DO.hit; p.goal = -1; if (q.has >= 0) { const c = P[q.has].side; drop(q, 'walls', i); void c; } if (q.goal >= 0) { free(P[q.goal]); q.goal = -1; } q.hunt = -1; alone(q);
			guess[q.side][i] = Math.max(guess[q.side][i], walls[i].length); keep[i] += Math.floor((w.keep * Math.min(w.hands, walls[i].length)) / w.hands); // keeping a raider takes more than one pair of hands
			const kept = keep[i] >= 100 && spare(q.side); if (kept) keep[i] -= 100; // a ram gets the first few loose again
			if (kept && !ram[q.side]) { const from = q.side; q.job = 7; q.do = DO.walk; q.wait = 0; q.goal = -1; harm[i][from] += 0; q.side = i; arriveNow(q, i, 'caught'); } else { if (kept) ram[q.side]--; q.do = DO.bump; q.wait = t + w.stun; q.own = false; q.bx = Math.trunc((foot[i][0] * 7) / 10); q.by_ = Math.trunc((foot[i][1] * 7) / 10); say('bump', q, i, q.side); }
			return;
		}
		p.goal = -1; p.do = DO.guard; const m = Math.min(6, walls[i].length), h = posts[i * 84 + m * 12 + (p.nth % 12)]; go(p, i, h[0], h[1], V.walk);
	}
	const arriveNow = (p, i, k) => arrive(p, i, k, i);
	function sneak(p) {
		const i = p.side, w = N.TRICKS;
		if (p.help >= 0) { const o = P[p.help]; p.x = o.x + (o.x > 0 ? 70 : -70); p.y = o.y + (o.y > 0 ? 70 : -70); p.z = o.z; p.ri = o.ri; p.do = o.has >= 0 ? DO.lead : DO.wake; return; } // one leads the way, one walks behind
		if (p.has >= 0) { p.do = DO.lead; const c = P[p.has], [x, y] = homeSpot(p, i); ring(p, i, x, y, Math.floor((V.lead[n] * p.pace * (p.mate >= 0 ? 100 : w.solo)) / 10000)); c.x = p.x - Math.sign(p.x) * 30; c.y = p.y - Math.sign(p.y) * 30; c.z = p.z; if (p.z === i) { p.has = -1; c.by = -1; c.do = DO.home; c.job = 7; arrive(c, i, 'theft', i); for (const o of [p, P[p.mate]]) if (o) { o.goal = -1; o.bed = -1; o.won++; o.wait = t + 20; o.do = DO.cheer; } alone(p); } return; }
		// a good feast smells all the way to the river, and a little in everybody's bedroom
		if (tables.length && eaters && p.has < 0 && p.won < w.trips && p.z !== i) { let of = -1, m = 0; for (let j = 0; j < n; j++) if (j !== i && eat[j] > m) { m = eat[j]; of = j; } if (of >= 0) { p.tempt += Math.floor(((eaters - eat[i]) * (p.z === RING ? 100 : w.indoors)) / 10); if (p.tempt >= (w.tempt[n] + (p.nth % 6) * w.nose) * 10 && (cooks[i] || spare(i))) { alone(p); p.bed = p.goal = -1; p.job = 6; p.host = of; p.do = DO.walk; if (cooks[i]) p.cook = 1 + up_[i][T] - cooks[i]--; say(p.cook ? 'chef' : 'smell', p, of, i); return; } } }
		if (p.bed >= 0) { // at a bedside
			const c = P[p.bed]; p.do = DO.wake; p.left -= p.mate >= 0 ? 2 : 1; if (p.left > 0) return; p.bed = -1; if (c.do !== DO.sleep || c.by >= 0 || !spare(c.side)) { p.goal = -1; alone(p); return; }
			c.by = p.id; p.has = c.id; c.do = DO.led; alarm(c); harm[i][c.side]++; say('lead', c, i, c.side, { bet: g.friend[i][c.side] ? 1 : 0, by: p.id }); return;
		}
		// a lone raider is good company
		if ((t + p.id) % 3 === 0) for (const q of raiders) if (q.side !== i && !friend(i, q.side) && q.wait <= t && q.has < 0 && q.goal < 0 && q.help < 0 && q.hunt < 0 && spare(q.side) && near(p, q, w.hear) && !raiders.some((o) => o !== q && o.side === q.side && near(o, q, w.alone))) { p.do = DO.talk; p.talk = q.id; p.wait = t + w.talk; q.wait = t + w.talk + 1; q.do = DO.talk; q.job = 8; q.host = i; q.left = w.talk; harm[i][q.side]++; alarm(q); say('talk', q, i, q.side, { bet: g.friend[i][q.side] ? 1 : 0, by: p.id }); return; }
		for (const o of sneaks) if (o.side === i && o !== p && o.mate < 0 && o.help < 0 && p.won < w.trips && (o.bed >= 0 || o.has >= 0) && o.z === p.z && near(p, o, 450)) { p.do = DO.sneak; if (near(p, o, 110)) { o.mate = p.id; p.help = o.id; } else step(p, o.x, o.y, V.sneak[n]); return; }
		const pal = p.nth % 2 ? P[p.id - 1] : null; if (pal && pal.job === T && pal.side === i && pal.goal >= 0 && pal.has < 0 && pal.mate < 0 && p.goal !== pal.goal) p.goal = pal.goal;
		if (p.goal < 0 || !beds(p.goal, i)) { // the biggest village with somebody to spare
			let best = -1, m = 0; const a = aims[i][1]; if (a >= 0 && beds(a)) best = a; else for (let j = 0; j < n; j++) if (j !== i && beds(j, i)) { let v = (pop[j] - risk[j] - N.FLOOR) * 25 + (foe(i, j) ? 40 : 0) - busy(i, j, p) * 20 + 200; if (j === p.goal) v += 5; if (v > m) { m = v; best = j; } }
			p.goal = t < C.bell - w.again && p.won < w.trips ? best : -1; if (p.goal < 0) { p.do = DO.sneak; const [x, y] = homeSpot(p, i); if (p.z === RING ? ring(p, i, x, y, V.sneak[n]) : go(p, i, x, y, V.walk)) p.do = DO.home; return; }
		}
		let c = null, bd = 1e12; for (const o of beds_[p.goal]) if (o.do === DO.sleep && o.by < 0 && (o.claim < 0 || o.claim === p.id || P[o.claim].job !== T || P[o.claim].bed !== o.id)) { const d = far(p, o); if (d < bd) { bd = d; c = o; } }
		if (!c) { p.goal = -1; return; }
		p.do = DO.sneak; if (ring(p, p.goal, c.x, c.y, Math.floor((V.sneak[n] * (p.pace = across(i, p.goal) ? w.far : 100) * (100 + (foe(i, p.goal) ? N.FOE_SPEED : 0))) / 10000)) || (p.z === p.goal && near(p, c, 60))) { if (stir[p.goal] > t) return; if (trap[p.goal] && spare(i)) { stir[p.goal] = t + w.stir; fall(p, p.goal); return; } stir[p.goal] = t + w.stir; c.claim = p.id; p.bed = c.id; p.left = p.full = g.friend[i][p.goal] ? w.wake[n] >> 1 : w.wake[n]; }
	}
	const busy = (i, j, p) => { let k = 0; for (const o of sneaks) if (o.side === i && o !== p && o.goal === j && o.has < 0) k++; return k; };
	const across = (i, j) => n === 4 && (i + 2) % 4 === j;
	const beds = (j) => spare(j) && asleep[j] > 0;
	function guest(p) { // a sneak who smelled the soup
		if (p.seat < 0) p.seat = seat(0); const [x, y] = chair(p.seat); if (p.z === RING) p.z = sector(p); p.do = DO.walk; if (!go(p, MEADOW, x, y, V.walk) && !(p.x === x && p.y === y)) return; p.do = DO.eat;
		if (p.cook) { // a fake cook does not stay for good, and every second one brings somebody from the table home
			if (++p.ate < N.TRICKS.sit) return; if (p.cook % 2) { leave(p); p.job = 9; return; } let c = null, bd = 1e12; for (const o of prey) if (o.do === DO.eat && o.job === F && !friend(p.side, o.side) && grabbable(o, p.side)) { const d = far(p, o); if (d < bd) { bd = d; c = o; } }
			if (!c) { p.ate = 0; return; } const i = p.side; leave(p); leave(c); c.wait = t + N.TRICKS.talk + 1; c.do = DO.talk; c.job = 8; c.host = i; c.soup = true; alarm(c); harm[i][c.side]++; say('lure', c, i, c.side, { by: p.id }); p.job = 9; p.wait = c.wait; p.do = DO.talk; return;
		}
		if (++p.ate === N.TRICKS.sit && p.side !== p.host) { let of = -1, m = 0; for (let j = 0; j < n; j++) if (j !== p.side && eat[j]) { const v = Math.floor((eat[j] * 100) / (share[j] + 1)); if (v > m) { m = v; of = j; } } if (of >= 0 && spare(p.side)) { share[of]++; const from = p.side; alarm(p); p.side = of; p.host = of; say('sit', p, of, from); } else p.ate = 0; }
	}
	function bed(p) { // somebody without a job who is not at home: back to bed
		if (p.do === DO.home || p.do === DO.sleep) return; if (p.z !== p.side) { p.do = p.limp ? DO.limp : DO.flee; const [x, y] = p.own ? [p.bx, p.by_] : homeSpot(p, p.side); go(p, p.side, x, y, p.limp ? V.walk : V.flee); return; } const [x, y] = p.own ? [p.bx, p.by_] : homeSpot(p, p.side); if (step(p, x, y, V.walk)) p.do = p.job < 0 ? DO.sleep : DO.home;
	}
	function homeward(p) { // the bell has rung
		const i = p.side; if (p.z === i) { if (p.cnt !== i) arrive(p, i, p.job === 5 ? 'born' : p.job === 6 ? 'guest' : p.soup ? 'cook' : 'charm', i); const [x, y] = homeSpot(p, i); if (p.do !== DO.sleep) p.do = step(p, x, y, V.walk) ? DO.home : DO.walk; return; }
		p.do = DO.flee; const [x, y] = homeSpot(p, i), v = t > C.close ? V.late : V.home; p.z === RING ? ring(p, i, x, y, v) : go(p, i, x, y, v);
	}

	// ------------------------------------------------ tick by tick
	function sort() {
		raiders.length = sneaks.length = prey.length = eaters = 0; for (let i = 0; i < n; i++) { walls[i].length = beds_[i].length = 0; asleep[i] = eat[i] = 0; }
		for (const p of P) {
			if (p.job === W) walls[p.side].push(p); else if (p.job === T) sneaks.push(p); else if (p.by < 0 && p.job === S) raiders.push(p);
			if (p.by < 0 && (p.job === F || p.job === 5 || p.job === 6) && p.do !== DO.home && p.do !== DO.safe) prey.push(p);
			if (p.do === DO.sleep) { if (p.by < 0) { asleep[p.side]++; beds_[p.side].push(p); } } else if (p.do === DO.eat && (p.job === F || p.job === 6)) { eaters++; eat[p.side]++; }
		}
	}
	function meal() {
		let big = 0; for (let i = 0; i < n; i++) if (eat[i] && pop[i] > big) big = pop[i]; // the smallest at the table gets seconds
			if (t >= C.rally - 1) for (let i = 0; i < n; i++) if ((t + i * 3) % 10 === 0) plan(i);
			let at_ = 0; for (let i = 0; i < n; i++) if (eat[i]) at_++; const rate = N.FEAST.base[at_]; most = Math.max(most, at_); if (at_ > 2) note(eat.map((x, i) => (x ? i : -1)).filter((i) => i >= 0));
			for (let i = 0; i < n; i++) if (eat[i]) {
				for (let j = 0; j < n; j++) if (j !== i && eat[i] >= N.FEAST.friend && eat[j] >= N.FEAST.friend) eatFor[i][j]++;
				food[i] += Math.floor((eat[i] * rate * (100 + Math.min(20, eaters) * N.FEAST.guest) * (100 + Math.min(N.FEAST.most, (big - pop[i]) * N.FEAST.seconds))) / 100000);
				if (food[i] >= N.FEAST.need) { food[i] -= N.FEAST.need; const tb = tables.find((q) => q.i === i), p = add(i, 5, (tb ? tb.slot : 0), 0); p.cnt = -1; p.z = MEADOW; p.do = DO.cheer; say('new', p, i, -1); }
			}
	}
	function live(p, bell) {
		if (p.job < 0 && p.do === DO.sleep) return; if (p.do === DO.home && p.z === p.side && p.cnt === p.side && (p.job === 7 || bell)) return;
		if (p.by >= 0) return;
			if (p.do === DO.dizzy || p.do === DO.bump) { if (p.do === DO.bump && p.wait - t > N.WALLS.stun - 7) { p.z = MEADOW; p.br = 0; step(p, p.bx, p.by_, 40); } if (p.wait > t) return; p.do = DO.walk; }
			if (p.wait > t && p.job !== W) return;
			if (t >= C.close) { if (p.has >= 0) { const c = P[p.has]; p.has = -1; alone(p); free(c); say('late', c, c.side, p.side); } if (p.goal >= 0 && p.job === S) { const c = P[p.goal]; if (c.by === p.id) free(c); p.goal = -1; } p.hunt = -1; alone(p); homeward(p); return; }
			if (p.job === 8) { if (p.side !== p.host) { const from = p.side; p.side = p.host; if (!p.soup) say('turned', p, p.side, from); } p.job = 9; }
			if (bell && !(p.has >= 0) && !(p.help >= 0) && !(p.job === W && t < C.close - 60) && !(p.job === S && p.goal >= 0)) { p.bed = -1; if (p.hunt >= 0) { p.hunt = -1; alone(p); } homeward(p); return; }
			if (p.job === F) feast(p); else if (p.job === S) raid(p); else if (p.job === W) guard(p); else if (p.job === T) sneak(p); else if (p.job === 6) guest(p); else if (p.job === 9) homeward(p); else if (p.job === 5) child(p); else bed(p);
	}
	for (let i = 0; i < n; i++) if (splits[i][F]) tables.push({ i, x: 0, down: 0 });
	const per = () => Array.from({ length: n }, () => []), zeros = () => new Array(n).fill(0); const raiders = [], sneaks = [], prey = [], walls = per(), beds_ = per(), asleep = zeros(), eat = zeros(); let eaters = 0, most = 0;
	const eatFor = grid(), loose = [];
	for (; t < C.last; t++) {
		sort(); const bell = t >= C.bell;
		packs(); if (!bell) meal();
		const m = P.length, turn = t % m; for (let k = 0; k < m; k++) live(P[(k + turn) % m], bell);
		if (t & 1) apart(P, loose);
		if (record) { frames.push(snap(P)); notes.push(side(P)); pots.push(food.map((f, i) => (eat[i] ? 1 : -1) * Math.max(1, Math.floor((f * 100) / N.FEAST.need)))); count(); }
		if (t > C.close && P.every((p) => p.do === DO.home || p.do === DO.sleep)) break;
	}
	function count() { // shown over each pack and the table: how many still run together and where, and how many sit there
		const a = new Int16Array(n * 3); for (let i = 0; i < n; i++) { const l = raiders.filter((p) => p.side === i && (idle(p) || p.do === DO.fight || (p.do === DO.bump && p.won < N.SWORDS.trips))); if (l.length) { a[i * 3] = l.length; a[i * 3 + 1] = Math.trunc(l.reduce((s, p) => s + p.x, 0) / l.length); a[i * 3 + 2] = Math.trunc(l.reduce((s, p) => s + p.y, 0) / l.length); } } packs_.push(a);
		const l = prey.filter((o) => o.z === MEADOW && o.by < 0 && o.x * o.x + o.y * o.y < 810000); sat.push(l.length); needs.push(toFlip(l));
	}
	function child(p) { // new people: fed, cheerful, and just as easy to grab
		if (p.calm > t) { p.do = DO.flee; const [x, y] = homeSpot(p, p.side); if (p.z === p.side) { arrive(p, p.side, 'born', p.side); p.job = 7; p.do = DO.walk; return; } go(p, p.side, x, y, V.flee); return; }
		if (p.seat < 0) p.seat = seat(Math.max(0, tables.findIndex((q) => q.i === p.side))); const [x, y] = chair(p.seat); p.do = p.x === x && p.y === y ? DO.cheer : DO.walk; if (p.do === DO.walk) step(p, x, y, V.walk);
	}
	const stuck = P.filter((p) => p.z !== p.side || p.cnt !== p.side).length, shared = eatFor.map((a, i) => a.map((x, j) => (x >= N.FEAST.together && !harm[i][j] && !harm[j][i] ? 1 : 0)));
	const tape = record ? { ticks: frames.length, frames, notes, pots, packs: packs_, sat, needs, ups: up_, people: P.map((p) => ({ id: p.id, from: p.from, base: p.base, born: p.born })), tables: tables.map(({ i, slot, down }) => ({ i, slot: slot || 0, down })) } : null;
	return { pop, events, tape, harm, shared, third: third.length, most, stuck, sum: hash([pop, events.map((e) => [e.t, e.i, e.x, e.y]), P.map((p) => [p.x, p.y, p.side])]) };
}
// One tick of everybody, packed small: x, y, what they do, whose they are, who holds them.
function snap(P) { const a = new Int16Array(P.length * 5); for (let k = 0, i = 0; k < P.length; k++) { const p = P[k]; a[i++] = p.x; a[i++] = p.y; a[i++] = p.do; a[i++] = p.side; a[i++] = p.by; } return a; }
// Notes beside the recording, only there to be shown. Two numbers a person: who they work with (-1: nobody), and how far
// they are with waking a sleeper in percent (-1: not doing that). pots: how far each people's table is with its next new
// person, below zero while nobody eats there.
function side(P) { const a = new Int16Array(P.length * 2); P.forEach((p, k) => { a[k * 2] = p.mate >= 0 ? p.mate : p.help; a[k * 2 + 1] = p.bed >= 0 && p.do === DO.wake && p.full ? Math.floor(((p.full - Math.max(0, p.left)) * 100) / p.full) : -1; }); return a; }
// Nobody stands inside somebody else.
function apart(P, loose) {
	loose.length = 0; for (const p of P) if (p.by < 0 && p.do !== DO.eat && p.do !== DO.sleep && p.do !== DO.home && p.do !== DO.table) loose.push(p);
	for (let a = 0; a < loose.length; a++) { const p = loose[a]; for (let b = a + 1; b < loose.length; b++) { const q = loose[b], dx = p.x - q.x; if (dx > 40 || dx < -40) continue; const dy = p.y - q.y; if (dy > 40 || dy < -40 || dx * dx + dy * dy >= 1600) continue; const s = dx > 0 || (dx === 0 && p.id > q.id) ? 10 : -10, u = dy >= 0 ? 10 : -10; p.x += s; q.x -= s; p.y += u; q.y -= u; } }
}
