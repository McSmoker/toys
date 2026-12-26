// How the crowd thinks, what the bosses do with their rooms, and what the rooms do on their own.
import { S, G, P, E, T, ST, SEG, MODE, SC, NP, NE, pb, eb, slot, ev, rnd, rr, chance, div, abs, min, max, clamp, sign, dist, isin, icos } from './core.js';
import { MOVES, FIGHTERS } from './moves.js';
import { ENEMIES, EK, ELITES, SK, PROPS, PK, IK } from './things.js';
import { DIFFS } from './floors.js';
import { px, v10, VIEW, DEPTH, FLG, HAZ, versus, isP, pi, setSt, startMove, letGo, attack, move, missile, hurt, wave, die, spawnFoe, spawnProp, spawnPick, spawnHaz, shoot, puddle, status, foeOf, bounds, crash, rob, foes, rule, RULE } from './body.js';
import { timers } from './player.js';

const { k: K, x: X, y: Y, z: Z, vx: VX, vy: VY, vz: VZ, fc: FC, st: SS, f: F, mv: MV, hp: HP, mhp: MHP, hs: HS, sn: SN, iv: IV, cd: CD, ai: AI, a1: A1, a2: A2, a3: A3, tg: TG, el: EL, bf: BF, sl: SL, sh: SH, gd: GD, ph: PH, dt: DT, hc: HC, fl: FL } = E;

// Who is swinging right now. The crowd only gets so many turns at once, and one more for each extra player.
let busy = 0;
export function countTurns() { busy = 0; for (let i = NP; i < NE; i++) { const e = eb(i); if (S[e] === T.enemy && S[e + HP] > 0 && (S[e + AI] === 1 || (S[e + SS] === ST.attack && S[e + F] < 60))) busy += ENEMIES[S[e + K]].tok; } }
const turns = () => DIFFS[S[G.diff]].tok + S[G.nstart];

