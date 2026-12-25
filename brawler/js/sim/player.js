// What a player's body does with a player's buttons.
import { S, G, P, E, T, ST, B, SC, MODE, NP, NE, pb, eb, slot, ev, div, abs, min, max, clamp, sign, dist, STAT } from './core.js';
import { FIGHTERS, MOVES, MISC, ALTS, DUOS, DUOKEYS, duoOf } from './moves.js';
import { ENEMIES, SHOTS, SK, PROPS, PK, IK } from './things.js';
import { px, v10, VIEW, DEPTH, FLG, versus, isP, pi, pas, trig, stat, setSt, startMove, clearMask, letGo, heal, meter, dropItem, dropEnv, foeOf, hurt, wave, release, attack, move, missile, shoot, spawnPick, breakProp } from './body.js';

const { x: X, y: Y, z: Z, vx: VX, vy: VY, vz: VZ, fc: FC, st: SS, f: F, mv: MV, hp: HP, mhp: MHP, hs: HS, sn: SN, iv: IV, it: IT, gr: GR, gb: GB, cm: CM, hc: HC, bb: BB, bt: BT, bf: BF, sl: SL, dt: DT } = E;
const BUF = 10;
const COOLSLOT = { SN: 0, SF: 1, SV: 2, SA: 2 };

export function setupBody(i, x, z) {
	const p = pb(i), e = eb(i), f = FIGHTERS[S[p + P.ch]];
	S.fill(0, e, e + 80); S[e] = T.fighter; S[e + E.k] = S[p + P.ch]; S[e + FC] = 1; S[e + X] = x; S[e + Z] = z; S[e + E.w] = f.w; S[e + E.hh] = f.id === 'dolores' ? 66 : 60;
	S[e + MHP] = maxHp(i); S[e + HP] = S[e + MHP]; S[e + E.tm] = versus() && S[G.mode] === MODE.versus ? (S[p + P.team] ? 1 + S[p + P.team] : 10 + i) : 0;
}
export const maxHp = (i) => div(FIGHTERS[S[pb(i) + P.ch]].hp * (100 + pas(i, 'hp')), 100);

const press = (p, b) => S[p + P.inp] & b && !(S[p + P.prv] & b);
const near = (e, front) => { let best = -1, bd = px(66); for (let i = 0; i < NE; i++) { const v = eb(i); if (v === e || (S[v] !== T.enemy && S[v] !== T.fighter) || S[v + HP] <= 0 || foeOf(e, v) !== 1 || S[v + SS] === ST.down) continue; const dx = (S[v + X] - S[e + X]) * S[e + FC]; if ((dx >= -px(6)) !== front) continue; const d = abs(dx) + abs(S[v + Z] - S[e + Z]) * 2; if (d < bd) { bd = d; best = v; } } return best; };

function go(e, i, id) {
	const f = FIGHTERS[S[pb(i) + P.ch]], mv = MOVES[id]; if (!id) return 0;
	const inp = S[pb(i) + P.inp];
	// Help the aim: turn to whoever is behind if nobody is in front, and drift to their depth.
	if (mv.slot === 'BK') S[e + FC] *= -1; else if (S[e + SS] !== ST.hold) { if (inp & B.L && !(inp & B.R)) S[e + FC] = -1; else if (inp & B.R && !(inp & B.L)) S[e + FC] = 1; else if (near(e, true) < 0 && near(e, false) >= 0) S[e + FC] *= -1; }
	const t = near(e, true); startMove(e, id); S[e + E.rn] = 0;
	if (t >= 0 && S[e + Y] <= 0) S[e + VZ] = clamp((S[t + Z] - S[e + Z]) >> 2, -px(2), px(2)); else if (S[e + Y] <= 0) S[e + VZ] = 0;
	if (S[e + Y] <= 0 && !mv.v) S[e + VX] = S[e + VX] >> 1;
	if (mv.cd) { let c = div(mv.cd * 100, 100 + pas(i, 'cdr')); if (S[G.mode] === MODE.daily && S[G.dmod] === 5) c >>= 1; if (S[G.mode] === MODE.train && S[G.t1]) c = 0; S[e + E.c1 + COOLSLOT[mv.slot]] = c; trig(i, 'specstart', e, -1); }
	if (mv.slot === 'SU') { S[pb(i) + P.meter] = S[G.mode] === MODE.train && S[G.t1] ? 1000 : 0; S[pb(i) + P.sup] = 40; stat(i, STAT.supers); ev('super', S[e + X], S[e + Y] + px(40), S[e + Z], i, id); duo(e, i); }
	return 1;
}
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

