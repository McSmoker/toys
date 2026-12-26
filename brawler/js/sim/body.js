// Bodies: spawning, moving, hitting, breaking. Shared by players, enemies, furniture and shots.
import { S, G, P, E, T, ST, SC, SEG, FULL, MODE, NP, NE, PS, ES, E0, P0, PERK0, STAT0, STAT, pb, eb, slot, ev, rnd, rr, chance, div, abs, min, max, clamp, sign, dist, isin, icos } from './core.js';
import { FIGHTERS, MOVES } from './moves.js';
import { ENEMIES, EK, ELITES, SHOTS, SK, PROPS, PK, PICKS, IK, PERKS, PAS, TRIG } from './things.js';
import { DIFFS } from './floors.js';

const { t: TY, k: K, st: SS, f: F, mv: MV, x: X, y: Y, z: Z, vx: VX, vy: VY, vz: VZ, fc: FC, hp: HP, mhp: MHP, hs: HS, sn: SN, tm: TM, ow: OW, h0: H0, gr: GR, gb: GB, iv: IV, jg: JG, bn: BN, lb: LB, cd: CD, el: EL, it: IT, iu: IU, bf: BF, wt: WT, sh: SH, br: BR, sl: SL, cm: CM, hc: HC, gd: GD, sc: SCL, sct: SCT, fl: FL, w: W, hh: HH, wb: WB, tk: TK, life: LIFE, gg: GG } = E;
export const px = (n) => n * 256;
export const v10 = (n) => div(n * 256, 10);
export const GRAV = 78;
export const GAIN = 6; // power for each point of damage dealt
export const VIEW = 640, DEPTH = 108;
export const FLG = { missile: 1, friend: 2, spike: 4, entering: 8, twin: 16, broken: 32, rewarded: 64, double: 128, noloot: 256, safe: 512 };
export const versus = () => S[G.mode] === MODE.versus || S[G.t4] === 1; // t4: friends are fighting over the envelope
export const isP = (e) => e >= E0 && e < E0 + NP * ES;
export const pi = (e) => slot(e); // player number of a player body

// ---- perks
export const perk = (i, id) => S[pb(i) + PERK0 + id];
export function pas(i, key) { let n = 0; const l = PAS[key]; if (l && i >= 0 && i < NP) for (let j = 0; j < l.length; j++) { const c = S[P0 + i * PS + PERK0 + l[j][0]]; if (c) n += c * l[j][1]; } return n; }
export function trig(i, when, e, vic) {
	const l = TRIG[when]; if (!l || i < 0 || i >= NP) return;
	for (const id of l) {
		const c = S[pb(i) + PERK0 + id]; if (!c) continue;
		const q = PERKS[id]; if (q.pct && !chance(min(100, q.pct * c))) continue;
		const at = vic >= 0 ? vic : e, a = S[at + X], b = S[at + Y], z = S[at + Z];
		switch (q.do) {
			case 'wave': wave(e, a, z, q.r + (c - 1) * 12, q.v * c, ''); break;
			case 'wavefx': wave(e, a, z, q.r, q.v * c, q.fx); break;
			case 'shock': case 'burn': case 'wet': case 'cold': if (vic >= 0) status(vic, q.do, i); break;
			case 'heal': heal(eb(i), q.v * c); break;
			case 'coin': spawnPick(IK.coin, a, z, rr(-20, 20), 50); spawnPick(IK.coin, a, z, rr(-20, 20), 50); break;
			case 'power': meter(i, q.v * c); break;
			case 'buff': S[eb(i) + BF] = max(S[eb(i) + BF], q.v * c); break;
			case 'puddle': puddle(S[e + X], S[e + Z], 'water', 0); break;
			case 'shot': for (let n = 0; n < q.cnt * c; n++) { const s = SHOTS[SK[q.shot]]; shoot(SK[q.shot], e, a, max(b, px(20)), z, s.stay || s.zap ? 0 : (n & 1 ? -1 : 1) * v10(rr(30, 60)), v10(s.g ? 30 : 0), v10(rr(-12, 12))); } break;
		}
	}
}
// Somebody's own rule just did something. For the word on the screen, and for the tests.
export const rule = (e, id) => ev('rule', S[e + X], S[e + Y] + px(64), S[e + Z], pi(e), id);
export const RULE = { hotfix: 0, air: 1, bounce: 2, club: 3, setoff: 4, appeal: 5, slip: 6, speed: 7, tank: 8 };
export const stat = (i, s, n = 1) => { if (i >= 0 && i < NP) S[P0 + i * PS + STAT0 + s] += n; };

// ---- making things
export function fresh(type) {
	for (let n = NP; n < NE; n++) { const e = eb(n); if (S[e] === T.none) { S.fill(0, e, e + ES); S[e] = type; S[e + FC] = 1; return e; } }
	// Full house: the oldest coin or puddle gives up its place.
	for (let n = NP; n < NE; n++) { const e = eb(n); if ((S[e] === T.pick && S[e + K] < 2) || (S[e] === T.hazard && S[e + LIFE] > 0) || (S[e] === T.shot && type !== T.pick)) { S.fill(0, e, e + ES); S[e] = type; S[e + FC] = 1; return e; } }
	return -1;
}
export function spawnFoe(k, x, z, y = 0, elite = 0) {
	const q = ENEMIES[k], e = fresh(T.enemy); if (e < 0) return -1;
	const el = ELITES[elite], D = DIFFS[S[G.diff]];
	let hp = div(q.hp * (el ? el.hp * 100 : 100), 100);
	hp = div(hp * D.hp, 100);
	if (S[G.mode] === MODE.endless) hp = div(hp * (100 + min(300, S[G.endless] * 6)), 100);
	else if (!q.boss) hp = div(hp * (88 + S[G.floor] * 9), 100);
	if (q.boss) hp = div(hp * (52 + 34 * S[G.nstart]) * (S[G.mode] === MODE.rush ? 75 : 100), 10000);
	S[e + K] = k; S[e + HP] = S[e + MHP] = hp; S[e + X] = x; S[e + Y] = y; S[e + Z] = z; S[e + TM] = 1; S[e + EL] = elite; S[e + W] = q.w; S[e + HH] = q.hh; S[e + CD] = rr(40, 110); S[e + E.pal] = rnd(8); S[e + E.a3] = rnd(360);
	S[e + SS] = y > 0 && !q.fly ? ST.air : ST.idle; if (y > 0) S[e + FL] |= FLG.safe;
	if (q.boss) { S[e + CD] = 60; }
	return e;
}
export function spawnProp(k, x, z) {
	const q = PROPS[k], e = fresh(T.prop); if (e < 0) return -1;
	S[e + K] = k; S[e + HP] = S[e + MHP] = q.hp; S[e + X] = x; S[e + Z] = z; S[e + HH] = q.hh; S[e + IU] = q.uses; S[e + E.pal] = rnd(4); S[e + TM] = 9;
	return e;
}
export function spawnPick(k, x, z, vx = 0, vy = 40) {
	const e = fresh(T.pick); if (e < 0) return -1;
	S[e + K] = k; S[e + X] = x; S[e + Z] = clamp(z, px(4), px(DEPTH)); S[e + VX] = v10(vx); S[e + VY] = v10(vy); S[e + Y] = px(10); S[e + E.ld] = 24; return e;
}
export function spawnHaz(k, x, z = px(54), a = 0, b = 0) { const e = fresh(T.hazard); if (e < 0) return -1; S[e + K] = k; S[e + X] = x; S[e + Z] = z; S[e + E.a1] = a; S[e + E.a2] = b; return e; }
export const HAZ = { laser: 1, belt: 2, fork: 3, oil: 4, steam: 5, tile: 6, zap: 7, cars: 8, clock: 9, bombs: 10, water: 11, soup: 12, stamp: 13, fire: 14, blast: 15 };
export function puddle(x, z, kind, by) { const e = spawnHaz(kind === 'soup' ? HAZ.soup : HAZ.water, x, z, 30); if (e >= 0) { S[e + LIFE] = kind === 'soup' ? 420 : 540; S[e + OW] = by; } return e; }
export function shoot(k, by, x, y, z, vx, vy, vz = 0) {
	const q = SHOTS[k];
	if (q.gadget) { let n = 0, old = -1; for (let i = NP; i < NE; i++) { const o = eb(i); if (S[o] === T.shot && SHOTS[S[o + K]].gadget && S[o + OW] === slot(by) + 1) { n++; if (old < 0 || S[o + LIFE] < S[old + LIFE]) old = o; } } if (n >= 3) { ev('fizz', S[old + X], px(8), S[old + Z], S[old + K]); S[old] = T.none; } }
	const e = fresh(T.shot); if (e < 0) return -1;
	S[e + K] = k; S[e + X] = x; S[e + Y] = y; S[e + Z] = z; S[e + VX] = vx; S[e + VY] = vy; S[e + VZ] = vz; S[e + FC] = vx < 0 ? -1 : 1; S[e + LIFE] = q.life; S[e + TM] = S[by + TM]; S[e + OW] = slot(by) + 1; S[e + BN] = q.bounce || 0;
	ev('shoot', x, y, z, k, slot(e)); return e;
}
export function foes() { let n = 0; for (let i = NP; i < NE; i++) { const e = eb(i); if (S[e] === T.enemy && S[e + HP] > 0 && !ENEMIES[S[e + K]].dummy) n++; } return n; }
export const nplay = () => { let n = 0; for (let i = 0; i < NP; i++) if (S[pb(i)]) n++; return n; };

