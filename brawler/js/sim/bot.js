// Computer players. Outside the simulation: a bot looks at the state and presses buttons, like anybody else.
import { G, P, E, T, ST, SC, SEG, FULL, B, MODE, NP, NE, pb, eb } from './core.js';
import { FIGHTERS, MOVES } from './moves.js';
import { ENEMIES, SHOTS, PROPS, IK, SHOP } from './things.js';
import { SHOP0 } from './core.js';
import { HAZ } from './body.js';

// skill 0 mashes, 1 plays, 2 plays well. A plan is a list like 'J J K FJ': buttons, and motions with a button. They press
// real directions for every motion, slower and sloppier when they are worse at it.
export const newBot = (skill = 1, seed = 1) => ({ skill, r: (seed * 2654435761) >>> 0 || 1, plan: [], q: [], at: 0, hold: 0, wait: 0, last: 0, think: 0, side: 1, guard: 0, seen: 0, ang: 0 });
const R = (m, n) => { m.r ^= m.r << 13; m.r >>>= 0; m.r ^= m.r >>> 17; m.r ^= m.r << 5; m.r >>>= 0; return m.r % n; };
const PLANS = [['J J J', 'J J J J', 'J K', 'J J K', 'K L', 'O>', 'I', 'J J J J'], ['J J J J', 'J J K L', 'J K FJ', 'J J K BJ', 'K L', 'I', 'K ^L jump J K', 'J K DJ', 'J J K FK', 'J K BK'], ['J J K L FJ', 'J J K BK', 'K ^L jump J K L', 'J K FK', 'J J K DK', 'I', 'K BJ', 'J K L DJ']];
const BTN = { J: B.weak, K: B.medium, L: B.heavy, I: B.grab, O: B.super };
// Turn one word of a plan into presses, tick by tick.
function press(m, tok, fc) {
	const F = fc > 0 ? B.R : B.L, K = F ^ 3, q = m.q, hold = (v, n) => { while (n-- > 0) q.push(v); }, n = () => (m.skill === 2 ? 2 + R(m, 2) : m.skill === 1 ? 3 + R(m, 5) : 5 + R(m, 6));
	if (tok === 'jump') return hold(B.jump, 4); if (tok === 'jump>') return hold(B.jump | F, 5); if (tok === 'dash') { q.push(F | B.dodge); return hold(F, 3); } if (tok === 'head') return hold(F, 16); if (tok === '.' || tok === 'hold' || tok === 'guard' || tok === 'counter' || tok === 'run') return;
	if (tok[0] === 'O' && tok[1]) return q.push(B.super | { '>': F, '<': K, v: B.D }[tok[1]], { '>': F, '<': K, v: B.D }[tok[1]], 0);
	const b = BTN[tok[tok.length - 1]], g = tok.length > 1 ? tok[0] : '';
	if (g === 'D') { hold(B.D, n()); hold(0, n()); hold(B.D, 1 + R(m, 3)); q.push(B.D | b, b, 0); } else if (g === 'F' || g === 'B') { const to = g === 'F' ? F : K; hold(B.D, n()); if (m.skill === 2 || R(m, 3)) hold(B.D | to, n()); hold(to, 1 + R(m, m.skill === 2 ? 2 : 6)); q.push(to | b, b, 0); } else { q.push(b | { '^': B.U, '>': F, '<': K, '': 0 }[g], b, 0); }
}

