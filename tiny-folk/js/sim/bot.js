// Computer players. They get the public state (past nights, friends, grudges) and today's banners, never anybody's coins.
import { STYLES, LIES, LIED } from '../data/bots.js';
import { F, S, T } from '../data/values.js';
import { strength, gain, helped, kept } from './night.js';
import { rnd, pick } from './math.js';

// A split with v as its biggest pile. Mostly one or two values, like people do it.
function lean(r, v, coins) {
	const out = [0, 0, 0, 0], main = Math.min(coins, 5 + rnd(r, 6));
	out[v] = main;
	let left = coins - main;
	const w = (v + 1 + rnd(r, 3)) & 3;
	const c = rnd(r, 3) ? left : rnd(r, left + 1);
	out[w] += c; left -= c;
	out[(w + 1 + rnd(r, 3)) & 3] += left;
	return out;
}
// 0..70: how far to believe j's banners. Starts from the style's own guess, then goes by what j really did.
const reliable = (g, j, base) => {
	let yes = base, all = 100;
	for (const l of g.log) if (l.banners[j] >= 0) { yes += l.kept[j] ? 60 : 0; all += l.kept[j] ? 60 : 160; }
	return Math.min(70, Math.floor((yes * 100) / all));
};
function guess(g, j, banner, style, r) {
	const c = g.coins[j], roll = rnd(r, 100);
	if (banner >= 0 && roll < 80) {
		if (rnd(r, 100) < reliable(g, j, style.trust)) return lean(r, banner, c);
		// It is a lie, then. What did j do the last times a banner of theirs was one?
		const was = g.log.filter((l) => l.banners[j] >= 0 && !l.kept[j]);
		if (was.length && rnd(r, 100) < 60) { const s = was[rnd(r, was.length)].splits[j], v = s.indexOf(Math.max(...s)); if (v !== banner) return lean(r, v, c); }
		return lean(r, LIED[banner][rnd(r, 4)], c);
	}
	if (g.log.length && roll < 92) { // habits: some earlier night again, the latest most often
		const s = g.log[rnd(r, 2) ? g.log.length - 1 : rnd(r, g.log.length)].splits[j].slice();
		s[s.indexOf(Math.max(...s))] += c - (s[0] + s[1] + s[2] + s[3]);
		if (s[0] >= 0 && s[1] >= 0 && s[2] >= 0 && s[3] >= 0) return s;
	}
	return lean(r, rnd(r, 4), c);
}
// Looks at many splits against many guesses and takes the best one. promise: a banner it wants to keep, or -1.
function plan(g, me, banners, style, r, promise) {
	const n = g.n, best = [], o = [0, 0], worlds = [], others = [];
	for (let j = 0; j < n; j++) if (j !== me) others.push(j);
	for (let k = 0; k < 14; k++) worlds.push(others.map((j) => strength(guess(g, j, banners[j], style, r), g.old[j])));
	const lead = Math.max(...others.map((j) => g.pop[j]));
	const helpMe = others.map((j) => helped(g, me, j)), helpThem = others.map((j) => helped(g, j, me));
	for (let k = 0; k < 28; k++) {
		const split = lean(r, promise >= 0 ? promise : k & 3, g.coins[me]), p = strength(split, g.old[me]);
		let u = 0;
		for (const w of worlds) for (let q = 0; q < others.length; q++) {
			const j = others[q], [a, b] = gain(p, w[q], g.friend[me][j], g.grudge[me][j], g.grudge[j][me], helpMe[q], helpThem[q], o);
			// its own people count most; what others win counts against it, the leader's a little more
			u += a * 6 - Math.floor((b * (g.pop[j] === lead ? 8 : 4)) / others.length) - (g.grudge[me][j] ? b * style.spite : 0);
		}
		u += style.feast * split[F] * 3;
		best.push([u, k, split]);
	}
	best.sort((x, y) => y[0] - x[0] || x[1] - y[1]);
	return best[rnd(r, 100) < style.wild ? rnd(r, best.length) : rnd(r, 3)][2];
}
export function botBanner(g, me, styleId, r, banners = []) {
	const style = STYLES[styleId] || styleId;
	if (rnd(r, 100) >= style.banner) return -1;
	const p = plan(g, me, Array.from({ length: g.n }, (_, i) => banners[i] ?? -1), style, r, -1), top = p.indexOf(Math.max(...p));
	if (rnd(r, 100) >= style.truth) return pick(r, LIES[top]);
	return style.quiet && (top === S || top === T) ? -1 : top; // some say nothing rather than warn their victims
}
export function botSplit(g, me, styleId, banners, r) {
	const style = STYLES[styleId] || styleId, mine = banners[me] ?? -1;
	const keep = mine >= 0 && rnd(r, 100) < style.truth;
	let s = plan(g, me, banners, style, r, keep ? mine : -1);
	if (mine >= 0 && !keep && kept(mine, s)) s = plan(g, me, banners, style, r, (mine + 1 + rnd(r, 3)) & 3);
	return s;
}