// ---- states
export function setSt(e, st) { S[e + SS] = st; S[e + F] = 0; if (st !== ST.attack) S[e + MV] = 0; }
export function clearMask(e) { S[e + H0] = 0; S[e + H0 + 1] = 0; S[e + H0 + 2] = 0; }
const seen = (e, v) => { const n = slot(v); return (S[e + H0 + ((n / 30) | 0)] >> n % 30) & 1; };
const mark = (e, v) => { const n = slot(v); S[e + H0 + ((n / 30) | 0)] |= 1 << n % 30; };
export function startMove(e, id) {
	S[e + SS] = ST.attack; S[e + F] = 0; S[e + MV] = id; S[e + HC] = 0; clearMask(e);
	const mv = MOVES[id];
	if (mv.foe) ev('tell', S[e + X], S[e + Y] + px(S[e + HH]), S[e + Z], slot(e), id); else ev('swing', S[e + X], S[e + Y], S[e + Z], id, slot(e));
}
export function letGo(e) {
	const g = S[e + GR]; if (g) { const v = eb(g - 1); if (S[v + GB] === slot(e) + 1) { S[v + GB] = 0; if (S[v + SS] === ST.held) setSt(v, S[v + HP] > 0 ? ST.idle : ST.ko); S[v + GG] = 40; S[v + E.dbl] = 0; } S[e + GR] = 0; }
	const b = S[e + GB]; if (b) { const a = eb(b - 1); if (S[a + GR] === slot(e) + 1) { S[a + GR] = 0; if (S[a + SS] === ST.hold || S[a + SS] === ST.attack) setSt(a, ST.idle); } S[e + GB] = 0; }
}
export function heal(e, n) { if (S[e + HP] <= 0) return; const v = min(n, S[e + MHP] - S[e + HP]); if (v > 0) { S[e + HP] += v; ev('heal', S[e + X], S[e + Y] + px(60), S[e + Z], v, slot(e)); } }
export function meter(i, n) { if (i < 0 || i >= NP) return; const p = pb(i); n = div(n * (100 + pas(i, 'mtr')), 100); if (S[G.mode] === MODE.daily && S[G.dmod] === 5) n = (n + 1) >> 1; S[p + P.meter] = min(FULL, S[p + P.meter] + n); }
export function dropItem(e, broken) {
	const k = S[e + IT]; if (!k) return; S[e + IT] = 0;
	if (broken) return ev('break', S[e + X], S[e + Y] + px(40), S[e + Z], k - 1, 0);
	const q = spawnProp(k - 1, S[e + X], S[e + Z]); if (q >= 0) { S[q + IU] = S[e + IU]; S[q + Y] = px(30); S[q + VX] = -S[e + FC] * 200; S[q + VY] = 500; S[q + HP] = 6; }
}
export function dropEnv(e) {
	if (S[G.env] !== slot(e) + 1) return; S[G.env] = 0;
	const q = spawnPick(IK.envelope, S[e + X], S[e + Z], -S[e + FC] * rr(16, 34), 62); if (q >= 0) S[q + E.ld] = 34; ev('envdrop', S[e + X], S[e + Y], S[e + Z], slot(e));
}

// ---- statuses, which work on each other
export function status(v, fx, o) {
	if (!fx || (S[v] !== T.enemy && S[v] !== T.fighter) || S[v + HP] <= 0) return;
	const near = (r, n, f) => { for (let i = 0; i < NE && n > 0; i++) { const e = eb(i); if (e !== v && S[e] === S[v] && S[e + TM] === S[v + TM] && S[e + HP] > 0 && dist(S[e + X] - S[v + X], S[e + Z] - S[v + Z]) < px(r)) { f(e); n--; } } };
	const tick = (e, d, c) => { S[e + HP] = max(isP(e) ? 1 : 0, S[e + HP] - d); ev('zap', S[e + X], S[e + Y] + px(30), S[e + Z], c, slot(e)); if (S[e + HP] <= 0) die(e, o); };
	if (fx === 'wet') { S[v + BR] = 0; S[v + WT] = 300; } else if (fx === 'shock') {
		S[v + SH] = 26; ev('shock', S[v + X], S[v + Y] + px(30), S[v + Z], slot(v));
		if (S[v + WT] > 0) { const c = pas(o, 'chn'); S[v + WT] = 0; near(110, 2 + c, (e) => { ev('arc', S[v + X], S[v + Y] + px(30), S[v + Z], slot(e), slot(v)); S[e + SH] = 26; tick(e, 7 + c * 4, 1); }); }
	} else if (fx === 'burn') {
		if (S[v + WT] > 0) { S[v + WT] = 0; ev('steam', S[v + X], S[v + Y] + px(20), S[v + Z]); near(64, 4, (e) => tick(e, 8, 2)); } else if (S[v + BR] <= 0) S[v + BR] = 150; else S[v + BR] = max(S[v + BR], 120);
		S[v + SL] = 0;
	} else if (fx === 'cold') { S[v + SL] = 200; S[v + BR] = 0; }
}

// A ring of force. Hits everybody on the ground near it once.
export function wave(e, x, z, r, d, fx) {
	ev('wave', x, 0, z, r, d);
	const own = isP(e) ? pi(e) : S[e + OW] - 1;
	for (let i = 0; i < NE; i++) {
		const v = eb(i); if (v === e || S[v] === T.none || S[v] === T.pick || S[v] === T.hazard || S[v] === T.shot) continue;
		if (S[v + GB] === slot(e) + 1 || S[v + Y] > px(26) || dist(S[v + X] - x, S[v + Z] - z) > px(r)) continue;
		if (!foeOf(e, v) && S[v] !== T.prop) continue;
		hurt(e, v, d, 'K', 20, 36, S[v + X] >= x ? 1 : -1, 3, fx, null, own, 1);
	}
}
// Who may hit whom. Players hitting players depends on the friendly fire setting.
export function foeOf(a, b) {
	if (a === b) return 0;
	if (S[b] === T.prop) return S[a + TM] !== 1 || S[a + FL] & FLG.missile ? 1 : ENEMIES[S[a + K]]?.boss ? 1 : 0;
	if (S[a + TM] !== S[b + TM]) return 1;
	if (S[a + TM] === 0) return S[G.ff] ? 2 : 0;
	return 0;
}

