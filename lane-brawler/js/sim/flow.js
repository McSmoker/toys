// Rounds, opponents walking in, and step(): the only way into the simulation.
import { G, F, Q, ST, PH, MODE, DUMMY, NF, NS, FS, ONE, FULL, B, S, bind, make, fb, qb, foe, ev, inLane, div, min, max, seat } from './core.js';
import { FIGHTERS } from './moves.js';
import { hands, fade, act, move, push, shots, hits, set, face, getUp } from './fight.js';
import { think, dummy, partner } from './ai.js';

const INTRO = 70, CLOCK = 99 * 60, MID = 400 * ONE, BOSS = FIGHTERS.findIndex((f) => f.armor), GUARD = 2;
const AREA = [1, 3, 5, 4]; // how good the opponents of each area are
// o: { seed, mode, ch: [a, b], lvl, dummy, cpu }. Seat 1 is the computer's in a lane; ch[1] is then the doorman.
export function newFight(o = {}) {
	const s = make(), keep = S; bind(s, null); const mode = MODE[o.mode || 'lane'];
	s[G.rng] = (o.seed || 1) | 0; s[G.mode] = mode; s[G.tick] = 1000; s[G.goal] = 2; s[G.lvl] = o.lvl || 1; s[G.dummy] = DUMMY[o.dummy || 'stand'];
	if (mode === MODE.coop) { s[fb(0) + F.ch] = o.ch?.[0] ?? 0; s[fb(1) + F.ch] = o.ch?.[1] ?? 1; area(o.area || 0, true); bind(keep, null); return s; }
	enter(0, o.ch?.[0] ?? 0, -90); enter(1, o.ch?.[1] ?? 2, 90);
	s[G.phase] = mode === MODE.train ? PH.fight : PH.intro; s[G.round] = 1; s[G.clock] = CLOCK; if (mode === MODE.train) s[fb(0) + F.mp] = FULL;
	bind(keep, null); return s;
}
function enter(i, ch, dx) {
	const e = fb(i), d = FIGHTERS[ch], wins = S[e + F.wins], mp = S[e + F.mp]; S.fill(0, e, e + FS); S[e + F.on] = 1; S[e + F.tg] = i ^ 1;
	S[e + F.ch] = ch; S[e + F.wins] = wins; S[e + F.mp] = mp; S[e + F.x] = MID + dx * ONE; S[e + F.fc] = dx < 0 ? 1 : -1; S[e + F.bk] = -99; S[e + F.tapt] = -99;
	const lv = d.npc && S[G.mode] === MODE.lane ? min(S[G.lvl], 12) - 1 : 0; S[e + F.hp] = S[e + F.mhp] = d.hp + lv * 45; S[e + F.arm] = d.armor || 0;
}
// Everybody back in their own lane, one opponent each. The two fights start a little apart, so neither hides the other. Area 3 is one lane with the boss. fresh: with full health.
function area(n, fresh) {
	const boss = n >= 3, off = (i) => (boss ? 0 : i ? 70 : -70); S[G.area] = n; S[G.lvl] = AREA[n]; S[G.lc0] = S[G.lc1] = 0; S[G.freeze] = S[G.frz1] = 0; for (let k = 0; k < NS; k++) S[qb(k)] = 0;
	for (const i of [0, 1]) {
		const e = fb(i), was = [F.hp, F.best, F.bestd, F.cpu].map((k) => S[e + k]); enter(i, S[e + F.ch], boss ? -150 + i * 50 : off(i) - 120); [F.best, F.bestd, F.cpu].forEach((k, j) => { S[e + k] = was[j + 1]; });
		if (!fresh) S[e + F.hp] = min(S[e + F.mhp], max(was[0], 0) + div(S[e + F.mhp] * 60, 100)); S[e + F.ln] = boss ? 0 : i; S[e + F.tg] = boss ? 2 : 2 + i;
		const o = fb(2 + i); if (boss && i) { S.fill(0, o, o + FS); continue; } enter(2 + i, boss ? BOSS : GUARD, 120 + off(i)); S[o + F.ln] = i; S[o + F.tg] = i; S[o + F.bt] = 170; S[o + F.bs] = S[G.falls]; if (!boss) S[o + F.hp] = S[o + F.mhp] = 950 + n * 170;
	}
	S[G.phase] = PH.intro; S[G.pt] = 0; inLane(0); ev('area', 0, 0, n);
}
function areas() { // who won, who is down, when it goes on
	const a = fb(0), b = fb(1); let open = 0;
	for (const n of [0, 1]) { const o = fb(2 + n); if (!S[o + F.on]) continue; if (S[o + F.hp] > 0) { open++; continue; } if (S[G.lc0 + n]++ === 0) { inLane(n); ev('clear', S[o + F.x], 40 * ONE, n, open); } }
	if (!open) { if (S[G.pt]++ < 110) return; S[G.pt] = 0; if (S[G.area] >= 3) { S[G.phase] = PH.end; S[G.winner] = 0; return; } S[G.phase] = PH.walk; for (const e of [a, b]) if (S[e + F.hp] <= 0) { inLane(S[e + F.ln]); getUp(e, 10); } inLane(0); ev('onward', 0, 0, S[G.area] + 1); return; }
	if (S[a + F.hp] <= 0 && S[b + F.hp] <= 0) { if (S[G.pt]++ === 0) { inLane(0); ev('wipe'); } if (S[G.pt] > 150) { S[G.falls]++; area(S[G.area], true); } return; }
	S[G.pt] = 0;
}
function aim(o) { // an opponent whose player is down or gone turns to the other one
	const ok = (i) => S[fb(i) + F.hp] > 0 && S[fb(i) + F.ln] === S[o + F.ln]; if (!ok(S[o + F.tg]) && ok(S[o + F.tg] ^ 1)) S[o + F.tg] ^= 1; return ok(S[o + F.tg]);
}
function between() { // after a knockout
	const l = fb(0), r = fb(1);
	if (S[G.mode] === MODE.lane) {
		if (S[l + F.hp] <= 0) { S[G.phase] = PH.end; S[G.pt] = 0; S[G.winner] = 1; return; }
		S[G.beaten]++; S[G.lvl]++; S[l + F.hp] = min(S[l + F.mhp], S[l + F.hp] + div(S[l + F.mhp] * 35, 100));
		const x = S[l + F.x], s = x > MID ? -1 : 1; enter(1, S[r + F.ch], 0); S[r + F.x] = x + s * 230 * ONE; S[r + F.mp] = 0; set(l, ST.idle); face(l); face(r); S[G.phase] = PH.intro; S[G.pt] = 20; ev('enter', S[r + F.x], 0, S[G.lvl]); return;
	}
	if (S[l + F.wins] >= S[G.goal] || S[r + F.wins] >= S[G.goal]) { S[G.phase] = PH.end; S[G.pt] = 0; S[G.winner] = S[l + F.wins] >= S[G.goal] ? 0 : 1; return; }
	S[G.round]++; enter(0, S[l + F.ch], -90); enter(1, S[r + F.ch], 90); for (let n = 0; n < NS; n++) S[qb(n)] = 0; S[G.clock] = CLOCK; S[G.phase] = PH.intro; S[G.pt] = 0; ev('round', 0, 0, S[G.round]);
}
export function step(s, inputs, events) {
	bind(s, events || null); S[G.tick]++; const ph = S[G.phase], play = ph === PH.fight, a = fb(0), b = fb(1);
	if (S[G.mode] === MODE.coop) return together(inputs, ph, play); let i0 = inputs[0] | 0, i1 = inputs[1] | 0;
	if (S[G.mode] === MODE.lane) i1 = play ? think(b, S[G.lvl]) : 0; else if (S[G.mode] === MODE.train && S[G.dummy] !== DUMMY.stand) i1 = dummy(b, S[G.dummy]) | i1;
	if (ph === PH.intro || ph === PH.ko) { i0 &= 15; i1 &= 15; } // directions count already, so a block can be held in time
	if (ph === PH.end) { S[G.pt]++; return; }
	hands(a, i0); hands(b, i1);
	if (S[G.mode] === MODE.lane && S[b + F.aroll] % 40 >= S[G.lvl]) S[b + F.bkok] = 0; // the computer always reacts late, which would look like perfect timing
	if (ph === PH.intro && ++S[G.pt] >= INTRO) { S[G.phase] = PH.fight; S[G.pt] = 0; ev('go'); }
	if (ph === PH.ko) { S[G.pt]++; if (S[G.pt] < 50 && S[G.tick] % 3) return; } // the last hit is worth seeing
	if (S[G.freeze] > 0) { S[G.freeze]--; return; }
	for (let i = 0; i < NF; i++) { const e = fb(i); if (!S[e + F.on]) continue; if (S[e + F.hs] > 0) { S[e + F.hs]--; continue; } if (ph === PH.intro) { face(e); if (!S[e + F.y]) continue; } fade(e); act(e); move(e); }
	if (ph === PH.ko && S[G.pt] === 80) for (const e of [a, b]) if (S[e + F.hp] > 0 && !S[e + F.y]) { set(e, ST.win); S[e + F.vx] = 0; }
	push(); shots(); if (play) hits();
	if (play) after(a, b);
	if (ph === PH.ko && S[G.pt] > 130) between();
}
// The areas: two lanes at once. A super only stops the lane it happens in.
function together(inputs, ph, play) {
	if (ph === PH.end) { S[G.pt]++; return; }
	for (let i = 0; i < NF; i++) {
		const e = fb(i); if (!S[e + F.on]) continue; let v = 0;
		if (i < 2) { S[e + F.cpu] = inputs[i] & B.C ? 1 : 0; v = ph === PH.walk ? B.R : !S[e + F.cpu] ? inputs[i] & 2047 : play ? partner(e) : 0; if (ph === PH.intro) v &= 15; }
		else if (play && S[e + F.hp] > 0) v = aim(e) ? think(e, S[G.lvl]) : 0;
		hands(e, v); if (i > 1 && S[e + F.aroll] % 40 >= S[G.lvl]) S[e + F.bkok] = 0;
	}
	if (ph === PH.intro && ++S[G.pt] >= INTRO) { S[G.phase] = PH.fight; S[G.pt] = 0; inLane(0); ev('go'); }
	for (let i = 0; i < NF; i++) { const e = fb(i); if (!S[e + F.on] || S[G.freeze + S[e + F.ln]] > 0) continue; if (S[e + F.hs] > 0) { S[e + F.hs]--; continue; } if (ph === PH.intro) { face(e); if (!S[e + F.y]) continue; } fade(e); act(e); move(e); }
	push(); shots(); if (play) hits(); for (const n of [0, 1]) if (S[G.freeze + n] > 0) S[G.freeze + n]--;
	if (play) areas(); if (ph === PH.walk && ++S[G.pt] > 80) area(S[G.area] + 1, false);
}
function after(a, b) {
	if (S[G.mode] === MODE.train) { for (const e of [a, b]) if (S[e + F.cc] === 0 && ++S[e + F.dmgt] > 30) S[e + F.hp] = S[e + F.mhp]; else if (S[e + F.cc]) S[e + F.dmgt] = 0; if (!S[b + F.cc]) S[a + F.mp] = S[b + F.mp] = FULL; return; }
	let done = S[a + F.hp] <= 0 || S[b + F.hp] <= 0;
	if (S[G.mode] === MODE.versus && !done && --S[G.clock] <= 0) { done = true; ev('time'); }
	if (!done) return;
	const ha = div(S[a + F.hp] * 1000, S[a + F.mhp]), hb = div(S[b + F.hp] * 1000, S[b + F.mhp]); if (ha > hb) S[a + F.wins]++; if (hb > ha) S[b + F.wins]++; // a draw counts for nobody
	S[G.phase] = PH.ko; S[G.pt] = 0; for (const e of [a, b]) { S[e + F.cmd] = 0; S[e + F.ct] = 0; S[e + F.pon] = 0; }
}
export { seat, foe };
