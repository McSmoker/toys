// The fight: hands, movement, hitting, blocking, throwing. step() in flow.js calls this once a tick.
import { S, G, F, Q, ST, PH, B, ONE, NF, NS, SEG, FULL, WALL0, WALL1, SPREAD, MODE, fb, qb, foe, seat, rival, team, inLane, ev, div, abs, min, max, clamp } from './core.js';
import { MOVES, FIGHTERS, slotOf } from './moves.js';
import { SHOTS } from './shots.js';
import { watch, forget, readMotion, readEasy, TUNE } from './motion.js';

const px = (v) => Math.round(v * 25.6);
export const LIMIT = 60; // a combo this worn out lets its victim go. Every hit wears it by at least 1.
const SCALE = [100, 100, 95, 85, 75, 66, 58, 50, 44, 38, 33, 29, 26, 23, 20];
const SQUAT = 4, PERFECT = 6, TECH = 9, CHAIN = 26, REACH = 34; // CHAIN: ticks a press waits for its turn. REACH: pixels a chained hit tries to keep
const DASH = 155; // how much of a dash's speed is there on the first tick, in percent; it falls from there
export const def = (e) => FIGHTERS[S[e + F.ch]];
export const moveOf = (e) => (S[e + F.st] === ST.attack ? MOVES[S[e + F.mv]] : null);
export const set = (e, st) => { S[e + F.st] = st; S[e + F.f] = 0; };
export const airborne = (e) => S[e + F.y] > 0;
export const inCombo = (e) => S[e + F.cc] > 0;
export const free = (st) => st === ST.idle || st === ST.walk || st === ST.back || st === ST.crouch || st === ST.run;
const side = (e) => { const d = S[foe(e) + F.x] - S[e + F.x]; return d ? (d > 0 ? 1 : -1) : S[e + F.fc]; };
export const face = (e) => { S[e + F.fc] = side(e); };
export const backBit = (e) => (side(e) > 0 ? B.L : B.R); // away from the other one, whichever way the body still looks
const dirX = (e) => { const d = S[e + F.inp]; return (d & B.R ? 1 : 0) - (d & B.L ? 1 : 0); };
const holdsJump = (e) => S[e + F.inp] & (B.U | B.J);

// ---- hands: runs every tick, also in hit-stop, so nothing pressed is lost
export function hands(e, inp) {
	inLane(S[e + F.ln]);
	S[e + F.prv] = S[e + F.inp]; S[e + F.inp] = inp; watch(e);
	const p = inp & ~S[e + F.prv], now = S[G.tick], fw = S[e + F.fc] > 0 ? B.R : B.L, bb = backBit(e);
	if (p & bb) { S[e + F.bkok] = now - S[e + F.bk] > 16 ? 1 : 0; S[e + F.bk] = now; }
	const side1 = p & (B.L | B.R);
	if (side1 && !(inp & B.D) && side1 !== (B.L | B.R)) {
		if (S[e + F.tapd] === side1 && now - S[e + F.tapt] <= 13) { S[e + F.dq] = side1 === fw ? 1 : 2; S[e + F.dqt] = 6; S[e + F.tapd] = 0; }
		else { S[e + F.tapd] = side1; S[e + F.tapt] = now; }
	}
	if (p & B.A) { S[e + F.dq] = inp & (B.L | B.R) && !(inp & fw) ? 2 : 1; S[e + F.dqt] = 6; }
	if (p & (B.U | B.J)) S[e + F.upt] = 7;
	const dir = (inp & B.D ? 1 : 0) | (inp & fw ? 2 : 0), ask = (c, t) => { S[e + F.cmd] = c; S[e + F.ct] = t; S[e + F.cdir] = dir; };
	const press = (btn) => { // while a move is out, two presses are remembered in order: rolling J K L gives all three
		const q = moveOf(e), c = S[e + F.cmd]; if (q && c >= 1 && c <= 3) { S[e + F.nx] = btn; S[e + F.nd] = dir; return; }
		S[e + F.nx] = 0; ask(btn, q && (btn === 1 || btn > q.rank || (btn === 3 && dir & 1)) && (S[e + F.hit] || S[e + F.f] <= q.su + q.ac) ? CHAIN : 10); };
	const special = (mo, str) => { ask(mo * 10 + str, TUNE.keep); forget(e); S[e + F.ey] = 0; S[e + F.os] = 0; S[e + F.nx] = 0; };
	const btn = p & B.H ? 3 : p & B.M ? 2 : p & B.W ? 1 : 0;
	if (btn) { S[e + F.lp2] = S[e + F.lp]; S[e + F.lp] = now; const mo = readMotion(e, S[e + F.lp2]); if (mo) special(mo, btn); else { press(btn); S[e + F.ey] = TUNE.early + 1; S[e + F.sdir] = btn; } }
	else if (S[e + F.ey] > 0) { S[e + F.ey]--; const mo = readMotion(e, S[e + F.lp2], S[e + F.lp]); if (mo) special(mo, S[e + F.sdir]); }
	if (p & B.T) { ask(4, 8); S[e + F.ey] = 0; }
	if (p & B.S) { const mo = readEasy(e); if (mo) special(mo, 1); else S[e + F.os] = TUNE.wait + 1; }
	else if (S[e + F.os] > 0) { const mo = readEasy(e); if (mo) special(mo, 1); else if (--S[e + F.os] === 0) { if (S[e + F.mp] >= FULL && slotOf(S[e + F.ch], 'SU')) ask(5, 24); else ev('nopow', S[e + F.x], S[e + F.y], seat(e)); } }
}
export function fade(e) { // what was asked for gets old
	for (const k of [F.ct, F.dqt, F.upt]) if (S[e + k] > 0) S[e + k]--;
	if (!S[e + F.ct]) S[e + F.cmd] = 0;
}