// The one place where anything gets hurt. Returns 0 missed, 1 hit, 2 blocked, 3 parried.
export function hurt(a, v, d, re, kx, ky, dir, hs, fx, mv, o, soft = 0) {
	const vt = S[v], vs = S[v + SS];
	if (vt === T.prop) return hitProp(a, v, d, dir, o);
	if (S[v + IV] > 0 || S[v + HP] <= 0 || vs === ST.ko || vs === ST.out || vs === ST.down || vs === ST.spawn || vs === ST.getup || vs === ST.win) return 0;
	const vp = isP(v), q = vp ? null : ENEMIES[S[v + K]], friend = vp && a >= 0 && isP(a) && S[a + TM] === S[v + TM], vers = vp && a >= 0 && o >= 0 && !friend && S[eb(o) + TM] !== S[v + TM];
	const heavy = re !== 'L' && re !== 'N' && re !== 'D', p = vp ? pb(pi(v)) : 0;
	// Blocking and parrying
	if (vp && !friend) {
		const cm = S[v + MV] ? MOVES[S[v + MV]] : null, brace = vs === ST.attack && cm && S[v + F] >= cm.c0 && S[v + F] <= cm.c1;
		if (brace || (vs === ST.block && dir !== S[v + FC])) {
			if (brace || S[v + F] <= 8 + pas(pi(v), 'par')) {
				ev('parry', S[v + X] + S[v + FC] * px(20), S[v + Y] + px(42), S[v + Z], slot(v)); S[v + HS] = 8; S[v + IV] = 16; meter(pi(v), 320); appeal(v, p); stat(pi(v), STAT.parry); S[p + P.styl] += 60; S[p + P.hold] = 1;
				if (a >= 0 && !soft && S[a] !== T.shot) { S[a + HS] = 12; if (S[a + GR]) letGo(a); if (S[a] === T.enemy && ENEMIES[S[a + K]].boss) poise(a, 34, pi(v)); else { setSt(a, ST.dizzy); S[a + SN] = vers ? 34 : 80; S[a + VX] = 0; } S[v + FC] = S[a + X] >= S[v + X] ? 1 : -1; }
				if (brace && FIGHTERS[S[p + P.ch]].mv['C' + cm.str]) { if (a >= 0) S[v + FC] = S[a + X] >= S[v + X] ? 1 : -1; startMove(v, FIGHTERS[S[p + P.ch]].mv['C' + cm.str]); }
				trig(pi(v), 'parry', v, -1); return 3;
			}
			const c = div(d * 20, 100); S[v + HP] = max(1, S[v + HP] - c); S[v + GD] += d * (heavy ? 3 : 2); S[v + HS] = 4; S[v + VX] = dir * v10(18); ev('block', S[v + X] + S[v + FC] * px(16), S[v + Y] + px(40), S[v + Z], slot(v)); stat(pi(v), STAT.blocks); meter(pi(v), 40); appeal(v, p);
			if (S[v + GD] > 100) { S[v + GD] = 0; setSt(v, ST.dizzy); S[v + SN] = 50; ev('crush', S[v + X], S[v + Y] + px(40), S[v + Z], slot(v)); }
			return 2;
		}
	}
	if (q && q.shield && !soft && dir !== S[v + FC] && (vs === ST.idle || vs === ST.walk || vs === ST.block) && S[v + GD] < 100 && a >= 0) {
		S[v + GD] += heavy ? 45 : 14; S[v + VX] = dir * v10(heavy ? 24 : 10); setSt(v, ST.block); S[v + SN] = 20; ev('block', S[v + X] + S[v + FC] * px(16), px(40), S[v + Z], slot(v));
		if (S[v + GD] >= 100) { setSt(v, ST.dizzy); S[v + SN] = 100; ev('crush', S[v + X], px(40), S[v + Z], slot(v)); }
		return 2;
	}
	// How much
	const air = (S[v + Y] > px(3) && vs !== ST.walk && vs !== ST.run) || vs === ST.air, F0 = o >= 0 && o < NP ? FIGHTERS[S[pb(o) + P.ch]] : null;
	// On somebody's wet floor even a small hit takes the feet away.
	if (F0 && F0.slick && !air && !soft && S[v + E.pu] > 0 && S[v + E.slp] <= 0 && (re === 'L' || re === 'H') && !(q && (q.boss || q.still || q.fly))) { re = 'U'; kx = 10; ky = 46; S[v + E.slp] = 90; rule(eb(o), RULE.slip); }
	let pct = 100, hurtHp = 1;
	if (o >= 0 && o < NP) {
		const b = pb(o), me = eb(o), slotn = mv ? mv.slot : '';
		pct += pas(o, 'dmg') + (S[me + BF] > 0 ? 30 : 0) + (S[G.env] === o + 1 ? 15 : 0);
		if (S[me + HP] * 3 < S[me + MHP]) pct += pas(o, 'low');
		const cb = pas(o, 'cmb'); if (cb) pct += min(30, (S[b + P.combo] >> 1) * cb);
		if (dir === S[v + FC]) pct += pas(o, 'back');
		if (S[v + HP] >= S[v + MHP]) pct += pas(o, 'first');
		if (mv && mv.air === 1) pct += pas(o, 'air');
		if (slotn === 'RW' || slotn === 'RH') { pct += pas(o, 'rnd'); trig(o, 'runhit', me, v); }
		if (slotn === 'DA') trig(o, 'runhit', me, v);
		if (slotn === 'SU') pct += pas(o, 'sup');
		if (F0.momentum && !soft) { pct += S[me + E.sg] >> 1; if (S[me + E.sg] >= 70 && mv && !S[me + HC]) rule(me, RULE.speed); }
		const fr = pas(o, 'frd'); if (fr) for (let j = 0; j < NP; j++) if (j !== o && S[pb(j)] && S[eb(j) + HP] > 0 && dist(S[eb(j) + X] - S[me + X], S[eb(j) + Z] - S[me + Z]) < px(110)) { pct += fr; break; }
		if (S[v + SL] > 0 && heavy && !soft) { S[v + SL] = 0; d += 14 * (1 + pas(o, 'frs')); ev('shatter', S[v + X], S[v + Y] + px(34), S[v + Z], slot(v)); }
		if (q && !q.boss && heavy && pas(o, 'exec') && S[v + HP] * 5 < S[v + MHP]) d = max(d, S[v + HP]);
	}
	if (a >= 0 && S[a] === T.enemy) pct = div(DIFFS[S[G.diff]].dmg * (S[a + BF] > 0 ? 130 : 100) * (94 + S[G.floor] * 3), 10000);
	else if (vp && a >= 0 && !isP(a) && o < 0) pct = div(DIFFS[S[G.diff]].dmg * (S[a] === T.hazard ? 70 : 82), 100);
	if (vp && !vers && !friend && S[G.mark]) pct = div(pct * max(44, 100 - S[G.mark] * 14), 100); // each retry of a floor is a little kinder
	if (S[G.mode] === MODE.endless && vp && !friend && o < 0) pct = div(pct * (100 + min(400, S[G.endless] * 7)), 100);
	if (S[G.mode] === MODE.daily && S[G.dmod] === 4) pct = div(pct * 160, 100);
	if (vp) { pct = div(pct * max(30, 100 - pas(pi(v), 'def')), 100); if (S[v + E.ar] > 0) { const s = min(S[v + E.ar], div(d * pct, 100)); S[v + E.ar] -= s; pct = 0; ev('wrap', S[v + X], S[v + Y] + px(40), S[v + Z], slot(v)); } }
	if (friend) { stat(o, STAT.friend); hurtHp = S[G.ff] === 2 ? 1 : 0; if (S[v + GG] > 0 || vs === ST.air) return 0; S[v + GG] = 30; }
	// Each fighter's own balance, separate for the story and for versus: stronger hits, thicker skin, or the other way round.
	if (o >= 0 && !friend) pct = div(pct * (vers ? FIGHTERS[S[pb(o) + P.ch]].vs : FIGHTERS[S[pb(o) + P.ch]].st), 100);
	if (vp && !friend) { pct = div(pct * (200 - (vers ? FIGHTERS[S[p + P.ch]].vs : FIGHTERS[S[p + P.ch]].st)), 100); if (!vers && S[G.nstart] === 1) pct = div(pct * 85, 100); }
	if (vers) pct = div(pct * (S[a] === T.shot ? 80 : (mv && mv.vd) || 100), 100);
	if (vers) { pct = div(pct * max(18, 100 - S[v + SCL] * 11), 100); pct = div(pct * 128, 100); }
	if (q && q.gim === 'stamps' && S[v + E.a2]) pct = pct >> 1;
	if (q && q.core && S[v + E.a2]) pct = pct >> 2;
	d = max(d > 0 ? 1 : 0, div(d * pct, 100)); if (!hurtHp) d = 0;
	// Juggles run out, so nobody is held up forever.
	let lim = 15 + (o >= 0 ? pas(o, 'jug') : 0) + (S[v + LB] && S[v + LB] !== o + 1 ? 5 : 0);
	if (vers) lim = 11;
	if (air) { S[v + JG] += 1; if (S[v + JG] > lim) { S[v + IV] = 40; S[v + VY] = min(S[v + VY], v10(-30)); re = 'N'; } }
	if (vers || (q && !q.boss)) { S[v + SCL]++; if (S[v + SCL] > (vers ? 18 : 44) || S[v + SCT] > (vers ? 225 : 420)) { S[v + IV] = 70; re = 'K'; kx = 70; ky = 34; } }
	// Credit
	const wasLb = S[v + LB];
	if (o >= 0 && !friend) {
		S[v + LB] = o + 1; const b = pb(o); if (!soft) { S[b + P.combo]++; stat(o, STAT.hits); if (S[b + P.combo] > S[b + STAT0 + STAT.maxc]) S[b + STAT0 + STAT.maxc] = S[b + P.combo]; if (air) stat(o, STAT.air); }
		S[b + P.combot] = 150; stat(o, STAT.dmg, d); meter(o, mv && (mv.rank === 5 || mv.str === 3) ? 0 : 16 + d * GAIN); S[b + P.score] += d + (S[b + P.combo] >> 2);
		if (mv && mv.id !== S[b + P.lastk]) { S[b + P.styl] += 8; S[b + P.lastk] = mv.id; } else S[b + P.styl] += 2;
		S[G.combo]++; S[G.combot] = 120; if (S[G.combo] > S[G.cobest]) S[G.cobest] = S[G.combo];
		if (air && wasLb && wasLb !== o + 1 && q) { S[G.teamj]++; stat(o, STAT.team); stat(wasLb - 1, STAT.team); meter(wasLb - 1, 12); ev('teamj', S[v + X], S[v + Y] + px(50), S[v + Z], S[G.teamj]); }
		if (S[b + P.combo] % 10 === 0 && !soft) trig(o, 'tenth', eb(o), -1);
		if (!soft && S[b + P.combo] % 4 === 0) trig(o, 'nth', eb(o), v);
		if (heavy && !soft && mv && (mv.rank === 3 || mv.str === 3)) trig(o, 'heavy', eb(o), v);
		if (re === 'U' && !soft) trig(o, 'launch', eb(o), v);
		if (mv && mv.rank === 4 && !soft && !S[eb(o) + HC]) trig(o, 'special', eb(o), v);
	}
	if (vp) { stat(pi(v), STAT.taken, d); S[G.dmgt] += d; meter(pi(v), div(d * (100 + pas(pi(v), 'grd')) * 6, 100)); S[p + P.combo] = 0; if (S[G.env] === slot(v) + 1 && (heavy || friend || chance(35))) dropEnv(v); if (S[v + IT] && heavy) dropItem(v, 0); }
	S[v + HP] -= d;
	const big = heavy ? (re === 'W' || re === 'S' ? 3 : 2) : 1;
	hs = clamp((re === 'L' ? 4 : re === 'N' ? 2 : 7) + (hs || 0), 0, 15); if (soft) hs = 3;
	S[v + HS] = max(S[v + HS], hs); if (a >= 0 && S[a] !== T.shot && !soft) S[a + HS] = max(S[a + HS], min(hs, 12));
	ev('hit', S[v + X] - dir * px(8), S[v + Y] + px(air ? 26 : 38), S[v + Z], big | (friend ? 8 : 0) | (min(d, 99) << 4), slot(v) | (dir > 0 ? 256 : 0));
	if (S[v + HP] <= 0) { S[v + HP] = 0; if (q && q.dummy) S[v + HP] = S[v + MHP]; }
	status(v, fx, o);
	if (S[v + HP] <= 0 && re !== 'N') { if (re === 'L' || re === 'H' || re === 'D') { re = 'K'; kx = max(kx, 34); ky = max(ky, 34); } }
	if (S[v + HP] <= 0 && vt === T.enemy && !(S[v + FL] & FLG.rewarded)) die(v, o);
	// Standing their ground
	if (S[v + HP] > 0) {
		const vm = vs === ST.attack && S[v + MV] ? MOVES[S[v + MV]] : null;
		if (vp && vm && ((S[v + F] >= vm.a0 && S[v + F] <= vm.a1) || (pas(pi(v), 'arm') && vm.rank === 3)) && re !== 'W') return 1;
		if (vp && S[v + BF] > 0 && re === 'L') return 1;
		if (vp && re === 'L' && FIGHTERS[S[p + P.ch]].tank && !air && (vs <= ST.run || vs === ST.attack || vs === ST.land || vs === ST.hold)) { rule(v, RULE.tank); return 1; }
		if (q && q.boss) { if (vs !== ST.dizzy && !air) { poise(v, d + (heavy ? 5 : 0), o); return 1; } if (re === 'L' || re === 'N') { S[v + SN] = max(S[v + SN], 12); return 1; } ky = div(ky * 6, 10); kx = div(kx * 6, 10); if (q.still) return 1; }
		else if (q && (q.still || q.dummy === 2)) return 1;
		else if (q && ((q.arm && vm && re === 'L') || (ELITES[S[v + EL]]?.arm && re === 'L' && !air))) return 1;
	}
	if (re === 'N') return 1;
	if (vs === ST.held && !S[v + HP]) letGo(v);
	if (vs === ST.held) return 1;
	if (S[v + GR]) letGo(v);
	if (vp && S[v + HP] <= 0) S[v + E.dt] = 0;
	const wt = (S[v + WT] > 0 ? 125 : 100) * (108 - S[v + W] * 13), kk = (n) => div(v10(n) * wt, 10000);
	if (mv && !mv.cross && !soft && o >= 0 && FIGHTERS[S[pb(o) + P.ch]].shove && (re === 'L' || re === 'H' || re === 'U')) kx = clamp(div(abs(S[eb(o) + VX]) * FIGHTERS[S[pb(o) + P.ch]].shove, 2560), kx, 60); // pushed along by the speed
	if (mv && mv.drag && !soft) kx = max(kx, div(abs(S[eb(o) + VX]) * mv.drag, 2560)); // takes them along
	if (re === 'S' && ++S[v + E.sb] > (vers ? 1 : 3)) { re = 'K'; kx = max(kx, 60); ky = 24; } // the floor only bounces so often
	S[v + FC] = -dir; S[v + WB] = 0; S[v + E.tp] = 0; S[v + FL] &= ~(FLG.missile | FLG.spike | FLG.friend | FLG.double);
	if (air && (re === 'L' || re === 'H' || re === 'D')) { setSt(v, ST.air); S[v + VX] = dir * kk(kx + 4); S[v + VY] = v10(max(22, ky) + 10 - min(18, S[v + JG] * 2)); return 1; }
	switch (re) {
		case 'L': setSt(v, ST.hurt); S[v + SN] = vers ? max(9, 17 - (S[v + SCL] >> 1)) : vp ? 15 : 20; S[v + VX] = dir * kk(kx); break;
		case 'H': setSt(v, ST.hurt); S[v + SN] = vers ? max(12, 25 - S[v + SCL]) : vp ? 22 : 34; S[v + VX] = dir * kk(kx); S[v + E.xt] = 1; break;
		case 'T': setSt(v, ST.dizzy); S[v + E.tp] = 1; S[v + SN] = vers ? 44 : vp ? 50 : 110; S[v + VX] = dir * kk(kx); S[v + VY] = 0; S[v + Y] = max(S[v + Y], px(8)); S[v + BN] = 0; ev('trap', S[v + X], S[v + Y] + px(30), S[v + Z], slot(v)); break;
		case 'D': setSt(v, ST.dizzy); S[v + SN] = vers ? 32 : vp ? 40 : 80; S[v + VX] = dir * kk(kx); break;
		case 'U': case 'K': case 'W': case 'S':
			setSt(v, ST.air); S[v + VX] = dir * kk(kx); S[v + VY] = v10(ky); S[v + BN] = 0;
			if (re === 'U') S[v + VY] = div(v10(ky) * (112 - S[v + W] * 12), 100);
			if (re === 'S') { S[v + FL] |= FLG.spike; S[v + BN] = 1; if (!air) { S[v + Y] = px(8); } }
			if (re === 'W') { S[v + WB] = 1; S[v + FL] |= FLG.missile; clearMask(v); S[v + TK] = o + 1; }
			if (o >= 0 && pas(o, 'fbn')) S[v + BN] = max(1, S[v + BN]);
			if (S[v + Y] < px(2)) S[v + Y] = px(2);
			if (vp) trig(pi(v), 'down', v, -1);
	}
	return 1;
}
const appeal = (v, p) => { if (FIGHTERS[S[p + P.ch]].appeal) { S[p + P.free] = 300; rule(v, RULE.appeal); } };
// Bosses don't flinch. They crack when hit enough in a short time, and then they can be thrown about.
export function poise(v, n, o) {
	S[v + GD] += n; const lim = 90 + S[G.nstart] * 26;
	if (S[v + GD] >= lim) { S[v + GD] = 0; letGo(v); setSt(v, ST.dizzy); S[v + SN] = 130; S[v + JG] = 0; ev('crush', S[v + X], S[v + Y] + px(50), S[v + Z], slot(v)); if (o >= 0) S[pb(o) + P.styl] += 40; }
}
export function die(v, o) {
	if (S[v] !== T.enemy || S[v + FL] & FLG.rewarded) return; S[v + FL] |= FLG.rewarded; S[v + HP] = 0;
	const q = ENEMIES[S[v + K]], el = ELITES[S[v + EL]], x = S[v + X], z = S[v + Z];
	if (o < 0) o = S[v + LB] - 1;
	if (o >= 0) { stat(o, STAT.kills); S[pb(o) + P.score] += 20; S[G.kills]++; trig(o, 'kill', eb(o), v); if (S[v + BR] > 0 && pas(o, 'grs')) { wave(eb(o), x, z, 70, 20, 'burn'); ev('boom', x, px(20), z, 60); } }
	ev('ko', x, S[v + Y] + px(30), z, S[v + K], slot(v));
	let c = q.cash + (el?.cash || 0) + S[v + E.a1] * (q.thief ? 1 : 0); if (S[G.mode] === MODE.daily && S[G.dmod] === 3) c *= 2;
	if (S[G.mode] === MODE.story || S[G.mode] === MODE.daily || S[G.mode] === MODE.endless || S[G.mode] === MODE.rush) {
		while (c >= 5) { spawnPick(IK.cash, x, z, rr(-24, 24), rr(40, 64)); c -= 5; } while (c-- > 0) spawnPick(IK.coin, x, z, rr(-24, 24), rr(36, 60));
		if (chance(q.boss ? 0 : 7)) spawnPick(chance(60) ? IK.donut : IK.coffee, x, z, rr(-10, 10), 50);
	}
	if (el?.boom) { ev('boom', x, px(20), z, 60); wave(v, x, z, 66, 14, 'burn'); }
	if (q.thief && S[v + E.a2]) { S[v + E.a2] = 0; S[G.env] = 0; spawnPick(IK.envelope, x, z, 0, 60); }
	if (q.split && !(S[v + FL] & FLG.noloot)) for (let n = -1; n < 2; n += 2) { const e = spawnFoe(EK.copy, x + n * px(14), z); if (e >= 0) { S[e + HP] = S[e + MHP] = 12; S[e + FL] |= FLG.noloot; setSt(e, ST.spawn); S[e + SN] = 30; ev('puff', x + n * px(14), px(20), z); } }
	if (S[v + SS] !== ST.air && S[v + SS] !== ST.held) { setSt(v, ST.air); S[v + VY] = v10(34); S[v + Y] = max(S[v + Y], px(2)); S[v + VX] = -S[v + FC] * v10(24); }
}