function pickTarget(e) {
	let best = -1, bd = 1e9;
	for (let i = 0; i < NP; i++) { const v = eb(i); if (!S[pb(i)] || S[v + HP] <= 0 || S[v + SS] >= ST.ko && S[v + SS] <= ST.out && S[v + SS] !== ST.dizzy) continue; let d = dist(S[v + X] - S[e + X], S[v + Z] - S[e + Z]); if (S[G.env] === i + 1) d = div(d * 55, 100); if (S[e + TG] === i + 1) d = div(d * 85, 100); if (d < bd) { bd = d; best = i; } }
	S[e + TG] = best + 1; return best;
}
export function foeStep(e) {
	const q = ENEMIES[S[e + K]], el = ELITES[S[e + EL]];
	if (S[e + HS] > 0) { S[e + HS]--; return; }
	if (S[e + SH] > 0) { S[e + SH]--; if (S[e + SS] === ST.idle || S[e + SS] === ST.walk) { S[e + F]++; return; } }
	timers(e); S[e + F]++; if (S[e + CD] > 0) S[e + CD]--;
	if (S[e + BF] > 0 && S[e + CD] > 0 && S[G.tick] & 1) S[e + CD]--;
	if (S[e + GD] > 0 && S[G.tick] % (q.boss ? 6 : 4) === 0) S[e + GD]--;
	if (S[e + HP] <= 0 && !(S[e + FL] & FLG.rewarded)) die(e, S[e + E.lb] - 1);
	if (q.gim && S[G.scene] === SC.fight) gimmick(e, q);
	const st = S[e + SS];
	switch (st) {
		case ST.idle: case ST.walk: S[e + E.sc] = 0; S[e + E.sct] = 0; S[e + E.sb] = 0; if (S[e + HP] <= 0) { setSt(e, ST.down); break; } if (q.dummy) { S[e + VX] = 0; S[e + VZ] = 0; dummy(e); break; } think(e, q, el); break;
		case ST.attack: foeAttack(e, q, el); break;
		case ST.flee: { S[e + VX] = S[e + FC] * v10(30); if (--S[e + DT] <= 0 || S[e + X] < S[G.cam] - px(40) || S[e + X] > S[G.cam] + px(VIEW + 40)) { if (S[e + A2]) { S[e + A2] = 0; S[G.env] = 0; spawnPick(IK.envelope, clamp(S[e + X], S[G.cam] + px(40), S[G.cam] + px(600)), S[e + Z], 0, 60); } ev('escape', S[e + X], px(40), S[e + Z], slot(e)); S[e] = T.none; return; } break; }
		case ST.block: S[e + VZ] = 0; if (S[e + F] > S[e + SN]) setSt(e, ST.idle); break;
		case ST.hurt: if (S[e + F] >= S[e + SN]) { S[e + E.xt] = 0; setSt(e, ST.idle); S[e + CD] = max(S[e + CD], 12); } break;
		case ST.dizzy: S[e + VZ] = 0; if (S[e + F] >= S[e + SN]) { setSt(e, ST.idle); S[e + E.jg] = 0; if (q.boss) { S[e + IV] = 40; S[e + CD] = 30; } } break;
		case ST.land: if (S[e + F] > 10) setSt(e, ST.idle); break;
		case ST.down: S[e + E.jg] = 0; S[e + AI] = 0; if (S[e + HP] <= 0) { if (q.gim === 'twins' && twinDown(e)) break; if (S[e + F] > 34) S[e] = T.none; return; } if (S[e + F] > (q.boss ? 20 : 34)) { setSt(e, ST.getup); S[e + IV] = 14; } break;
		case ST.getup: if (S[e + F] > 16) { setSt(e, ST.idle); S[e + CD] = max(S[e + CD], 20); } break;
		case ST.spawn: if (S[e + F] > S[e + SN]) setSt(e, ST.idle); break;
		case ST.taunt: skillStep(e, q); break;
		case ST.held: if (S[e + HP] <= 0) letGo(e); break;
		case ST.ko: if (--S[e + DT] <= 0) { S[e + HP] = div(S[e + MHP] * 35, 100); S[e + FL] &= ~FLG.rewarded; setSt(e, ST.getup); S[e + IV] = 60; ev('revive', S[e + X], px(40), S[e + Z], slot(e)); } break;
	}
	if (S[e] !== T.enemy) return;
	if (S[e + SS] !== ST.ko) move(e);
	if (S[e + SS] === ST.air && S[e + FL] & FLG.missile) missile(e);
}
function dummy(e) { const i = pickTarget(e); if (i >= 0) S[e + FC] = S[eb(i) + X] > S[e + X] ? 1 : -1; if (S[G.mode] === MODE.train) trainDummy(e, i); if (S[e + SS] === ST.idle && S[e + F] > 90) S[e + HP] = S[e + MHP]; }
// Training options: stand, jump, block, attack
function trainDummy(e, i) { const o = S[G.t3 - 0 + 0] & 0; if (S[G.dmod] === 1 && S[e + F] % 70 === 60) { S[e + VY] = v10(58); S[e + Y] = 1; } if (S[G.dmod] === 2 && S[e + F] > 6) { setSt(e, ST.block); S[e + SN] = 8 + o; } if (S[G.dmod] === 3 && S[e + F] > 60 && i >= 0 && abs(S[eb(i) + X] - S[e + X]) < px(60)) startMove(e, ENEMIES[EK.clerk].mv[1]); }

