// Reads motions out of the direction buttons. Only the simulation calls this, and all it remembers is in the state,
// so rewinding and online play need nothing extra. A player's last eight directions are kept with the tick they started
// and the way the fighter was facing just before.
import { S, G, P, E, B, pb, eb, MOT0, NMOT } from './core.js';

export const MO = { none: 0, F: 1, B: 2, D: 3 }; // circle forward, circle back, twice down
// Ticks. step: from one direction to the next. late: from the last direction to the button. early: the button came first.
// roll: a whole circle, from down to the side. twice: from one down to the next, tap: how long the first is held, or let go. wait: how long O waits to see whether a direction comes with it. side: how fresh a
// direction has to be for O to count it as "back" and not as turning round.
export const TUNE = { step: 13, roll: 22, late: 9, early: 5, twice: 24, tap: 12, wait: 3, side: 9, keep: 40 };

const N = NMOT / 2; // each entry: direction bits | 16 when facing right, then the tick
const dirOf = (v) => { let d = v & 15; if ((d & 3) === 3) d &= ~3; if ((d & 12) === 12) d &= ~12; return d; };
const at = (p, k) => p + MOT0 + ((S[p + P.mi] - k + N * 1024) % N) * 2;

// Once a tick, before anything moves, also during hit-stop and slow motion: hands don't stop.
export function watch(i) {
	const p = pb(i), d = dirOf(S[p + P.inp]), top = at(p, 0); if ((S[top] & 15) === d && S[top + 1]) return;
	S[p + P.mi] = (S[p + P.mi] + 1) % N; const e = at(p, 0); S[e] = d | (S[eb(i) + E.fc] > 0 ? 16 : 0); S[e + 1] = S[G.tick];
}
export function forget(i) { const p = pb(i); S[p + P.mu] = S[G.tick]; }

// Which motion did the hands just finish? Returns 0 or motion | 4 when it goes right | (tick it was finished << 3).
export function readMotion(i) {
	const p = pb(i), now = S[G.tick], used = S[p + P.mu]; let best = 0, when = -1;
	const dir = (k) => S[at(p, k)] & 15, t = (k) => S[at(p, k) + 1], right = (k) => S[at(p, k)] & 16, ok = (k) => k < N && t(k) > 0;
	// Quarter and half circles: the newest run of plain left or right, with a plain down shortly before it.
	for (let k = 0; ok(k) && t(k) > used; k++) {
		const h = dir(k) & 3; if (!h || dir(k) & B.D) { if (now - t(k) > TUNE.late) break; continue; }
		let a = k; while (ok(a + 1) && (dir(a + 1) & 3) === h && !(dir(a + 1) & B.D)) a++;
		if (now - t(a) > TUNE.late) break;
		let j = a + 1, last = t(a), fit = 1; while (ok(j) && (dir(j) === 0 || dir(j) === (B.D | h))) { if (last - t(j) > TUNE.step) { fit = 0; break; } last = t(j); j++; }
		if (!fit || !ok(j) || dir(j) !== B.D || last - t(j) > TUNE.step || t(a) - t(j) > TUNE.roll || t(j) <= used) break;
		// The facing from when down was pressed. A half circle that began by holding back had already turned the fighter round.
		let f = right(j), q = j + 1, l2 = t(j); const o = h ^ 3; while (ok(q) && (dir(q) === (B.D | o) || dir(q) === 0) && l2 - t(q) <= TUNE.step) { l2 = t(q); q++; }
		if (ok(q) && dir(q) === o && l2 - t(q) <= TUNE.step) f = right(q); else if (q > j + 1 && dir(q - 1) & o) f = right(q - 1);
		const goes = h === B.R ? 16 : 0; when = t(a); best = (goes === f ? MO.F : MO.B) | (f ? 4 : 0); break;
	}
	// Twice down: two presses of down close together. One of the two has to be a plain down.
	for (let k = 0; ok(k) && now - t(k) <= TUNE.late && t(k) > used; k++) {
		if (!(dir(k) & B.D) || (ok(k + 1) && dir(k + 1) & B.D)) continue; if (t(k) <= when) break;
		let plain = 0; for (let n = k; n >= 0 && dir(n) & B.D; n--) if (dir(n) === B.D) plain = 1;
		let j = k + 1; while (ok(j) && !(dir(j) & B.D)) j++; if (!ok(j)) break;
		let s = j; if (dir(s) === B.D) plain = 1; while (ok(s + 1) && dir(s + 1) & B.D) { s++; if (dir(s) === B.D) plain = 1; }
		if (plain && t(k) - t(s) <= TUNE.twice && t(j - 1) - t(s) <= TUNE.tap && t(k) - t(j - 1) <= TUNE.tap && t(s) > used) { when = t(k); best = MO.D | (right(s) ? 4 : 0); } break;
	}
	return best ? best | (when << 3) : 0;
}
// O with a direction. A direction pressed together with O that points behind the fighter means back; one that has been held
// for a while has already turned them, so it means forward.
export function readEasy(i) {
	const p = pb(i), d = dirOf(S[p + P.inp]), fc = S[eb(i) + E.fc] > 0 ? 4 : 0; if (d & B.D) return MO.D | fc; const h = d & 3; if (!h) return 0;
	let k = 0; while (k + 1 < N && S[at(p, k + 1) + 1] && (S[at(p, k + 1)] & 3) === h) k++; const e = at(p, k), was = S[e] & 16 ? 4 : 0, to = h === B.R ? 4 : 0;
	return S[G.tick] - S[e + 1] <= TUNE.side && was !== to ? MO.B | was : MO.F | to;
}
// Is somebody in the middle of a motion? Then walking starts softly, so the motion doesn't carry them off.
export function rolling(i) { const p = pb(i), now = S[G.tick]; for (let k = 0; k < 4; k++) { const e = at(p, k); if (!S[e + 1] || now - S[e + 1] > 9) return 0; if ((S[e] & 15) === B.D) return 1; } return 0; }