// ---- furniture
export function hitProp(a, v, d, dir, o) {
	const q = PROPS[S[v + K]]; if (S[v + FL] & FLG.broken) return 0;
	S[v + HP] -= d; S[v + HS] = 5; S[v + E.xt] = 8; ev('thunk', S[v + X], S[v + Y] + px(q.hh >> 1), S[v + Z], S[v + K], slot(v));
	if (!q.solid && !q.wall && !q.secret) { S[v + VX] += dir * v10(16); }
	if (S[v + HP] <= 0) breakProp(v, a, o, dir);
	return 1;
}
export function breakProp(v, a, o, dir = 1) {
	const k = S[v + K], q = PROPS[k], x = S[v + X], z = S[v + Z], y = S[v + Y]; if (S[v + FL] & FLG.broken) return;
	S[v + FL] |= FLG.broken; ev(q.wall ? 'glass' : 'break', x, y + px(q.hh >> 1), z, k, dir); stat(o, q.wall ? STAT.glass : STAT.props); if (o >= 0) S[pb(o) + P.styl] += 6;
	const by = o >= 0 ? eb(o) : a >= 0 ? a : v;
	if (q.loot && !(S[v + FL] & FLG.noloot)) {
		let n = q.loot + (o >= 0 && perk(o, PERKS.findIndex((p) => p.id === 'breaker')) ? 2 : 0);
		if (q.secret) { ev('secret', x, px(30), z); S[G.secret]++; spawnPick(IK.token, x, z, 0, 60); spawnPick(IK.lunch, x, z, 20, 50); n = 8; }
		for (let i = 0; i < n; i++) spawnPick(chance(12) ? IK.cash : IK.coin, x, z, rr(-26, 26), rr(36, 60));
		if (chance(q.solid ? 34 : 9)) spawnPick(chance(70) ? IK.donut : IK.coffee, x, z, rr(-10, 10), 54);
	}
	if (q.on === 'water') { puddle(x, z, 'water', 0); splash(by, x, z, 60, 'wet'); }
	if (q.on === 'soup') puddle(x, z, 'soup', 0);
	if (q.on === 'fog') { const s = shoot(SK.fog, by, x, px(16), z, 0, 0); if (s >= 0) S[s + TM] = o >= 0 ? S[eb(o) + TM] : 9; }
	if (q.on === 'boom') { ev('boom', x, px(20), z, 60); wave(by, x, z, 62, 16, ''); }
	if (q.on === 'zap') { ev('boom', x, px(20), z, 30); splash(by, x, z, 58, 'shock'); }
	trig(o, 'break', by, v);
	S[v] = T.none;
}
function splash(by, x, z, r, fx) { for (let i = 0; i < NE; i++) { const v = eb(i); if ((S[v] === T.enemy || S[v] === T.fighter) && v !== by && foeOf(by, v) && dist(S[v + X] - x, S[v + Z] - z) < px(r)) status(v, fx, S[by + TM] === 0 || isP(by) ? slot(by) : -1); } }