// ---- starting moves
// Which move does the request mean right now? cancel: 0 from standing, 1 out of a hit, 2 out of a block
function pick(e, cancel) {
	const c = S[e + F.cmd], ch = S[e + F.ch], air = airborne(e), d = S[e + F.cdir], cur = moveOf(e); if (!c) return 0;
	const sl = (n) => slotOf(ch, n);
	if (c === 1) { if (air) return sl('aW'); if (d & 1) return sl('cW'); return cancel && cur?.slot === 'W1' ? sl('W2') : cancel && cur?.slot === 'W2' ? sl('W3') || sl('W2') : cancel && cur?.slot === 'cW' ? sl('W2') : sl('W1'); }
	if (c === 2) return sl(air ? 'aM' : d & 1 ? 'cM' : 'M');
	if (c === 3) return sl(air ? 'aH' : d & 1 ? 'cH' : d & 2 && cancel !== 1 ? 'O' : 'H');
	if (c === 4) return sl(air ? 'aT' : 'T');
	if (c === 5) return S[e + F.mp] >= FULL ? sl(air ? 'aSU' : 'SU') : 0;
	const g = 'FBD'[div(c, 10) - 1], kind = !air && g === 'D' && !inCombo(foe(e)) && sl('N1') ? 'N' : g; let str = c % 10, n = 0;
	const ok = (q) => q && (!MOVES[q].pot || def(e).pot), find = (s) => { for (let k = s; k > 0; k--) { const a = air ? sl('a' + kind + k) : 0; if (ok(a)) return a; const q = sl(kind + k); if (ok(q) && (!air || MOVES[q].both)) return q; } return 0; };
	n = find(str);
	if (n && MOVES[n].cost && S[e + F.mp] < SEG) { ev('nopow', S[e + F.x], S[e + F.y], seat(e)); n = find(2); }
	if (!n && c > 10) { S[e + F.cmd] = c % 10; S[e + F.cdir] |= g === 'D' ? 1 : 0; return pick(e, cancel); } // nothing on that motion here: it is just the button
	return n;
}
export function start(e, n) {
	const q = MOVES[n], o = foe(e), air = airborne(e);
	face(e); set(e, ST.attack); S[e + F.mv] = n; S[e + F.hit] = 0; S[e + F.nh] = 0; S[e + F.rh] = 0; S[e + F.go] = 0; S[e + F.cmd] = 0; S[e + F.ct] = 0; S[e + F.bn]++;
	S[e + F.weak] = q.rank === 1 ? S[e + F.weak] + 1 : 0;
	if (q.cost) S[e + F.mp] -= SEG;
	if (q.grp) { if (!inCombo(o)) S[e + F.used] = 0; S[e + F.used] |= 1 << q.grp; }
	if (q.rank === 5) { S[e + F.mp] = 0; S[G.freeze + S[e + F.ln]] = 34; ev('super', S[e + F.x], S[e + F.y], seat(e), n); }
	if (air) { if (q.hang) S[e + F.vy] = q.hang; if (q.grp || q.rank === 5) S[e + F.vx] = div(S[e + F.vx], 2); } else S[e + F.vx] = div(S[e + F.vx] * 6, 10);
	ev('swing', S[e + F.x], S[e + F.y], n, seat(e));
}
// May the current move be left for move n? Returns whether.
function mayCancel(e, n) {
	const cur = moveOf(e), q = MOVES[n], h = S[e + F.hit], f = S[e + F.f]; if (!cur || !q) return false;
	if (S[e + F.go] && f >= cur.go && inCombo(foe(e))) return !q.grab || q.inAir; // a raise: the combo starts again
	if (!h) return q.rank === 4 && q.grp > 0 && cur.rank < 4 && f <= TUNE.early + 2 && !cur.grab; // the button came before the motion
	if (h === 3 || cur.grab || cur.rank === 6) return false;
	if (h === 1 && cur.slot === 'H' && q.slot === 'cH') return true; // weak, medium, heavy, launcher
	if (q.grab) return !!(q.inAir && h === 1 && cur.rank < 4);
	if (q.rank > cur.rank) return true;
	if (q.rank === 1 && cur.rank === 1) return S[e + F.weak] < 3;
	return !!(def(e).hotfix && h === 1 && q.grp && cur.grp && !(S[e + F.used] & (1 << q.grp)));
}
function tryMove(e) {
	const cur = moveOf(e), n = S[e + F.cmd] ? pick(e, cur ? (S[e + F.hit] === 1 ? 1 : 2) : 0) : 0;
	if (!n || (cur && !mayCancel(e, n))) return false;
	if (!cur) S[e + F.weak] = 0;
	const q = MOVES[n], chain = cur && S[e + F.hit] === 1 && q.rank < 4 && cur.rank < 4, nx = S[e + F.nx], nd = S[e + F.nd]; S[e + F.nx] = 0;
	if (S[e + F.st] === ST.adash) S[e + F.vx] = clamp(S[e + F.vx], -px(62), px(62));
	start(e, n);
	if (chain && !airborne(e)) { // a chained hit is quicker and steps in after them, so weak, medium, heavy holds together
		if (q.rank > 1) S[e + F.f] = clamp(q.su - 5, 0, 2);
		const gap = abs(S[foe(e) + F.x] - S[e + F.x]) - REACH * ONE; if (gap > 0) S[e + F.vx] = S[e + F.fc] * max(abs(S[e + F.vx]), min(px(75), div(gap, 4)));
	}
	if (nx && q.rank < 4 && (nx > q.rank || (nx === 1 && q.rank === 1) || (nx === 3 && q.slot === 'H' && nd & 1))) { S[e + F.cmd] = nx; S[e + F.cdir] = nd; S[e + F.ct] = CHAIN; }
	return true;
}
function leap(e, sup) { // off the ground
	const d = def(e), x = dirX(e), run = S[e + F.cdir] & 0; S[e + F.y] = ONE; S[e + F.aj] = 1; S[e + F.ad] = 1; S[e + F.vy] = px(sup ? d.jump + 4 : d.jump) + run;
	const was = S[e + F.vx]; S[e + F.vx] = sup ? side(e) * px(13) : x * max(px(26), x * was > 0 ? min(abs(was), px(44)) : 0);
	set(e, ST.air); if (sup) S[e + F.f] = 10; S[e + F.upt] = 0; ev('jump', S[e + F.x], 0, seat(e));
}
const airJump = (e, chase) => { S[e + F.aj]--; S[e + F.upt] = 0; S[e + F.vy] = chase ? clamp(S[foe(e) + F.vy] + div(S[foe(e) + F.y] - S[e + F.y], 14), px(16), px(84)) : px(def(e).jump * 9 / 10 | 0); S[e + F.vx] = chase ? side(e) * px(16) : dirX(e) * px(26); // after a hit it follows them, no higher
	 set(e, ST.air); S[e + F.f] = 10; face(e); ev('djump', S[e + F.x], S[e + F.y], seat(e)); };
const airDash = (e) => { const b = S[e + F.dq] === 2 ? -1 : 1; face(e); S[e + F.ad]--; S[e + F.dqt] = 0; S[e + F.vy] = 0; S[e + F.vx] = S[e + F.fc] * b * px(div(def(e).dash * 180, 100)); set(e, ST.adash); S[e + F.cbr] = b; ev('dash', S[e + F.x], S[e + F.y], S[e + F.fc] * b); };