// Try to turn a buffered button into something. lvl 0: free, 1: cancelling a hit, 2: the end of a move
function act(e, i, lvl, cur) {
	const p = pb(i), b = S[e + BB]; if (!b || S[e + BT] <= 0) return 0;
	const f = FIGHTERS[S[p + P.ch]], M = f.mv, inp = S[p + P.inp], air = S[e + Y] > 0, back = S[e + FC] > 0 ? inp & B.L : inp & B.R, used = () => { S[e + BT] = 0; S[e + BB] = 0; return 1; };
	const isSp = cur && cur.slot && cur.slot[0] === 'S', isSu = cur && cur.slot === 'SU'; if (isSu) return 0;
	if (b === B.super) { if (S[p + P.meter] < 1000 || air) return 0; S[e + IV] = 20; go(e, i, M.SU); return used(); }
	if (b === B.special) {
		if (isSp && !(f.hotfix && lvl === 1)) return 0;
		const h = inp & (B.L | B.R), v = inp & (B.U | B.D); let s = air ? 'SA' : v && !h ? 'SV' : h ? 'SF' : 'SN';
		if (cur && cur.slot === s) return 0; if (S[e + E.c1 + COOLSLOT[s]] > 0) { if (S[e + BT] === BUF - 1) ev('nocd', S[e + X], S[e + Y] + px(60), S[e + Z], i); return 0; }
		go(e, i, s === 'SN' && S[p + P.alt] ? ALTS[S[p + P.alt]].mid : M[s]); return used();
	}
	if (isSp && lvl === 1) return 0;
	if (b === B.dodge) { if (air) return 0; dodge(e, i); return used(); }
	if (b === B.jump) { if (lvl === 1 && cur && cur.r !== 'U' && cur.slot !== 'SV') return 0; if (air) { if (S[e + E.aa] >= (f.djump ? 1 : 0) + pas(i, 'jmp')) return 0; S[e + E.aa]++; } jump(e, i, f); return used(); }
	if (S[e + IT] && !air && (b === B.light || b === B.heavy || b === B.grab)) { if (lvl === 1) return 0; const q = PROPS[S[e + IT] - 1]; go(e, i, b === B.light ? (q.shoot ? MISC.shoot : MISC.swing) : MISC.toss); return used(); }
	if (b === B.grab) { if (lvl === 1 || air) return 0; if (context(e, i)) return used(); go(e, i, M.GR); return used(); }
	if (air) {
		if (b === B.heavy) { if (cur && cur.slot === 'AH') return 0; go(e, i, M.AH); return used(); }
		if (lvl === 1 || !cur) { const n = S[e + CM] % 8, mx = f.airchain || 2; if (cur && cur.air === 1 && n >= mx) return 0; const id = n & 1 && M.AM ? M.AM : M.AL; if (n >= mx) return 0; go(e, i, id); S[e + CM] = n + 1; return used(); }
		return 0;
	}
	if (S[e + E.rn] && !cur) { go(e, i, b === B.light ? M.RL : M.RH); S[e + CM] = 0; return used(); }
	const n = cur && cur.slot[0] === 'L' ? +cur.slot[1] : 0;
	if (cur && back && lvl === 1 && (n || cur.slot[0] === 'H')) { go(e, i, M.BK); S[e + CM] = 0; return used(); }
	if (b === B.light) {
		if (cur && !n && lvl === 1 && cur.slot !== 'H1') return 0; if (cur && cur.slot === 'DA') return 0;
		const nx = n && M['L' + (n + 1)] ? n + 1 : n ? 0 : 1; if (!nx) { if (lvl === 1) return 0; } go(e, i, M['L' + (nx || 1)]); return used();
	}
	if (b === B.heavy) {
		if (lvl && n === 1) go(e, i, M.E1); else if (lvl && n === 2) go(e, i, M.E2); else if (lvl && n === 3 && M.E3) go(e, i, M.E3); else if (cur && cur.slot === 'H1') go(e, i, M.H2);
		else if (lvl === 1) return 0; else { if (near(e, true) < 0 && near(e, false) >= 0 && !(inp & 3)) go(e, i, M.BK); else go(e, i, M.H1); } return used();
	}
	return 0;
}
function jump(e, i, f) { setSt(e, ST.jump); S[e + VY] = v10(f.jump); S[e + Y] = max(S[e + Y], 1); S[e + CM] = 0; const inp = S[pb(i) + P.inp]; if (S[e + E.rn]) S[e + VX] = S[e + FC] * v10(f.run * 9 / 10 | 0); else { const h = (inp & B.R ? 1 : 0) - (inp & B.L ? 1 : 0); S[e + VX] = h * v10(f.walk + 6); } ev('jump', S[e + X], S[e + Y], S[e + Z], slot(e)); }
function dodge(e, i) {
	const inp = S[pb(i) + P.inp]; let h = (inp & B.R ? 1 : 0) - (inp & B.L ? 1 : 0), v = (inp & B.D ? 1 : 0) - (inp & B.U ? 1 : 0); if (!h && !v) h = -S[e + FC];
	setSt(e, ST.dodge); S[e + IV] = 15 + pas(i, 'ddg') * 2; S[e + VX] = h * v10(44); S[e + VZ] = v * v10(26); S[e + E.a1] = h ? h * S[e + FC] : 1; S[e + E.rn] = 0; stat(i, STAT.dodges); ev('dodge', S[e + X], 0, S[e + Z], slot(e)); trig(i, 'dodge', e, -1);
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
	// Remember presses for a moment, so early is as good as on time.
	const edge = inp & ~prv;
	if (edge & 0xff0) { stat(i, STAT.presses); for (const b of [B.super, B.special, B.grab, B.dodge, B.jump, B.heavy, B.light]) if (edge & b) { S[e + BB] = b; S[e + BT] = BUF; break; } } else if (S[e + BT] > 0) S[e + BT]--;
	if (inp & B.special && inp & B.heavy && edge & (B.special | B.heavy)) { S[e + BB] = B.super; S[e + BT] = BUF; }
	for (const [b, k] of [[B.L, P.tl], [B.R, P.tr]]) { if (S[p + k] > 0) S[p + k]--; if (edge & b) { if (S[p + k] > 0 && (st === ST.idle || st === ST.walk || st === ST.land)) S[e + E.rn] = b === B.R ? 1 : -1; S[p + k] = 15; } }
	if (S[p + P.combot] > 0 && --S[p + P.combot] === 0) { if (S[p + P.combo] >= 5) ev('comboend', 0, 0, 0, S[p + P.combo], i); S[p + P.combo] = 0; }
	if (S[p + P.sup] > 0) S[p + P.sup]--;
	if (S[e + HS] > 0) { S[e + HS]--; return; }
	for (let n = 0; n < 3; n++) if (S[e + E.c1 + n] > 0) S[e + E.c1 + n]--;
	timers(e); S[e + F]++;
	if (S[G.env] === i + 1) stat(i, STAT.env);
	if (S[e + E.gd] > 0 && S[G.tick] % 3 === 0 && st !== ST.block) S[e + E.gd]--;
	const h = (inp & B.R ? 1 : 0) - (inp & B.L ? 1 : 0), v = (inp & B.D ? 1 : 0) - (inp & B.U ? 1 : 0), slow = S[e + SL] > 0 ? 60 : 100, spd = div((100 + pas(i, 'spd') + (S[e + BF] > 0 ? 15 : 0)) * slow, 100);
	switch (st) {
		case ST.idle: case ST.walk: case ST.run: case ST.land: case ST.taunt: {
			if (act(e, i, 0, null)) break;
			if (st === ST.land && S[e + F] < 4) break;
			if (inp & B.block) { setSt(e, ST.block); S[e + VX] = 0; S[e + VZ] = 0; break; }
			if (S[e + E.rn] && (h !== S[e + E.rn])) { S[e + E.rn] = 0; if (abs(S[e + VX]) > 400) ev('skid', S[e + X], 0, S[e + Z], slot(e)); }
			if (h) S[e + FC] = h;
			const run = S[e + E.rn], hold = S[e + IT] && PROPS[S[e + IT] - 1].lift === 2 ? 80 : 100, tx = div(h * v10(run ? f.run : f.walk) * spd * hold, 10000), tz = div(v * v10(13) * spd, 100), ease = f.skate ? (h ? 12 : 5) : run ? 26 : 44;
			S[e + VX] += div((tx - S[e + VX]) * ease, 100); S[e + VZ] += div((tz - S[e + VZ]) * 50, 100); if (abs(S[e + VX]) < 20 && !h) S[e + VX] = 0;
			const ns = h || v ? (run ? ST.run : ST.walk) : ST.idle; if (ns !== st) { if (!(st === ST.taunt && ns === ST.idle && S[e + F] < 60)) { S[e + SS] = ns; S[e + F] = 0; } }
			if (press(p, B.start) && ns === ST.idle && S[G.scene] === SC.fight) { setSt(e, ST.taunt); ev('taunt', S[e + X], px(60), S[e + Z], i); meter(i, 20); }
			if (run && S[e + F] % 12 === 0) ev('step', S[e + X], 0, S[e + Z], slot(e));
			break; }
		case ST.jump: {
			const ctl = v10(f.walk + (S[e + E.rn] ? 14 : 4)); if (h) S[e + VX] = clamp(S[e + VX] + h * 48, -max(ctl, abs(S[e + VX])), max(ctl, abs(S[e + VX]))); S[e + VZ] = v * v10(11); if (h && S[e + F] < 3) S[e + FC] = h;
			if (!(inp & B.jump) && S[e + VY] > v10(26) && S[e + F] > 3 && S[e + F] < 14 && !S[e + E.xt]) S[e + VY] = v10(26);
			act(e, i, 0, null); break; }
		case ST.attack: atk(e, i, inp, h, v); break;
		case ST.block: if (S[p + P.hold]) { S[p + P.hold] = 0; } S[e + VZ] = 0; if (!(inp & B.block) && S[e + F] > 6) setSt(e, ST.idle); else if (S[e + F] > 5 && S[e + BB] === B.dodge) act(e, i, 0, null); else if (S[e + F] > 12 && S[e + BB] === B.grab) act(e, i, 0, null); break;
		case ST.dodge: { const len = 19 + pas(i, 'ddg'); if (S[e + F] > 10) S[e + VX] = div(S[e + VX] * 84, 100), S[e + VZ] = div(S[e + VZ] * 84, 100); if (S[e + F] > 8 && S[e + BT] > 0 && (S[e + BB] === B.light || S[e + BB] === B.heavy)) { S[e + BT] = 0; if (h) S[e + FC] = h; startMove(e, f.mv.DA); break; } if (S[e + F] >= len) { setSt(e, ST.idle); if (h) S[e + E.rn] = 0; } else if (S[e + F] > len - 5) act(e, i, 0, null); break; }
		case ST.hold: hold(e, i, f, inp, h, v); break;
		case ST.held: S[e + E.dt] = 0; if (edge & 0xff0) { if (++S[e + E.mash] >= (versus() ? 7 : 3)) { const a = eb(S[e + GB] - 1); letGo(e); setSt(a, ST.hurt); S[a + SN] = 10; S[e + E.gg] = 50; S[e + VX] = S[e + FC] * -v10(20); } } break;
		case ST.hurt: S[e + CM] = 0; if (S[e + F] >= S[e + SN]) { S[e + E.xt] = 0; free(e); } break;
		case ST.dizzy: if (S[e + F] >= S[e + SN]) { S[e + IV] = 20; free(e); } break;
		case ST.air: if (S[e + E.fl] & FLG.friend) { if (S[e + F] > 6 && edge & (B.light | B.heavy)) { S[e + E.fl] &= ~FLG.friend; go(e, i, f.mv.AH); } } else if (S[e + F] > 26 && edge & B.jump && S[e + HP] > 0 && S[e + Y] > px(16) && !versus()) { setSt(e, ST.jump); S[e + VY] = v10(20); S[e + IV] = 14; S[e + E.fl] = 0; S[e + E.xt] = 0; ev('tech', S[e + X], S[e + Y], S[e + Z]); } break;
		case ST.down: S[e + E.jg] = 0; if (S[e + HP] <= 0) { if (S[e + F] > 20) knockout(e, i); break; } if (S[e + F] > 10 && edge & (B.light | B.heavy)) { startMove(e, f.mv.WK); S[e + BT] = 0; break; } if (S[e + F] > 12 && edge & B.dodge) { dodge(e, i); break; } if (S[e + F] > 32) { setSt(e, ST.getup); S[e + IV] = 40; } break;
		case ST.getup: if (S[e + F] > 14) { free(e); S[e + IV] = 34; } break;
		case ST.ko: down(e, i, inp, edge); break;
		case ST.revive: { const o = eb(S[e + E.tg]); if (!(inp & B.grab) || S[o + SS] !== ST.ko) { S[o + E.rv] = max(0, S[o + E.rv] - 20); setSt(e, ST.idle); break; } S[o + E.rv] += pas(i, 'nur') ? 3 : 1; if (S[o + E.rv] >= 80) { raise(o, pas(i, 'nur') ? 70 : 40); stat(i, STAT.revives); S[p + P.styl] += 80; trig(i, 'revive', e, -1); setSt(e, ST.idle); } break; }
		case ST.search: if (S[e + F] > 40) setSt(e, ST.idle); break;
		case ST.spawn: if (S[e + F] > 40) setSt(e, ST.idle); break;
		case ST.win: case ST.out: S[e + VX] = 0; break;
	}
	const s2 = S[e + SS]; if (s2 !== ST.ko && s2 !== ST.out && edge & B.special && S[e + F] < 3 && 0) return;
	if (S[e] && s2 !== ST.out) { move(e); if (S[e + SS] === ST.air && S[e + E.fl] & FLG.missile) missile(e); }
}
const free = (e) => { S[e + E.sc] = 0; S[e + E.sct] = 0; S[e + E.jg] = 0; if (S[e + Y] > 0) setSt(e, ST.jump); else setSt(e, ST.idle); };
export function timers(e) {
	for (const k of [IV, BF, E.wt, E.sh, SL, E.gg]) if (S[e + k] > 0) S[e + k]--;
	if (S[e + E.sc] > 0) S[e + E.sct]++;
	if (S[e + E.br] > 0) { S[e + E.br]--; if (S[e + E.br] % 30 === 0 && S[e + HP] > 1) { S[e + HP] = max(1, S[e + HP] - (isP(e) ? 1 : 3)); ev('burn', S[e + X], S[e + Y] + px(30), S[e + Z], slot(e)); } }
}