export function botInput(s, i, m) {
	const p = pb(i), e = eb(i); if (!s[p]) return 0;
	const tap = (b) => (m.last & b ? 0 : b), out = (v) => { const e = eb(i), k = s[e + E.x] * 7 + s[e + E.z]; m.still = k === m.key && v & 15 ? (m.still || 0) + 1 : 0; m.key = k; if (m.still > 40) { m.jig = 40; m.up = !m.up; m.still = 0; } if (m.jig > 0) { m.jig--; v = (v & ~15) | (m.up ? B.U : B.D) | (m.jig > 20 ? (v & 3) ^ 3 : v & 3); } return (m.last = v); };
	const scene = s[G.scene], t = s[G.tick];
	if (scene !== SC.fight && scene !== SC.vsend) {
		if (t % 24 !== (i * 5) % 24) return out(0);
		if (scene === SC.choose) return out(m.choice === 2 || (m.choice === undefined && R(m, 4) === 0) ? B.medium : B.weak);
		if (scene === SC.shop) { if (s[p + P.ready]) return out(0); if (!s[p + P.sel]) return out(R(m, 2) ? B.weak : B.R); if (s[p + P.cur] === 6) { for (let n = 0; n < 6; n++) { const q = SHOP[s[pb(0) + SHOP0 + n]]; if (q && q.cost <= s[G.money] && R(m, 3) === 0 && (q.id === 'perk' || q.id === 'sick' || (q.id === 'round'))) { return out(B.U); } } return out(R(m, 2) ? B.weak : B.dodge); } return out(R(m, 3) ? (R(m, 2) ? B.weak : B.R) : B.dodge); }
		if (scene === SC.vote) return out(s[p + P.vote] ? B.weak : R(m, 2) ? B.L : B.R);
		if (scene === SC.over && s[G.end] === 9) return out(m.quit && s[G.mode] !== MODE.endless ? B.medium : B.weak);
		return out(B.weak);
	}
	if (s[p + P.dead]) return 0;
	if (m.q.length) return (m.last = m.q.shift());
	const st = s[e + E.st], x = s[e + E.x], z = s[e + E.z], fc = s[e + E.fc], f = FIGHTERS[s[p + P.ch]], M = f.mv, team = s[e + E.tm]; let v = 0;
	if (st === ST.ko) return out(t % 40 === 0 && s[G.lives] > 0 && s[e + E.f] > (s[G.nstart] > 1 ? 500 : 60) ? B.weak : 0);
	if (st === ST.held) return out(t % (m.skill ? 5 : 11) === 0 ? B.jump : 0);
	if (m.plan.length && st !== ST.attack && st !== ST.jump && st !== ST.hold && !(st === ST.dodge && s[e + E.y] > 0)) m.plan = [];
	if (st === ST.hurt && m.skill === 2 && s[e + E.f] === 3 && R(m, 5) === 0) { press(m, 'DJ', fc); return (m.last = m.q.shift()); }
	if (st === ST.down) return out(m.skill && s[e + E.f] === 14 ? (R(m, 2) ? B.weak : B.dodge) : 0);
	// Who to fight, and what is coming at us
	let foe = -1, bd = 1e9, crowd = 0, boss = 0, danger = -1; const lag = [16, 9, 5][m.skill];
	for (let n = 0; n < NE; n++) {
		const o = eb(n), ty = s[o]; if (o === e || (ty !== T.enemy && ty !== T.fighter) || s[o + E.hp] <= 0 || s[o + E.tm] === team || (ty === T.fighter && team === 0 && s[o + E.tm] === 0)) continue;
		if (ty === T.enemy && ENEMIES[s[o + E.k]].dummy && s[G.room] !== -1 && s[G.mode] !== MODE.train) continue;
		const dx = Math.abs(s[o + E.x] - x), dz = Math.abs(s[o + E.z] - z); let d = dx + dz * 2; if (s[o + E.st] === ST.down || s[o + E.iv] > 0) d += 60 * 256; if (ty === T.enemy && ENEMIES[s[o + E.k]].core && s[o + E.a2]) d += 9e4; if (s[o + E.st] === ST.ko) continue;
		if (dx < 90 * 256 && dz < 30 * 256) crowd++; if (ty === T.enemy && ENEMIES[s[o + E.k]].boss) boss = 1;
		if (d < bd) { bd = d; foe = o; }
		if (s[o + E.st] === ST.attack && s[o + E.mv]) { const mv = MOVES[s[o + E.mv]], fr = s[o + E.f], reach = (mv.box ? mv.box[1] + (mv.v ? 60 : 14) : 0) * 256; if (fr > mv.su - lag && fr < mv.su + 4 && dx < reach && dz < (mv.z + 8) * 256) danger = o; }
	}
	for (let n = NP; n < NE; n++) { const o = eb(n); if (s[o] === T.shot && s[o + E.tm] !== team && s[o + E.tm] !== 9) { const dx = s[o + E.x] - x, dz = Math.abs(s[o + E.z] - z); if (Math.abs(dx) < Math.max(60 * 256, Math.abs(s[o + E.vx]) * (lag + 7)) && dz < 16 * 256 && dx * s[o + E.vx] < 0) danger = o; } else if (s[o] === T.hazard && s[o + E.life] > 0 && s[o + E.life] < 30 && [HAZ.tile, HAZ.stamp, HAZ.bombs].includes(s[o + E.k]) && Math.abs(s[o + E.x] - x) < 40 * 256 && Math.abs(s[o + E.z] - z) < 40 * 256) danger = o; }
	const go = (tx, tz, run) => { let q = 0; if (tx - x > 5 * 256) q |= B.R; else if (tx - x < -5 * 256) q |= B.L; if (tz - z > 4 * 256) q |= B.D; else if (tz - z < -4 * 256) q |= B.U; if (run && Math.abs(tx - x) > 150 * 256 && !s[e + E.rn] && q & 3) { m.dash = ((m.dash || 0) + 1) % 7; if (m.dash === 2 || m.dash === 3) q &= ~3; } return q; };
	// Step out of marked danger, if awake enough to see it
	if (m.skill && (st <= ST.run || st === ST.land)) for (let n = NP; n < NE; n++) { const o = eb(n); if (s[o] !== T.hazard) continue; const k = s[o + E.k], hx = s[o + E.x] - x, hz = s[o + E.z] - z, tmp = s[o + E.life] > 0;
		if (tmp && (k === HAZ.tile || k === HAZ.stamp || k === HAZ.bombs) && Math.abs(hx) < (s[o + E.a1] + 12) * 256 && Math.abs(hz) < (s[o + E.a1] + 6) * 256 && s[o + E.life] < 56) return out((hx > 0 ? B.L : B.R) | (hz > 0 ? B.U : B.D));
		if (k === HAZ.zap && Math.abs(hx) < 50 * 256) { const c = tmp ? 130 - s[o + E.life] : (s[o + E.f] + (s[o + E.x] >> 8)) % 240; if (c > 45 && c < 122) return out(hx > 0 ? B.L : B.R); }
		if (k === HAZ.cars && tmp && Math.abs(hz) < 24 * 256 && hx > -40 * 256) return out((z > 54 * 256 ? B.U : B.D));
		if (k === HAZ.fork && s[o + E.f] % 460 > 80 && s[o + E.f] % 460 < 290 && Math.abs(hz) < 20 * 256) return out((z > 54 * 256 ? B.U : B.D));
		if (k === HAZ.steam && s[o + E.f] % 200 > 85 && s[o + E.f] % 200 < 160 && Math.abs(hx) < 34 * 256 && Math.abs(hz) < 34 * 256) return out((hx > 0 ? B.L : B.R));
		if (k === HAZ.clock && s[o + E.f] > 40 && Math.abs(hx) < 140 * 256 && m.skill === 2 && s[o + E.f] % 90 < 3) return out(tap(B.jump)); }
	if (danger >= 0 && st !== ST.dodge && st !== ST.attack) {
		if (m.seen !== danger * 7 + s[danger + E.mv]) { m.seen = danger * 7 + s[danger + E.mv]; m.guard = R(m, 100) < [16, 54, 80][m.skill] ? (R(m, 100) < (f.appeal ? 80 : s[danger] === T.shot ? 70 : 45) && s[danger] !== T.hazard ? 1 : 2) : 0; m.hold = 18; }
		if (m.guard === 1 && s[e + E.y] <= 0 && m.hold-- > 0) { const face = s[danger + E.x] > x ? B.R : B.L; return out(B.block | ((fc > 0) === (face === B.R) ? 0 : face)); }
		if (m.guard === 2) { m.guard = 0; return out(tap(B.dodge) | (R(m, 2) ? B.U : B.D) | (s[danger + E.x] > x ? B.L : B.R)); }
	} else if (danger >= 0 && m.skill === 2 && st === ST.attack && s[e + E.hc] && R(m, 6) === 0) return out(tap(B.dodge) | (R(m, 2) ? B.U : B.D));
	// Break things on the way
	if (st <= ST.run && (foe < 0 || bd > 90 * 256)) for (let n = NP; n < NE; n++) { const o = eb(n); if (s[o] !== T.prop) continue; const q = PROPS[s[o + E.k]], dx = s[o + E.x] - x; if ((q.wall && dx > 0 && dx < 50 * 256) || (foe < 0 && q.solid && Math.abs(dx) < 46 * 256 && Math.abs(s[o + E.z] - z) < 16 * 256)) return out((dx > 0 ? B.R : B.L) | (t % 9 === 0 ? B.medium : 0)); }
	// Helping, eating, grabbing the envelope
	if (team === 0 && !s[G.t4]) {
		for (let j = 0; j < NP; j++) { const o = eb(j); if (j === i || !s[pb(j)] || s[o + E.st] !== ST.ko) continue; if (m.skill < 1 && R(m, 3)) continue; if (Math.abs(s[o + E.x] - x) < 26 * 256 && Math.abs(s[o + E.z] - z) < 20 * 256) { if (st === ST.revive) return out(B.grab); if (st <= ST.run) return out(tap(B.grab)); } else if (crowd < 3 || t & 256) return out(go(s[o + E.x], s[o + E.z], 1)); }
		let want = -1, wd = 170 * 256; for (let n = NP; n < NE; n++) { const o = eb(n); if (s[o] !== T.pick || s[o + E.ld] > 0) continue; const k = s[o + E.k], d = Math.abs(s[o + E.x] - x) + Math.abs(s[o + E.z] - z); if (k === IK.donut || k === IK.lunch) { if (s[e + E.hp] * 10 > s[e + E.mhp] * 7) continue; } else if (foe >= 0 && bd < 110 * 256 && k !== IK.envelope) continue; if (d < wd && Math.abs(s[o + E.x] - s[G.cam] - 320 * 256) < 306 * 256) { wd = d; want = o; } }
		if (want >= 0 && st <= ST.run && danger < 0) return out(go(s[want + E.x], s[want + E.z], 0));
	}
	if (foe < 0) {
		if (s[G.room] === -1) return out(0);
		const wall = s[G.go] || s[G.wave] === 0; let stuck = 0; if (m.px === x && t % 40 < 20 && wall) stuck = t & 64 ? B.U : B.D; m.px = x; return out((wall ? go(x + 300 * 256, z, 1) : go(s[G.cam] + 320 * 256, z, 0)) | stuck);
	}
	const dx = s[foe + E.x] - x, dz = s[foe + E.z] - z, ax = Math.abs(dx), face = dx > 0 ? B.R : B.L, facing = (dx > 0) === (fc > 0), fair = s[foe + E.y] > 256 * 6;
	if (st === ST.hold) { if (m.plan.length && s[e + E.f] > 6 && t >= m.at) { const c = m.plan.shift(); if (c !== 'hold') press(m, c, fc); m.at = t + 6; return (m.last = m.q.shift() || 0); } if (s[e + E.f] < 12) return out(0); const c = R(m, 100); if (c < 8) return out(tap(B.weak)); if (c < 13) return out(tap(B.grab)); if (c < 15) return out(tap(B.grab) | (fc > 0 ? B.L : B.R)); if (c < 18) return out(tap(B.jump)); if (c < 24 && M.CL) return out(tap(B.medium)); return out(0); }
	if (m.wait > 0) { m.wait--; return out(0); }
	const reach = Math.max(28, (MOVES[M.W1].box[1] + 8)) * 256, ai = f.ai || {}, power = s[p + P.meter], near = Math.abs(dz) < 14 * 256;
	const say = (tok) => { if (tok.length === 2 && 'FBD'.includes(tok[0])) { if (m.skill === 0 || (m.skill === 1 && R(m, 4) === 0)) tok = 'O' + { F: '>', B: '<', D: 'v' }[tok[0]]; else if (tok[1] !== 'J' && power >= SEG && (power < FULL - 300 || m.skill < 2 || !boss) && R(m, 100) < [0, 45, 60][m.skill]) tok = tok[0] + 'L'; else if (tok[1] === 'L' && power < SEG && !s[p + P.free]) tok = tok[0] + 'K'; } press(m, tok, fc); return (m.last = m.q.shift() || 0); };
	// A plan goes on while it is landing
	if ((st === ST.attack || st === ST.jump || st === ST.dodge) && m.plan.length) {
		const mv = st === ST.attack ? MOVES[s[e + E.mv]] : null; if (t < m.at) return out(0);
		if (!mv ? s[e + E.f] > (m.plan[0] === '.' ? 99 : 1) : s[e + E.hc] === 1 || (mv.pr && s[e + E.f] > mv.su + mv.ac)) { m.at = t + [9, 4, 1][m.skill] + R(m, 3); return say(m.plan.shift()); }
		if (mv && s[e + E.f] > mv.su + mv.ac + 6) m.plan = []; return out(0);
	}
	if (st === ST.jump) { if (ax < 60 * 256 && t % 7 === 0) return out((s[e + E.y] > 256 * 26 ? B.weak : m.skill && R(m, 2) ? B.heavy : B.medium) | face); if (m.skill === 2 && ax < 120 * 256 && s[e + E.vy] < 0 && R(m, 24) === 0) return say(R(m, 2) ? 'FJ' : 'DJ'); return out(face); }
	if (st > ST.run && st !== ST.land) return out(0);
	if (power >= FULL && (crowd >= 3 || (boss && bd < 100 * 256)) && R(m, [90, 24, 10][m.skill]) === 0) return out(tap(B.super));
	const pick = (l) => l[R(m, l.length)], begin = (seq) => { m.plan = seq.split(' '); m.at = t + 3; return say(m.plan.shift()); };
	if (near && facing && R(m, [110, 34, 15][m.skill]) === 0) {
		if (crowd > 1 && ax < 80 * 256) return begin(pick(ai.crowd || ['BK', 'DK', 'BJ'])); if (ax > 100 * 256 && ax < 300 * 256) return begin(pick(ai.far || ['FJ', 'FK'])); if (ax > 45 * 256 && ax < 110 * 256) return begin(pick(ai.mid || ['BK', 'FJ']));
	}
	if (ax < reach && near) {
		if (t < m.at) return out(0); if (!facing) return out(face | tap(B.weak));
		if (fair && m.skill && s[foe + E.y] > 256 * 26 && R(m, 3) === 0) return begin(pick(ai.up || ['DJ', 'DK', 'jump J K']));
		m.wait = R(m, [26, 7, 2][m.skill]); const own = f.combos || []; let seq = m.skill && own.length && R(m, 100) < [0, 25, 60][m.skill] ? pick(own).seq : pick(PLANS[m.skill]); if (s[foe] === T.fighter && s[foe + E.st] === ST.block && R(m, 3)) seq = 'I'; if (s[e + E.it]) seq = 'J'; if (m.skill === 1 && seq.split(' ').length > 5) seq = seq.split(' ').slice(0, 5).join(' '); return begin(seq);
	}
	if (m.skill && ax > 60 * 256 && ax < 110 * 256 && Math.abs(dz) < 14 * 256 && s[e + E.rn] && R(m, 6) === 0) return out((R(m, 2) ? B.weak : B.medium) | face);
	if (ai.jumpy && ax < 100 * 256 && ax > 26 * 256 && R(m, ai.jumpy) === 0) return out(tap(B.jump) | face);
	return out(go(s[foe + E.x] - (dx > 0 ? 1 : -1) * reach * 0.7, s[foe + E.z], m.skill > 0));
}