// Something is coming: holding back now stands its ground and guards, it doesn't stroll out of reach.
export function threat(e) {
	const o = foe(e), q = moveOf(o), dx = abs(S[o + F.x] - S[e + F.x]); if (q && q.box && !q.grab && q.rank < 6 && S[o + F.f] <= q.su + q.ac && dx < (q.box[1] + 44) * ONE) return true;
	for (let n = 0; n < NS; n++) { const b = qb(n); if (S[b + Q.k] && rival(e, S[b + Q.ow]) && abs(S[b + Q.x] - S[e + F.x]) < 110 * ONE) return true; } return false;
}
// ---- one fighter, one tick
export function act(e) {
	const d = def(e); let st = S[e + F.st]; S[e + F.f]++; const f = S[e + F.f];
	inLane(S[e + F.ln]); if (S[e + F.inv] > 0) S[e + F.inv]--; if (S[e + F.tinv] > 0) S[e + F.tinv]--; if (S[e + F.hop] > 0) S[e + F.hop]--;
	if (st === ST.land && f > 2) { set(e, ST.idle); st = ST.idle; }
	if (free(st)) {
		face(e); S[e + F.low] = 0;
		if (tryMove(e)) { attackTick(e); return; }
		const inp = S[e + F.inp], x = dirX(e), fc = S[e + F.fc];
		if (S[e + F.upt] > 0 && canHop(e)) { set(e, ST.hop); S[e + F.upt] = 0; S[e + F.y] = ONE; S[e + F.vx] = 0; S[e + F.vy] = px(110); ev('hop', S[e + F.x], 0, seat(e)); }
		else if (S[e + F.upt] > 0) { set(e, ST.squat); S[e + F.upt] = 0; }
		else if (S[e + F.dqt] > 0) { S[e + F.dqt] = 0; if (S[e + F.dq] === 1) { set(e, ST.run); S[e + F.vx] = fc * px(div(d.dash * DASH, 100)); ev('dash', S[e + F.x], 0, fc); } else { set(e, ST.bdash); S[e + F.vx] = -fc * px(div(d.bdash * 175, 100)); S[e + F.inv] = 7; ev('dash', S[e + F.x], 0, -fc); } }
		else if (st === ST.run && (x === fc || (inp & B.A && x === 0) || (f < 7 && x === 0)) && !(inp & B.D)) S[e + F.vx] = fc * max(px(d.run), div(abs(S[e + F.vx]) * 88, 100));
		else if (inp & B.D) { if (st !== ST.crouch) set(e, ST.crouch); S[e + F.vx] = div(S[e + F.vx] * 7, 10); S[e + F.low] = 1; }
		else if (x) { const w = x === fc ? ST.walk : ST.back; if (st !== w) set(e, w); S[e + F.vx] = x === fc ? x * px(d.walk) : threat(e) ? 0 : x * px(d.back); }
		else { if (st !== ST.idle) set(e, ST.idle); S[e + F.vx] = div(S[e + F.vx] * 6, 10); }
	} else switch (st) {
		case ST.land: S[e + F.vx] = div(S[e + F.vx] * 6, 10); break;
		case ST.squat: if (f >= SQUAT) leap(e, 0); break;
		case ST.air: face(e);
			if (f <= 4 && !holdsJump(e)) S[e + F.vy] = min(S[e + F.vy], px(d.hop)); // let go early: a short jump
			if (tryMove(e)) { attackTick(e); break; }
			if (S[e + F.upt] > 0 && S[e + F.aj] > 0 && f > 3) airJump(e); else if (S[e + F.dqt] > 0 && S[e + F.ad] > 0 && f > 3) airDash(e); break;
		case ST.adash: S[e + F.vy] = 0; S[e + F.vx] = div(S[e + F.vx] * 90, 100); if (f > 2 && tryMove(e)) { attackTick(e); break; } if (S[e + F.upt] > 0 && S[e + F.aj] > 0 && f > 5) airJump(e); else if (f > (S[e + F.cbr] < 0 ? 8 : 10)) { set(e, ST.air); S[e + F.f] = 10; S[e + F.vx] = div(S[e + F.vx] * 7, 10); } break;
		case ST.bdash: S[e + F.vx] = div(S[e + F.vx] * 84, 100); if (f > 12) { set(e, ST.idle); S[e + F.vx] = 0; } break;
		case ST.attack: if (!cancels(e)) attackTick(e); else if (S[e + F.st] === ST.attack) attackTick(e); break;
		case ST.bstun: S[e + F.vx] = div(S[e + F.vx] * 85, 100); S[e + F.low] = S[e + F.inp] & B.D ? 1 : 0; if (--S[e + F.stun] <= 0) { set(e, airborne(e) ? ST.air : ST.idle); S[e + F.f] = 10; S[e + F.tinv] = 5; } break;
		case ST.hurt: S[e + F.vx] = div(S[e + F.vx] * 86, 100); if (--S[e + F.stun] <= 0) { endCombo(e); set(e, ST.idle); S[e + F.tinv] = 6; S[e + F.low] = 0; } break;
		case ST.fall: if (S[e + F.stun] > 0 && --S[e + F.stun] <= 0 && !S[e + F.kd]) { endCombo(e); set(e, ST.air); S[e + F.f] = 10; S[e + F.inv] = 12; S[e + F.aj] = 1; S[e + F.ad] = 1; S[e + F.vy] = max(S[e + F.vy], px(30)); face(e); S[e + F.vx] = -S[e + F.fc] * px(18); ev('recover', S[e + F.x], S[e + F.y]); } break;
		case ST.down: S[e + F.vx] = div(S[e + F.vx] * 8, 10); if (f > (S[e + F.kd] ? 26 : 13)) { set(e, ST.getup); S[e + F.kd] = 0; } break;
		case ST.getup: face(e); S[e + F.vx] = 0; if (f > 16) { set(e, ST.idle); S[e + F.arm] = def(e).armor || 0; S[e + F.inv] = 3; S[e + F.tinv] = 8; } break;
		case ST.hop: S[e + F.inv] = 2; if (f >= 16) crossOver(e); break;
		case ST.drop: S[e + F.inv] = 2; face(e); if (S[e + F.y] > 70 * ONE) S[e + F.x] = dropAt(e); if (f > 2 && tryMove(e)) { S[e + F.vy] = -px(56); attackTick(e); } break;
		case ST.held: if (S[foe(e) + F.st] !== ST.attack || moveOf(foe(e)).rank !== 6) { letGo(e); break; } if (f <= TECH && !moveOf(foe(e)).duo && S[e + F.inp] & ~S[e + F.prv] & B.T && !S[e + F.cc]) tech(e); break;
		case ST.tech: S[e + F.vx] = div(S[e + F.vx] * 88, 100); if (f > 14) set(e, ST.idle); break;
		case ST.ko: S[e + F.vx] = div(S[e + F.vx] * 95, 100); break;
		case ST.win: S[e + F.vx] = 0; break;
	}
}
// ---- two lanes: over to a friend
const mate = (e) => fb(seat(e) ^ 1);
export function canHop(e) { // won here, still a fight over there
	const i = seat(e), n = S[e + F.ln]; return S[G.mode] === MODE.coop && S[G.phase] === PH.fight && S[G.area] < 3 && i < 2 && S[G.lc0 + n] > 0 && !S[G.lc0 + (n ^ 1)] && S[fb(2 + (n ^ 1)) + F.on] === 1;
}
function dropAt(e) { const o = foe(e), m = mate(e); return clamp(S[o + F.x] + (S[m + F.x] < S[o + F.x] ? 34 : -34) * ONE, WALL0, WALL1); } // the opponent's other side
function crossOver(e) {
	const n = S[e + F.ln] ^ 1; if (S[G.lc0 + n]) { set(e, ST.air); S[e + F.vy] = 0; return; } // the friend won just now
	S[e + F.ln] = n; S[e + F.tg] = 2 + n; inLane(n); set(e, ST.drop); S[e + F.x] = dropAt(e); S[e + F.y] = 196 * ONE; S[e + F.vx] = 0; S[e + F.vy] = -px(66); S[e + F.aj] = 1; S[e + F.ad] = 1; S[e + F.hop] = 110; S[e + F.sav] = 1; face(e); ev('dropin', S[e + F.x], S[e + F.y], seat(e));
}
export function getUp(e, pct) { // back on their feet
	S[e + F.hp] = div(S[e + F.mhp] * pct, 100); S[e + F.cc] = 0; S[e + F.wear] = 0; S[e + F.stun] = 0; S[e + F.kd] = 0; S[e + F.y] = 0; S[e + F.vx] = 0; S[e + F.vy] = 0; S[e + F.hs] = 0; set(e, ST.getup); S[e + F.inv] = 50; ev('revive', S[e + F.x], 30 * ONE, seat(e));
}
const letGo = (d) => { set(d, airborne(d) ? ST.air : ST.idle); S[d + F.f] = 10; S[d + F.inv] = 24; S[d + F.tinv] = 40; };
// The boss loses his balance: armour gone, wide open. It also gets a friend who is down back up.
export function stagger(d) {
	const v = foe(d); if (S[v + F.st] === ST.held) letGo(v); set(d, ST.hurt); S[d + F.stun] = 110; S[d + F.arm] = 0; S[d + F.vx] = 0; S[d + F.low] = 0; S[d + F.tel] = 0; ev('break', S[d + F.x], 60 * ONE, seat(d));
	for (const i of [0, 1]) if (rival(d, i) && S[fb(i) + F.hp] <= 0) getUp(fb(i), 40);
}
function cancels(e) {
	const q = moveOf(e), h = S[e + F.hit], air = airborne(e), go = S[e + F.go] && S[e + F.f] >= q.go && inCombo(foe(e));
	if (S[e + F.cmd] && tryMove(e)) return true;
	if (h === 1 || go) {
		if (S[e + F.upt] > 0) { if (!air && (q.jc || go)) { leap(e, 1); return true; } if (air && S[e + F.aj] > 0 && (go || (q.inAir && q.rank < 4 && !q.grab))) { airJump(e, 1); return true; } }
		if (S[e + F.dqt] > 0 && air && S[e + F.ad] > 0 && (go || (q.inAir && q.rank < 4 && !q.grab))) { airDash(e); return true; }
		if (S[e + F.dqt] > 0 && !air && go && S[e + F.dq] === 1) { S[e + F.dqt] = 0; set(e, ST.run); S[e + F.vx] = S[e + F.fc] * px(def(e).run); return true; }
	}
	return false;
}
function attackTick(e) {
	const q = MOVES[S[e + F.mv]], air = airborne(e); if (S[e + F.f] === 0) S[e + F.f] = 1; let f = S[e + F.f];
	const last = q.su + q.ac;
	if (q.land && air && f > last) f = S[e + F.f] = last; // on its way down until the floor
	S[e + F.low] = q.low ? 1 : 0;
	const sus = q.land || (q.v && q.v.length > 1);
	if (!air && !(sus && f <= last)) S[e + F.vx] = div(S[e + F.vx] * 84, 100);
	if (!S[e + F.hit] && f === last + 1) { if (S[e + F.cmd] < 10) S[e + F.ct] = min(S[e + F.ct], 10); S[e + F.nx] = 0; } // missed: what was meant as a chain doesn't come out late
	if (q.v) for (const [t, vx, vy] of q.v) if (t === f) { S[e + F.vx] = S[e + F.fc] * (q.rank < 4 && !q.inAir ? max(vx, S[e + F.fc] * S[e + F.vx]) : vx); if (vy !== undefined) { S[e + F.vy] = vy; if (!air && vy > 0) { S[e + F.y] = 1; S[e + F.aj] = 0; S[e + F.ad] = 0; } } }
	if (q.shell && f <= q.shell[1]) face(e); // the door turns with whoever knocked last
	if (q.pr) for (const p of q.pr) if (p[0] === f) shoot(e, p);
	if (q.rank === 6) return holdTick(e, q, f);
	if (f >= q.len) {
		if (airborne(e)) { if (q.fall && S[e + F.hit] !== 1) { S[e + F.f] = q.len - 1; return; } set(e, ST.air); S[e + F.f] = 10; }
		else set(e, S[e + F.inp] & B.D ? ST.crouch : ST.idle);
	}
}

