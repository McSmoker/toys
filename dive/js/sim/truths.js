// The harbour: who got home, what the crates are worth, and what really happened, from the log. Nothing here is sent before.
import { N } from '../data/numbers.js';

const sum = (l) => l.reduce((n, f) => n + f.value, 0);
export const crateTime = (n) => N.crateGap + Math.min(8, n) * N.crateFish; // seconds one crate takes on the quay
export function harbour(s) {
	const D = s.divers, home = D.filter((d) => d.home).map((d) => d.i), own = D.map((d) => d.crate.map((f) => ({ k: f.k, value: f.value, from: f.from }))), share = D.map(() => []);
	// what the missing leave behind is dealt out one by one, best fish first, starting with the poorest crate
	const heirs = [...home].sort((a, b) => sum(own[a]) - sum(own[b]) || a - b), loose = D.filter((d) => !d.home).flatMap((d) => own[d.i].map((f) => ({ ...f, was: d.i }))).sort((a, b) => b.value - a.value); if (heirs.length) loose.forEach((f, i) => share[heirs[i % heirs.length]].push(f));
	const sums = D.map((d) => (d.home ? sum(own[d.i]) + sum(share[d.i]) : 0)), best = Math.max(...sums), drowned = D.filter((d) => d.mode === 'drowned').map((d) => d.i), winners = home.length ? home.filter((i) => sums[i] === best) : drowned;
	const order = [...home].sort((a, b) => sums[a] - sums[b]), fate = D.map((d) => (d.home ? 'home' : d.mode === 'drowned' ? d.cause : 'left')), t = truths(s, fate);
	return { home, fate, own, share, sums, winners, order, truths: t.list, awards: t.awards };
}

function truths(s, fate) {
	const L = s.log, n = (k, f = () => true) => L.filter((x) => x.k === k && f(x)), list = [], D = s.divers, last = (k) => L.findLast((x) => x.k === k);
	for (const x of n('clip')) list.push({ w: 8, k: n('crate', (y) => y.id === x.id && y.who === x.whom).length ? 'clipKept' : 'clip', a: x.who, b: x.whom, n: x.kind });
	const go = last('engine'), up = last('anchorUp'); if (go) list.push({ w: 10, k: go.who < 0 ? 'alone' : go.water.length ? 'engineWet' : 'engine', a: go.who, l: go.water }); if (up && up.water.length) list.push({ w: 6, k: 'anchor', a: up.who, l: up.water });
	for (const x of n('anchorDown')) list.push({ w: 7, k: 'anchorDown', a: x.who }); for (const x of n('save')) list.push({ w: 9, k: 'save', a: x.who, b: x.whom });
	for (const d of D) { const c = n('fake', (x) => x.by === d.i).length, f = n('flick', (x) => x.by === d.i).length; if (c) list.push({ w: 7, k: 'fake', a: d.i, n: c }); if (f) list.push({ w: 5, k: 'flick', a: d.i, n: f }); }
	for (const x of n('grab')) if (x.near && !n('save', (y) => y.t > x.t && y.t < x.t + 100).length) list.push({ w: 6, k: 'watched', a: x.who, n: x.near }); for (const x of n('left')) list.push({ w: 7, k: 'left', a: x.who, n: Math.round(x.far) });
	const tug = {}; for (const x of n('pull', (y) => y.n >= 6)) { const k = x.who + '-' + x.whom; (tug[k] ||= { w: 6, k: 'pull', a: x.who, b: x.whom, n: 0 }).n += x.n; } for (const x of Object.values(tug)) list.push({ ...x, n: Math.round(x.n) }); for (const x of n('empty')) list.push({ w: 8, k: 'empty', a: x.who, b: x.whom });
	const real = n('call').length, fakes = n('fake').length; if (real + fakes) list.push({ w: 4, k: 'calls', n: real, m: fakes });
	const fed = n('fed').length; if (fed) list.push({ w: 3, k: 'fed', n: fed });
	const seen = {}, out = list.sort((a, b) => b.w - a.w).filter((x) => (seen[x.k] = (seen[x.k] || 0) + 1) <= 3).slice(0, 9);
	// one silly award each: everybody takes the best one that fits them and is still free
	const c = (k, d, key = 'who') => n(k, (x) => x[key] === d.i).length, deep = D.map((d) => d.deep), score = {
		hero: (d) => c('save', d) * 10, rat: (d) => c('clip', d) * 6, mule: (d) => n('crate', (x) => x.who === d.i && x.from >= 0 && x.from !== d.i).length * 6, choir: (d) => c('fake', d, 'by') * 4, lamp: (d) => c('flick', d, 'by') * 3, engine: (d) => (go && go.who === d.i ? (go.water.length ? 8 : 3) : 0),
		deepest: (d) => (d.deep >= Math.max(...deep) ? 5 : 0), shallow: (d) => (d.deep <= Math.min(...deep) ? 4 : 0), bait: (d) => c('grab', d) * 5, late: (d) => (fate[d.i] === 'left' ? 7 : 0), lungs: (d) => (d.cause === 'air' ? 7 : 0), litter: (d) => n('drop', (x) => x.who === d.i).reduce((q, x) => q + x.n, 0) * 1.5,
		commuter: (d) => d.climbs * 1.1, winch: (d) => d.hauled * 0.5, tug: (d) => n('pull', (x) => x.who === d.i).reduce((q, x) => q + x.n, 0) * 0.12, breath: (d) => c('unhook', d) * 1.8, crowd: (d) => c('catch', d) * 0.55, dry: () => 0.1,
	}, awards = D.map(() => null), free = new Set(Object.keys(score));
	for (let r = 0; r < D.length; r++) { let best = null; for (const d of D) if (!awards[d.i]) for (const k of free) { const v = score[k](d) || 0; if (!best || v > best.v) best = { v, k, i: d.i }; } awards[best.i] = best.k; free.delete(best.k); }
	return { list: out.map(({ w, ...x }) => x), awards };
}