function onScreen(e, m = 10) { const x = S[e + X] - S[G.cam]; return x > px(m) && x < px(VIEW - m); }
function think(e, q, el) {
	const t = pickTarget(e), D = DIFFS[S[G.diff]]; if (t < 0) { S[e + VX] = 0; S[e + VZ] = 0; return; }
	const v = eb(t), dx = S[v + X] - S[e + X], dz = S[v + Z] - S[e + Z], ax = abs(dx), face = dx >= 0 ? 1 : -1, n = slot(e);
	if (S[e + F] > 4 || S[e + AI] === 1) S[e + FC] = face;
	if (S[e + AI] === 9) { S[e + AI] = 0; if (q.thief) { S[e + DT] = 420; S[e + FC] = -face; setSt(e, ST.flee); ev('flee', S[e + X], px(50), S[e + Z], slot(e)); return; } }
	const sp = div(v10(q.spd) * (el ? el.spd * 100 : 100) * (S[e + BF] > 0 ? 130 : 100) * (S[e + SL] > 0 ? 45 : 100), 1000000);
	if (q.evade && S[v + SS] === ST.attack && S[v + F] < 5 && ax < px(70) && abs(dz) < px(24) && S[e + CD] < 200 && chance(q.evade)) { S[e + VX] = -face * v10(60); S[e + VZ] = v10(chance(50) ? 20 : -20); S[e + IV] = 12; ev('dodge', S[e + X], 0, S[e + Z], slot(e)); setSt(e, ST.land); return; }
	if (q.skill && S[e + A2] <= 0 && onScreen(e) && foes() > (q.skill === 'call' ? 0 : 1)) { if (q.skill !== 'heal' || hurtFriend(e)) { setSt(e, ST.taunt); S[e + VX] = 0; S[e + VZ] = 0; ev('skill', S[e + X], px(q.hh), S[e + Z], slot(e), S[e + K]); return; } } else if (q.skill && S[e + A2] > 0) S[e + A2]--;
	if (q.blink && S[e + CD] === 30 && ax > px(90)) { ev('puff', S[e + X], px(30), S[e + Z]); S[e + X] = clamp(S[v + X] - S[v + FC] * px(56), S[G.cam] + px(24), S[G.cam] + px(616)); S[e + Z] = S[v + Z]; ev('puff', S[e + X], px(30), S[e + Z]); S[e + CD] = 16; return; }
	// Waiting for a turn, or taking it
	if (S[e + AI] === 0 && S[e + CD] <= 0 && onScreen(e) && !(S[e + FL] & FLG.entering) && (q.boss || busy + q.tok <= turns())) { S[e + AI] = 1; S[e + A1] = q.thief ? S[e + A1] : 0; S[e + DT] = 200; busy += q.tok; }
	if (S[e + AI] === 1) {
		if (--S[e + DT] <= 0) { S[e + AI] = 0; S[e + CD] = 40; return; }
		if (!q.moves.length) return;
		let any = 0; const start = rnd(q.moves.length);
		for (let k = 0; k < q.moves.length; k++) {
			const j = (start + k) % q.moves.length, mv = MOVES[q.mv[j]]; if (q.boss && S[e + A3] === j && q.moves.length > 1 && k < q.moves.length - 1) continue;
			if (ax < px(mv.near) || ax > px(mv.far)) { continue; } any = 1; const ranged = mv.pr || mv.line; if (abs(dz) > px(ranged ? 12 : mv.z - 2)) continue;
			if (S[v + Y] > px(60) && !ranged) continue;
			startMove(e, mv.id); S[e + A3] = j; S[e + VX] = 0; S[e + VZ] = 0; return;
		}
		const far = max(...q.moves.map((m) => m.far)), goal = any ? 0 : ax > px(far) ? face : ax < px(q.moves[0].near) ? -face : face;
		S[e + VX] = q.still ? 0 : any && ax < px(80) ? 0 : goal * div(sp * 115, 100); S[e + VZ] = q.still ? 0 : clamp(dz >> 2, -div(sp * 8, 10), div(sp * 8, 10)); step(e, S[e + VX] || S[e + VZ]); return;
	}
	if (q.still) return;
	// Circling: everybody has their own spot around the target, so the crowd spreads out instead of stacking.
	const side = (n & 1 ? 1 : -1) * (n % 5 === 0 ? -1 : 1), keep = px(q.keep + (n * 7) % 26), wob = isin(S[G.tick] * 2 + n * 57) >> 1, gx = clamp(S[v + X] + side * keep + wob * 24, S[G.cam] + px(26), S[G.cam] + px(VIEW - 26)), gz = clamp(px(10 + (n * 29) % (DEPTH - 16)) + wob * 12, 0, px(DEPTH));
	let mx = gx - S[e + X], mz = gz - S[e + Z]; S[e + VX] = abs(mx) > px(8) ? sign(mx) * sp : 0; S[e + VZ] = abs(mz) > px(5) ? sign(mz) * div(sp * 6, 10) : 0;
	if (S[e + FL] & FLG.entering) { S[e + VX] = sign(S[G.cam] + px(320) - S[e + X]) * max(sp, v10(18)); }
	for (let k = NP; k < NE; k++) { const o = eb(k); if (o === e || S[o] !== T.enemy || S[o + HP] <= 0) continue; const ox = S[e + X] - S[o + X], oz = S[e + Z] - S[o + Z]; if (abs(ox) < px(24) && abs(oz) < px(9)) { S[e + VX] += (ox >= 0 ? 1 : -1) * 60; S[e + VZ] += (oz > 0 || (oz === 0 && k < n) ? 1 : -1) * 90; } }
	step(e, S[e + VX] || S[e + VZ]);
}
function step(e, m) { const w = m ? ST.walk : ST.idle; if (S[e + SS] !== w) { S[e + SS] = w; S[e + F] = 0; } }
function hurtFriend(e) { for (let i = NP; i < NE; i++) { const o = eb(i); if (o !== e && S[o] === T.enemy && S[o + HP] > 0 && S[o + HP] * 10 < S[o + MHP] * 7) return 1; } return 0; }
function skillStep(e, q) {
	S[e + VX] = 0; S[e + VZ] = 0;
	if (q.boss) { if (S[e + F] > 60) { setSt(e, ST.idle); S[e + CD] = 20; } return; }
	if (S[e + F] !== 54) { if (S[e + F] > 74) { setSt(e, ST.idle); S[e + A2] = q.every; } return; }
	ev('skilldo', S[e + X], px(40), S[e + Z], slot(e), S[e + K]);
	if (q.skill === 'call') { for (let n = 0; n < 2 && foes() < 16; n++) walkIn(EK.intern, n & 1, 0); return; }
	for (let i = NP; i < NE; i++) { const o = eb(i); if (o === e || S[o] !== T.enemy || S[o + HP] <= 0 || dist(S[o + X] - S[e + X], S[o + Z] - S[e + Z]) > px(260)) continue; if (q.skill === 'buff') S[o + BF] = 480; else { const h = div(S[o + MHP] * (ENEMIES[S[o + K]].boss ? 3 : 30), 100); S[o + HP] = min(S[o + MHP], S[o + HP] + h); ev('heal', S[o + X], px(60), S[o + Z], h, slot(o)); } }
}
// Come in from the side of the screen (or out of a lift, or down on a parachute).
export function walkIn(k, right, elite) {
	const q = ENEMIES[k], e = spawnFoe(k, right ? S[G.cam] + px(VIEW + 24 + rnd(40)) : S[G.cam] - px(24 + rnd(40)), px(rr(8, DEPTH - 6)), 0, elite); if (e < 0) return e;
	S[e + FC] = right ? -1 : 1; S[e + FL] |= FLG.entering; S[e + X] = clamp(S[e + X], px(6), S[G.rw] + px(60));
	if (S[e + X] <= px(8) && !right && S[G.cam] < px(30)) { S[e + X] = S[G.cam] + px(VIEW + 20); S[e + FC] = -1; }
	if (q.chute || (q.fly && chance(50))) { S[e + X] = S[G.cam] + px(rr(60, 580)); S[e + Y] = px(230); if (!q.fly) setSt(e, ST.air); S[e + FL] = (S[e + FL] | FLG.safe) & ~FLG.entering; }
	return e;
}

