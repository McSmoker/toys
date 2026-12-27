// Reads motions out of the direction buttons. After ../one-shot-brawler, changed for a game where back blocks and never
// turns anybody round. Everything it remembers is in the state: a fighter's last eight directions, each with the tick it
// started and the side the fighter was facing.
import { S, G, F, B, MOT, NMOT } from './core.js';

export const MO = { none: 0, F: 1, B: 2, D: 3 }; // circle forward, circle back, twice down
// Ticks. step: from one direction to the next. roll: from down to the side. late: from the last direction to the button.
// early: the button came first. twice: from one down to the next. tap: how long the first down, or the gap, may last.
// wait: how long O waits to see whether a direction comes with it. keep: how long a finished special waits for its turn.
export const TUNE = { step: 13, roll: 22, late: 9, early: 5, twice: 24, tap: 12, wait: 3, keep: 24, hold: 9 };

const N = NMOT / 2;
export const dirOf = (v) => { let d = v & 15; if ((d & 3) === 3) d &= ~3; if ((d & 12) === 12) d &= ~12; return d; };
const at = (e, k) => e + MOT + ((S[e + F.mi] - k + N * 1024) % N) * 2;

// Once a tick, before anything moves, also in hit-stop: hands don't stop.
export function watch(e) {
	const d = dirOf(S[e + F.inp]), top = at(e, 0);
	if ((S[top] & 15) === d && S[top + 1]) return;
	S[e + F.mi] = (S[e + F.mi] + 1) % N;
	const n = at(e, 0); S[n] = d | (S[e + F.fc] > 0 ? 16 : 0); S[n + 1] = S[G.tick];
}
export const forget = (e) => { S[e + F.mu] = S[G.tick]; };

// The motion the hands just finished, or 0.
// before: tick of the attack pressed before this one. A down that already went with it is not half of a new twice down.
// by: the motion must have begun before this tick, for a button that came too early. Otherwise a quick next motion is taken for it.
export function readMotion(e, before = 0, by = 1 << 30) {
	const now = S[G.tick], used = S[e + F.mu]; let best = 0, when = -1;
	const dir = (k) => S[at(e, k)] & 15, t = (k) => S[at(e, k) + 1], right = (k) => S[at(e, k)] & 16, ok = (k) => k < N && t(k) > 0;
	// Circles: the newest plain left or right, with a down shortly before it.
	for (let k = 0; ok(k) && t(k) > used; k++) {
		const h = dir(k) & 3;
		if (!h || dir(k) & (B.D | B.U)) { if (now - t(k) > TUNE.late) break; continue; }
		if (now - t(k) > TUNE.late) break;
		let j = k + 1, last = t(k), fit = true;
		while (ok(j) && (dir(j) === 0 || dir(j) === (B.D | h))) { if (last - t(j) > TUNE.step) { fit = false; break; } last = t(j); j++; }
		if (!fit || !ok(j)) break;
		// Plain down, or, coming out of a crouching block, straight over from one diagonal to the other.
		const over = dir(j) === (B.D | (h ^ 3)) && dir(j - 1) === (B.D | h);
		if (dir(j) !== B.D && !over) break;
		const from = over ? last : t(j);
		if (!over && (last - t(j) > TUNE.step || t(j) <= used)) break;
		if (t(k) - from > TUNE.roll || from >= by) break;
		// Forward and back count from where the fighter was facing when the circle began.
		when = t(k); best = (h === B.R) === !!right(over ? j - 1 : j) ? MO.F : MO.B; break;
	}
	// Twice down: two presses close together, one of them a plain down.
	for (let k = 0; ok(k) && now - t(k) <= TUNE.late && t(k) > used; k++) {
		if (!(dir(k) & B.D) || (ok(k + 1) && dir(k + 1) & B.D)) continue;
		if (t(k) <= when) break;
		let plain = false; for (let n = k; n >= 0 && dir(n) & B.D; n--) if (dir(n) === B.D) plain = true;
		let j = k + 1, up = false; while (ok(j) && !(dir(j) & B.D)) { if (dir(j) & B.U) up = true; j++; }
		if (!ok(j) || up) break;
		let s = j; if (dir(s) === B.D) plain = true;
		// Straight out of a crouching block, the first down is the plain one.
		while (ok(s + 1) && dir(s + 1) & B.D && t(j - 1) - t(s + 1) <= TUNE.tap) { s++; if (dir(s) === B.D) plain = true; }
		const gap = t(k) - t(j - 1), held = t(j - 1) - t(s);
		if (plain && gap <= TUNE.tap && held <= TUNE.tap && gap + held <= TUNE.twice && t(s) > used && t(s) > before && t(s) < by) { when = t(k); best = MO.D; }
		break;
	}
	return best;
}
// O with a direction held.
export function readEasy(e) {
	const d = dirOf(S[e + F.inp]); if (d & B.D) return MO.D;
	return d & 3 ? ((d & 3) === (S[e + F.fc] > 0 ? B.R : B.L) ? MO.F : MO.B) : 0;
}