// ---- moving
export function move(e) {
	const st = S[e + F.st]; if (st === ST.held) return; inLane(S[e + F.ln]);
	S[e + F.x] += S[e + F.vx];
	if (S[e + F.y] > 0) {
		if (st !== ST.adash && st !== ST.hop && st !== ST.drop) S[e + F.vy] -= st === ST.fall || st === ST.ko ? 100 + S[e + F.wear] * 2 : div(def(e).grav * 256, 100);
		S[e + F.vy] = max(S[e + F.vy], -px(125)); S[e + F.y] += S[e + F.vy];
		if (S[e + F.y] <= 0) floor(e);
	}
	S[e + F.x] = clamp(S[e + F.x], WALL0, WALL1);
}
function floor(e) {
	S[e + F.y] = 0; const st = S[e + F.st], q = moveOf(e);
	if (S[e + F.sav]) { S[e + F.sav] = 0; const m = mate(e); if (S[m + F.hp] <= 0 && S[m + F.ln] === S[e + F.ln]) getUp(m, 50); }
	if (st === ST.fall) {
		if (S[e + F.gb] && !S[e + F.gbn]) { S[e + F.gb] = 0; S[e + F.gbn] = 1; S[e + F.y] = 1; S[e + F.vy] = px(68); S[e + F.stun] = max(S[e + F.stun], 46); S[e + F.vx] = div(S[e + F.vx], 2); ev('bounce', S[e + F.x], 0); return; }
		endCombo(e); set(e, ST.down); S[e + F.vy] = 0; ev('thud', S[e + F.x], 0); return;
	}
	S[e + F.vy] = 0;
	if (st === ST.ko) { ev('thud', S[e + F.x], 0); return; }
	if (st === ST.bstun) return;
	if (q && q.rank === 6) return;
	ev('land', S[e + F.x], 0);
	if (q && q.land) { S[e + F.f] = max(S[e + F.f], q.su + q.ac); S[e + F.vx] = div(S[e + F.vx], 3); return; }
	if (q && !q.inAir) { // a ground move that rose: what is left of it is spent on the floor
		S[e + F.vx] = 0; S[e + F.f] = max(S[e + F.f], q.len - (S[e + F.hit] === 1 ? 6 : 14)); return; }
	set(e, ST.land); if (q) S[e + F.f] = -2; S[e + F.vx] = div(S[e + F.vx], 3);
}
export function push() { for (let i = 0; i < NF; i++) for (let j = i + 1; j < NF; j++) if (S[fb(i) + F.on] && rival(fb(i), j)) pushTwo(fb(i), fb(j)); }
function pushTwo(a, b) { // bodies take up room; nobody leaves the picture
	if (S[G.mode] === MODE.coop && (S[a + F.st] === ST.ko || S[b + F.st] === ST.ko)) return;
	const solid = (e) => ![ST.hop, ST.drop].includes(S[e + F.st]) && ![ST.down, ST.ko, ST.held, ST.getup].includes(S[e + F.st]) && !(moveOf(e)?.rank === 6);
	const gap = SPREAD, d = S[b + F.x] - S[a + F.x];
	if (abs(d) > gap) { const over = abs(d) - gap, s = d > 0 ? 1 : -1, ma = S[a + F.vx] * s < 0, mb = S[b + F.vx] * s > 0; if (ma && !mb) S[a + F.x] += s * over; else if (mb && !ma) S[b + F.x] -= s * over; else { S[a + F.x] += s * div(over, 2); S[b + F.x] -= s * div(over, 2); } }
	if (!solid(a) || !solid(b) || abs(S[a + F.y] - S[b + F.y]) > 40 * ONE) return;
	const need = (def(a).w + def(b).w) * ONE, have = abs(S[b + F.x] - S[a + F.x]); if (have >= need) return;
	const s = S[b + F.x] === S[a + F.x] ? (S[a + F.fc] > 0 ? 1 : -1) : S[b + F.x] > S[a + F.x] ? 1 : -1, h = min(div(need - have + 1, 2), 5 * ONE);
	S[a + F.x] = clamp(S[a + F.x] - s * h, WALL0, WALL1); S[b + F.x] = clamp(S[b + F.x] + s * h, WALL0, WALL1);
	const left = need - abs(S[b + F.x] - S[a + F.x]); // against a wall the other one gives way
	if (left > 0) { if (S[a + F.x] === WALL0 || S[a + F.x] === WALL1) S[b + F.x] += s * min(left, 5 * ONE); else if (S[b + F.x] === WALL0 || S[b + F.x] === WALL1) S[a + F.x] -= s * min(left, 5 * ONE); }
}