// ---- attack boxes
function boxHit(a, mv, box, reach, deep, v) {
	const q = S[v] === T.prop ? PROPS[S[v + K]] : null, hw = q ? q.hw : S[v] === T.enemy ? ENEMIES[S[v + K]].hw : 13;
	const fc = S[a + FC], x0 = S[a + X] + fc * px(box[0]), x1 = S[a + X] + fc * px(box[1] + reach), lo = min(x0, x1) - px(hw), hi = max(x0, x1) + px(hw), vx = S[v + X];
	if (vx < lo || vx > hi) return 0;
	const zz = mv.z + deep + (q && q.wall ? 200 : S[v] === T.enemy && ENEMIES[S[v + K]].big ? 6 : 0) + (q ? 2 : 0);
	if (abs(S[v + Z] - S[a + Z]) > px(zz)) return 0; if (mv.toair && (q || S[v + Y] < px(5))) return 0;
	const y = S[a + Y], b0 = y + px(box[2]), b1 = y + px(box[3]), vy = S[v + Y];
	return vy + px(S[v + HH]) >= b0 && vy <= b1 ? 1 : 0;
}
export function attack(a) {
	const mv = MOVES[S[a + MV]], f = S[a + F], o = isP(a) ? pi(a) : -1;
	if (mv.pr) for (const q of mv.pr) if (q[0] === f) { const s = SHOTS[SK[q[1]]]; shoot(SK[q[1]], a, S[a + X] + S[a + FC] * px(q[2]), S[a + Y] + px(q[3]), S[a + Z], S[a + FC] * v10(q[4]), v10(q[5]), aimZ(a, q[4], s)); }
	if (f === mv.su + 1 && mv.wv && !mv.land) wave(a, S[a + X] + S[a + FC] * px(mv.b[0] < -20 ? 0 : 26), S[a + Z], mv.wv, max(4, mv.d >> 1), mv.fx);
	if (f === mv.su + 1 && mv.heal) { heal(a, mv.heal); if (mv.healall) for (let i = 0; i < NP; i++) if (S[pb(i)] && i !== o && S[eb(i) + TM] === S[a + TM] && dist(S[eb(i) + X] - S[a + X], S[eb(i) + Z] - S[a + Z]) < px(150)) heal(eb(i), mv.heal); }
	if (f === mv.su + 1 && mv.buff) S[a + BF] = mv.buff;
	if (f === mv.su + 1 && mv.setoff) setoff(slot(a) + 1);
	if (mv.soak && f > mv.su && f <= mv.su + mv.ac && (f - mv.su) % 9 === 1) puddle(S[a + X] + S[a + FC] * px(mv.soak * (((f - mv.su) / 9) | 0) + 20), S[a + Z], 'water', slot(a) + 1);
	if (!mv.box || f <= mv.su || f > mv.su + mv.ac) return;
	const last = mv.fin && f >= mv.su + mv.ac - 3;
	if (mv.rh && ((f - mv.su - 1) % mv.rh === 0 || (last && f === mv.su + mv.ac - 3))) clearMask(a);
	const reach = o >= 0 ? pas(o, 'reach') : 0, deep = o >= 0 ? pas(o, 'deep') : 0, grab = mv.r === 'G' || mv.toss || mv.steal;
	let first = 1;
	for (let i = 0; i < NE; i++) {
		const v = eb(i), vt = S[v]; if (v === a || (vt !== T.fighter && vt !== T.enemy && vt !== T.prop) || seen(a, v)) continue;
		if (vt === T.fighter && S[v + SS] === ST.out) continue;
		const rel = foeOf(a, v); if (!rel || (rel === 2 && mv.slot === 'SU')) continue;
		if (S[v + GB] === slot(a) + 1) continue;
		if (!boxHit(a, mv, mv.box, reach, deep, v)) continue;
		if (grab && vt === T.prop) continue;
		mark(a, v);
		if (mv.r === 'G') { if (S[a + GR] || !tryGrab(a, v, mv.cmd)) continue; if (mv.then && S[a + SS] === ST.hold) { S[a + E.bt] = 0; startMove(a, FIGHTERS[S[pb(o) + P.ch]].mv[mv.then]); } return; }
		const dir = mv.box[0] < 0 && S[v + X] !== S[a + X] ? sign(S[v + X] - S[a + X]) : S[a + FC];
		if (mv.steal) { rob(a, v); continue; }
		const r = last ? hurt(a, v, mv.fin[1], mv.fin[0], mv.fin[2], mv.fin[3], dir, 6, mv.fx, mv, o) : hurt(a, v, mv.d, mv.r, mv.kx, mv.ky, dir, mv.hs, mv.fx, mv, o);
		if (!r) continue;
		if (r < 3 && vt !== T.prop) S[a + HC] = 1; if (vt === T.prop && !S[a + HC]) S[a + HC] = 2;
		if (r === 1 && mv.pull && vt !== T.prop && S[v + W] < 4) { S[v + VX] = -dir * min(v10(mv.pull), max(0, abs(S[v + X] - S[a + X]) - px(30)) >> 3); if (mv.pull > 50) { S[v + SN] = max(S[v + SN], 26); S[v + Z] += (S[a + Z] - S[v + Z]) >> 1; } }
		if (r === 1 && mv.bounce && first) { S[a + VY] = v10(mv.bounce); setSt(a, ST.jump); S[a + E.sa] = S[a + CM] = 0; S[a + E.aa] = 0; S[a + F] = 6; first = 0; return; }
		if (r === 1 && mv.toss && S[v + HP] > 0) { S[v + FL] |= FLG.missile; S[v + TK] = 0; clearMask(v); ev('toss', S[v + X], S[v + Y], S[v + Z], slot(v)); }
		if (r === 3) return;
	}
}
function aimZ(a, vx, s) {
	if (s.g > 1 || abs(vx) < 20 || !isP(a)) return 0;
	let best = px(260), bz = 0; for (let i = 0; i < NE; i++) { const v = eb(i); if ((S[v] === T.enemy || S[v] === T.fighter) && foeOf(a, v) === 1 && S[v + HP] > 0) { const dx = (S[v + X] - S[a + X]) * S[a + FC]; if (dx > 0 && dx < best && abs(S[v + Z] - S[a + Z]) < px(40)) { best = dx; bz = S[v + Z] - S[a + Z]; } } }
	return bz ? div(bz * v10(abs(vx)), max(best, px(20))) : 0;
}
export function rob(a, v) {
	if (!isP(v) || S[v + IV] > 0 || S[v + SS] === ST.ko) return;
	const n = min(S[G.money], 12); S[G.money] -= n; S[a + E.a1] += n; if (S[G.env] === slot(v) + 1) { S[a + E.a2] = 1; S[G.env] = 100 + slot(a); }
	ev('steal', S[v + X], S[v + Y] + px(40), S[v + Z], slot(a), slot(v)); hurt(a, v, 3, 'H', 10, 0, S[a + FC], 0, '', null, -1); S[a + E.ai] = 9; S[a + E.dt] = 420;
}
export function tryGrab(a, v, cmd = 0) {
	const i = pi(a), vs = S[v + SS];
	if (S[v + GG] > 0 || S[v + IV] > 0 || S[v + HP] <= 0 || vs === ST.down || vs === ST.getup || vs === ST.spawn || vs === ST.out || vs === ST.ko) return 0;
	if (S[v + Y] > px(30)) return 0;
	if (isP(v) && S[v + TM] === S[a + TM]) { if (S[G.ff] === 0) return 0; if (S[G.env] === slot(v) + 1) { S[G.env] = i + 1; stat(i, STAT.steals); ev('steal', S[v + X], S[v + Y] + px(40), S[v + Z], slot(a), slot(v)); S[v + GG] = 50; return 0; } if (vs === ST.attack || vs === ST.dodge) return 0; }
	if (isP(v) && versus()) { if (!cmd && S[v + E.bb] === 128 && S[v + E.bt] > 0) { S[v + VX] = S[a + FC] * v10(40); S[a + VX] = -S[a + FC] * v10(40); S[v + GG] = S[a + GG] = 40; setSt(a, ST.hurt); S[a + SN] = 14; setSt(v, ST.hurt); S[v + SN] = 14; ev('tech', S[v + X], px(40), S[v + Z]); return 1; } if (S[G.env] === slot(v) + 1) S[G.env] = i + 1; }
	const q = S[v] === T.enemy ? ENEMIES[S[v + K]] : null;
	if (q && (q.nograb || q.boss || q.fly || q.dummy === 2) && vs !== ST.dizzy) { hurt(a, v, 4, 'L', 10, 0, S[a + FC], 2, '', null, i); ev('nograb', S[v + X], px(q.hh), S[v + Z]); return 0; }
	if (q && q.still) return 0;
	if (S[v + GB]) { // already held: two people, one enemy
		if (isP(v)) return 0; S[v + E.dbl] = slot(a) + 1; setSt(a, ST.hold); S[a + GR] = slot(v) + 1; S[a + E.dt] = 90; ev('double', S[v + X], px(50), S[v + Z]); return 1;
	}
	if (S[v + GR]) letGo(v);
	setSt(a, ST.hold); setSt(v, ST.held); S[a + GR] = slot(v) + 1; S[v + GB] = slot(a) + 1; S[v + FC] = -S[a + FC]; S[a + E.dt] = isP(v) ? (versus() ? 60 : 110) : 130 + pas(i, 'grb') * 5 + (FIGHTERS[S[pb(i) + P.ch]].carry ? 260 : 0); S[a + VX] = 0; S[v + VX] = 0; S[v + VY] = 0; S[v + Y] = 0; S[v + E.mash] = 0; S[v + E.dbl] = 0;
	stat(i, STAT.grabbed); ev('grab', S[v + X], px(36), S[v + Z], slot(a), slot(v)); return 1;
}
// Let go with force. kind: TF forward, TB backward, TS straight down.
export function release(a, mv) {
	const g = S[a + GR]; if (!g) return; const v = eb(g - 1), i = pi(a), friend = isP(v) && S[v + TM] === S[a + TM];
	const dbl = S[v + E.dbl] && !isP(v) ? 1 : 0, p2 = dbl ? eb(S[v + E.dbl] - 1) : 0; S[v + E.dbl] = 0;
	if (dbl) { for (const b of [p2, S[v + GB] ? eb(S[v + GB] - 1) : a]) if (b !== a && S[b + GR] === g) { S[b + GR] = 0; startMove(b, FIGHTERS[S[pb(pi(b)) + P.ch]].mv.TF); S[b + F] = 8; stat(pi(b), STAT.team, 3); } stat(i, STAT.team, 3); ev('doublethrow', S[v + X], px(50), S[v + Z]); S[G.teamj]++; }
	S[a + GR] = 0; S[v + GB] = 0; S[a + HC] = 1;
	const back = mv.thr === 'B' ? -1 : 1, dir = S[a + FC] * back;
	if (back < 0) S[v + X] = S[a + X] - S[a + FC] * px(20);
	S[v + Y] = max(S[v + Y], px(mv.thr === 'S' ? 30 : 18)); S[v + IV] = 0; if (versus()) S[v + GG] = 150; else S[v + JG] = 0; // no second throw in the same breath
	const d = div(mv.d * (100 + pas(i, 'thr')) * (dbl ? 2 : 1), 100); stat(i, STAT.throws);
	if (friend) {
		setSt(v, ST.air); S[v + VX] = dir * v10(mv.thr === 'S' ? 20 : 92); S[v + VY] = v10(mv.thr === 'S' ? 96 : 34); S[v + FL] |= FLG.missile | FLG.friend; S[v + WB] = 1; S[v + FC] = dir; if (S[G.ff] === 2) S[v + HP] = max(1, S[v + HP] - 4);
		stat(i, STAT.team, 2); ev('friendthrow', S[v + X], S[v + Y], S[v + Z], slot(a), slot(v));
	} else { hurt(a, v, d, mv.r, div(mv.kx * (dbl ? 130 : 100), 100), mv.ky, dir, 5, mv.fx, mv, i); S[v + WB] = mv.r === 'K' ? 1 : S[v + WB]; }
	S[v + FL] |= FLG.missile | (dbl ? FLG.double : 0); S[v + TK] = i + 1; clearMask(v); mark(v, a);
}

