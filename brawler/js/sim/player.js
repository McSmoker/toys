// What a player's body does with a player's buttons.
import { S, G, P, E, T, ST, B, SC, SEG, FULL, MODE, NP, NE, ES, pb, eb, slot, ev, div, abs, min, max, clamp, sign, dist, STAT } from './core.js';
import { FIGHTERS, MOVES, MISC, ALTS, DUOS, DUOKEYS, duoOf } from './moves.js';
import { MO, TUNE, watch, forget, readMotion, readEasy, rolling } from './motion.js';
import { ENEMIES, SHOTS, SK, PROPS, PK, IK } from './things.js';
import { px, v10, VIEW, DEPTH, FLG, versus, isP, pi, pas, trig, stat, setSt, startMove, clearMask, letGo, heal, meter, dropItem, dropEnv, rule, RULE, foeOf, hurt, wave, release, attack, move, missile, shoot, spawnPick, breakProp } from './body.js';

const { x: X, y: Y, z: Z, vx: VX, vy: VY, vz: VZ, fc: FC, st: SS, f: F, mv: MV, hp: HP, mhp: MHP, hs: HS, sn: SN, iv: IV, it: IT, gr: GR, gb: GB, cm: CM, hc: HC, bb: BB, bt: BT, bf: BF, sl: SL, dt: DT } = E;
const BUF = 10, HANDS = B.weak | B.medium | B.heavy, ORDER = [B.super, B.grab, B.dodge, B.jump, B.heavy, B.medium, B.weak], STR = { [B.weak]: 0, [B.medium]: 1, [B.heavy]: 2 };

export function setupBody(i, x, z) {
	const p = pb(i), e = eb(i), f = FIGHTERS[S[p + P.ch]];
	S.fill(0, e, e + ES); S[e] = T.fighter; S[e + E.k] = S[p + P.ch]; S[e + FC] = 1; S[e + X] = x; S[e + Z] = z; S[e + E.w] = f.w; S[e + E.hh] = f.hh || 60;
	S[e + MHP] = maxHp(i); S[e + HP] = S[e + MHP]; S[e + E.tm] = versus() && S[G.mode] === MODE.versus ? (S[p + P.team] ? 1 + S[p + P.team] : 10 + i) : 0;
}
export const maxHp = (i) => div(FIGHTERS[S[pb(i) + P.ch]].hp * (100 + pas(i, 'hp')), 100);

const press = (p, b) => S[p + P.inp] & b && !(S[p + P.prv] & b);
const near = (e, front) => { let best = -1, bd = px(66); for (let i = 0; i < NE; i++) { const v = eb(i); if (v === e || (S[v] !== T.enemy && S[v] !== T.fighter) || S[v + HP] <= 0 || foeOf(e, v) !== 1 || S[v + SS] === ST.down) continue; const dx = (S[v + X] - S[e + X]) * S[e + FC]; if ((dx >= -px(6)) !== front) continue; const d = abs(dx) + abs(S[v + Z] - S[e + Z]) * 2; if (d < bd) { bd = d; best = v; } } return best; };

