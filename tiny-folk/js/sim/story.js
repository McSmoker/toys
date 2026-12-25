// What really happened, for the end page: names, two lines, biggest betrayal, an award. Only counts things in the log.
import { AWARDS, FIRST, SECOND, TWICE, people } from '../data/texts.js';
import { VALUES } from '../data/values.js';
const top = (a) => a.indexOf(Math.max(...a));
export function stats(g) {
	return g.pop.map((_, i) => {
		const s = { i, banners: 0, broken: 0, claim: [0, 0, 0, 0], did: [0, 0, 0, 0], bets: 0, hurt: 0, splats: 0, guests: 0, stolen: 0, friends: 0, worst: null };
		for (const l of g.log) {
			const b = l.banners[i]; if (b >= 0) { s.banners++; s.claim[b]++; if (!l.kept[i]) s.broken++; }
			s.did[top(l.splits[i])]++;
			for (const m of l.meets) {
				if (m.a !== i && m.b !== i) continue; if (m.made) s.friends++;
				let bet = 0;
				for (const d of m.res) {
					const steal = d.k === 'raid' || d.k === 'theft' || d.k === 'charm';
					if (steal && d.b === i) s.hurt++;
					if (d.a !== i) continue;
					if (steal) { s.stolen += d.n; if (d.bet) bet = 1; if ((d.bet || d.lie) && (!s.worst || d.size > s.worst.d.size)) s.worst = { d, day: l.day, banner: b }; }
					if (d.k === 'wall') s.splats++; if (d.k === 'guest') s.guests++;
				}
				s.bets += bet;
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
		const l2 = s.stolen > s.hurt && s.stolen >= 4 ? `Mostly ${V[d].name}. Took ${people(s.stolen)} from the others.` : s.hurt >= 4 ? `Mostly ${V[d].name}. Raided or robbed ${s.hurt} times.` : s.friends ? `Mostly ${V[d].name}. Made friends ${TWICE[Math.min(5, s.friends)]}${s.friends > 5 ? ' and more' : ''}.` : `Mostly ${V[d].name}, and ${s.guests ? `${s.guests} sneaks stayed for dinner` : 'kept to themselves'}.`;
		const w = s.worst, bet = w ? `Night ${w.day}: ${w.banner >= 0 && w.d.lie ? `promised ${V[w.banner].name}, then ` : ''}${{ raid: 'raided', theft: 'robbed', charm: 'charmed the soldiers of' }[w.d.k]} ${names[w.d.b]}${w.d.bet ? ', a friend,' : ''} for ${people(w.d.n)}.` : 'Never betrayed anybody. Suspicious.';
		out.push({ i: s.i, name: names[s.i], title, lines: [l1, l2], bet, badness: w ? w.d.size : 0, pop: g.pop[s.i] });
	}
	for (const s of all.slice().sort((a, b) => b.broken + b.bets - a.broken - a.bets || a.i - b.i)) { const a = AWARDS.find((x) => !used.has(x.name) && x.f(s, all)) || AWARDS.at(-1); used.add(a.name); out[s.i].award = { name: a.name, why: fill(a.why, s) }; }
	return out;
}
