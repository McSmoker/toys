// What really happened, for the end page: names, two lines, biggest betrayal, an award. Only counts things in the log.
import { AWARDS, FIRST, SECOND, TWICE, people } from '../data/texts.js';
import { VALUES } from '../data/values.js';
const top = (a) => a.indexOf(Math.max(...a)), STEAL = ['raid', 'theft', 'charm', 'cook'];
export function stats(g) {
	return g.pop.map((_, i) => {
		const s = { i, banners: 0, broken: 0, claim: [0, 0, 0, 0], did: [0, 0, 0, 0], bets: 0, hurt: 0, splats: 0, guests: 0, stolen: 0, friends: 0, born: 0, worst: null };
		for (const l of g.log) {
			const b = l.banners[i], lie = b >= 0 && !l.kept[i] ? 1 : 0; if (b >= 0) { s.banners++; s.claim[b]++; s.broken += lie; }
			s.did[top(l.splits[i])]++; for (const f of l.friends[i]) s.friends += f; s.bets += l.bets.filter((x) => x.a === i).length;
			for (const d of l.deeds) {
				const steal = STEAL.includes(d.k); if (steal && d.from === i) s.hurt += d.n; if (d.k === 'caught' && d.from === i) s.splats += d.n; if (d.to !== i) continue;
				if (d.k === 'guest') s.guests += d.n; if (d.k === 'born') s.born += d.n; if (!steal || d.from < 0) continue; s.stolen += d.n;
				const bet = l.friendBefore[i][d.from] ? 1 : 0, size = bet * 100 + lie * (b === 0 ? 50 : 30) + d.n; if ((bet || lie) && (!s.worst || size > s.worst.size)) s.worst = { d, bet, lie, size, day: l.day, banner: b };
			}
		}
		return s;
	});
}
const fill = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => o[k]);
export function story(g, names) {
	const all = stats(g), used = new Set(), seen = new Set(), out = [];
	for (const s of all) {
		const p = s.banners ? top(s.claim) : 4, d = top(g.old[s.i]); let k = (g.seed + s.i) % 3, title;
		do { title = `The ${FIRST[p][k % 3]} ${SECOND[d][(k >> 1) % 3]}`; k++; } while (seen.has(title) && k < 12);
		seen.add(title);
		const V = VALUES, l1 = s.banners ? `Promised ${V[p].name} ${TWICE[s.claim[p]]}, and meant it ${TWICE[g.log.filter((l) => l.banners[s.i] === p && l.kept[s.i]).length]}.` : 'Never promised anybody anything.';
		const l2 = s.stolen > s.hurt && s.stolen >= 4 ? `Took ${people(s.stolen)} from the others.` : s.hurt >= 4 ? `Lost ${people(s.hurt)} to raids and sneaks.` : s.friends ? `Made friends ${TWICE[Math.min(5, s.friends)]}${s.friends > 5 ? ' and more' : ''}.` : s.born ? `Fed ${people(s.born)} who came to dinner.` : 'Kept to themselves.';
		const w = s.worst, bet = w ? `Night ${w.day}: ${w.lie ? `promised ${V[w.banner].name}, then ` : ''}${{ raid: 'raided', theft: 'robbed the beds of', charm: 'talked round the raiders of', cook: 'cooked for' }[w.d.k]} ${names[w.d.from]}${w.bet ? ', a friend,' : ''} for ${people(w.d.n)}.` : 'Never betrayed anybody. Suspicious.';
		out.push({ i: s.i, name: names[s.i], title, lines: [l1, `Mostly ${V[d].name}. ${l2}`], bet, badness: w ? w.size : 0, pop: g.pop[s.i] });
	}
	for (const s of all.slice().sort((a, b) => b.broken + b.bets - a.broken - a.bets || a.i - b.i)) { const a = AWARDS.find((x) => !used.has(x.name) && x.f(s, all)) || AWARDS.at(-1); used.add(a.name); out[s.i].award = { name: a.name, why: fill(a.why, s) }; }
	return out;
}