// Start a move. fc: the way it has to go, for motions; otherwise it turns to whoever is there.
function go(e, i, id, fc = 0) {
	const f = FIGHTERS[S[pb(i) + P.ch]], mv = MOVES[id]; if (!id) return 0;
	const inp = S[pb(i) + P.inp], gl = S[e + E.gl] > 0 && S[e + Y] <= 0;
	if (S[e + Y] > 0 && (S[e + SS] === ST.walk || S[e + SS] === ST.run)) { S[e + Y] = 0; S[e + VY] = 0; } // out of a hop
	// Help the aim: turn to whoever is behind if nobody is in front, and drift to their depth.
	if (fc) S[e + FC] = fc; else if (mv.slot === 'BK') S[e + FC] *= -1; else if (S[e + SS] !== ST.hold) { if (inp & B.L && !(inp & B.R)) S[e + FC] = -1; else if (inp & B.R && !(inp & B.L)) S[e + FC] = 1; else if (near(e, true) < 0 && near(e, false) >= 0) S[e + FC] *= -1; }
	const t = near(e, true); startMove(e, id); if (!f.momentum) S[e + E.rn] = 0;
	if (t >= 0 && S[e + Y] <= 0) S[e + VZ] = clamp((S[t + Z] - S[e + Z]) >> 2, -px(2), px(2)); else if (S[e + Y] <= 0) S[e + VZ] = 0;
	if (S[e + Y] <= 0 && !mv.v && !f.momentum && !gl) S[e + VX] = S[e + VX] >> 1;
	if (S[e + Y] > 0 && mv.hang) S[e + VY] = max(S[e + VY] >> 1, v10(mv.hang));
	if (mv.hop) S[e + E.cn] = 0;
	if (mv.rank === 4) { if (S[e + Y] > 0) S[e + E.sa]++; trig(i, 'specstart', e, -1); ev('special', S[e + X], S[e + Y] + px(36), S[e + Z], i, id); }
	if (mv.slot === 'SU') { S[pb(i) + P.meter] = S[G.mode] === MODE.train && S[G.t1] ? FULL : 0; S[pb(i) + P.sup] = 40; stat(i, STAT.supers); ev('super', S[e + X], S[e + Y] + px(40), S[e + Z], i, id); duo(e, i); }
	return 1;
}
// A heavy special costs a segment. Without one you get the medium version and the bar says so.
export const heavyCost = (i) => { let c = div(SEG * max(40, 100 - pas(i, 'cst')), 100); if (S[G.mode] === MODE.daily && S[G.dmod] === 5) c >>= 1; return c; };
function strength(e, i, k) {
	const p = pb(i); if (S[p + P.free] > 0) { S[p + P.free] = 0; rule(e, RULE.appeal); return 2; } if (k < 2) return k;
	const c = heavyCost(i); if (S[p + P.meter] < c) { ev('nopow', S[e + X], S[e + Y] + px(60), S[e + Z], i); return 1; }
	if (!(S[G.mode] === MODE.train && S[G.t1])) S[p + P.meter] -= c; ev('spend', S[e + X], S[e + Y] + px(40), S[e + Z], i); return 2;
}
const flying = (e, kind) => { if (!kind || SHOTS[SK[kind]].gadget) return 0; for (let n = NP; n < NE; n++) { const v = eb(n); if (S[v] === T.shot && S[v + E.k] === SK[kind] && S[v + E.ow] === slot(e) + 1 && !S[v + E.a1]) return 1; } return 0; };
function duo(e, i) {
	for (let j = 0; j < NP; j++) {
		const o = eb(j); if (j === i || !S[pb(j)] || S[o + E.tm] !== S[e + E.tm] || S[pb(j) + P.sup] <= 0 || dist(S[o + X] - S[e + X], S[o + Z] - S[e + Z]) > px(260) || S[o + HP] <= 0) continue;
		const k = duoOf(S[pb(i) + P.ch], S[pb(j) + P.ch]); S[pb(i) + P.sup] = S[pb(j) + P.sup] = 0;
		S[G.t2] = k + 1; S[G.t3] = (i << 10) | (j << 12) | 0; S[G.freeze] = 34; stat(i, STAT.cofriend); stat(j, STAT.cofriend); stat(i, STAT.team, 5); stat(j, STAT.team, 5);
		ev('duo', (S[e + X] + S[o + X]) >> 1, px(50), S[e + Z], k, i | (j << 4)); return;
	}
}
// The shared super plays out over the whole screen, one beat at a time.
export function duoStep() {
	if (!S[G.t2]) return; const q = DUOS[DUOKEYS[S[G.t2] - 1]], t = S[G.t3] & 1023, i = (S[G.t3] >> 10) & 3, j = (S[G.t3] >> 12) & 3, e = eb(i); S[G.t3]++;
	S[eb(i) + IV] = max(S[eb(i) + IV], 10); S[eb(j) + IV] = max(S[eb(j) + IV], 10);
	const n = div(t, q.every); if (t % q.every === 0) {
		const last = n >= q.hits; ev('duobeat', S[G.cam] + px(VIEW >> 1), 0, px(DEPTH >> 1), S[G.t2] - 1, last ? 99 : n);
		if (q.shot && !last) for (let c = 0; c < 2; c++) shoot(SK[q.shot], e, S[G.cam] + px(60 + ((n * 137 + c * 290) % 520)), px(150), px((n * 41 + c * 50) % DEPTH), v10(c ? -8 : 8), v10(-60));
		for (let k = 0; k < NE; k++) { const v = eb(k); if ((S[v] !== T.enemy && S[v] !== T.fighter) || foeOf(e, v) !== 1 || S[v + HP] <= 0) continue; const x = S[v + X] - S[G.cam]; if (x < 0 || x > px(VIEW)) continue; const w = k & 1 ? i : j; S[v + E.jg] = 0; if (last) hurt(eb(w), v, q.fin, 'W', 90, 60, S[v + X] > S[G.cam] + px(320) ? 1 : -1, 8, '', null, w, 1); else hurt(eb(w), v, q.d, q.r, 4, 34, k & 1 ? 1 : -1, 2, '', null, w, 1); }
		if (last) { S[G.t2] = 0; S[G.t3] = 0; }
	}
}

