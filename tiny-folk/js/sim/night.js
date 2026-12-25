// The rules. A game is a plain object; a night takes everybody's coins and banners and gives back the next state and a
// list of meetings. Whole numbers only, so every browser gets the same night.
import * as N from '../data/numbers.js';
import { F, S, W, T } from '../data/values.js';
import { rnd, seeded, hash } from './math.js';

const grid = (n) => Array.from({ length: n }, () => new Array(n).fill(0));
const per10 = (m, rate) => (m > 0 ? Math.floor((m * rate) / 10) : 0);

export function newGame(seed, n) {
	return { seed: seed >>> 0, n, day: 1, pop: new Array(n).fill(N.START), old: Array.from({ length: n }, () => [0, 0, 0, 0]), coins: new Array(n).fill(N.COINS), friend: grid(n), grudge: grid(n), log: [] };
}
export const over = (g) => g.day > N.DAYS;
export const sum = (a) => a.reduce((x, y) => x + y, 0);

// Makes any input a legal split: right total, whole, not negative. Coins nobody placed go to Walls.
export function tidy(split, coins) {
	const out = [0, 0, 0, 0];
	let left = coins;
	for (let v = 0; v < 4; v++) { const c = Math.max(0, Math.min(left, Math.floor(Number(split && split[v]) || 0))); out[v] = c; left -= c; }
	out[W] += left;
	return out;
}
// Tonight in full, old coins a little. Old Swords and Tricks only wake up if they get at least one coin tonight.
export function strength(split, old) {
	const p = [0, 0, 0, 0];
	for (let v = 0; v < 4; v++) p[v] = split[v] + ((v === F || v === W || split[v] > 0) ? Math.floor(old[v] / N.OLD) : 0);
	return p;
}
// A banner is kept when that value is the biggest pile tonight (a tie is fine).
export const kept = (banner, split) => banner < 0 || split[banner] >= Math.max(...split);

// What a does to b. pa and pb are strengths; f: they are friends, g: a holds a grudge against b, help: b's friends come running.
export function deeds(pa, pb, f, g, help) {
	const out = [];
	if (pa[S] > 0) {
		const s = Math.max(0, pa[S] + (g ? N.GRUDGE : 0) - (help ? N.FRIEND_HELP : 0)), held = Math.min(s, pb[W]), m = Math.min(s - held, pb[F]);
		const taken = per10(m, N.RATE.raid);
		if (taken) out.push({ k: 'raid', n: taken + (f ? N.BETRAY : 0), x: s, y: pb[F], wall: held, bet: f });
		const hurt = per10(held, N.RATE.hurt), stuck = per10(held, N.RATE.stuck);
		if (hurt + stuck) out.push({ k: 'wall', n: stuck, lost: hurt, x: s, y: pb[W] });
	}
	if (pa[T] > 0) {
		const t = pa[T] + (g ? N.GRUDGE : 0), th = per10(Math.min(t, pb[W]), N.RATE.theft), ch = per10(Math.min(t, pb[S]), N.RATE.charm);
		if (th) out.push({ k: 'theft', n: th + (f ? N.BETRAY : 0), x: t, y: pb[W], bet: f });
		if (ch) out.push({ k: 'charm', n: ch + (f && !th ? N.BETRAY : 0), x: t, y: pb[S], bet: f && !th ? 1 : 0 });
	}
	const gu = per10(Math.min(pa[F], pb[T]), N.RATE.guest);
	if (gu) out.push({ k: 'guest', n: gu, x: pa[F], y: pb[T] });
	return out;
}
const feastOf = (pa, pb) => per10(Math.min(pa[F], pb[F]), N.RATE.feast);
// For the computer players: people won or lost by a and b if they met with these strengths. The same sums as deeds(),
// written without lists because it runs millions of times in the balance tests (a unit test compares the two).
const R = N.RATE, fl = Math.floor, lo = (x, y) => (x < y ? x : y);
function one(pa, pb, f, g, help, o, i) { // what a does to b
	let win = 0, gone = 0;
	if (pa[S] > 0) {
		let s = pa[S] + (g ? N.GRUDGE : 0) - (help ? N.FRIEND_HELP : 0); if (s < 0) s = 0;
		const held = lo(s, pb[W]), t = fl(lo(s - held, pb[F]) * R.raid / 10), stuck = fl(held * R.stuck / 10);
		if (t) win += t + (f ? N.BETRAY : 0);
		win -= stuck; gone = fl(held * R.hurt / 10);
	}
	if (pa[T] > 0) {
		const t = pa[T] + (g ? N.GRUDGE : 0), n = fl(lo(t, pb[W]) * R.theft / 10) + fl(lo(t, pb[S]) * R.charm / 10);
		if (n) win += n + (f ? N.BETRAY : 0);
	}
	win += fl(lo(pa[F], pb[T]) * R.guest / 10);
	o[i] += win - gone; o[1 - i] -= win;
}
export function gain(pa, pb, f, gab, gba, helpA, helpB, o = [0, 0]) {
	o[0] = o[1] = fl(lo(pa[F], pb[F]) * R.feast / 10);
	one(pa, pb, f, gab, helpB, o, 0); one(pb, pa, f, gba, helpA, o, 1);
	return o;
}
export const helped = (g, b, a) => { for (let k = 0; k < g.n; k++) if (k !== a && g.friend[b][k]) return 1; return 0; };