function foeAttack(e, q, el) {
	const mv = MOVES[S[e + MV]], f = S[e + F], D = DIFFS[S[G.diff]]; S[e + AI] = 0;
	if (f < mv.su && S[e + TG] && f < mv.su - 8) { const v = eb(S[e + TG] - 1); if (!q.still) S[e + FC] = S[v + X] >= S[e + X] ? 1 : -1; if (mv.line || mv.pr) S[e + VZ] = clamp((S[v + Z] - S[e + Z]) >> 3, -v10(6), v10(6)); }
	if (S[e + BF] > 0 && f < mv.su && f & 1) S[e + F]++;
	if (mv.v) for (let n = 0; n < mv.v.length; n++) { const w = mv.v[n], nx = mv.v[n + 1]; if (f === w[0] || (nx && f > w[0] && f < nx[0] && S[e + Y] <= 0)) { S[e + VX] = S[e + FC] * v10(w[1]); if (f === w[0] && w[2]) { S[e + VY] = v10(w[2]); S[e + Y] = 1; if (mv.land && S[e + TG]) S[e + VX] = clamp(div(S[eb(S[e + TG] - 1) + X] - S[e + X], 40), -v10(80), v10(80)); } } }
	attack(e); if (S[e + SS] !== ST.attack) return;
	if (mv.land && S[e + Y] > 0 && f >= mv.su + mv.ac) S[e + F] = mv.su + mv.ac - 1;
	if (mv.thru && f > mv.su && !onScreen(e, -50)) { S[e + F] = mv.len; S[e + FC] *= -1; S[e + X] = clamp(S[e + X], S[G.cam] - px(40), S[G.cam] + px(VIEW + 40)); S[e + FL] |= FLG.entering; }
	if (S[e + F] >= mv.len) {
		setSt(e, ST.idle); const ph = q.boss ? S[e + PH] : 0; let c = q.boss ? 62 - ph * 12 : rr(70, 150); c = div(c * D.cd * (el ? el.cd * 100 : 100), 10000); c = div(c * 100, 100 + S[G.floor] * 4); S[e + CD] = max(q.boss ? 14 : 24, c);
	}
}