const airborne = (e) => S[e + Y] > 0 && S[e + SS] !== ST.walk && S[e + SS] !== ST.run && S[e + SS] !== ST.idle;
const pend = (e, b, mo = 0, fc = 0) => { S[e + BB] = b; S[e + BT] = mo ? TUNE.keep : BUF; S[e + E.mo] = mo; S[e + E.mf] = mo ? fc : S[pb(pi(e)) + P.inp] & 15; }; // for a plain button, the direction held with it
// Turn new button presses into something to do. Runs every tick, in hit-stop as well, so nothing pressed is ever lost.
export function hands(i) {
	const p = pb(i), e = eb(i), inp = S[p + P.inp], edge = inp & ~S[p + P.prv]; watch(i);
	if (S[p + P.os] > 0 && --S[p + P.os] === 0) pend(e, B.super);
	if (S[p + P.os] > 0 && inp & 15 && !(edge & B.super)) { const m = readEasy(i); if (m) { S[p + P.os] = 0; pend(e, B.super, m & 3, m & 4 ? 1 : -1); } }
	// The button came a moment before the end of the motion.
	if (S[p + P.lb]) { if (S[G.tick] - S[p + P.lt] > TUNE.early) S[p + P.lb] = 0; else { const m = readMotion(i); if (m && (m >> 3) > S[p + P.lt]) { pend(e, S[p + P.lb], m & 3, m & 4 ? 2 : -2); S[p + P.lb] = 0; forget(i); } } }
	if (!(edge & 0xff0)) return; stat(i, STAT.presses);
	for (const b of ORDER) if (edge & b) {
		if (b === B.super) { const m = readEasy(i); if (m) pend(e, b, m & 3, m & 4 ? 1 : -1); else S[p + P.os] = TUNE.wait; }
		else if (b & HANDS) { const m = readMotion(i); if (m) { pend(e, b, m & 3, m & 4 ? 1 : -1); forget(i); S[p + P.lb] = 0; } else { S[p + P.lb] = b; S[p + P.lt] = S[G.tick]; if (!(S[e + BT] > 0 && S[e + E.mo])) pend(e, b); } } // mashing on doesn't push a waiting special out
		else pend(e, b);
		break;
	}
}
// Try to turn a buffered button into something. lvl 0: free, 1: cancelling a hit, 2: the end of a weak move, 3: a normal
// move that has only just begun, when the motion was finished a moment after the button.
function act(e, i, lvl, cur) {
	const p = pb(i), b = S[e + BB]; if (!b || S[e + BT] <= 0) return 0;
	const f = FIGHTERS[S[p + P.ch]], M = f.mv, inp = S[e + E.mo] ? S[p + P.inp] : S[e + E.mf], air = airborne(e), back = S[e + FC] > 0 ? inp & B.L : inp & B.R, rk = cur ? cur.rank : 0, used = () => { S[e + BT] = 0; S[e + BB] = 0; S[e + E.mo] = 0; return 1; };
	if (rk === 5) return 0;
	if (S[e + E.mo]) { // one that only works standing waits for the floor when that is near
		const mo = S[e + E.mo], g = 'FBD'[mo - 1]; if (lvl === 2) return 0;
		let l = g === 'D' && S[p + P.alt] ? ALTS[S[p + P.alt]].ids : air ? M['a' + g] : M[g]; if (!l) { if (air && !cur && S[e + VY] < 0 && S[e + Y] + S[e + VY] * 14 <= 0) return 0; S[e + E.mo] = 0; if (b === B.super) return used(), 0; return act(e, i, lvl, cur); }
		if (rk === 4 && !(f.hotfix && lvl === 1 && cur.grp && cur.grp !== mo && !(S[e + E.us] & (1 << mo)))) return 0;
		if (air && S[e + E.sa] >= f.airsp + (rk === 4 ? 1 : 0)) return 0;
		if (S[e + IT] && !air) dropItem(e, 0);
		let k = b === B.super ? 0 : STR[b]; const busy = (n) => flying(e, MOVES[l[n]].kind); if (busy(k) && !(k === 2 && !busy(1))) { if (S[e + BT] === TUNE.keep - 1) ev('busy', S[e + X], S[e + Y] + px(60), S[e + Z], i); return 0; }
		k = strength(e, i, k); if (busy(k)) return 0;
		if (rk === 4) rule(e, RULE.hotfix); S[e + E.us] |= 1 << mo; go(e, i, l[k], sign(S[e + E.mf])); return used();
	}
	if (lvl === 3) return 0;
	if (b === B.super) { if (S[p + P.meter] < FULL) { ev('nopow', S[e + X], S[e + Y] + px(60), S[e + Z], i); used(); return 0; } S[e + IV] = 20; if (air) S[e + VY] = v10(8); go(e, i, M.SU); return used(); }
	if (b === B.jump) {
		if (rk === 4 && !cur.jc) return 0; if (lvl === 1 && !(cur.jc || (cur.air === 1 && f.djump))) return 0; if (lvl === 2) return 0;
		if (air) { if (S[e + E.aa] >= (f.djump ? 1 : 0) + pas(i, 'jmp')) return 0; S[e + E.aa]++; if (f.djump && cur) rule(e, RULE.air); }
		jump(e, i, f, cur && cur.jc && !air ? 1 : 0); return used();
	}
	if (b === B.dodge) {
		if (air) { if (!f.airdash || S[e + E.ad] || (rk === 4 && lvl !== 1)) return 0; S[e + E.ad] = 1; airdash(e, i, f, cur); return used(); }
		if (rk === 4) { if (!(f.momentum && lvl === 1 && S[e + E.sg] >= 50)) return 0; rule(e, RULE.speed); } dodge(e, i, f); return used();
	}
	if (rk === 4) return 0;
	if (S[e + IT] && !air && (b & HANDS || b === B.grab)) { if (lvl === 1) return 0; const q = PROPS[S[e + IT] - 1]; go(e, i, b === B.weak || b === B.medium && !q.shoot ? (q.shoot ? MISC.shoot : MISC.swing) : MISC.toss); return used(); }
	if (b === B.grab) {
		if (air) { if (rk >= 3) return 0; go(e, i, M.AT || M.AH); return used(); }
		if (lvl === 1 || lvl === 2) return 0; if (context(e, i)) return used(); go(e, i, M.GR); return used();
	}
	const want = b === B.weak ? 1 : b === B.medium ? 2 : 3;
	if (air) {
		if (lvl === 2) return 0;
		if (want === 1) { const n = S[e + CM]; if (rk > 1 || n >= (f.airchain || f.airweaks)) return 0; go(e, i, M['AW' + (n % f.airweaks + 1)]); S[e + CM] = n + 1; return used(); }
		if (rk >= want) return 0; go(e, i, want === 2 ? M.AM : M.AH); return used();
	}
	if (S[e + E.rn] && !cur && st0(e)) { go(e, i, want === 1 ? M.RW : M.RH); S[e + CM] = 0; return used(); }
	if (cur && back && lvl === 1 && rk && near(e, false) >= 0) { go(e, i, M.BK); S[e + CM] = 0; return used(); }
	if (want === 1) { if (rk > 1) return 0; const n = cur ? S[e + CM] : 0; if (n >= f.weaks) { if (!M.WE || (cur && cur.slot === 'WE')) return 0; go(e, i, M.WE); S[e + CM] = 0; return used(); } go(e, i, M['W' + (n + 1)]); S[e + CM] = n + 1; return used(); }
	if (lvl === 2) return 0;
	if (want === 2 && rk === 2 && cur.slot === 'M1' && M.M2) { go(e, i, M.M2); return used(); }
	if (rk >= want) return 0;
	if (!cur && near(e, true) < 0 && near(e, false) >= 0 && !(inp & 3)) go(e, i, M.BK); else go(e, i, want === 2 ? M.M1 : inp & B.U ? M.HU : M.H1);
	return used();
}
const st0 = (e) => abs(S[e + VX]) > 256;
function jump(e, i, f, high = 0) {
	setSt(e, ST.jump); S[e + VY] = v10(f.jump + (high ? f.jcup ?? 12 : 0)); S[e + Y] = max(S[e + Y], 1); S[e + CM] = 0; const inp = S[pb(i) + P.inp], h = (inp & B.R ? 1 : 0) - (inp & B.L ? 1 : 0);
	S[e + VX] = high ? S[e + FC] * v10(12) : S[e + E.rn] ? S[e + FC] * v10(f.run * 9 / 10 | 0) : f.momentum && h * S[e + VX] > 0 ? S[e + VX] : h * v10(f.walk + 6); ev('jump', S[e + X], S[e + Y], S[e + Z], slot(e));
}
function dodge(e, i, f) {
	const q = f.dash, inp = S[pb(i) + P.inp]; let h = (inp & B.R ? 1 : 0) - (inp & B.L ? 1 : 0), v = (inp & B.D ? 1 : 0) - (inp & B.U ? 1 : 0); if (!h && !v) h = q.fwd ? S[e + FC] : -S[e + FC];
	setSt(e, ST.dodge); S[e + IV] = q.iv + pas(i, 'ddg') * 2; S[e + VX] = h * v10(q.v); S[e + VZ] = v * v10(q.z); if (q.vy) { S[e + VY] = v10(q.vy); S[e + Y] = 1; } S[e + E.a1] = h ? h * S[e + FC] : 1; if (!f.momentum) S[e + E.rn] = 0; else S[e + E.sg] = min(100, S[e + E.sg] + 25); stat(i, STAT.dodges); ev('dodge', S[e + X], 0, S[e + Z], slot(e)); trig(i, 'dodge', e, -1);
}
function airdash(e, i, f, cur) {
	const inp = S[pb(i) + P.inp]; let h = (inp & B.R ? 1 : 0) - (inp & B.L ? 1 : 0); if (!h) h = S[e + FC]; setSt(e, ST.dodge); S[e + VX] = h * v10(f.airdash); S[e + VY] = 0; S[e + VZ] = 0; S[e + E.a1] = h * S[e + FC]; S[e + CM] = 0; S[e + IV] = max(S[e + IV], 5);
	ev('dodge', S[e + X], S[e + Y], S[e + Z], slot(e)); if (cur) rule(e, RULE.air);
}
// The grab button also does whatever is sensible nearby: help a friend up, pick something up.
function context(e, i) {
	for (let j = 0; j < NP; j++) { const o = eb(j); if (j !== i && S[pb(j)] && S[o + SS] === ST.ko && S[o + E.tm] === S[e + E.tm] && dist(S[o + X] - S[e + X], S[o + Z] - S[e + Z]) < px(34)) { setSt(e, ST.revive); S[e + E.tg] = j; S[e + VX] = 0; return 1; } }
	let best = -1, bd = px(34);
	const foe = near(e, true); if (foe >= 0 && abs(S[foe + X] - S[e + X]) < px(30) && abs(S[foe + Z] - S[e + Z]) < px(14)) return 0;
	for (let n = NP; n < NE; n++) { const v = eb(n); if (S[v] !== T.prop || !PROPS[S[v + E.k]].lift || S[v + E.fl] & FLG.broken || S[v + Y] > px(20)) continue; const d = dist(S[v + X] - S[e + X] - S[e + FC] * px(10), S[v + Z] - S[e + Z]); if (d < bd) { bd = d; best = v; } }
	if (best < 0) return 0;
	S[e + IT] = S[best + E.k] + 1; S[e + E.iu] = S[best + E.iu] * (pas(i, 'stu') ? 2 : 1); S[best] = T.none; setSt(e, ST.land); ev('lift', S[e + X], px(30), S[e + Z], S[e + IT] - 1, slot(e)); return 1;
}
function throwItem(e, i) {
	const k = S[e + IT] - 1; if (k < 0) return; const q = PROPS[k]; S[e + IT] = 0;
	const s = shoot(SK.crate, e, S[e + X] + S[e + FC] * px(18), S[e + Y] + px(q.lift === 2 ? 62 : 44), S[e + Z], S[e + FC] * v10(76), v10(14)); if (s < 0) return;
	S[s + E.a1] = k + 1; S[s + E.a2] = div(q.d * (100 + pas(i, 'thr')), 100); stat(i, STAT.throws); ev('itemthrow', S[e + X], px(50), S[e + Z], k, slot(e));
}