// ---- hitting
export function hurtBox(e) { // [x0, x1, y0, y1] in state units, or null
	const st = S[e + F.st], d = def(e), x = S[e + F.x], y = S[e + F.y]; if ([ST.down, ST.getup, ST.ko, ST.win, ST.held].includes(st)) return null;
	if (st === ST.fall) return [x - 17 * ONE, x + 17 * ONE, y, y + 42 * ONE];
	return [x - d.w * ONE, x + d.w * ONE, y > 0 ? y + 6 * ONE : 0, y + (S[e + F.low] && y <= 0 ? d.ch : d.h) * ONE];
}
export function hitBox(e) {
	const q = moveOf(e); if (!q || !q.box || q.rank === 6 || S[e + F.f] <= q.su || S[e + F.f] > q.su + q.ac) return null;
	const [a, b, c, d] = q.box, x = S[e + F.x], y = S[e + F.y], fc = S[e + F.fc]; return [x + (fc > 0 ? a : -b) * ONE, x + (fc > 0 ? b : -a) * ONE, y + c * ONE, y + d * ONE];
}
export const shotBox = (n) => { const q = qb(n), s = SHOTS[S[q + Q.k]]; return [S[q + Q.x] - s.r[0] * ONE, S[q + Q.x] + s.r[0] * ONE, S[q + Q.y] - s.r[1] * ONE, S[q + Q.y] + s.r[1] * ONE]; };
export const touch = (a, b) => !!a && !!b && a[0] <= b[1] && a[1] >= b[0] && a[2] <= b[3] && a[3] >= b[2];