export function night(g, splits, banners) {
	const n = g.n, r = seeded(g.seed, g.day, 77);
	splits = splits.map((s, i) => tidy(s, g.coins[i]));
	banners = Array.from({ length: n }, (_, i) => { const b = banners && banners[i]; return Number.isInteger(b) && b >= 0 && b < 4 ? b : -1; });
	const pw = splits.map((s, i) => strength(s, g.old[i])), ok = splits.map((s, i) => kept(banners[i], s));
	const meets = [];
	for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
		const f = g.friend[a][b], res = [];
		const m = Math.min(pw[a][F], pw[b][F]), fe = feastOf(pw[a], pw[b]);
		if (fe) res.push({ k: 'feast', a, b, n: fe, x: pw[a][F], y: pw[b][F], m });
		for (const [p, q] of [[a, b], [b, a]]) for (const d of deeds(pw[p], pw[q], f, g.grudge[p][q], helped(g, q, p))) res.push({ ...d, a: p, b: q, gr: g.grudge[p][q] && d.k !== 'guest' ? 1 : 0, help: d.k === 'raid' || d.k === 'wall' ? helped(g, q, p) : 0 });
		// Two peoples who both sneak off leave two empty houses: a swap, just for show and nobody wins.
		const tt = per10(Math.min(pw[a][T], pw[b][T]), N.RATE.theft);
		if (tt) res.push({ k: 'swap', a, b, n: tt, x: pw[a][T], y: pw[b][T] });
		if (!res.length) res.push({ k: 'none', a, b, n: 0, x: 0, y: 0 });
		let drama = 0;
		for (const d of res) {
			d.lie = d.k !== 'feast' && d.k !== 'guest' && d.k !== 'none' && d.k !== 'swap' && !ok[d.a] ? 1 : 0;
			d.size = (d.bet ? 100 : 0) + (d.lie ? (banners[d.a] === F ? 50 : 30) : 0) + (d.k === 'none' ? 0 : 2 * d.n + (d.lost || 0) + 1);
			drama = Math.max(drama, d.size);
			d.v = rnd(r, 60); // which funny version
		}
		res.sort((x, y) => x.size - y.size || x.a - y.a);
		meets.push({ a, b, f, res, drama, o: rnd(r, 1000) });
	}
	meets.sort((x, y) => x.drama - y.drama || x.o - y.o || x.a - y.a || x.b - y.b); // the biggest betrayal comes last
	// Count people in the order everybody sees it. Nobody drops below the floor.
	const pop = g.pop.slice(), spare = (i, want) => Math.max(0, Math.min(want, pop[i] - N.FLOOR));
	const friend = grid(n), grudge = grid(n), bonus = new Array(n).fill(0);
	for (const m of meets) {
		let bad = 0;
		for (const d of m.res) {
			if (d.k === 'feast') { pop[d.a] += d.n; pop[d.b] += d.n; } else if (d.k === 'wall') { d.lost = spare(d.a, d.lost); pop[d.a] -= d.lost; d.n = spare(d.a, d.n); pop[d.a] -= d.n; pop[d.b] += d.n; } else if (d.k === 'guest' || d.k === 'raid' || d.k === 'theft' || d.k === 'charm') { d.n = spare(d.b, d.n); pop[d.b] -= d.n; pop[d.a] += d.n; }
			if (d.k === 'raid' || d.k === 'theft' || d.k === 'charm') { grudge[d.b][d.a] = 1; bad = 1; }
			if (d.k === 'wall') bad = 1;
		}
		if (!bad && splits[m.a][F] >= N.FRIEND_COINS && splits[m.b][F] >= N.FRIEND_COINS) { friend[m.a][m.b] = friend[m.b][m.a] = 1; bonus[m.a] = bonus[m.b] = N.BONUS_FRIEND; m.made = 1; }
		m.pop = pop.slice(); delete m.o;
	}
	for (let i = 0; i < n; i++) if (banners[i] >= 0 && ok[i]) bonus[i] += N.BONUS_KEPT;
	const res = { day: g.day, splits, banners, kept: ok.map(Number), before: g.pop.slice(), after: pop, friendBefore: g.friend, bonus, meets };
	const next = { seed: g.seed, n, day: g.day + 1, pop, old: g.old.map((o, i) => o.map((c, v) => c + splits[i][v])), coins: bonus.map((b) => N.COINS + b), friend, grudge, log: [...g.log, res] };
	return { res, next };
}
export function checksum(g) {
	return hash([g.seed, g.n, g.day, g.pop, g.old, g.coins, g.friend, g.grudge, g.log.map((l) => [l.day, l.splits, l.banners, l.kept, l.after, l.meets.map((m) => [m.a, m.b, m.drama, m.made | 0, m.pop, m.res.map((d) => [d.a, d.b, d.k.charCodeAt(0), d.k.charCodeAt(1), d.n, d.lost | 0, d.v])])])]);
}
export function winners(g) { const top = Math.max(...g.pop); return g.pop.map((p, i) => (p === top ? i : -1)).filter((i) => i >= 0); }