export function playerStep(e) {
	const i = pi(e), p = pb(i), f = FIGHTERS[S[p + P.ch]], inp = S[p + P.inp], prv = S[p + P.prv], st = S[e + SS];
	const edge = inp & ~prv; if (S[e + BT] > 0 && S[e + HS] <= 0) S[e + BT]--;
	for (const [b, k] of [[B.L, P.tl], [B.R, P.tr]]) { if (S[p + k] > 0) S[p + k]--; if (edge & b) { if (S[p + k] > 0 && (st === ST.idle || st === ST.walk || st === ST.land)) S[e + E.rn] = b === B.R ? 1 : -1; S[p + k] = 15; } }
	if (S[p + P.combot] > 0 && --S[p + P.combot] === 0) { if (S[p + P.combo] >= 5) ev('comboend', 0, 0, 0, S[p + P.combo], i); S[p + P.combo] = 0; }
	if (S[p + P.sup] > 0) S[p + P.sup]--;
	if (S[e + HS] > 0) { S[e + HS]--; return; }
	if (S[p + P.free] > 0) S[p + P.free]--;
	if (f.momentum && st !== ST.attack && st !== ST.dodge && st !== ST.jump) { const fast = abs(S[e + VX]); if (st > ST.run && st !== ST.land) S[e + E.sg] = max(0, S[e + E.sg] - 8); else if (fast > v10(f.walk - 4)) S[e + E.sg] = min(100, S[e + E.sg] + (S[e + E.rn] ? 2 : 1)); else S[e + E.sg] = max(0, S[e + E.sg] - 3); }
	timers(e); S[e + F]++;
	if (S[G.env] === i + 1) stat(i, STAT.env);
	if (S[e + E.gd] > 0 && S[G.tick] % 3 === 0 && st !== ST.block) S[e + E.gd]--;
	const h = (inp & B.R ? 1 : 0) - (inp & B.L ? 1 : 0), v = (inp & B.D ? 1 : 0) - (inp & B.U ? 1 : 0), slow = S[e + SL] > 0 ? 60 : 100, spd = div((100 + pas(i, 'spd') + (S[e + BF] > 0 ? 15 : 0)) * slow, 100);
	switch (st) {
		case ST.idle: case ST.walk: case ST.run: case ST.land: case ST.taunt: {
			if (S[e + F] > 1 || st !== ST.land) { S[e + E.us] = 0; } S[e + E.aa] = S[e + E.ad] = S[e + E.sa] = S[e + E.fh] = 0; if (st !== ST.land || S[e + F] > 1) S[e + CM] = 0;
			if (act(e, i, 0, null)) break;
			if (st === ST.land && S[e + F] < 4) break;
			if (inp & B.block) { setSt(e, ST.block); S[e + VX] = 0; S[e + VZ] = 0; S[e + Y] = 0; S[e + VY] = 0; break; }
			if (S[e + E.rn] && (h !== S[e + E.rn])) { S[e + E.rn] = 0; if (abs(S[e + VX]) > 400) ev('skid', S[e + X], 0, S[e + Z], slot(e)); }
			if (h) S[e + FC] = h; if (f.momentum && S[e + E.sg] > 34 && h && h * S[e + VX] > 0) S[e + E.rn] = h; // skates: running comes by itself
			const run = S[e + E.rn], soft = rolling(i) ? 45 : 100, hold = S[e + IT] && PROPS[S[e + IT] - 1].lift === 2 ? 80 : 100, quick = f.momentum && run ? 78 + div(S[e + E.sg] * 34, 100) : 100, tx = div(div(h * v10(run ? f.run : f.walk) * spd * hold, 10000) * quick * soft, 10000), tz = div(div(v * v10(f.wz || 13) * spd, 100) * soft, 100), ease = f.momentum ? (h ? 12 : 4) : S[e + E.gl] > 0 ? (h ? 14 : 3) : run ? 26 : f.ease || 44;
			if (f.hop) hop(e, f, h, v, tx, tz, run, soft); else {
				S[e + VX] += div((tx - S[e + VX]) * ease, 100); S[e + VZ] += div((tz - S[e + VZ]) * 50, 100); if (abs(S[e + VX]) < 20 && !h) S[e + VX] = 0; }
			const ns = h || v || (f.hop && S[e + Y] > 0) ? (run ? ST.run : ST.walk) : ST.idle; if (ns !== st) { if (!(st === ST.taunt && ns === ST.idle && S[e + F] < 60)) { S[e + SS] = ns; S[e + F] = 0; } }
			if (press(p, B.start) && ns === ST.idle && S[G.scene] === SC.fight) { setSt(e, ST.taunt); ev('taunt', S[e + X], px(60), S[e + Z], i); }
			if (run && S[e + F] % 12 === 0) ev('step', S[e + X], 0, S[e + Z], slot(e));
			break; }
		case ST.jump: {
			const ctl = v10(f.walk + (S[e + E.rn] ? 14 : 4)); if (h) S[e + VX] = clamp(S[e + VX] + h * (f.airctl || 48), -max(ctl, abs(S[e + VX])), max(ctl, abs(S[e + VX]))); S[e + VZ] = v * v10(11); if (h && S[e + F] < 3) S[e + FC] = h;
			if (!(inp & B.jump) && S[e + VY] > v10(26) && S[e + F] > 3 && S[e + F] < 14 && !S[e + E.xt]) S[e + VY] = v10(26);
			if (f.bouncy && bounceOff(e, i, f, inp, edge)) break;
			if (!S[e + E.fh]) act(e, i, 0, null); break; }
		case ST.attack: atk(e, i, inp, h, v); break;
		case ST.block: if (S[p + P.hold]) { S[p + P.hold] = 0; } S[e + VZ] = 0; if (!(inp & B.block) && S[e + F] > 6) setSt(e, ST.idle); else if (S[e + F] > 5 && (S[e + BB] === B.dodge || S[e + E.mo])) act(e, i, 0, null); else if (S[e + F] > 12 && S[e + BB] === B.grab) act(e, i, 0, null); break;
		case ST.dodge: {
			if (S[e + Y] > 0 && S[e + E.ad]) { if (S[e + F] > 3 && act(e, i, 0, null)) break; if (S[e + F] >= 10) { S[e + SS] = ST.jump; S[e + F] = 20; S[e + VX] = S[e + VX] >> 1; } break; } // in the air
			const q = f.dash, len = q.len + pas(i, 'ddg'); if (S[e + F] > 10 && !f.momentum) S[e + VX] = div(S[e + VX] * 84, 100), S[e + VZ] = div(S[e + VZ] * 84, 100);
			if (S[e + F] > 7 && S[e + BT] > 0 && S[e + BB] & HANDS && !S[e + E.mo]) { S[e + BT] = 0; if (h) S[e + FC] = h; S[e + Y] = q.vy ? S[e + Y] : 0; go(e, i, f.mv.DA); break; } if (S[e + F] > (q.special || len - 5) && S[e + E.mo]) { if (act(e, i, 0, null)) break; }
			if (S[e + F] >= len && (S[e + Y] <= 0 || !q.vy)) { setSt(e, ST.idle); if (h && !f.momentum) S[e + E.rn] = 0; } else if (S[e + F] > len - 5) act(e, i, 0, null); break; }
		case ST.hold: hold(e, i, f, inp, h, v); break;
		case ST.held: S[e + E.dt] = 0; if (edge & 0xff0) { if (++S[e + E.mash] >= (versus() ? 7 : 3)) { const a = eb(S[e + GB] - 1); letGo(e); setSt(a, ST.hurt); S[a + SN] = 10; S[e + E.gg] = 50; S[e + VX] = S[e + FC] * -v10(20); } } break;
		case ST.hurt: S[e + CM] = 0; if (S[e + F] >= S[e + SN]) { S[e + E.xt] = 0; free(e); } break;
		case ST.dizzy: if (S[e + F] >= S[e + SN]) { S[e + IV] = 20; free(e); } break;
		case ST.air: if (S[e + E.fl] & FLG.friend) { if (S[e + F] > 6 && edge & HANDS) { S[e + E.fl] &= ~FLG.friend; go(e, i, f.mv.AH); } } else if (S[e + F] > 26 && edge & B.jump && S[e + HP] > 0 && S[e + Y] > px(16) && !versus()) { setSt(e, ST.jump); S[e + VY] = v10(20); S[e + IV] = 14; S[e + E.fl] = 0; S[e + E.xt] = 0; ev('tech', S[e + X], S[e + Y], S[e + Z]); } break;
		case ST.down: S[e + E.jg] = 0; if (S[e + HP] <= 0) { if (S[e + F] > 20) knockout(e, i); break; } if (S[e + F] > 10 && S[e + BT] > 0 && S[e + BB] & HANDS && !S[e + E.mo]) { startMove(e, f.mv.WK); S[e + BT] = 0; break; } if (S[e + F] > 12 && edge & B.dodge) { dodge(e, i, f); break; } if (S[e + F] > 32) { setSt(e, ST.getup); S[e + IV] = 40; } break;
		case ST.getup: if (S[e + F] > 14) { free(e); S[e + IV] = 34; } break;
		case ST.ko: down(e, i, inp, edge); break;
		case ST.revive: { const o = eb(S[e + E.tg]); if (!(inp & B.grab) || S[o + SS] !== ST.ko) { S[o + E.rv] = max(0, S[o + E.rv] - 20); setSt(e, ST.idle); break; } S[o + E.rv] += pas(i, 'nur') ? 3 : 1; if (S[o + E.rv] >= 80) { raise(o, pas(i, 'nur') ? 70 : 40); stat(i, STAT.revives); S[p + P.styl] += 80; trig(i, 'revive', e, -1); setSt(e, ST.idle); } break; }
		case ST.search: if (S[e + F] > 40) setSt(e, ST.idle); break;
		case ST.spawn: if (S[e + F] > 40) setSt(e, ST.idle); break;
		case ST.win: case ST.out: S[e + VX] = 0; break;
	}
	const s2 = S[e + SS];
	if (S[e] && s2 !== ST.out) { move(e); if (S[e + SS] === ST.air && S[e + E.fl] & FLG.missile) missile(e); }
}
// Ribbit doesn't walk: every step is a little jump.
function hop(e, f, h, v, tx, tz, run, soft) {
	if (S[e + Y] > 0) { S[e + VX] += div((tx - S[e + VX]) * 12, 100); return; } if (!h && !v) { S[e + VX] = S[e + VX] >> 1; S[e + VZ] = 0; return; }
	if (S[e + E.ld] > 0) { S[e + E.ld]--; S[e + VX] = S[e + VX] >> 1; S[e + VZ] = S[e + VZ] >> 1; return; } S[e + E.ld] = 2; S[e + Y] = 1; S[e + VY] = v10(soft < 100 ? 10 : run ? f.hop + 8 : f.hop); S[e + VX] = div(tx * 125, 100); S[e + VZ] = div(tz * 125, 100); if (run) ev('jump', S[e + X], 0, S[e + Z], slot(e)); else ev('hop', S[e + X], 0, S[e + Z], slot(e));
}
// Heads and walls are floors too.
function bounceOff(e, i, f, inp, edge) {
	if (S[e + VY] < -v10(8) && S[e + Y] > px(16)) for (let n = 0; n < NE; n++) { const v = eb(n); if ((S[v] !== T.enemy && S[v] !== T.fighter) || foeOf(e, v) !== 1 || S[v + HP] <= 0 || S[v + SS] === ST.down || S[v + IV] > 0 || abs(S[v + X] - S[e + X]) > px(24) || abs(S[v + Z] - S[e + Z]) > px(20)) continue; const top = S[v + Y] + px(S[v + E.hh]); if (S[e + Y] > top + px(4) || S[e + Y] < top - px(30)) continue;
		if (!hurt(e, v, 5, S[v + Y] > px(3) ? 'L' : 'H', 6, 10, S[e + FC], 2, '', null, i)) continue; spring(e, f); S[e + VX] = clamp(S[v + X] - S[e + X], -v10(10), v10(10)) + S[e + FC] * v10(6); rule(e, RULE.bounce); return 1; }
	const lo = S[G.cam] + px(17), hi = S[G.cam] + px(VIEW - 17), wall = S[e + X] <= lo ? 1 : S[e + X] >= hi ? -1 : 0; if (wall && edge & B.jump && S[e + Y] > px(8)) { S[e + BT] = 0; spring(e, f); S[e + VX] = wall * v10(46); S[e + FC] = wall; rule(e, RULE.bounce); ev('jump', S[e + X], S[e + Y], S[e + Z], slot(e)); return 1; }
	return 0;
}
const spring = (e, f) => { S[e + VY] = v10(f.bouncy); S[e + F] = 14; S[e + CM] = S[e + E.aa] = S[e + E.sa] = S[e + E.fh] = 0; };
const free = (e) => { S[e + E.us] = 0; S[e + E.sc] = 0; S[e + E.sct] = 0; S[e + E.sb] = 0; S[e + E.jg] = 0; if (S[e + Y] > 0) setSt(e, ST.jump); else setSt(e, ST.idle); };
export function timers(e) {
	for (const k of [IV, BF, E.wt, E.sh, SL, E.gg, E.pu, E.slp, E.gl]) if (S[e + k] > 0) S[e + k]--;
	if (S[e + E.sc] > 0) S[e + E.sct]++;
	if (S[e + E.br] > 0) { S[e + E.br]--; if (S[e + E.br] % 30 === 0 && S[e + HP] > 1) { S[e + HP] = max(1, S[e + HP] - (isP(e) ? 1 : 3)); ev('burn', S[e + X], S[e + Y] + px(30), S[e + Z], slot(e)); } }
}