// Would d stop this right now? 0 no, 1 blocked, 2 perfectly
export function guards(d, q, a) {
	const st = S[d + F.st], air = airborne(d), stuck = st === ST.bstun;
	if (!(free(st) || st === ST.land || st === ST.air || stuck)) return 0;
	if (stuck && a !== foe(d) && (S[a + F.x] - S[d + F.x]) * (S[foe(d) + F.x] - S[d + F.x]) < 0) return 0; // busy blocking the one in front: the back is open
	const bb = S[d + F.x] === S[a + F.x] ? (S[d + F.fc] > 0 ? B.L : B.R) : S[d + F.x] < S[a + F.x] ? B.L : B.R, inp = S[d + F.inp], side2 = inp & (B.L | B.R), now = S[d + F.bkok] && S[G.tick] - S[d + F.bk] <= PERFECT && side2 !== (bb ^ 3), back = side2 === bb || now; // a quick tap counts even if it is let go
	if (!back && !stuck) return 0; // while still shaking from a block the guard stays up, but high or low is up to the hands
	if (!air) { const low = !!(inp & B.D); if (q.lv === 'L' && !low) return 0; if (q.lv === 'O' && low) return 0; }
	return now ? 2 : 1;
}
// a hits d with q. n: number of the shot, or -1 for the body. last: the last of several hits.
function strike(a, d, q, dir, x, y, n, last) {
	if (last && q.fin) q = { ...q, ...q.fin };
	const shot = n >= 0, dq = moveOf(d), hold = (e, t) => { S[e + F.hs] = max(S[e + F.hs], t); };
	if (S[d + F.inv] > 0 || (dq?.inv && S[d + F.f] >= dq.inv[0] && S[d + F.f] <= dq.inv[1])) return false;
	inLane(S[d + F.ln]); const mine = moveOf(a), mark = (v) => { if (shot ? S[qb(n) + Q.nb] === S[a + F.bn] : true) S[a + F.hit] = S[a + F.hit] === 1 ? 1 : v; };
	if (dq?.ctr && S[d + F.f] >= dq.ctr[0] && S[d + F.f] <= dq.ctr[1]) { // walked right into it
		ev('counter', S[d + F.x], S[d + F.y] + 40 * ONE, seat(d));
		if (!shot) { S[a + F.hs] = 14; start(d, slotOf(S[d + F.ch], dq.ans)); S[d + F.hs] = 8; mark(3); } return true; }
	if (dq?.shell && S[d + F.f] >= dq.shell[0] && S[d + F.f] <= dq.shell[1]) { // a closed door: nothing gets through from the front
		if (((shot ? x : S[a + F.x]) - S[d + F.x]) * S[d + F.fc] >= 0) { S[d + F.tg] = seat(a); if (!shot) { hold(a, q.hs); S[a + F.vx] = dir * -px(44); } mark(2); ev('block', x, y, seat(d), q.hs); return true; }
		hurtBy(a, d, q, dir, x, y, shot, mine); mark(1); if (S[d + F.hp] > 0) stagger(d); return true;
	}
	const g = q.pair ? 0 : guards(d, q, a);
	if (g) {
		const air = airborne(d); if (S[d + F.st] !== ST.bstun) set(d, ST.bstun); S[d + F.low] = !air && S[d + F.inp] & B.D ? 1 : 0; if (!air) face(d);
		if (g === 2) { S[d + F.stun] = 2; S[d + F.vx] = 0; S[d + F.mp] = min(FULL, S[d + F.mp] + 260); S[d + F.bkok] = 0; hold(d, 6); if (!shot) hold(a, 10); mark(3); ev('perfect', x, y, seat(d)); return true; }
		S[d + F.stun] = q.bs; S[d + F.vx] = dir * px(div(abs(q.kx) * 9, 10) + 6); if (air) S[d + F.vy] = max(S[d + F.vy], px(10));
		S[d + F.mp] = min(FULL, S[d + F.mp] + 25); if (mine && mine.rank !== 5) S[a + F.mp] = min(FULL, S[a + F.mp] + q.dmg);
		hold(d, q.hs); if (!shot) { hold(a, q.hs); recoil(a, d, dir, q); } mark(2); ev('block', x, y, seat(d), q.hs); return true;
	}
	hurtBy(a, d, q, dir, x, y, shot, mine); mark(1); if (!shot && airborne(a) && mine && mine.rank < 4) { S[a + F.vy] = max(S[a + F.vy], px(23)); S[a + F.vx] = div(S[a + F.vx] * 7, 10); } return true;
}
const recoil = (a, d, dir, q) => { if (!airborne(a) && (S[d + F.x] <= WALL0 + 2 * ONE || S[d + F.x] >= WALL1 - 2 * ONE)) S[a + F.vx] -= dir * px(q.kx); };
function hurtBy(a, d, q, dir, x, y, shot, mine) {
	const st = S[d + F.st], on = S[d + F.cc] > 0, holding = moveOf(d)?.rank === 6; S[d + F.tel] = 0;
	if (S[a + F.hop] > 0) { S[a + F.hop] = 0; q = { ...q, dmg: div(q.dmg * 3, 2), hs: q.hs + 7, sh: 3 }; S[d + F.wear] = div(S[d + F.wear], 2); if (S[d + F.arm] > 3) S[d + F.arm] -= 3; ev('tagin', S[d + F.x], S[d + F.y] + 40 * ONE, seat(a), S[d + F.cc]); } // dropping in: a harder hit, and the combo is fresh again
	if (S[d + F.arm] > 0 && st !== ST.hurt && st !== ST.fall) { // armour: it hurts, but nothing moves until it is gone
		const dmg = max(1, div(q.dmg * 6, 10)); hit(d, dmg); S[d + F.arm] -= mine && !shot && mine.rank === 3 ? 2 : 1; if (mine && mine.rank !== 5) S[a + F.mp] = min(FULL, S[a + F.mp] + q.dmg * 2); S[d + F.hs] = max(S[d + F.hs], 2); if (!shot) S[a + F.hs] = max(S[a + F.hs], q.hs);
		ev('hit', x, y, q.sh | (dir > 0 ? 8 : 0) | (seat(d) << 4), dmg); ev('armor', x, y, seat(d), S[d + F.arm]);
		if (S[d + F.hp] <= 0) { if (holding) letGo(foe(d)); knockOut(d, dir); return; }
		if (holding && ++S[d + F.hld] >= (moveOf(d).duo || 1)) { stagger(d); return; } if (!holding) S[d + F.tg] = seat(a); if (S[d + F.arm] <= 0) stagger(d); return;
	}
	if (holding && S[foe(d) + F.st] === ST.held) letGo(foe(d)); if (S[G.mode] === MODE.coop && seat(d) > 1) S[d + F.tg] = seat(a); // an opponent turns to whoever hit them last
	if (!on) { S[d + F.cd] = 0; S[d + F.wear] = 0; S[d + F.gbn] = 0; S[a + F.rse] = 0; S[a + F.used] = mine?.grp ? 1 << mine.grp : 0; }
	const n = ++S[d + F.cc], rank = shot ? 4 : mine ? mine.rank : 4, base = q.dmg; let dmg = max(1, div(base * max(SCALE[min(n, SCALE.length - 1)], rank === 5 ? 30 : 0), 100));
	if (on && q.pot && def(a).pot && !S[a + F.rse]) { S[a + F.pon] = 1; S[a + F.pot] = q.stake || 0; S[a + F.rse] = 1; S[a + F.go] = 1; S[a + F.weak] = 0; S[a + F.aj] = 1; ev('raise', S[a + F.x], S[a + F.y], seat(a)); }
	if (S[a + F.pon]) {
		if (q.cash) { dmg += S[a + F.pot] * 2; ev('cash', S[d + F.x], S[d + F.y] + 40 * ONE, seat(a), S[a + F.pot] * 2); S[a + F.pon] = 0; S[a + F.pot] = 0; hit(d, dmg); }
		else { S[a + F.pot] += dmg; ev('chip', S[d + F.x], S[d + F.y] + 40 * ONE, seat(a), dmg); }
	} else hit(d, dmg);
	if (!S[a + F.pon]) S[d + F.cd] += dmg; if (S[d + F.cc] >= S[a + F.best]) S[a + F.best] = S[d + F.cc]; S[a + F.bestd] = max(S[a + F.bestd], S[d + F.cd]);
	if (rank !== 5) S[a + F.mp] = min(FULL, S[a + F.mp] + base * 3); S[d + F.mp] = min(FULL, S[d + F.mp] + base);
	S[d + F.wear] += rank === 5 || shot && mine?.rank === 5 ? 1 : q.rh || q.n > 1 ? 2 : [0, 2, 3, 4, 4, 1, 4][rank];
	const w = S[d + F.wear], out = w >= LIMIT, stun = max(1, div(q.st * (100 - w), 100)), air = airborne(d) || st === ST.fall;
	S[d + F.fc] = -dir; S[d + F.hs] = max(S[d + F.hs], q.hs); if (!shot && mine) { S[a + F.hs] = max(S[a + F.hs], q.hs); recoil(a, d, dir, q); }
	S[d + F.vx] = dir * px(q.kx); S[d + F.stun] = stun; S[d + F.kd] = q.kd || out ? 1 : 0; S[d + F.gb] = q.gb ? 1 : 0; if (q.kx < 0) S[d + F.fc] = dir;
	if (out) { S[d + F.inv] = 90; S[d + F.vx] = dir * px(60); ev('limit', S[d + F.x], S[d + F.y]); }
	if (air || q.ky || out) {
		if (st !== ST.fall) set(d, ST.fall); let v = air ? q.pop : q.ky || 40; if (v > 0) v = max(12, v - div(w * 4, 10));
		if (S[d + F.y] <= 0) { S[d + F.y] = 1; if (v < 0) { v = q.gb && !S[d + F.gbn] ? 72 : 30; S[d + F.gbn] = q.gb ? 1 : S[d + F.gbn]; S[d + F.gb] = 0; ev('bounce', S[d + F.x], 0); } }
		S[d + F.vy] = px(v); S[d + F.low] = 0;
	} else { const low = S[d + F.low]; set(d, ST.hurt); S[d + F.low] = low; }
	ev('hit', x, y, q.sh | (dir > 0 ? 8 : 0) | (seat(d) << 4), dmg, n);
	if (S[d + F.hp] <= 0) knockOut(d, dir);
}
function knockOut(d, dir) { S[d + F.st] = ST.ko; S[d + F.f] = 0; S[d + F.y] = max(1, S[d + F.y]); S[d + F.vy] = px(50); S[d + F.vx] = dir * px(40); ev('ko', S[d + F.x], S[d + F.y] + 30 * ONE, seat(d)); }
function hit(d, dmg) { S[d + F.hp] -= dmg; if (S[d + F.hp] <= 0) S[d + F.hp] = S[G.mode] === MODE.train ? 1 : 0; }
export function endCombo(d) {
	const all = []; for (let i = 0; i < NF; i++) if (rival(d, i)) all.push(fb(i)); // everybody who had a hand in it
	for (const a of all) if (S[a + F.pon]) { ev('lost', S[a + F.x], S[a + F.y] + 50 * ONE, seat(a), S[a + F.pot]); S[a + F.pon] = 0; S[a + F.pot] = 0; }
	if (S[d + F.cc] > 1) ev('combo', S[d + F.x], S[d + F.y], S[d + F.cc], S[d + F.cd], seat(foe(d)));
	S[d + F.cc] = 0; S[d + F.wear] = 0; S[d + F.gb] = 0; S[d + F.arm] = def(d).armor || 0; for (const a of all) { S[a + F.rse] = 0; S[a + F.used] = 0; S[a + F.go] = 0; }
}

