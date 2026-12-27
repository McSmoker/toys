// The computer's hands. It only presses buttons, like anybody else, and all it remembers is in the state. lvl 1 and up:
// quicker eyes, better guesses, longer strings. It always guesses about high and low, so lows and overheads can open it up.
import { S, G, F, Q, ST, B, ONE, NS, DUMMY, MODE, fb, qb, foe, rnd, ev, inLane, rival, abs, min, max, seat } from './core.js';
import { SHOTS } from './shots.js';
import { MOVES } from './moves.js';
import { moveOf, airborne, backBit, inCombo, def, free, canHop } from './fight.js';

const P = { none: 0, come: 1, leave: 2, hold: 3, leap: 4, string: 5, low: 6, over: 7, toss: 8, charge: 9, rise: 10, stomp: 11, dash: 12, pair: 13, shell: 14, arrest: 15 };
const LEN = [0, 26, 22, 24, 60, 40, 26, 34, 16, 12, 12, 12, 26, 12, 12, 150];

// ---- the sign above an opponent's head. Every attack is announced by one, before it starts and until it is over.
export const SIGN = { none: 0, high: 1, low: 2, over: 3, grab: 4, both: 5, help: 6, door: 7 };
const SAYS = { [P.leap]: 3, [P.string]: 1, [P.low]: 2, [P.over]: 3, [P.toss]: 4, [P.charge]: 1, [P.rise]: 1, [P.stomp]: 2, [P.pair]: 5, [P.shell]: 7, [P.arrest]: 4 };
const announces = (e) => (S[G.mode] === MODE.coop ? seat(e) > 1 : S[G.mode] !== MODE.versus && seat(e) === 1);
const NOTICE = (lvl) => max(18, 34 - lvl * 2); // ticks of warning before the first button is pressed
export function sign(e) {
	if (!announces(e) || S[e + F.hp] <= 0) return 0; const q = moveOf(e), st = S[e + F.st];
	if (q) return q.duo ? 6 : S[e + F.f] > q.su + q.ac ? 0 : q.rank === 6 ? 0 : q.pair ? 5 : q.shell ? 7 : q.grab ? 4 : q.lv === 'L' ? 2 : q.lv === 'O' ? 3 : 1;
	if (S[e + F.tel] > 0) return S[e + F.tk]; if (S[e + F.tk] && (free(st) || st === ST.squat || st === ST.air)) return S[e + F.tk]; return 0;
}
const warn = (e, lvl, k) => { S[e + F.tel] = NOTICE(lvl); S[e + F.tk] = k; inLane(S[e + F.ln]); ev('tell', S[e + F.x], S[e + F.y] + 80 * ONE, k, seat(e)); };
const plan = (e, p, len = LEN[p]) => { S[e + F.ap] = p; S[e + F.at] = len; S[e + F.ad1] = 0; S[e + F.tel] = 0; S[e + F.tk] = 0; if (SAYS[p] && p !== P.toss && announces(e)) warn(e, S[G.lvl], SAYS[p]); };
const drop = (e) => { S[e + F.tel] = 0; S[e + F.tk] = 0; if (SAYS[S[e + F.ap]]) S[e + F.ap] = P.none; }; // thought better of it