function atk(e, i, inp, h, v) {
	const mv = MOVES[S[e + MV]], fr = S[e + F], f = FIGHTERS[S[pb(i) + P.ch]], glide = S[e + Y] <= 0 && S[e + E.gl] > 0 && f.slick;
	if (S[e + E.mo] && abs(S[e + E.mf]) === 2 && mv.rank < 4 && fr <= TUNE.early + 2 && !S[e + HC] && !S[e + GR]) { if (act(e, i, 3, mv)) return; }
	const fast = f.momentum ? 100 + (S[e + E.sg] >> 1) : glide ? 150 : 100;
	const stay = f.momentum && S[e + HC] === 1 && !mv.cross && !mv.rh && S[e + Y] <= 0; // somebody is in front: stays right behind them, the speed is kept for the damage
	if (stay && abs(S[e + VX]) > v10(26)) S[e + VX] = div(S[e + VX] * 80, 100);
	if (mv.v && !stay) { for (let n = 0; n < mv.v.length; n++) { const q = mv.v[n], nx = mv.v[n + 1]; if (fr === q[0] || (nx && fr > q[0] && fr < nx[0] && S[e + Y] <= 0)) { const vx = div(v10(q[1]) * fast, 100); S[e + VX] = f.momentum && q[1] > 0 ? S[e + FC] * max(vx, S[e + FC] * S[e + VX]) : S[e + FC] * vx; if (fr === q[0] && q[2]) { S[e + VY] = v10(q[2]); S[e + Y] = max(S[e + Y], 1); } } } }
	if (f.momentum) { S[e + E.gl] = 2; if (S[e + Y] <= 0 && fr & 1) S[e + VX] = div(S[e + VX] * 98, 100); } // rolling on under the attack
	if (fr === mv.i0 && mv.i) S[e + IV] = max(S[e + IV], mv.i1 - mv.i0);
	if (mv.float || mv.an === 'polespin' || mv.an === 'whirl') { S[e + VX] += h * 30; S[e + VZ] = v * v10(10); }
	if (S[e + GR]) { // throws, shoves and swings while holding
		const o = eb(S[e + GR] - 1);
		if (mv.slot === 'PM') { if (fr === mv.su) { S[e + E.dt] = max(30, S[e + E.dt] - 14); hurt(e, o, mv.d, 'N', 0, 0, S[e + FC], 2, mv.fx, mv, i); if (mv.heal) heal(e, 4); trig(i, 'pummel', e, o); if (S[o + HP] <= 0) { letGo(e); return; } } if (fr >= mv.len) { S[e + SS] = ST.hold; S[e + F] = 10; S[e + MV] = 0; } return; }
		if (mv.club) { // whoever is being held is the weapon
			if (fr > mv.su && fr <= mv.su + mv.ac && (fr - mv.su - 1) % (mv.rh || 99) === 0) { if (fr === mv.su + 1) rule(e, RULE.club); S[e + E.dt] = max(8, S[e + E.dt] - 26); hurt(e, o, mv.d >> 1, 'N', 0, 0, S[e + FC], 1, '', mv, i); if (!S[e + GR]) { setSt(e, ST.idle); return; } }
			attack(e); if (S[e + MV] !== mv.id) return; if (mv.thr && fr === mv.su + mv.ac) { release(e, mv); return; } if (S[o + HP] <= 0) { release(e, MOVES[f.mv.TF]); return; }
			if (fr >= mv.len || (fr > mv.su + mv.ac + 2 && S[e + BT] > 0)) { S[e + SS] = ST.hold; S[e + F] = 5; S[e + MV] = 0; } return;
		}
		if (fr === mv.su) { release(e, mv); if (S[e + MV] !== mv.id) return; }
	}
	if (mv.item === 2 && fr === mv.su) throwItem(e, i);
	if (mv.item === 3 && fr === mv.su) { shoot(SK.staple, e, S[e + X] + S[e + FC] * px(24), S[e + Y] + px(42), S[e + Z], S[e + FC] * v10(100), 0); if (--S[e + E.iu] <= 0) dropItem(e, 1); }
	const was = S[e + HC]; attack(e); if (S[e + SS] !== ST.attack || S[e + MV] !== mv.id) return;
	if (S[e + HC] === 1 && !was && mv.air === 1 && mv.rank < 3) { S[e + VY] = max(S[e + VY], v10(f.lift)); S[e + VX] = S[e + FC] * v10(mv.kx + 4); } // a hit in the air keeps you up there
	if (mv.item === 1 && S[e + HC] && !was) { if (--S[e + E.iu] <= 0) { const k = S[e + IT] - 1; dropItem(e, 1); if (PROPS[k].on === 'boom' || PROPS[k].on === 'water') wave(e, S[e + X] + S[e + FC] * px(40), S[e + Z], 50, 12, PROPS[k].on === 'water' ? 'wet' : ''); } }
	if (mv.land && S[e + Y] > 0 && fr >= mv.su + mv.ac) S[e + F] = mv.su + mv.ac - 1;
	const end = mv.su + mv.ac;
	if (S[e + HC] === 1 && fr > mv.su && mv.rank < 5) { if (act(e, i, 1, mv)) return; } else if (fr > end + 1 && S[e + BB] === B.dodge && mv.rank < 4) { if (act(e, i, 0, mv)) return; } else if (fr > end + (mv.rc >> 2) && mv.rank === 1 && !mv.air) { if (act(e, i, 2, mv)) return; }
	if (fr >= mv.len) {
		if (mv.cross && near(e, true) < 0 && near(e, false) >= 0) S[e + FC] *= -1;
		if (S[e + Y] > 0) { S[e + SS] = ST.jump; S[e + F] = 20; S[e + MV] = 0; if (mv.fall && !S[e + HC]) S[e + E.fh] = 1; } else setSt(e, ST.idle); if (!S[e + E.fh]) act(e, i, 0, null); }
	else if (fr > mv.len - 5 && S[e + Y] <= 0 && mv.rank < 4) act(e, i, 0, null);
}
function hold(e, i, f, inp, h, v) {
	const g = S[e + GR]; if (!g || S[eb(g - 1)] === T.none || (S[eb(g - 1) + GB] !== slot(e) + 1 && S[eb(g - 1) + E.dbl] !== slot(e) + 1)) { S[e + GR] = 0; setSt(e, ST.idle); return; }
	const main = S[eb(g - 1) + GB] === slot(e) + 1, sp = v10(f.walk); if (--S[e + DT] <= 0) { letGo(e); setSt(e, ST.idle); return; }
	S[e + VX] = div(h * sp * (f.carry ? 85 : 45), 100); S[e + VZ] = div(v * v10(12) * (f.carry ? 90 : 60), 100); if (!main) { const o = eb(g - 1); S[e + X] += clamp(S[o + X] + (S[e + X] < S[o + X] ? -px(24) : px(24)) - S[e + X], -px(2), px(2)); S[e + Z] += clamp(S[o + Z] - S[e + Z], -px(1), px(1)); }
	if (S[e + F] < 5 || S[e + BT] <= 0) return; const b = S[e + BB], back = S[e + FC] > 0 ? inp & B.L : inp & B.R, M = f.mv; let id = 0;
	if (b === B.dodge || b === B.super || S[e + E.mo]) { letGo(e); setSt(e, ST.idle); return; } // let go; a special comes right after
	if (b === B.weak && main) id = M.PM; else if (b === B.medium && main && f.clubs && M.CL) id = M.CL; else if (b === B.jump || (v && !h)) id = M.TS; else id = back ? M.TB : M.TF;
	if (!id) return; S[e + BT] = 0; if (!main) { const o = eb(g - 1), a = eb(S[o + GB] - 1); if (S[a + GR] === g && S[a + SS] === ST.hold) { startMove(a, FIGHTERS[S[pb(pi(a)) + P.ch]].mv.TF); S[a + FC] = S[e + FC]; } return; }
	startMove(e, id);
}