function atk(e, i, inp, h, v) {
	const mv = MOVES[S[e + MV]], fr = S[e + F];
	if (mv.v) { for (let n = 0; n < mv.v.length; n++) { const q = mv.v[n], nx = mv.v[n + 1]; if (fr === q[0] || (nx && fr > q[0] && fr < nx[0] && S[e + Y] <= 0)) { S[e + VX] = S[e + FC] * v10(q[1]); if (fr === q[0] && q[2]) { S[e + VY] = v10(q[2]); S[e + Y] = max(S[e + Y], 1); } } } }
	if (fr === mv.i0 && mv.i) S[e + IV] = max(S[e + IV], mv.i1 - mv.i0);
	if (mv.float || mv.an === 'polespin' || mv.an === 'whirl') { S[e + VX] += h * 30; S[e + VZ] = v * v10(10); }
	if (S[e + GR]) { // throws and shoves while holding
		if (mv.slot === 'PM') { if (fr === mv.su) { const o = eb(S[e + GR] - 1); S[e + E.dt] = max(30, S[e + E.dt] - 14); hurt(e, o, mv.d, 'N', 0, 0, S[e + FC], 2, mv.fx, mv, i); if (mv.heal) heal(e, 4); trig(i, 'pummel', e, o); if (S[o + HP] <= 0) { letGo(e); return; } } if (fr >= mv.len) { S[e + SS] = ST.hold; S[e + F] = 10; S[e + MV] = 0; } return; }
		if (fr === mv.su) { release(e, mv); if (S[e + MV] !== mv.id) return; }
	}
	if (mv.item === 2 && fr === mv.su) throwItem(e, i);
	if (mv.item === 3 && fr === mv.su) { shoot(SK.staple, e, S[e + X] + S[e + FC] * px(24), S[e + Y] + px(42), S[e + Z], S[e + FC] * v10(100), 0); if (--S[e + E.iu] <= 0) dropItem(e, 1); }
	const was = S[e + HC]; attack(e); if (S[e + SS] !== ST.attack || S[e + MV] !== mv.id) return;
	if (mv.item === 1 && S[e + HC] && !was) { if (--S[e + E.iu] <= 0) { const k = S[e + IT] - 1; dropItem(e, 1); if (PROPS[k].on === 'boom' || PROPS[k].on === 'water') wave(e, S[e + X] + S[e + FC] * px(40), S[e + Z], 50, 12, PROPS[k].on === 'water' ? 'wet' : ''); } }
	if (mv.land && S[e + Y] > 0 && fr >= mv.su + mv.ac) S[e + F] = mv.su + mv.ac - 1;
	const end = mv.su + mv.ac;
	if (S[e + HC] === 1 && fr > mv.su && mv.slot !== 'SU') { if (act(e, i, 1, mv)) return; } else if (fr > end + 1 && S[e + BB] === B.dodge && mv.slot !== 'SU') { if (act(e, i, 1, mv)) return; } else if (fr > end + (mv.rc >> 2) && mv.slot && mv.slot[0] === 'L') { if (act(e, i, 2, mv)) return; }
	if (fr >= mv.len) { S[e + CM] = S[e + Y] > 0 ? S[e + CM] : 0; if (S[e + Y] > 0) { S[e + SS] = ST.jump; S[e + F] = 20; S[e + MV] = 0; } else setSt(e, ST.idle); act(e, i, 0, null); }
	else if (fr > mv.len - 5 && S[e + Y] <= 0 && mv.slot !== 'SU') act(e, i, 0, null);
}
function hold(e, i, f, inp, h, v) {
	const g = S[e + GR]; if (!g || S[eb(g - 1)] === T.none || (S[eb(g - 1) + GB] !== slot(e) + 1 && S[eb(g - 1) + E.dbl] !== slot(e) + 1)) { S[e + GR] = 0; setSt(e, ST.idle); return; }
	const main = S[eb(g - 1) + GB] === slot(e) + 1, sp = v10(f.walk); if (--S[e + DT] <= 0) { letGo(e); setSt(e, ST.idle); return; }
	S[e + VX] = div(h * sp * (f.carry ? 85 : 45), 100); S[e + VZ] = div(v * v10(12) * (f.carry ? 90 : 60), 100); if (!main) { const o = eb(g - 1); S[e + X] += clamp(S[o + X] + (S[e + X] < S[o + X] ? -px(24) : px(24)) - S[e + X], -px(2), px(2)); S[e + Z] += clamp(S[o + Z] - S[e + Z], -px(1), px(1)); }
	if (S[e + F] < 5 || S[e + BT] <= 0) return; const b = S[e + BB], back = S[e + FC] > 0 ? inp & B.L : inp & B.R; let id = 0;
	if (b === B.light && main) id = f.mv.PM; else if (b === B.jump || ((b === B.heavy || b === B.grab) && v && !h)) id = f.mv.TS; else if (b === B.heavy || b === B.grab) id = back ? f.mv.TB : f.mv.TF; else if (b === B.dodge) { letGo(e); setSt(e, ST.idle); return; } else if (b === B.super && S[pb(i) + P.meter] >= 1000) { letGo(e); setSt(e, ST.idle); return; }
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
	if ((edge & (B.light | B.heavy | B.jump | B.start) && S[e + F] > 50) || S[e + DT] <= 0 || (!up && S[e + F] > 240)) {
		if (S[G.lives] > 0) { S[G.lives]--; raise(e, 100); S[e + Y] = px(180); setSt(e, ST.jump); S[e + F] = 20; S[e + E.xt] = 1; S[e + IV] = 150; ev('sickday', S[e + X], px(100), S[e + Z], i); } else if (S[e + DT] <= 0) { S[pb(i) + P.dead] = 1; setSt(e, ST.out); }
	}
}
export function raise(e, pct) { S[e + HP] = max(1, div(S[e + MHP] * pct, 100)); setSt(e, ST.getup); S[e + IV] = 90; S[e + E.rv] = 0; S[e + E.fl] = 0; S[e + E.xt] = 0; ev('revive', S[e + X], px(30), S[e + Z], slot(e)); }
// Going through a friend's pockets: some of their super, a snack, and the envelope if they had it.
export function searchPockets(e, i) {
	const p = pb(i); if (!(S[p + P.inp] & B.special) || S[p + P.prv] & B.special || S[e + HP] <= 0 || S[e + SS] > ST.run) return 0;
	for (let j = 0; j < NP; j++) { const o = eb(j); if (j === i || !S[pb(j)] || S[o + SS] !== ST.ko || S[pb(j) + P.stock] || dist(S[o + X] - S[e + X], S[o + Z] - S[e + Z]) > px(34)) continue;
		S[pb(j) + P.stock] = 1; setSt(e, ST.search); S[e + VX] = 0; const n = div(S[pb(j) + P.meter] * 6, 10); S[pb(j) + P.meter] -= n; S[p + P.meter] = min(1000, S[p + P.meter] + n); stat(i, STAT.search); spawnPick(IK.donut, S[o + X], S[o + Z], 10, 50); spawnPick(IK.coin, S[o + X], S[o + Z], -14, 50); spawnPick(IK.coin, S[o + X], S[o + Z], 20, 50); ev('search', S[o + X], px(40), S[o + Z], i, j); return 1; }
	return 0;
}