export function think(e, lvl) {
	const o = foe(e), st = S[e + F.st], dx = abs(S[o + F.x] - S[e + F.x]) >> 8, back = backBit(e), fwd = back ^ 3, q = moveOf(e), oq = moveOf(o), t = S[e + F.ad1]++;
	if (S[e + F.acd] > 0) S[e + F.acd]--; if (S[e + F.bt] > 0) S[e + F.bt]--;
	if (st === ST.held) return S[e + F.f] === 5 && rnd(100) < 8 + lvl * 5 ? B.T : 0;
	// Somebody swings: roll once whether to guard, and high or low.
	if (oq && S[e + F.aseen] !== S[o + F.bn]) { S[e + F.aseen] = S[o + F.bn]; S[e + F.aroll] = rnd(100); const right = rnd(100) < 26 + lvl * 6, low = oq.lv === 'L'; S[e + F.await] = right ? (low ? 1 : 0) : rnd(100) < (low ? 0 : 42) ? 1 : 0; if (low && !right) S[e + F.await] = 0; }
	let shot = false; for (let n = 0; n < NS; n++) { const b = qb(n); if (S[b + Q.k] && S[b + Q.ow] === seat(o) && (abs(S[b + Q.x] - S[e + F.x]) >> 8) < 60 + abs(S[b + Q.vx] >> 8) * 5) shot = SHOTS[S[b + Q.k]].lv === 'L' ? 2 : 1; }
	const danger = oq && dx < 105 && S[o + F.f] <= oq.su + oq.ac && !oq.grab, slow = max(3, 11 - lvl), brave = S[e + F.aroll] < 34 + min(lvl, 9) * 6;
	if (st === ST.bstun) { drop(e); return back | (S[e + F.await] ? B.D : 0); }
	if (!q && !airborne(e) && !(S[e + F.ap] >= P.pair && S[e + F.tk])) { // a big move of the boss, once announced, comes
		if ((shot && brave) || (danger && brave && S[o + F.f] >= min(slow, oq.su))) drop(e);
		if (shot && brave) return back | (shot === 2 && S[e + F.aroll] % 10 < 3 + lvl ? B.D : 0);
		if (danger && brave && S[o + F.f] >= min(slow, oq.su)) return back | (S[e + F.await] ? B.D : 0);
	}
	// A hit that landed goes on, further the better this one is.
	if (q && S[e + F.hit] && !S[e + F.hs]) {
		if (S[e + F.hit] === 1 && t % 3 === 0) { const go = S[e + F.aroll] % 10; if (q.rank === 1 && lvl >= 2) return go < 5 ? B.W : B.M; if (q.rank === 2 && lvl >= 3) return go < 6 ? B.H : B.S | fwd; if (q.rank === 3 && lvl >= 5) return B.S | fwd; if (q.rank === 1) return B.W; }
		return 0;
	}
	if (st === ST.hurt || st === ST.fall || st === ST.down) { drop(e); return 0; } if (q) { S[e + F.tk] = 0; return 0; }
	if (S[e + F.tel] > 0 && --S[e + F.tel] > 0) { S[e + F.ad1] = 1; return S[e + F.ap] === P.low ? B.D : 0; } // winding up, in plain sight
	const boss = !!def(e).armor;
	const open = [ST.down, ST.getup].includes(S[o + F.st]);
	if (--S[e + F.at] <= 0 || S[e + F.ap] === P.none) {
		let r = rnd(100); const calm = S[e + F.acd] > 0, wait = max(6, 44 - lvl * 4);
		if (boss && !S[e + F.bt] && !open && !airborne(o)) { const n = S[e + F.bs]++ % 3; S[e + F.bt] = 420; plan(e, n === 0 ? P.pair : n === 1 ? P.arrest : P.shell); }
		else if (calm && dx < 120) plan(e, r < 45 ? P.hold : r < 80 ? P.leave : P.come, 10 + rnd(18));
		else if (open) plan(e, dx < 60 ? (r < 60 ? P.hold : P.leave) : P.come, 18);
		else if (airborne(o) && dx < 85 && r < 18 + lvl * 7) { plan(e, boss ? P.string : P.rise); S[e + F.acd] = wait; }
		else if (dx > 210) plan(e, r < 50 ? P.come : r < 62 ? P.dash : r < 74 ? P.charge : r < 88 ? P.leap : P.hold);
		else if (dx > 88) { plan(e, r < 44 ? P.come : r < 58 ? P.leap : r < 68 || (boss && r < 76) ? P.charge : r < 76 ? P.stomp : r < 88 ? P.dash : P.hold); if (S[e + F.ap] >= P.leap) S[e + F.acd] = wait; }
		else { plan(e, r < 34 ? P.string : r < 50 ? P.low : r < 63 ? P.over : r < 80 ? (boss ? P.string : P.toss) : r < 90 ? P.leave : P.hold); S[e + F.acd] = r < 80 ? wait : 0; if (S[e + F.ap] === P.toss && dx > 40) S[e + F.at] = 26; }
		S[e + F.ad1] = 1;
	}
	const k = S[e + F.ad1];
	switch (S[e + F.ap]) {
		case P.come: return dx < 50 ? 0 : fwd;
		case P.dash: if (dx < 60) { S[e + F.at] = 0; return 0; } return k <= 2 ? fwd | B.A : fwd;
		case P.leave: return back;
		case P.hold: return lvl > 1 && k % 40 < 20 + lvl ? back : 0;
		case P.leap: if (airborne(e)) return S[e + F.vy] < 200 && dx < 62 ? (S[e + F.aroll] % 2 ? B.M : B.H) : 0; return k <= 8 ? B.U | (dx > 50 ? fwd : 0) : 0;
		case P.string: return k === 2 ? B.W : 0;
		case P.low: return B.D | (k === 3 ? (S[e + F.aroll] % 3 ? B.M : B.W) : 0);
		case P.over: return fwd | (k === 2 ? B.H : 0);
		case P.toss: if (S[e + F.tk]) { S[e + F.at] = 0; return B.T; } if (dx < 42) { if (!announces(e)) { S[e + F.at] = 0; return B.T; } S[e + F.at] = 20; warn(e, lvl, 4); return 0; } return fwd;
		case P.arrest: if (dx < 42) { S[e + F.at] = 0; return B.T; } return fwd; // comes for you with the sign up; jump, or keep away
		case P.charge: return fwd | (k === 2 ? B.S : 0);
		case P.pair: case P.stomp: return back | (k === 2 ? B.S : 0);
		case P.shell: return B.D | (k === 2 ? B.S : 0);
		case P.rise: return B.D | (k === 2 ? (S[e + F.aroll] % 2 ? B.S : B.H) : 0);
	}
	return 0;
}
// Whoever plays the other lane when nobody else does. Fights like the rest, hops over when it can, and knows the boss's big moves.
export function partner(e) {
	const o = foe(e), q = moveOf(o), dx = abs(S[o + F.x] - S[e + F.x]) >> 8, back = backBit(e), fwd = back ^ 3, t = S[G.tick], f = S[o + F.f];
	if (S[e + F.hp] <= 0) return 0; if (canHop(e)) return S[G.lc0 + S[e + F.ln]] > 80 && t % 16 < 2 ? B.U : 0;
	if (S[e + F.st] === ST.drop) return S[e + F.y] < 84 * ONE && t % 8 < 2 ? B.M : 0;
	if (S[o + F.hp] <= 0) return 0;
	if (q?.pair && f <= q.su + q.ac) return f > q.su - 26 && !airborne(e) ? back : 0;
	if (q?.duo && S[o + F.tg] !== seat(e)) return dx > 46 ? fwd : t % 10 < 2 ? B.W : 0;
	if (q?.shell && f <= q.shell[1]) { const front = (S[e + F.x] - S[o + F.x]) * S[o + F.fc] >= 0; return front ? (dx < 60 ? back : 0) : dx > 46 ? fwd : t % 14 < 2 ? B.M : 0; }
	return think(e, 5);
}
// Training partners.
export function dummy(e, how) {
	const o = foe(e), back = backBit(e), oq = moveOf(o);
	if (how === DUMMY.crouch) return B.D;
	if (how === DUMMY.jump) return S[e + F.st] === ST.idle ? B.U : S[e + F.st] === ST.squat || S[e + F.st] === ST.air ? B.U : 0;
	if (how === DUMMY.fight) return think(e, S[G.lvl]);
	if (how === DUMMY.block) { let low = oq && oq.lv === 'L'; for (let n = 0; n < NS; n++) { const b = qb(n); if (S[b + Q.k] && S[b + Q.ow] !== seat(e) && SHOTS[S[b + Q.k]].lv === 'L' && !oq?.box) low = true; } // guards everything, but never a hole in a combo
		const near = oq || low || [...Array(NS)].some((_, n) => S[qb(n) + Q.k] && S[qb(n) + Q.ow] !== seat(e)); return near && !inCombo(e) ? back | (low ? B.D : 0) : 0; }
	return 0;
}