// ---- falling over for real
function knockout(e, i) {
	const p = pb(i);
	if (pas(i, 'wind') && !(S[p + P.out] & 2) && !versus()) { S[p + P.out] |= 2; S[e + HP] = S[e + MHP] >> 2; setSt(e, ST.getup); S[e + IV] = 80; ev('wind', S[e + X], px(40), S[e + Z], i); return; }
	setSt(e, ST.ko); S[e + E.rv] = 0; S[e + DT] = versus() ? 0 : 1200; stat(i, STAT.deaths); dropEnv(e); dropItem(e, 0); ev('pko', S[e + X], px(30), S[e + Z], i);
}
function down(e, i, inp, edge) {
	S[e + VX] = 0; if (versus()) { if (S[e + F] > 60) setSt(e, ST.out); return; }
	S[e + DT]--; let up = 0; for (let j = 0; j < NP; j++) if (j !== i && S[pb(j)] && S[eb(j) + HP] > 0) up++;
	if (S[e + E.rv] > 0 && S[G.tick] % 8 === 0) S[e + E.rv]--;
	// Alone, or nobody came: use up a sick day.
	if ((edge & (B.weak | B.medium | B.jump | B.start) && S[e + F] > 50) || S[e + DT] <= 0 || (!up && S[e + F] > 240)) {
		if (S[G.lives] > 0) { S[G.lives]--; raise(e, 100); S[e + Y] = px(180); setSt(e, ST.jump); S[e + F] = 20; S[e + E.xt] = 1; S[e + IV] = 150; ev('sickday', S[e + X], px(100), S[e + Z], i); } else if (S[e + DT] <= 0) { S[pb(i) + P.dead] = 1; setSt(e, ST.out); }
	}
}
export function raise(e, pct) { S[e + HP] = max(1, div(S[e + MHP] * pct, 100)); setSt(e, ST.getup); S[e + IV] = 90; S[e + E.rv] = 0; S[e + E.fl] = 0; S[e + E.xt] = 0; ev('revive', S[e + X], px(30), S[e + Z], slot(e)); }
// Going through a friend's pockets: some of their super, a snack, and the envelope if they had it.
export function searchPockets(e, i) {
	const p = pb(i); if (!(S[p + P.inp] & B.heavy) || S[p + P.prv] & B.heavy || S[e + HP] <= 0 || S[e + SS] > ST.run || near(e, true) >= 0 || near(e, false) >= 0) return 0;
	for (let j = 0; j < NP; j++) { const o = eb(j); if (j === i || !S[pb(j)] || S[o + SS] !== ST.ko || S[pb(j) + P.stock] || dist(S[o + X] - S[e + X], S[o + Z] - S[e + Z]) > px(34)) continue;
		S[pb(j) + P.stock] = 1; setSt(e, ST.search); S[e + VX] = 0; const n = div(S[pb(j) + P.meter] * 6, 10); S[pb(j) + P.meter] -= n; S[p + P.meter] = min(FULL, S[p + P.meter] + n); stat(i, STAT.search); spawnPick(IK.donut, S[o + X], S[o + Z], 10, 50); spawnPick(IK.coin, S[o + X], S[o + Z], -14, 50); spawnPick(IK.coin, S[o + X], S[o + Z], 20, 50); ev('search', S[o + X], px(40), S[o + Z], i, j); return 1; }
	return 0;
}
