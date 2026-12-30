// Turns a finished night into a timetable: when each moment of the recording is on screen, where it runs slower, and which
// live lines are said. Pure sums; it never changes the result.
import { OPEN, SLOW, LINES, MORNING } from '../data/show.js';
import { NIGHT, TICK } from '../data/numbers.js';

// Which live lines matter most
const RANK = { bet: 100, bell: 101, clash: 66, flip: 64, hold: 63, robbed: 62, trap: 61, lure: 59, hide: 60, sit: 48, turned: 47, caught: 46, party: 44, freed: 42, lead: 40, grab: 38 };
export const withRam = ([, n, up]) => (up ? `${n}+${up}` : n); // so many raiders, and a ram that counts for more
export function plan(res, tape) {
	const ev = tape.events, end = tape.ticks / TICK;
	// the first moment of each big betrayal
	const bets = res.bets.slice(0, SLOW.most).map((b) => ({ ...b, e: ev.find((e) => e.bet && e.a === b.a && e.b === b.b) })).filter((b) => b.e).map(({ a, b, n, e }) => ({ a, b, n, t: e.t / TICK, x: e.x, y: e.y, i: e.i, e })).sort((p, q) => p.t - q.t);
	const pieces = []; let at = OPEN.start, tp = 0; const add = (to, rate) => { if (to > tp) { pieces.push({ at, tp, rate }); at += (to - tp) / rate; tp = to; } };
	for (const b of bets) { add(b.t - SLOW.before, 1); add(b.t + SLOW.after, SLOW.rate); }
	add(end, 1); pieces.push({ at, tp: end, rate: 0 });
	const show = (sec) => { let p = pieces[0]; for (const q of pieces) if (q.tp <= sec) p = q; return p.at + (p.rate ? (sec - p.tp) / p.rate : 0); };
	// live lines: the most telling moments first, never two at once
	const seen = new Set(), all = [{ k: 'bell', a: -1, b: -1, t: show(NIGHT.bell / TICK), rank: RANK.bell }], tables = ev.filter((e) => e.k === 'table');
	if (tables.length > 1) all.push({ k: 'party', a: tables[0].a, b: tables[1].a, t: show(tables[1].t / TICK) + 0.1, rank: RANK.party });
	for (const e of ev) {
		const k = bets.some((b) => b.e === e) ? 'bet' : e.k === 'strike' && e.b >= 0 ? (e.flip ? 'flip' : 'hold') : e.k; if (!RANK[k] || (k === 'caught' && ev.some((x) => x.k === 'trap' && x.t === e.t && x.i === e.i)) || (k === 'freed' && e.how !== 'walls')) continue;
		const id = k + e.a + e.b, again = seen.has(id); seen.add(id); all.push({ k, a: e.a, b: e.b, c: e.c, n: e.size ? withRam(e.size[0]) : withRam([0, e.n, e.up]), m: e.size ? withRam(e.size[1]) : e.m, g: e.got, t: show(e.t / TICK), rank: RANK[k] - (again ? 25 : 0) });
	}
	const lines = []; for (const l of all.sort((p, q) => q.rank - p.rank || p.t - q.t)) if (l.t >= LINES.from && l.t + LINES.hold < at + 1 && lines.every((o) => Math.abs(o.t - l.t) >= LINES.hold + LINES.gap)) lines.push(l);
	lines.sort((p, q) => p.t - q.t);
	return { pieces, bets: bets.map(({ e, ...b }) => ({ ...b, at: show(e.t / TICK) })), lines, cues: ev.map((e) => ({ ...e, at: show(e.t / TICK) })), bell: show(NIGHT.bell / TICK), close: show(NIGHT.close / TICK), home: at, dur: at + MORNING };
}
// Seconds of the recording at a moment of the show.
export function tapeAt(p, t) { let q = p.pieces[0]; for (const x of p.pieces) if (x.at <= t) q = x; return Math.max(0, q.tp + (t - q.at) * q.rate); }