// ---------------------------------------------------------------- bosses
function adds(k, n) { for (let i = 0; i < n && foes() < 12; i++) walkIn(k, i & 1 ^ rnd(2), 0); }
function twinDown(e) {
	let other = -1; for (let i = NP; i < NE; i++) { const o = eb(i); if (o !== e && S[o] === T.enemy && ENEMIES[S[o + K]].gim === 'twins') other = o; }
	if (other < 0 || S[other + HP] <= 0 || S[other + SS] === ST.ko) { if (other >= 0 && S[other + SS] === ST.ko) { setSt(other, ST.down); S[other + F] = 20; S[other + K + 0] = S[other + K]; S[other + DT] = 0; } return 0; }
	setSt(e, ST.ko); S[e + DT] = 660; ev('twin', S[e + X], px(40), S[e + Z], slot(e)); return 1;
}
function mark(k, x, z, r, d) { const h = spawnHaz(k, clamp(x, S[G.cam] + px(16), S[G.cam] + px(624)), clamp(z, 0, px(DEPTH)), r, d); if (h >= 0) S[h + E.life] = 70; return h; }
function gimmick(e, q) {
	const hp = S[e + HP], ph = S[e + PH], t = ++S[G.hz1]; if (hp <= 0) return;
	const want = min(q.phases - 1, div((S[e + MHP] - hp) * q.phases, S[e + MHP]));
	if (want > ph && S[e + SS] !== ST.air && S[e + SS] !== ST.held) { S[e + PH] = want; letGo(e); setSt(e, ST.taunt); S[e + IV] = 60; S[e + VX] = 0; wave(e, S[e + X], S[e + Z], 100, 3, ''); ev('phase', S[e + X], px(q.hh), S[e + Z], slot(e), want); if (q.calls) adds(EK[q.calls], want + (S[G.nstart] > 1 ? 1 : 0) + (S[G.nstart] > 3 ? 1 : 0)); if (q.gim === 'gates') for (const x of [230, 530]) spawnProp(PK.gate, px(x), px(54)); return; }
	const tp = () => { let n = rnd(4); for (let i = 0; i < 4; i++) { const j = (n + i) & 3; if (S[pb(j)] && S[eb(j) + HP] > 0) return eb(j); } return -1; };
	switch (q.gim) {
		case 'gates': { // charge him into a turnstile and he sees stars
			if (S[e + SS] === ST.attack && MOVES[S[e + MV]].crash && S[e + F] > MOVES[S[e + MV]].su) for (let i = NP; i < NE; i++) { const o = eb(i); if (S[o] === T.prop && S[o + K] === PK.gate && abs(S[o + X] - S[e + X]) < px(34)) { S[o + HP] = 0; ev('break', S[o + X], px(20), S[o + Z], PK.gate, 1); S[o] = T.none; crash(e); return; } }
			break; }
		case 'belts': if (t % 420 === 0) { for (let i = NP; i < NE; i++) { const o = eb(i); if (S[o] === T.hazard && S[o + K] === HAZ.belt) S[o + A1] = -S[o + A1]; } ev('belt', S[G.cam] + px(320), 0, px(54)); } if (t % (300 - ph * 80) === 0) { const v = tp(); if (v >= 0) mark(HAZ.tile, S[v + X], S[v + Z], 26, 13); } break;
		case 'buffet': { // he eats between rounds, so take away the food
			if (S[e + SS] === ST.taunt) { S[e + A2] = 1; break; }
			if (t % 540 === 0 && hp * 10 < S[e + MHP] * 9 && S[e + SS] !== ST.dizzy) for (let i = NP; i < NE; i++) { const o = eb(i); if (S[o] === T.prop && S[o + K] === PK.buffet) { S[e + HP] = min(S[e + MHP], hp + div(S[e + MHP] * 7, 100)); S[e + X] = clamp(S[o + X] + px(30), S[G.cam] + px(30), S[G.cam] + px(610)); S[e + Z] = S[o + Z]; ev('eat', S[e + X], px(60), S[e + Z], slot(e)); setSt(e, ST.taunt); break; } }
			if (ph && t % (360 - ph * 90) === 0) puddle(S[G.cam] + px(rr(80, 560)), px(rr(10, 100)), 'soup', 9); break; }
		case 'stamps': { let hr = 0; for (let i = NP; i < NE; i++) if (S[eb(i)] === T.enemy && S[eb(i) + K] === EK.hr && S[eb(i) + HP] > 0) hr = 1; S[e + A2] = hr; if (t % (290 - ph * 50) === 0) { for (let i = 0; i < NP; i++) if (S[pb(i)] && S[eb(i) + HP] > 0) mark(HAZ.stamp, S[eb(i) + X] + S[eb(i) + VX] * 20, S[eb(i) + Z], 28, 12); } break; }
		case 'floorzap': { let r = 0; for (let i = NP; i < NE; i++) if (S[eb(i)] === T.enemy && S[eb(i) + K] === EK.rack && S[eb(i) + HP] > 0) r++; S[e + A2] = r; S[e + FC] = -1;
			if (t === 2 || (S[e + SS] === ST.taunt && S[e + F] === 50)) for (const [x, z] of [[180, 14], [400, 96]]) { const o = spawnFoe(EK.rack, px(x + rr(-30, 30)), px(z)); if (o >= 0) { S[o + IV] = 30; ev('puff', S[o + X], px(30), S[o + Z]); } }
			if (t % (260 - ph * 50) === 0) { const odd = rnd(2); for (let n = 0; n < 5; n++) if ((n & 1) === odd) { const h = spawnHaz(HAZ.zap, px(70 + n * 130), px(54), 1, 0); if (h >= 0) S[h + E.life] = 130; } } break; }
		case 'traffic': if (t % (330 - ph * 70) === 0) { const v = tp(); if (v >= 0) { const h = spawnHaz(HAZ.cars, S[G.cam] + px(VIEW + 60), S[v + Z], 1, 0); if (h >= 0) S[h + E.life] = 200; } } break;
		case 'board': if (t % (520 - ph * 90) === 0) { const m = S[G.hz2]++ % 3; ev('motion', S[G.cam] + px(320), px(90), px(20), m); if (m === 0) for (let n = 0; n < 4 + ph * 2; n++) { const h = mark(HAZ.stamp, S[G.cam] + px(rr(40, 600)), px(rr(6, 104)), 28, 13); if (h >= 0) S[h + E.life] = 60 + n * 12; } else if (m === 1) adds(EK.share, 1 + (S[G.nstart] > 2 ? 1 : 0)); else for (const x of [160, 480]) { const h = spawnHaz(HAZ.laser, S[G.cam] + px(x), px(54), 1, x < 320 ? 1 : -1); if (h >= 0) S[h + E.life] = 240; } } break;
		case 'clock': {
			if (S[e + A2] > 0) { if (S[e + SS] !== ST.taunt) { S[e + A2] = 0; ev('clockstop', S[e + X], px(60), S[e + Z]); break; } S[e + F] = min(S[e + F], 40); if (--S[e + A2] === 0) { S[e + HP] = min(S[e + MHP], S[e + HP] + div(S[e + MHP] * 9, 100)); ev('rewind', S[e + X], px(60), S[e + Z]); for (let i = 0; i < NP; i++) S[pb(i) + P.meter] = max(0, S[pb(i) + P.meter] - SEG); setSt(e, ST.idle); } break; }
			if (t % 780 === 0 && ph && S[e + SS] !== ST.dizzy && S[e + SS] !== ST.air) { setSt(e, ST.taunt); S[e + A2] = 130; S[e + GD] = max(S[e + GD], 60); ev('clockup', S[e + X], px(80), S[e + Z], slot(e)); break; }
			if (t % 600 === 300) { const h = spawnHaz(HAZ.clock, S[G.cam] + px(320), px(54), 1, 0); if (h >= 0) S[h + E.life] = 300; }
			if (ph > 1 && t % 200 === 0) { const v = tp(); if (v >= 0) mark(HAZ.bombs, S[v + X], S[v + Z], 34, 14); }
			break; }
	}
}

