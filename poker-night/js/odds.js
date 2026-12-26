// The odds of a goon's job (The family business, 12-23): one sum, in the same words everywhere it's
// shown. The crime's odds at your level, then the cop: in sight −30, one stop away −10. Nobody else
// watching matters, and nothing builds up. A broken door halves it. Never under 5% or over 95%.
// No DOM, no network.
export const COP = { here: 0.3, near: 0.1, clear: 0 };
export const FLOOR = 0.05;
export const CEIL = 0.95;
export const CHEAT_CATCH = 0.2; // a cheat at a card table (the shelved Hustle cards, bar.js): caught 1 in 5

const pct = (x) => Math.round(x * 100);
export const clamp = (x) => Math.min(CEIL, Math.max(FLOOR, x));

// The chance of getting away with it, and the reasons.
// base: the crime's odds at its own level; bonus: what your level adds; cop: 'here' | 'near' |
// 'clear'; copShare: how much of the cop this goon feels (the skunk: half); broken: a broken door.
export function risk({ base, bonus = 0, levelName = '', cop = 'clear', copShare = 1, broken = false }) {
	const reasons = [`base ${pct(base)}%`];
	let away = base + bonus;
	if (bonus > 0) reasons.push(`${levelName || 'level'} +${pct(bonus)}`);
	const law = COP[cop] * copShare;
	if (law) {
		away -= law;
		reasons.push(cop === 'here' ? `cop in sight −${pct(law)}` : `cop a stop away −${pct(law)}`);
	}
	let odds = clamp(away);
	if (broken) {
		odds = clamp(odds / 2);
		reasons.push('broken door ×½');
	}
	return { odds, caught: 1 - odds, reasons };
}
export const reasonsText = (r) => r.reasons.join(' · ');
// The colour the page gives a getaway chance: 'ok' (70%+), 'warn' (40–69%), 'hot' (under 40%).
export const tone = (odds) => (odds >= 0.7 ? 'ok' : odds >= 0.4 ? 'warn' : 'hot');
