// The rules of a game. A game is a plain object; a night takes everybody's coins and banners, lets the whole meadow play
// (crowd.js), and gives back the next state and what happened. Whole numbers only, so every browser gets the same night.
import * as N from '../data/numbers.js';
import { S, W, T } from '../data/values.js';
import { hash } from './math.js';
import { crowd } from './crowd.js';

const grid = (n) => Array.from({ length: n }, () => new Array(n).fill(0));
export function newGame(seed, n) {
	return { seed: seed >>> 0, n, day: 1, pop: new Array(n).fill(N.START), old: Array.from({ length: n }, () => [0, 0, 0, 0]), coins: new Array(n).fill(N.COINS), friend: grid(n), grudge: grid(n), log: [] };
}
// Makes any input a legal order: [Swords, Tricks]. Nobody can be sent home to themselves, and an order without coins is none.
export function tidyAim(aim, me, n, split) {
	const ok = (x, v) => (split && !split[v] ? N.NOSE : Number.isInteger(x) && ((x >= 0 && x < n && x !== me) || (x === N.TABLE && v === S)) ? x : N.NOSE);
	return [ok(aim && aim[0], S), ok(aim && aim[1], T)];
}
export const over = (g) => g.day > N.DAYS;

// Makes any input a legal split: right total, whole, not negative. Coins nobody placed go to Walls.
export function tidy(split, coins) {
	const out = [0, 0, 0, 0];
	let left = coins;
	for (let v = 0; v < 4; v++) { const c = Math.max(0, Math.min(left, Math.floor(Number(split && split[v]) || 0))); out[v] = c; left -= c; }
	out[W] += left;
	return out;
}
// A banner is kept when that value is the biggest pile tonight (a tie is fine).
export const kept = (banner, split) => banner < 0 || split[banner] >= Math.max(...split);

// The extra coins a people has the day after, and what for.
// Never more than BONUS_MOST together: the smallest people still needs somebody for every coin.
export const extra = (res, i) => { const kept = res.banners[i] >= 0 && res.kept[i] ? N.BONUS_KEPT[res.banners.length] : 0; return { kept, friend: Math.min(N.BONUS_MOST - kept, res.friends[i].some(Boolean) ? N.BONUS_FRIEND : 0) }; };

// Everybody who changed sides or was new, by why: born, raid, theft, caught, charm, guest, cook. to and from are peoples (-1: nobody).
export const MOVES = ['born', 'raid', 'theft', 'caught', 'charm', 'guest', 'cook'];
export function night(g, splits, banners, record = false, aims = []) {
	const n = g.n; splits = splits.map((s, i) => tidy(s, g.coins[i]));
	banners = Array.from({ length: n }, (_, i) => { const b = banners && banners[i]; return Number.isInteger(b) && b >= 0 && b < 4 ? b : -1; });
	const ok = splits.map((s, i) => kept(banners[i], s)), out = crowd(g, splits, record, (aims = splits.map((s, i) => tidyAim(aims[i], i, n, s)))), deeds = [], saved = new Array(n).fill(0);
	for (const e of out.events) {
		if (e.k === 'freed' && e.c === e.b) continue; // nobody was really taken
		if (e.k === 'freed' && e.c >= 0) saved[e.c]++;
		if (!MOVES.includes(e.k)) continue;
		const d = deeds.find((x) => x.k === e.k && x.to === e.a && x.from === e.b); if (d) d.n++; else deeds.push({ k: e.k, to: e.a, from: e.b, n: 1 });
	}
	// A betrayal: laid hands on a friend. Who, whom, how many tried, how many they kept.
	const bets = []; for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (g.friend[a][b] && out.harm[a][b]) bets.push({ a, b, hands: out.harm[a][b], n: deeds.reduce((s, d) => s + (d.to === a && d.from === b && d.k !== 'guest' && d.k !== 'caught' ? d.n : 0), 0) });
	bets.sort((x, y) => y.n - x.n || y.hands - x.hands || x.a - y.a || x.b - y.b);
	const friend = out.shared, grudge = grid(n); for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) if (out.harm[a][b]) grudge[b][a] = 1;
	const kept_ = ok.map(Number), bonus = banners.map((_, i) => { const e = extra({ banners, kept: kept_, friends: friend }, i); return e.kept + e.friend; });
	const res = { day: g.day, splits, aims, banners, kept: kept_, before: g.pop.slice(), after: out.pop, friendBefore: g.friend, friends: friend, bonus, deeds, bets, saved, table: out.most, third: out.third, sum: out.sum };
	const next = { seed: g.seed, n, day: g.day + 1, pop: out.pop, old: g.old.map((o, i) => o.map((c, v) => c + splits[i][v])), coins: bonus.map((b) => N.COINS + b), friend, grudge, log: [...g.log, res] };
	return { res, next, tape: out.tape && { ...out.tape, events: out.events } };
}
const K = (k) => MOVES.indexOf(k);
export function checksum(g) {
	return hash([g.seed, g.n, g.day, g.pop, g.old, g.coins, g.friend, g.grudge, g.log.map((l) => [l.day, l.splits, l.aims, l.banners, l.kept, l.after, l.sum, l.third, l.deeds.map((d) => [K(d.k), d.to, d.from, d.n]), l.bets.map((b) => [b.a, b.b, b.hands, b.n])])]);
}
export function winners(g) { const top = Math.max(...g.pop); return g.pop.map((p, i) => (p === top ? i : -1)).filter((i) => i >= 0); }