// ---- throws
const throwable = (d, air) => { const st = S[d + F.st]; if (S[d + F.inv] > 0 || S[d + F.arm] > 0) return false; if (air) return airborne(d) && [ST.air, ST.adash, ST.attack, ST.fall, ST.bstun].includes(st);
	return !airborne(d) && !S[d + F.tinv] && (free(st) || st === ST.land || st === ST.attack) && !(moveOf(d)?.inv && S[d + F.f] <= moveOf(d).inv[1]); };
function grab(a, d) {
	inLane(S[a + F.ln]); S[a + F.tg] = seat(d); if (S[G.mode] !== MODE.coop || seat(d) > 1) S[d + F.tg] = seat(a); S[a + F.hld] = 0;
	const q = moveOf(a), air = q.inAir, ch = S[a + F.ch];
	if (!air && moveOf(d)?.slot === 'T' && hitBox(d)) { set(d, ST.held); return tech(d); }
	const back = !air && S[a + F.inp] & backBit(a) && slotOf(ch, 'TB');
	start(a, slotOf(ch, air ? 'aTF' : back ? 'TB' : 'TF')); S[a + F.vx] = 0; S[a + F.vy] = 0;
	set(d, ST.held); S[d + F.vx] = 0; S[d + F.vy] = 0; S[d + F.pon] = 0; S[d + F.pot] = 0; ev('grab', S[d + F.x], S[d + F.y] + 36 * ONE, seat(a));
}
function holdTick(e, q, f) {
	const d = foe(e), air = q.inAir; if (f < q.su && S[d + F.st] !== ST.held) { set(e, ST.idle); return; } if (air && f <= q.su) { S[e + F.vy] = px(4); S[e + F.vx] = 0; }
	if (f <= q.su && S[d + F.st] === ST.held) { const back = q.slot === 'TB' && f > q.su - 5; S[d + F.x] = clamp(S[e + F.x] + S[e + F.fc] * (back ? -8 : 20) * ONE, WALL0, WALL1); S[d + F.y] = S[e + F.y] + (f > q.su / 2 ? 14 * ONE : air ? 6 * ONE : 0); S[d + F.fc] = -S[e + F.fc]; }
	if (f === q.su + 1 && S[d + F.st] === ST.held) { S[d + F.y] = max(S[d + F.y], ONE); const s = S[e + F.fc] * (q.kx < 0 ? -1 : 1); set(d, ST.fall); hurtBy(e, d, { ...q, kx: abs(q.kx), pop: q.ky, dmg: q.duo && S[mate(d) + F.hp] <= 0 ? div(q.dmg, 2) : q.dmg }, s, S[d + F.x], S[d + F.y] + 30 * ONE, false, q); }
	if (f >= q.len) { if (airborne(e)) { set(e, ST.air); S[e + F.f] = 10; S[e + F.aj] = 0; S[e + F.ad] = 0; } else set(e, ST.idle); }
}
function tech(d) {
	const a = foe(d); for (const e of [a, d]) { set(e, airborne(e) ? ST.air : ST.tech); S[e + F.f] = 0; face(e); S[e + F.vx] = -S[e + F.fc] * px(44); S[e + F.tinv] = 24; S[e + F.y] = airborne(e) ? S[e + F.y] : 0; if (S[e + F.st] === ST.air) S[e + F.f] = 10; }
	ev('tech', div(S[a + F.x] + S[d + F.x], 2), S[a + F.y] + 40 * ONE);
}