// ---- physics for a fighter or an enemy
export function bounds() { return S[G.wave] > 0 || S[G.scroll] ? [S[G.cam], S[G.cam] + px(VIEW)] : [0, S[G.rw]]; }
export function move(e) {
	let st = S[e + SS]; const q = S[e] === T.enemy ? ENEMIES[S[e + K]] : null;
	if (st === ST.held) {
		const a = eb(S[e + GB] - 1), am = S[a + MV] ? MOVES[S[a + MV]] : null, h = S[e + E.dbl];
		if (!S[e + GB] || S[a + GR] !== slot(e) + 1) { S[e + GB] = 0; setSt(e, ST.idle); return; }
		S[e + X] = S[a + X] + S[a + FC] * px(h ? 22 : 24); S[e + Z] = S[a + Z] - 64; S[e + Y] = S[a + Y]; S[e + FC] = -S[a + FC];
		if (am && am.club) { const f = S[a + F], t = f <= am.su ? -div(256 * f, am.su) : am.rh ? icos((f - am.su) * 24) : min(256, -256 + div(512 * (f - am.su), 3)); S[e + X] = S[a + X] + S[a + FC] * div(px(34) * t, 256); S[e + Y] += px(22); S[e + Z] = S[a + Z] + (am.rh ? isin((f - am.su) * 24) * 4 : 0); return; }
		if (am && am.thr) { const f = S[a + F], n = min(f, am.su); S[e + Y] += div(px(am.thr === 'S' ? 46 : 26) * n, am.su); if (am.thr === 'B') S[e + X] = S[a + X] + S[a + FC] * div(px(24) * (am.su - 2 * n), am.su); }
		return;
	}
	S[e + X] += S[e + VX]; S[e + Z] = clamp(S[e + Z] + S[e + VZ], 0, px(DEPTH));
	const flying = q && q.fly && st !== ST.air && st !== ST.down;
	if (flying) { S[e + Y] += clamp(px(q.fly) - S[e + Y], -px(1), px(1)); S[e + VY] = 0; } else if (S[e + Y] > 0 || S[e + VY] > 0) {
		S[e + Y] += S[e + VY];
		const fl = st === ST.attack && MOVES[S[e + MV]].float; let g = S[e + SS] === ST.air ? 74 : isP(e) ? FIGHTERS[S[pb(pi(e)) + P.ch]].grav : GRAV; if (st === ST.dodge && S[e + Y] > 0 && !FIGHTERS[S[e + K]]?.dash.vy) { g = 0; S[e + VY] = 0; } if (S[e + E.tp] && st === ST.dizzy) { g = 0; S[e + VY] = S[e + Y] < px(22) ? 90 : 0; } if (S[G.mode] === MODE.daily && S[G.dmod] === 0) g = 56; if (S[e + FL] & FLG.missile && S[e + SS] === ST.air) g = 56;
		if (q && q.chute && S[e + FL] & FLG.safe && S[e + SS] === ST.air) { g = 0; S[e + VY] = -px(2); }
		S[e + VY] -= g; if (fl && S[e + VY] < -200) S[e + VY] = -200; if (S[e + VY] < -px(13)) S[e + VY] = -px(13);
		if (S[e + Y] <= 0) { S[e + Y] = 0; landed(e); }
	}
	const g = S[e + Y] <= 0; st = S[e + SS];
	if (g && st !== ST.walk && st !== ST.run && !S[e + E.gl]) S[e + VX] = div(S[e + VX] * (S[e + WT] > 0 ? 95 : 86), 100);
	if (st !== ST.walk && st !== ST.run && st !== ST.dodge && st !== ST.jump) S[e + VZ] = div(S[e + VZ] * 84, 100);
	// Walls
	const [lo, hi] = bounds(), m = px(isP(e) ? 14 : 12);
	if (S[e + FL] & FLG.entering) { if (S[e + X] > lo + m && S[e + X] < hi - m) S[e + FL] &= ~FLG.entering; } else if (st !== ST.flee && !(st === ST.attack && q && MOVES[S[e + MV]].thru)) {
		if (S[e + X] < lo + m || S[e + X] > hi - m) {
			const left = S[e + X] < lo + m; S[e + X] = left ? lo + m : hi - m;
			if (st === ST.air && S[e + WB] && abs(S[e + VX]) > v10(28)) {
				S[e + WB] = 0; S[e + VX] = div(-S[e + VX] * 38, 100); S[e + VY] = v10(48); S[e + HS] = 8; S[e + JG] = max(0, S[e + JG] - 1); const o = S[e + LB] - 1;
				ev('wall', S[e + X], S[e + Y] + px(26), S[e + Z], left ? 0 : 1, slot(e)); stat(o, STAT.wall);
				if (!(S[e + FL] & FLG.friend)) { const d = 8 * (o >= 0 && pas(o, 'thr') ? 2 : 1); if (S[e + HP] > 0) { S[e + HP] = max(isP(e) ? 1 : 0, S[e + HP] - (isP(e) && !versus() ? 4 : d)); if (S[e + HP] <= 0) die(e, o); } } else { S[e + FL] &= ~FLG.missile; }
				if (o >= 0) trig(o, 'wall', eb(o), e);
			} else if (st === ST.attack && q && MOVES[S[e + MV]].crash && S[e + F] > MOVES[S[e + MV]].su + 3) crash(e); else if (st === ST.attack && isP(e) && MOVES[S[e + MV]].bounceoff) { S[e + FC] *= -1; S[e + VX] *= -1; } else S[e + VX] = 0;
		}
	}
	if (S[e + X] < px(6)) S[e + X] = px(6); if (S[e + X] > S[G.rw] - px(6) && !(S[e + FL] & FLG.entering) && st !== ST.flee) S[e + X] = S[G.rw] - px(6);
}
export function crash(e) { // a boss who charged into something solid
	ev('crash', S[e + X], px(40), S[e + Z], slot(e)); setSt(e, ST.dizzy); S[e + SN] = 150; S[e + VX] = -S[e + FC] * v10(20); S[e + HP] = max(1, S[e + HP] - div(S[e + MHP] * 3, 100)); S[e + GD] = 0; S[e + HS] = 8;
}
function landed(e) {
	const st = S[e + SS], vy = S[e + VY]; S[e + VY] = 0;
	if (st === ST.air) {
		const o = S[e + TK] - 1;
		if (S[e + FL] & FLG.friend) { S[e + FL] &= ~(FLG.friend | FLG.missile); S[e + WB] = 0; S[e + IV] = 12; setSt(e, ST.land); ev('land', S[e + X], 0, S[e + Z], slot(e)); return; }
		if (S[e + FL] & FLG.safe) { S[e + FL] &= ~FLG.safe; setSt(e, ST.land); ev('land', S[e + X], 0, S[e + Z], slot(e)); return; }
		if (S[e + FL] & FLG.missile && o >= 0) trig(o, 'throwland', eb(o), e);
		if (S[e + FL] & FLG.double) { S[e + FL] &= ~FLG.double; wave(eb(max(0, o)), S[e + X], S[e + Z], 96, 22, ''); ev('boom', S[e + X], px(8), S[e + Z], 50); }
		if (S[e + BN] > 0) { S[e + BN]--; S[e + VY] = S[e + FL] & FLG.spike ? v10(54) : v10(40); S[e + Y] = px(1); S[e + VX] = S[e + VX] >> 1; S[e + FL] &= ~FLG.spike; S[e + HS] = 3; ev('bounce', S[e + X], 0, S[e + Z], slot(e)); return; }
		if (vy < -px(5) && !S[e + E.xt]) { S[e + E.xt] = 1; S[e + VY] = v10(20); S[e + Y] = px(1); S[e + VX] = S[e + VX] >> 1; ev('thud', S[e + X], 0, S[e + Z], slot(e)); return; }
		S[e + E.xt] = 0; S[e + FL] &= ~(FLG.missile | FLG.spike); S[e + WB] = 0; S[e + IV] = 0; setSt(e, ST.down); ev('thud', S[e + X], 0, S[e + Z], slot(e));
	} else if (st === ST.attack) {
		const mv = MOVES[S[e + MV]];
		if (mv.land && mv.hop && S[e + E.cn] < mv.hop && S[e + F] > mv.su) { S[e + E.cn]++; S[e + VY] = v10(62); S[e + Y] = 1; S[e + F] = mv.su; clearMask(e); if (mv.wv) wave(e, S[e + X], S[e + Z], mv.wv, max(5, div(mv.d * 6, 10)), mv.fx); ev('slam', S[e + X], 0, S[e + Z], slot(e)); return; }
		if (mv.land) { S[e + F] = mv.su + mv.ac + 1; S[e + VX] = S[e + VX] >> 2; S[e + HS] = 4; if (mv.wv) wave(e, S[e + X], S[e + Z], mv.wv, max(5, div(mv.d * 6, 10)), mv.fx); ev('slam', S[e + X], 0, S[e + Z], slot(e)); }
		else if (mv.air === 1) { setSt(e, ST.land); ev('land', S[e + X], 0, S[e + Z], slot(e)); }
	} else if (st === ST.jump) { setSt(e, ST.land); ev('land', S[e + X], 0, S[e + Z], slot(e)); if (isP(e)) trig(pi(e), 'land', e, -1); }
}
// A body in flight knocks over whoever is in the way. This is where throwing friends pays off.
export function missile(e) {
	if (abs(S[e + VX]) < v10(24) && !(S[e + FL] & FLG.friend)) return;
	const fr = S[e + FL] & FLG.friend, o = S[e + TK] - 1, dir = sign(S[e + VX]);
	for (let i = 0; i < NE; i++) {
		const v = eb(i), vt = S[v]; if (v === e || (vt !== T.enemy && vt !== T.fighter && vt !== T.prop) || seen(e, v) || S[v + HP] <= 0 || S[v + GB]) continue;
		if (vt === T.fighter && (o === i || (S[G.ff] === 0 && !versus()) || (fr && S[v + TM] === S[e + TM]) || S[v + SS] === ST.air)) continue;
		const w = vt === T.prop ? PROPS[S[v + K]] : null, zz = w && w.wall ? 300 : 20;
		if (abs(S[v + X] - S[e + X]) > px(w ? w.hw + 12 : 26) || abs(S[v + Z] - S[e + Z]) > px(zz) || S[v + Y] > S[e + Y] + px(60) || S[v + Y] + px(S[v + HH]) < S[e + Y]) continue;
		mark(e, v); const d = fr ? 18 : 12, by = o >= 0 ? eb(o) : e;
		if (vt === T.prop) hitProp(e, v, 40, dir, o); else hurt(e, v, div(d * (100 + pas(o, 'thr')), 100), 'K', 40, 34, dir, 2, '', null, o, 1);
		ev('bowl', S[v + X], S[v + Y] + px(30), S[v + Z], slot(e)); if (!fr) S[e + VX] = div(S[e + VX] * 80, 100); if (o >= 0) { S[pb(o) + P.combot] = 150; S[pb(o) + P.styl] += 12; if (by === e) return; }
	}
}