// A puddle. If it belongs to somebody who owns the floor, they glide on it and everybody else loses their feet.
function wet(e, v) {
	const o = S[e + E.ow] - 1, own = o >= 0 && o < NP && S[pb(o)] && FIGHTERS[S[pb(o) + P.ch]].slick; if (S[v + E.wt] < 30 && !(own && o === slot(v))) S[v + E.wt] = 120; if (!own) return 0;
	if (o === slot(v)) { S[v + E.gl] = 8; return 1; } if (S[v + E.tm] === S[eb(o) + E.tm]) return 1; S[v + E.pu] = 6;
	const boss = S[v] === T.enemy && ENEMIES[S[v + K]].boss; if (boss || S[v + E.slp] > 0 || S[v + IV] > 0 || (S[v + SS] !== ST.walk && S[v + SS] !== ST.run) || (versus() && S[v + SS] !== ST.run)) return 1;
	S[v + E.slp] = 170; setSt(v, ST.air); S[v + VY] = v10(28); S[v + Y] = 1; S[v + VX] = S[v + VX] >> 1; S[v + E.lb] = o + 1; ev('slip', S[v + X], 0, S[v + Z], slot(v)); rule(eb(o), RULE.slip); return 1;
}

// ---------------------------------------------------------------- hazards. They hurt everybody, which is an opportunity.
export function hazStep(e) {
	const k = S[e + K], x = S[e + X], z = S[e + Z], t = ++S[e + F], temp = S[e + E.life] > 0;
	if (temp && --S[e + E.life] <= 0) { S[e] = T.none; return; }
	if (!temp && !S[G.scroll] && (x < S[G.cam] - px(200) || x > S[G.cam] + px(VIEW + 200))) { S[e + F] = 0; return; }
	const each = (f) => { for (let i = 0; i < NE; i++) { const v = eb(i); if ((S[v] === T.fighter || S[v] === T.enemy) && S[v + HP] > 0 && S[v + SS] !== ST.ko && S[v + SS] !== ST.out && !(S[v] === T.enemy && (ENEMIES[S[v + K]].fly || ENEMIES[S[v + K]].still))) f(v); } };
	const hit = (v, d, re, kx, ky, dir, fx = '') => { const n = slot(v), w = S[e + E.h0 + div(n, 30)]; if ((w >> n % 30) & 1) return; S[e + E.h0 + div(n, 30)] = w | (1 << n % 30); if (S[v] === T.enemy && ENEMIES[S[v + K]].boss) d = d >> 1; else if (S[v] === T.enemy) d *= 2; hurt(e, v, d, re, kx, ky, dir, 2, fx, null, S[v] === T.enemy ? S[v + E.lb] - 1 : -1, 1); };
	const reset = () => { S[e + E.h0] = S[e + E.h1] = S[e + E.h2] = 0; };
	S[e + E.tm] = 9;
	switch (k) {
		case HAZ.laser: { const c = t % 210; if (temp) { S[e + X] += S[e + A2] * v10(12); } if (c === 1) reset(); if (c === 100) ev('laser', x, 0, z); if (c > 110 && c < 190) each((v) => { if (abs(S[v + X] - S[e + X]) < px(10) && S[v + Y] < px(70)) { hit(v, 10, 'K', 40, 32, S[v + X] >= S[e + X] ? 1 : -1, 'shock'); } }); break; }
		case HAZ.belt: each((v) => { if (abs(S[v + X] - x) < px(110) && S[v + Y] <= 0 && S[v + SS] !== ST.held) S[v + X] += S[e + A1] * 210; }); for (let i = NP; i < NE; i++) { const v = eb(i); if ((S[v] === T.prop && !PROPS[S[v + K]].wall) || S[v] === T.pick) if (abs(S[v + X] - x) < px(110) && S[v + Y] <= 0) S[v + X] = clamp(S[v + X] + S[e + A1] * 210, px(20), S[G.rw] - px(20)); } break;
		case HAZ.fork: { const c = t % 460; if (c === 1) { reset(); S[e + Z] = px(rr(14, 94)); S[e + A1] = chance(50) ? 1 : -1; } if (c === 60) ev('horn', S[e + A1] > 0 ? S[G.cam] : S[G.cam] + px(VIEW), 0, S[e + Z], k); if (c > 130 && c < 290) { S[e + A2] = (S[e + A1] > 0 ? S[G.cam] - px(60) : S[G.cam] + px(VIEW + 60)) + S[e + A1] * (c - 130) * px(5); each((v) => { if (abs(S[v + X] - S[e + A2]) < px(38) && abs(S[v + Z] - S[e + Z]) < px(15) && S[v + Y] < px(40)) hit(v, 14, 'W', 80, 40, S[e + A1]); }); for (let i = NP; i < NE; i++) { const v = eb(i); if (S[v] === T.prop && !PROPS[S[v + K]].wall && abs(S[v + X] - S[e + A2]) < px(34) && abs(S[v + Z] - S[e + Z]) < px(15)) { S[v + HP] = 0; ev('break', S[v + X], px(20), S[v + Z], S[v + K], 1); S[v] = T.none; } } } else S[e + A2] = -px(999); break; }
		case HAZ.oil: case HAZ.water: case HAZ.soup: each((v) => { if (S[v + Y] > 0 || dist(S[v + X] - x, (S[v + Z] - z) * 2) > px(k === HAZ.oil ? 46 : 34)) return; if (k === HAZ.water) { if (wet(e, v)) return; } else if (k === HAZ.soup) { if (S[e + E.ow] === 1 && S[v] === T.fighter) return; if (S[v + E.br] <= 0) { status(v, 'burn', -1); ev('sizzle', S[v + X], 0, S[v + Z]); } } if (k !== HAZ.soup && ((S[v] === T.fighter && S[v + SS] === ST.run && t % 9 === 0 && S[v + IV] <= 0) || (S[v] === T.enemy && k === HAZ.oil && S[v + SS] === ST.walk && t % 90 === slot(v) % 90 && !ENEMIES[S[v + K]].boss))) { setSt(v, ST.air); S[v + VY] = v10(26); S[v + Y] = 1; S[v + VX] = sign(S[v + VX]) * v10(48); ev('slip', S[v + X], 0, S[v + Z], slot(v)); } }); break;
		case HAZ.steam: { const c = t % 200; if (c === 1) reset(); if (c === 90) ev('hiss', x, 0, z); if (c > 100 && c < 160) each((v) => { if (abs(S[v + X] - x) < px(24) && abs(S[v + Z] - z) < px(26) && S[v + Y] < px(60)) hit(v, 6, 'U', 10, 52, S[v + X] >= x ? 1 : -1, 'burn'); }); break; }
		case HAZ.tile: case HAZ.stamp: case HAZ.bombs: {
			if (!temp) { if (t % 260 === 200) { const c = [0, 1, 2, 3].filter((i) => S[pb(i)] && S[eb(i) + HP] > 0 && abs(S[eb(i) + X] - x) < px(330)); if (c.length) { const v = eb(c[rnd(c.length)]); mark(k, S[v + X], S[v + Z], k === HAZ.bombs ? 36 : 24, 11); } } break; }
			if (S[e + E.life] === 8) { const r = S[e + A1]; ev(k === HAZ.stamp ? 'stamp' : k === HAZ.bombs ? 'boom' : 'tile', x, 0, z, r); each((v) => { if (dist(S[v + X] - x, S[v + Z] - z) < px(r) && S[v + Y] < px(50)) hit(v, S[e + A2], 'S', 14, -40, S[v + X] >= x ? 1 : -1, k === HAZ.bombs ? 'burn' : ''); }); for (let i = NP; i < NE; i++) { const v = eb(i); if (S[v] === T.prop && !PROPS[S[v + K]].wall && dist(S[v + X] - x, S[v + Z] - z) < px(r)) { S[v + HP] = 0; ev('break', S[v + X], px(20), S[v + Z], S[v + K], 1); S[v] = T.none; } } } break; }
		case HAZ.zap: { const c = temp ? 130 - S[e + E.life] : (t + (x >> 8)) % 240; if (c === 1) reset(); if (c === 50) ev('zapwarn', x, 0, z); if (c > 70 && c < 125) { if (c === 71) ev('zapon', x, 0, z); each((v) => { if (abs(S[v + X] - x) < px(38) && S[v + Y] < px(8)) hit(v, 9, 'D', 0, 0, 1, 'shock'); }); } break; }
		case HAZ.cars: { // things coming the other way
			const every = [260, 150, 340, 300][S[e + A1]] || 260;
			if (!temp) { if (t % every === every - 1) { const lane = rnd(3), h = spawnHaz(HAZ.cars, S[G.cam] + px(VIEW + 60), px(16 + lane * 38), 1, 0); if (h >= 0) { S[h + E.life] = 200; S[h + E.pal] = rnd(4); } } break; }
			if (t === 2) ev('horn', S[G.cam] + px(VIEW), 0, z, k); if (t > 60) { S[e + X] -= px(7); each((v) => { if (abs(S[v + X] - S[e + X]) < px(44) && abs(S[v + Z] - z) < px(16) && S[v + Y] < px(34)) hit(v, 14, 'W', 90, 44, -1); }); for (let i = NP; i < NE; i++) { const v = eb(i); if (S[v] === T.prop && abs(S[v + X] - S[e + X]) < px(40) && abs(S[v + Z] - z) < px(16)) { ev('break', S[v + X], px(20), S[v + Z], S[v + K], -1); S[v] = T.none; } } } break; }
		case HAZ.clock: { const a = t * 2; S[e + A3] = a; if (t % 60 === 0) { reset(); ev('tick', x, 0, z); } if (t < 40) break; const cx = icos(a), sz = isin(a); each((v) => { if (S[v + Y] > px(12)) return; const dx = S[v + X] - x, dz = (S[v + Z] - z) * 2, along = (dx * cx + dz * sz) / 256, off = (dx * sz - dz * cx) / 256; if (along > px(12) && along < px(130) && abs(off) < px(12)) hit(v, 10, 'K', 40, 40, dx >= 0 ? 1 : -1); }); break; }
	}
}