// ---- things in flight
function shoot(e, [, k, x, y, vx, vy]) {
	for (let n = 0; n < NS; n++) { const q = qb(n); if (S[q + Q.k]) continue; const fc = S[e + F.fc]; S[q + Q.k] = k; S[q + Q.ow] = seat(e); S[q + Q.ln] = S[e + F.ln]; S[q + Q.x] = S[e + F.x] + fc * x * ONE; S[q + Q.y] = S[e + F.y] + y * ONE; S[q + Q.vx] = fc * vx; S[q + Q.vy] = vy; S[q + Q.t] = SHOTS[k].t; S[q + Q.hits] = SHOTS[k].n; S[q + Q.rh] = 0; S[q + Q.fc] = fc; S[q + Q.nb] = S[e + F.bn]; ev('shot', S[q + Q.x], S[q + Q.y], k); return; }
}
export function shots() {
	for (let n = 0; n < NS; n++) {
		const q = qb(n), s = SHOTS[S[q + Q.k]]; if (!s || S[G.freeze + S[q + Q.ln]] > 0) continue; inLane(S[q + Q.ln]); if (S[q + Q.rh] > 0 && S[q + Q.rh]-- > s.rh) continue; // a thing that hits several times shares the hit-stop
		if (s.g) S[q + Q.vy] -= div(s.g * 256, 100); S[q + Q.x] += S[q + Q.vx]; S[q + Q.y] += S[q + Q.vy];
		if (S[q + Q.y] < s.r[1] * ONE) { S[q + Q.y] = s.r[1] * ONE; if (s.hop) { S[q + Q.vy] = px(s.hop); ev('skip', S[q + Q.x], 0); } else S[q + Q.vy] = 0; }
		if (--S[q + Q.t] <= 0 || S[q + Q.x] < WALL0 - 30 * ONE || S[q + Q.x] > WALL1 + 30 * ONE) { if (S[q + Q.t] <= 0) ev('fizz', S[q + Q.x], S[q + Q.y]); S[q + Q.k] = 0; }
	}
	for (let i = 0; i < NS; i++) for (let j = i + 1; j < NS; j++) { const a = qb(i), b = qb(j); if (S[a + Q.k] && S[b + Q.k] && S[a + Q.ln] === S[b + Q.ln] && rival(fb(S[a + Q.ow]), S[b + Q.ow]) && !S[a + Q.rh] && !S[b + Q.rh] && touch(shotBox(i), shotBox(j))) for (const q of [a, b]) { ev('fizz', S[q + Q.x], S[q + Q.y]); S[q + Q.rh] = 5; if (--S[q + Q.hits] <= 0) S[q + Q.k] = 0; } }
}

// Everybody who can hit, hits: first look, then act, so two hits at once trade.
export function hits() {
	const l = [], g = [], busy = new Set();
	for (let i = 0; i < NF; i++) {
		const a = fb(i), q = moveOf(a); if (!S[a + F.on] || !q || S[G.freeze + S[a + F.ln]] > 0) continue; const hb = hitBox(a); if (!hb || S[a + F.hs] > 0) continue;
		const f = S[a + F.f], seen = S[a + F.nh]; if (!q.grab && seen && (!q.rh || f - S[a + F.rh] < q.rh)) continue;
		if (q.pair) { together(a, q, f); continue; }
		for (let j = 0; j < NF; j++) {
			if (!rival(a, j)) continue; const d = fb(j), h = hurtBox(d); if (!touch(hb, h)) continue;
			if (q.grab) { if (!S[a + F.hit] && throwable(d, q.inAir) && S[d + F.hs] <= 0) g.push([a, d]); continue; }
			const dir = q.box[0] < -10 && S[d + F.x] !== S[a + F.x] ? (S[d + F.x] > S[a + F.x] ? 1 : -1) : S[a + F.fc]; busy.add(S[a + F.ln]);
			l.push(() => { if (strike(a, d, q, dir, div(max(hb[0], h[0]) + min(hb[1], h[1]), 2), div(max(hb[2], h[2]) + min(hb[3], h[3]), 2), -1, !!q.rh && f + q.rh > q.su + q.ac)) { S[a + F.rh] = f; S[a + F.nh] = seen + 1; } });
		}
	}
	for (let n = 0; n < NS; n++) {
		const q = qb(n), s = SHOTS[S[q + Q.k]]; if (!s || S[q + Q.rh] > 0 || S[G.freeze + S[q + Q.ln]] > 0) continue; const a = fb(S[q + Q.ow]), sb = shotBox(n);
		for (let j = 0; j < NF; j++) {
			const d = fb(j); if (!S[d + F.on] || S[d + F.ln] !== S[q + Q.ln] || team(j) === team(S[q + Q.ow]) || !touch(sb, hurtBox(d))) continue; busy.add(S[q + Q.ln]);
			l.push(() => { if (S[q + Q.k] && strike(a, d, s, S[q + Q.fc], S[q + Q.x], S[q + Q.y], n, false)) { S[q + Q.rh] = (s.rh || 1) + s.hs; if (--S[q + Q.hits] <= 0) S[q + Q.k] = 0; } }); break;
		}
	}
	for (const f of l) f(); for (const [a, d] of g) if (!busy.has(S[a + F.ln]) && S[a + F.st] === ST.attack && S[d + F.st] !== ST.held) { busy.add(S[a + F.ln]); grab(a, d); }
}
// A blow only two can take: everybody on their feet has to be blocking at once. Then the one who swung is wide open.
function together(a, q, f) {
	const all = []; for (let j = 0; j < NF; j++) if (rival(a, j) && S[fb(j) + F.hp] > 0) all.push(fb(j)); if (!all.length) return; S[a + F.nh]++; S[a + F.rh] = f; inLane(S[a + F.ln]);
	if (all.every((d) => guards(d, q, a))) { for (const d of all) { set(d, ST.bstun); S[d + F.stun] = 14; S[d + F.hs] = 12; ev('perfect', S[d + F.x], S[d + F.y] + 40 * ONE, seat(d)); } S[a + F.hs] = 12; stagger(a); return; }
	for (const d of all) if (hurtBox(d)) strike(a, d, q, S[d + F.x] > S[a + F.x] ? 1 : -1, S[d + F.x], S[d + F.y] + 30 * ONE, -1, false);
}
