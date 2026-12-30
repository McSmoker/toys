// Computer players. They get the public state (past nights, friends, grudges) and today's banners, never anybody's coins.
import { STYLES, LIES, LIED } from '../data/bots.js';
import { F, S, W, T } from '../data/values.js';
import { LEARNED } from '../data/learned.js';
import { PAIRS } from '../data/pairs.js';
import { FLOOR, NOSE, TABLE, UP } from '../data/numbers.js';
import { kept } from './night.js';
import { levels } from './crowd.js';
import { rnd, pick } from './math.js';

// Every way to split 10 coins, and how each does against each other one when two peoples meet: worked out once, only looked up here.
export const SPLITS = []; const AT = new Int16Array(11 * 121).fill(-1);
for (let a = 0; a < 11; a++) for (let b = 0; a + b < 11; b++) for (let c = 0; a + b + c < 11; c++) { AT[(a * 11 + b) * 11 + c] = SPLITS.length; SPLITS.push([a, b, c, 10 - a - b - c]); }
export const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', HALF = 31, M = SPLITS.length, GRID = new Int8Array(M * M);
for (let a = 0, k = 0; a < M; a++) for (let b = a + 1; b < M && k < PAIRS.length; b++, k++) { const v = LETTERS.indexOf(PAIRS[k]) - HALF; GRID[a * M + b] = v; GRID[b * M + a] = -v; }
export function index(s) { // more or fewer than 10 coins: the biggest pile makes up for it
	let m = 0; for (let v = 1; v < 4; v++) if (s[v] > s[m]) m = v; const d = 10 - s[0] - s[1] - s[2] - s[3], f = (v) => s[v] + (v === m ? d : 0), k = f(0) < 0 || f(1) < 0 || f(2) < 0 ? -1 : AT[(f(0) * 11 + f(1)) * 11 + f(2)]; return k === undefined || k < 0 ? 0 : k;
}
// A split with v as its biggest pile. Mostly one or two values, like people do it.
export function lean(r, v, coins) {
	const out = [0, 0, 0, 0], main = Math.min(coins, 5 + rnd(r, 6));
	out[v] = main;
	let left = coins - main;
	const w = (v + 1 + rnd(r, 3)) & 3;
	const c = rnd(r, 3) ? left : rnd(r, left + 1);
	out[w] += c; left -= c;
	out[(w + 1 + rnd(r, 3)) & 3] += left;
	return out;
}
// A bit of everything, v a little ahead.
export function mixed(r, v, coins) { const out = [1, 1, 1, 1]; out[v] = 3; for (let left = coins - 6; left > 0; left--) out[rnd(r, 4)]++; for (let w = 0; w < 4; w++) if (out[w] > out[v]) { const c = out[w]; out[w] = out[v]; out[v] = c; } return out; }
// 0..75: how far to believe j's banners. Starts from the style's own guess, then goes by what j really did.
const reliable = (g, j, base) => {
	let yes = base, all = 100;
	for (const l of g.log) if (l.banners[j] >= 0) { yes += l.kept[j] ? 60 : 0; all += l.kept[j] ? 60 : 160; }
	return Math.min(75, Math.floor((yes * 100) / all));
};
function guess(g, j, banner, style, r) {
	const c = g.coins[j], roll = rnd(r, 100);
	if (banner >= 0 && roll < 88) {
		if (rnd(r, 100) < reliable(g, j, style.trust)) return lean(r, banner, c);
		// It is a lie, then. What did j do the last times a banner of theirs was one?
		const was = g.log.filter((l) => l.banners[j] >= 0 && !l.kept[j]);
		if (was.length && rnd(r, 100) < 60) { const s = was[rnd(r, was.length)].splits[j], v = s.indexOf(Math.max(...s)); if (v !== banner) return lean(r, v, c); }
		return lean(r, LIED[banner][rnd(r, 4)], c);
	}
	if (g.log.length && roll < 95) { // habits: some earlier night again, the latest most often
		const s = g.log[rnd(r, 2) ? g.log.length - 1 : rnd(r, g.log.length)].splits[j].slice();
		s[s.indexOf(Math.max(...s))] += c - (s[0] + s[1] + s[2] + s[3]);
		if (s[0] >= 0 && s[1] >= 0 && s[2] >= 0 && s[3] >= 0) return s;
	}
	const o = g.old[j]; if (g.day > 1 && rnd(r, 2)) return lean(r, o.indexOf(Math.max(...o)), c); // more of what they are good at
	return roll % 4 ? lean(r, rnd(r, 4), c) : mixed(r, rnd(r, 4), c);
}
// What the table of learned weights looks at: my jobs, the others' jobs, and each of mine against each of theirs. Small whole
// numbers. splits holds everybody's coins: real ones when learning, guessed ones when playing. aim: where I send mine;
// where the others send theirs nobody can know.
const cut = (a, b) => (a < b ? a : b), NONE = [NOSE, NOSE];
export function features(g, me, splits, x = [], aim = NONE) {
	const n = g.n, p = splits[me], o = [0, 0, 0, 0], far = n - 1; let k = 0, pals = 0, palF = 0, foeS = 0, mine = 0, spare = 0, big = 0;
	for (let j = 0; j < n; j++) if (j !== me) { const q = splits[j]; for (let v = 0; v < 4; v++) o[v] += q[v]; if (g.friend[me][j]) { pals++; palF += q[S] + q[T]; } if (g.grudge[j][me]) foeS += q[S] + q[T]; if (g.grudge[me][j]) mine += q[S] + q[T]; spare += g.pop[j] - FLOOR; if (g.pop[j] > big) big = g.pop[j]; }
	const mi = index(p) * M; let duel = 0, low = 99; for (let j = 0; j < n; j++) if (j !== me) { const v = GRID[mi + index(splits[j])]; duel += v; if (v < low) low = v; } x[k++] = duel; x[k++] = low;
	x[k++] = 1; const own = g.pop[me] - FLOOR, lead = g.pop[me] > big ? 1 : 0;
	for (let v = 0; v < 4; v++) { x[k++] = p[v]; x[k++] = o[v]; x[k++] = p[v] * p[v]; x[k++] = p[v] > 0 ? 1 : 0; for (let w = 0; w < 4; w++) { x[k++] = p[v] * o[w]; x[k++] = cut(p[v] * far, o[w]); } }
	for (let v = 0; v < 4; v++) for (let w = v; w < 4; w++) { x[k++] = o[v] * o[w]; if (w > v) { x[k++] = p[v] * p[w]; x[k++] = cut(o[v], o[w]); } }
	for (let v = 0; v < 4; v++) for (let w = 0; w < 4; w++) if (v !== w) { let m = 0; for (let j = 0; j < n; j++) if (j !== me) m += cut(p[v], splits[j][w]); x[k++] = m; }
	x[k++] = own; x[k++] = spare; x[k++] = own * o[S]; x[k++] = own * o[T]; x[k++] = cut(own, o[S]); x[k++] = cut(own, o[T]); x[k++] = spare * p[S]; x[k++] = spare * p[T]; x[k++] = cut(spare, p[S]); x[k++] = cut(spare, p[T]); x[k++] = lead * o[T]; x[k++] = lead * o[S];
	x[k++] = pals; x[k++] = palF; x[k++] = pals * p[S]; x[k++] = pals * p[F]; x[k++] = pals * p[T]; x[k++] = foeS; x[k++] = mine;
	// upgrades that work tonight: mine, theirs, and the ones that meet
	const up = levels(g.old[me], p), ou = [0, 0, 0, 0]; for (let j = 0; j < n; j++) if (j !== me) for (let v = 0; v < 4; v++) if (splits[j][v] >= UP.coins) ou[v] += cut(UP.most, Math.floor(g.old[j][v] / UP.per));
	for (let v = 0; v < 4; v++) { x[k++] = up[v]; x[k++] = ou[v]; } x[k++] = up[S] * o[S]; x[k++] = up[S] * o[F]; x[k++] = up[F] * o[S]; x[k++] = up[W] * o[T]; x[k++] = up[W] * o[S]; x[k++] = up[T] * o[F]; x[k++] = p[T] * ou[W]; x[k++] = p[S] * ou[W]; x[k++] = p[S] * ou[S]; x[k++] = p[S] * ou[F]; x[k++] = p[F] * ou[T]; x[k++] = p[F] * ou[S];
	// where I send my raiders: the table, or somebody's beds
	const a = p[S] ? aim[0] : NOSE, tb = a === TABLE ? p[S] : 0, q = a >= 0 && a < n ? splits[a] : null; x[k++] = tb; x[k++] = cut(tb, o[F]); x[k++] = cut(tb, o[S]); x[k++] = tb && o[F] < 3 ? 1 : 0;
	x[k++] = q ? p[S] : 0; x[k++] = q ? cut(p[S], q[W] * 2) : 0; x[k++] = q ? cut(p[S] >> 1, g.pop[a] - FLOOR) : 0; x[k++] = q ? cut(p[S], o[S] - q[S]) : 0; x[k++] = q ? cut(p[S], q[S]) : 0; x[k++] = q && q[W] >= UP.coins ? cut(UP.most, Math.floor(g.old[a][W] / UP.per)) : 0; x[k++] = q && g.friend[me][a] ? p[S] : 0; x[k++] = q ? cut(p[S], o[F]) : 0;
	// and my sneaks
	const b = p[T] ? aim[1] : NOSE, z = b >= 0 ? splits[b] : null; x[k++] = z ? p[T] : 0; x[k++] = z ? cut(p[T], z[W]) : 0; x[k++] = z ? cut(p[T] >> 1, g.pop[b] - FLOOR) : 0; x[k++] = z && z[W] >= UP.coins ? cut(UP.most, Math.floor(g.old[b][W] / UP.per)) : 0; x[k++] = z && n === 4 && (me + 2) % 4 === b ? p[T] : 0; x[k++] = z && g.friend[me][b] ? p[T] : 0;
	return x;
}
const buf = [];
function expect(g, me, splits, aim) { const w = LEARNED[g.n], x = features(g, me, splits, buf, aim); let s = 0; for (let i = 0; i < w.length; i++) s += w[i] * x[i]; return s; }
// The split that does best, looked up, in a few guessed worlds.
function reply(worlds, me, promise, coins) {
	const them = worlds.flatMap((w) => w.filter((s, j) => j !== me).map(index)); let best = 0, top = -1e9;
	for (let a = 0; a < M; a++) { const s = SPLITS[a]; if (promise >= 0 && !kept(promise, s)) continue; let u = 0; for (const b of them) u += GRID[a * M + b]; if (u > top) { top = u; best = a; } }
	const s = SPLITS[best].slice(); s[s.indexOf(Math.max(...s))] += coins - 10; return s.some((c) => c < 0) ? lean({ rng: 1 }, Math.max(0, promise), coins) : s;
}
// Looks at many splits against many guesses and takes the best one. promise: a banner it wants to keep, or -1.
function plan(g, me, banners, style, r, promise) {
	const n = g.n, best = [], worlds = [], mine_ = g.old[me].indexOf(Math.max(...g.old[me]));
	for (let k = 0; k < 10; k++) worlds.push(g.coins.map((_, j) => (j === me ? null : guess(g, j, banners[j], style, r))));
	for (let k = 0; k < 32; k++) {
		const v = promise >= 0 ? promise : k & 3, split = k >= 28 ? reply(worlds.slice((k - 28) * 2, (k - 28) * 2 + 4), me, promise, g.coins[me]) : k % 7 > 4 ? mixed(r, v, g.coins[me]) : lean(r, v, g.coins[me]); let u = 0;
		for (const w of worlds) {
			w[me] = split; u += expect(g, me, w);
			if (style.spite) for (let j = 0; j < n; j++) if (g.grudge[me][j]) u += style.spite * 25 * (split[S] + split[T]); // and it should hurt the right people
		}
		u += style.feast * split[F] * 600; if (g.day > 1) u += style.build * split[mine_] * 10; // on the way to the next upgrade
		best.push([u, k, split]);
	}
	best.sort((x, y) => y[0] - x[0] || x[1] - y[1]);
	const s = best[rnd(r, 100) < style.wild ? rnd(r, best.length) : rnd(r, 3)][2]; return { s, a: send(g, me, s, worlds, style, r) };
}
// Where to send them: every place, against the same guesses. Those who keep promises do not go to a friend's house.
function send(g, me, split, worlds, style, r) {
	const them = g.pop.map((_, j) => j).filter((j) => j !== me && !(g.friend[me][j] && style.truth >= 75)), out = [];
	for (const a of split[S] ? [NOSE, TABLE, ...them] : [NOSE]) for (const b of split[T] ? [NOSE, ...them] : [NOSE]) {
		let u = rnd(r, 3000); for (const w of worlds) { w[me] = split; u += expect(g, me, w, [a, b]); } // a little moody, so that nobody can count on them
		for (const j of [a, b]) if (j >= 0 && j < g.n && g.grudge[me][j]) u += style.spite * 2000; out.push([u, a, b]);
	}
	out.sort((x, y) => y[0] - x[0]); return [out[0][1], out[0][2]];
}
export function botBanner(g, me, styleId, r, banners = []) {
	const style = STYLES[styleId] || styleId;
	if (rnd(r, 100) >= style.banner) return -1;
	const p = plan(g, me, Array.from({ length: g.n }, (_, i) => banners[i] ?? -1), style, r, -1).s, top = p.indexOf(Math.max(...p));
	if (rnd(r, 100) >= style.truth) return pick(r, LIES[top]);
	return style.quiet && (top === S || top === T) ? -1 : top; // some say nothing rather than warn their victims
}
// Coins and orders: { s, a }.
export function botMove(g, me, styleId, banners, r) {
	const style = STYLES[styleId] || styleId, mine = banners[me] ?? -1;
	const keep = mine >= 0 && rnd(r, 100) < style.truth;
	let s = plan(g, me, banners, style, r, keep ? mine : -1);
	if (mine >= 0 && !keep && kept(mine, s.s)) s = plan(g, me, banners, style, r, (mine + 1 + rnd(r, 3)) & 3);
	return s;
}