// ---- shots
const TQ = { item: 1, g: 3, r: 16, re: 'K', kx: 52, ky: 36, fx: '' };
const THROWN = (e) => { TQ.d = S[e + E.a2]; TQ.life = 90; TQ.fx = PROPS[S[e + E.a1] - 1].on === 'water' ? 'wet' : PROPS[S[e + E.a1] - 1].on === 'zap' ? 'shock' : ''; return TQ; };
function itemLand(e, by, o) { // a thrown thing ends its life as furniture and does whatever it does when it breaks
	const v = spawnProp(S[e + E.a1] - 1, S[e + X], S[e + Z]); S[e] = T.none; if (v < 0) return; S[v + Y] = S[e + Y]; S[v + FL] |= FLG.noloot; breakProp(v, by, o, S[e + FC]);
}
export function shotStep(e) {
	const q = S[e + E.a1] ? THROWN(e) : SHOTS[S[e + K]], by = S[e + OW] > 0 ? eb(S[e + OW] - 1) : e, o = S[e + OW] > 0 && S[e + OW] <= NP ? S[e + OW] - 1 : -1;
	S[e + F]++; if (q.sets) near(e, q, o); if (q.trail && S[e + F] % q.trail === 0) puddle(S[e + X], S[e + Z], 'water', S[e + OW]);
	if (--S[e + LIFE] <= 0) { ev('fizz', S[e + X], S[e + Y], S[e + Z], S[e + K]); if (q.boom) burst(e, by, o, q); S[e] = T.none; return; }
	S[e + X] += S[e + VX]; S[e + Y] += S[e + VY]; S[e + Z] = clamp(S[e + Z] + S[e + VZ], 0, px(DEPTH));
	if (q.slow) { S[e + VX] = div(S[e + VX] * 98, 100); S[e + VY] = div(S[e + VY] * 97, 100) + 4; }
	if (q.g) { S[e + VY] -= q.g * 26; }
	if (S[e + X] < S[G.cam] - px(60) || S[e + X] > S[G.cam] + px(VIEW + 60)) { S[e] = T.none; return; }
	if (S[e + Y] <= 0) {
		S[e + Y] = 0; if (q.item) return itemLand(e, by, o);
		if (q.zap || q.fuse) { S[e + VX] = 0; S[e + VY] = 0; } else if (q.boom) { burst(e, by, o, q); S[e] = T.none; return; } else if (q.puddle) { puddle(S[e + X], S[e + Z], q.puddle, S[e + TM] === 1 ? 9 : S[e + OW] || 9); ev('splash', S[e + X], 0, S[e + Z], S[e + K]); S[e] = T.none; return; }
		else if (S[e + BN] > 0) { S[e + BN]--; S[e + VY] = v10(34); clearMask(e); ev('boing', S[e + X], 0, S[e + Z], S[e + K]); } else if (q.g) { ev('fizz', S[e + X], 0, S[e + Z], S[e + K]); S[e] = T.none; return; } else S[e + VY] = 0;
	}
	if (q.zap) { if (S[e + F] % (versus() ? q.every * 2 : q.every) === 0) { let n = 2; for (let i = 0; i < NE && n; i++) { const v = eb(i); if ((S[v] === T.enemy || (S[v] === T.fighter && versus())) && S[v + TM] !== S[e + TM] && S[v + HP] > 0 && dist(S[v + X] - S[e + X], S[v + Z] - S[e + Z]) < px(q.zap) && S[v + SS] !== ST.down) { if (hurt(e, v, q.d, 'L', q.kx, 0, sign(S[v + X] - S[e + X]), 0, 'shock', null, o, 1)) { ev('arc', S[e + X], px(14), S[e + Z], slot(v), slot(e)); n--; } } } } return; }
	if (q.stay && S[e + F] % q.stay === 0) clearMask(e);
	for (let i = 0; i < NE; i++) {
		const v = eb(i), vt = S[v]; if ((vt !== T.enemy && vt !== T.fighter && vt !== T.prop) || v === by || seen(e, v)) continue;
		if (vt !== T.prop && S[v + TM] === S[e + TM]) continue; if (vt === T.prop && (S[e + TM] === 1 || q.cloud)) continue;
		if (S[v + IV] > 0 || S[v + SS] === ST.down || S[v + SS] === ST.ko || S[v + HP] <= 0) continue;
		const pq = vt === T.prop ? PROPS[S[v + K]] : null, hw = pq ? pq.hw : 13;
		if (abs(S[v + X] - S[e + X]) > px(q.r + hw) || abs(S[v + Z] - S[e + Z]) > px(pq?.wall ? 300 : 12 + (q.r >> 1)) || S[e + Y] + px(q.r) < S[v + Y] || S[e + Y] - px(q.r) > S[v + Y] + px(S[v + HH])) continue;
		mark(e, v);
		if (q.cloud) { status(v, q.fx, o); if (S[v + SS] === ST.idle || S[v + SS] === ST.walk) { setSt(v, ST.hurt); S[v + SN] = 24; } continue; }
		const r = hurt(e, v, q.d, q.re, q.kx, q.ky, S[e + VX] ? sign(S[e + VX]) : sign(S[v + X] - S[e + X]), 0, q.fx || '', null, o);
		// Whoever threw it and is still in the throw can carry on from the hit.
		if (r && r < 3 && o >= 0 && vt !== T.prop && S[by + SS] === ST.attack && MOVES[S[by + MV]].pr) S[by + HC] = 1;
		if (r === 3) { S[e + TM] = S[v + TM]; S[e + OW] = slot(v) + 1; S[e + VX] = div(-S[e + VX] * 14, 10); S[e + LIFE] = q.life; clearMask(e); return; }
		if (r && q.item && !(pq && !pq.solid && !pq.wall)) return itemLand(e, by, o);
		if (r && q.boom) { burst(e, by, o, q); S[e] = T.none; return; }
		if (r && !q.pierce) { if (q.puddle) puddle(S[e + X], S[e + Z], q.puddle, S[e + TM] === 1 ? 9 : S[e + OW] || 9); ev('fizz', S[e + X], S[e + Y], S[e + Z], S[e + K]); if (S[e + BN] > 0 && !q.puddle) { S[e + BN]--; S[e + VX] = -(S[e + VX] >> 1); S[e + VY] = v10(36); } else S[e] = T.none; return; }
	}
}
// Gadgets. One spark past any of them and they all go off.
function near(e, q, o) { for (let i = NP; i < NE; i++) { const g = eb(i); if (S[g] === T.shot && SHOTS[S[g + K]].gadget && S[g + OW] === S[e + OW] && S[g + F] > 6 && !seen(e, g) && abs(S[g + X] - S[e + X]) < px(24) && abs(S[g + Z] - S[e + Z]) < px(34)) { for (let j = NP; j < NE; j++) if (S[eb(j)] === T.shot) mark(e, eb(j)); setoff(S[e + OW]); return; } } }
export function setoff(ow) {
	if (ow <= NP && !FIGHTERS[S[pb(ow - 1) + P.ch]].gadgets) return;
	let n = 0; for (let i = NP; i < NE; i++) { const g = eb(i); if (S[g] !== T.shot || !SHOTS[S[g + K]].gadget || S[g + OW] !== ow) continue; const q = SHOTS[S[g + K]], o = ow <= NP ? ow - 1 : -1; n++; ev('boom', S[g + X], px(14), S[g + Z], q.blast); S[g + LIFE] = max(2, S[g + LIFE] - q.wear);
		for (let k = 0; k < NE; k++) { const v = eb(k); if ((S[v] === T.enemy || S[v] === T.fighter) && S[v + TM] !== S[g + TM] && S[v + HP] > 0 && S[v + Y] < px(90) && dist(S[v + X] - S[g + X], S[v + Z] - S[g + Z]) < px(q.blast) && hurt(g, v, q.bd, 'U', 6, 56, sign(S[v + X] - S[g + X]), 2, 'shock', null, o)) ev('arc', S[g + X], px(14), S[g + Z], k, i); } }
	if (n && ow <= NP) rule(eb(ow - 1), RULE.setoff);
}
function burst(e, by, o, q) {
	ev('boom', S[e + X], S[e + Y] + px(10), S[e + Z], q.boom);
	for (let i = 0; i < NE; i++) { const v = eb(i), vt = S[v]; if ((vt !== T.enemy && vt !== T.fighter && vt !== T.prop) || (vt !== T.prop && S[v + TM] === S[e + TM]) || (vt === T.prop && S[e + TM] === 1) || seen(e, v)) continue; if (dist(S[v + X] - S[e + X], S[v + Z] - S[e + Z]) < px(q.boom) && S[v + Y] < S[e + Y] + px(60)) hurt(e, v, div(q.d * 7, 10), 'K', q.kx, max(34, q.ky), sign(S[v + X] - S[e + X]), 2, q.fx || '', null, o, 1); }
}

// ---- things lying around
export function pickStep(e) {
	const k = S[e + K], q = PICKS[k]; if (S[e + E.ld] > 0) S[e + E.ld]--; S[e + F]++;
	S[e + X] = clamp(S[e + X] + S[e + VX], max(px(10), S[G.scroll] ? S[G.cam] + px(16) : 0), S[G.rw] - px(10)); S[e + Y] += S[e + VY]; S[e + VY] -= 60; if (S[e + Y] <= 0) { S[e + Y] = 0; S[e + VY] = S[e + VY] < -300 ? -(S[e + VY] >> 1) : 0; S[e + VX] = div(S[e + VX] * 7, 10); }
	if (k < 2 && S[e + F] > 900) { S[e] = T.none; return; }
	if (S[e + E.ld] > 0) return;
	let best = 0, bd = 1e9; for (let i = 0; i < NP; i++) { const v = eb(i); if (!S[pb(i)] || S[v + HP] <= 0 || S[v + SS] === ST.out) continue; const d = dist(S[v + X] - S[e + X], S[v + Z] - S[e + Z]); if (d < bd) { bd = d; best = v; } }
	if (!best) return; const i = pi(best), mag = k === IK.envelope ? 0 : pas(i, 'mag') + (k < 2 ? 16 : 0);
	if (mag && bd < px(mag) && bd > px(8)) { S[e + X] += clamp(S[best + X] - S[e + X], -px(3), px(3)); S[e + Z] += clamp(S[best + Z] - S[e + Z], -px(2), px(2)); }
	if (bd > px(20) || S[best + Y] > px(30)) return;
	if (q.heal && S[best + HP] >= S[best + MHP] && nplay() > 1) return;
	if (q.v) { let n = q.v * (100 + pas(i, 'csh') + (S[G.env] === i + 1 ? 25 : 0)); S[pb(i) + P.pick] += n; n = div(S[pb(i) + P.pick], 100); S[pb(i) + P.pick] -= n * 100; S[G.money] += n; stat(i, STAT.coins, n); }
	if (q.heal) { heal(best, div(q.heal * (100 + pas(i, 'fod')), 100)); stat(i, STAT.food); }
	if (q.meter) meter(i, SEG);
	if (k === IK.envelope) { S[G.env] = i + 1; S[G.seenenv] = 1; }
	if (k === IK.token) S[G.gold]++;
	ev('pick', S[e + X], S[e + Y] + px(20), S[e + Z], k, i); S[e] = T.none;
}
