// The run: rooms, waves, the camera, story, break room, votes, endings and versus rounds. step() is the only way in.
import { S, G, P, E, T, ST, SC, B, MODE, NP, NE, PS, ES, Q0, QN, PERK0, NPERK, STAT0, NSTAT, STAT, OFFER0, SHOP0, pb, eb, slot, bind, make, ev, rnd, rr, chance, div, abs, min, max, clamp, dist } from './core.js';
import { FIGHTERS, MOVES } from './moves.js';
import { ENEMIES, EK, PROPS, PK, IK, PERKS, PERKIX, SHOP } from './things.js';
import { FLOORS, ARENAS, TUTORIAL, STORY, STORYKEYS, DIFFS } from './floors.js';
import { px, VIEW, DEPTH, FLG, HAZ, versus, isP, setSt, letGo, spawnFoe, spawnProp, spawnPick, spawnHaz, foes, nplay, shotStep, pickStep, stat, pas, dropEnv } from './body.js';
import { setupBody, playerStep, duoStep, searchPockets, maxHp } from './player.js';
import { foeStep, hazStep, countTurns, walkIn } from './foes.js';

const { x: X, z: Z, hp: HP, mhp: MHP, st: SS } = E;
const NEXT = { fight: 1, report: 2, over: 3, brawl: 4, choose: 5, shop: 6, vote: 7 };
export const RANKS = ['Needs Improvement', 'Meets Some Expectations', 'Meets Expectations', 'Exceeds Expectations', 'Outstanding', 'Employee of the Month'];

// cfg: { seed, mode, diff, ff, tut, floor, arena, goal, players: [{ ch, alt, skin, team, bot } or null, x4] }
export function newGame(cfg) {
	const s = make(); bind(s, null);
	s[G.rng] = (cfg.seed | 0) || 1; s[G.seed] = s[G.rng]; s[G.mode] = MODE[cfg.mode] ?? 0; s[G.diff] = cfg.diff ?? 1; s[G.ff] = cfg.ff ?? 1; s[G.vsgoal] = cfg.goal || 2; s[G.arena] = cfg.arena || 0;
	cfg.players.forEach((c, i) => { if (c) join(i, c); });
	s[G.nstart] = nplay(); s[G.lives] = DIFFS[s[G.diff]].lives + (s[G.nstart] > 2 ? 1 : 0); s[G.seenenv] = 0;
	if (s[G.mode] === MODE.versus) { s[G.ff] = 2; startRound(1); return s; }
	if (s[G.mode] === MODE.train) { s[G.t1] = 1; s[G.rw] = px(900); s[G.scene] = SC.fight; place(); spawnFoe(EK.dummy, px(460), px(54)); for (const [k, x] of [['chair', 200], ['box', 640], ['stapler', 720]]) spawnProp(PK[k], px(x), px(40)); return s; }
	if (s[G.mode] === MODE.daily) { s[G.dmod] = rnd(6); s[G.daily] = rnd(3) | ((3 + rnd(3)) << 4) | ((6 + rnd(2)) << 8); s[G.floor] = s[G.daily] & 15; }
	if (s[G.mode] === MODE.endless) { s[G.floor] = rnd(5); s[G.endless] = 0; }
	if (cfg.floor) s[G.floor] = cfg.floor;
	s[G.tut] = cfg.tut ? 1 : 0; startFloor(cfg.floor ? 0 : 1); return s;
}
export function join(i, c) {
	const p = pb(i); S.fill(0, p, p + PS); S[p] = 1; S[p + P.ch] = clamp(c.ch | 0, 0, FIGHTERS.length - 1); S[p + P.alt] = c.alt | 0; S[p + P.skin] = c.skin | 0; S[p + P.team] = c.team | 0; S[p + P.bot] = c.bot ? 1 : 0;
	if (S[G.mode] === MODE.train) S[p + P.meter] = 1000;
	setupBody(i, S[G.cam] + px(100 + i * 24), px(20 + i * 24));
}
// A late joiner starts with as many perks as everybody else has.
export function lateJoin(s, i, c) { bind(s, null); let most = 0; for (let j = 0; j < NP; j++) if (S[pb(j)]) { let n = 0; for (let k = 0; k < NPERK; k++) n += S[pb(j) + PERK0 + k]; most = max(most, n); } join(i, c); for (let n = 0; n < most; n++) addPerk(i, randPerk(i)); S[eb(i) + HP] = S[eb(i) + MHP] = maxHp(i); S[G.nstart] = nplay(); if (S[G.scene] === SC.shop) offer(i); return s; }
export function leave(s, i) { bind(s, null); if (S[G.env] === i + 1) dropEnv(eb(i)); S.fill(0, pb(i), pb(i) + PS); S.fill(0, eb(i), eb(i) + ES); S[G.nstart] = max(1, nplay()); return s; }

export function roomOf(s) {
	if (s[G.mode] === MODE.versus) return ARENAS[s[G.arena]]; if (s[G.mode] === MODE.train) return { w: 900, theme: 'cubes', waves: [], props: '', hz: [] };
	if (s[G.room] === -1) return TUTORIAL; const f = FLOORS[s[G.floor]], rs = [f.start, ...f.routes[s[G.route]].rooms, f.boss];
	if (s[G.mode] === MODE.rush) return f.boss; if (s[G.mode] === MODE.endless) return f.routes[s[G.route]].rooms[f.chase ? 0 : 1]; return rs[s[G.room]];
}
export const themeOf = (s) => (s[G.mode] === MODE.versus || s[G.mode] === MODE.train ? roomOf(s).theme : s[G.room] === -1 ? 'cubes' : FLOORS[s[G.floor]].theme);

function place() { let n = 0; for (let i = 0; i < NP; i++) if (S[pb(i)]) { const e = eb(i), hp = S[e + HP], m = S[e + MHP], env = S[G.env], it = S[e + E.it], iu = S[e + E.iu], ar = S[e + E.ar]; setupBody(i, px(60 + n * 22), px(24 + n * 22)); if (m) S[e + HP] = clamp(hp, div(S[e + MHP], 3), S[e + MHP]); S[e + E.it] = it; S[e + E.iu] = iu; S[e + E.ar] = ar; S[G.env] = env; if (S[pb(i) + P.dead]) { S[pb(i) + P.dead] = 0; S[e + HP] = S[e + MHP] >> 1; } n++; } S[G.cam] = 0; }
function startFloor(first) { // first: 1 the very first floor, 2 another try at the room you lost in
	if (first !== 2 && !S[G.mark] && S[G.floor] && S[G.lives] < DIFFS[S[G.diff]].lives) S[G.lives]++;
	const room = S[G.room];
	S[G.floort] = 0; S[G.dmgt] = 0; S[G.style] = 0; S[G.t2] = 0; S[G.hz1] = S[G.hz2] = 0;
	for (let i = 0; i < NP; i++) if (S[pb(i)]) { S[pb(i) + P.styl] = 0; S[pb(i) + P.out] = 0; if (first !== 2) stat(i, STAT.floors); }
	S[G.room] = S[G.tut] === 1 ? -1 : 0; if (S[G.mode] === MODE.rush) S[G.room] = 3; else if (first === 2) S[G.room] = max(0, room);
	startRoom(); if (first === 1 && S[G.mode] === MODE.story && S[G.floor] === 0) tell('open', NEXT.fight);
}
function scatter(list, w, lo = 130) {
	if (!list) return; for (const it of list.split(',')) { const [id, n] = it.trim().split(' '); let k = PK[id]; if (S[G.mode] === MODE.daily && S[G.dmod] === 1 && PROPS[k].lift && chance(60)) k = PK.printer; for (let c = 0; c < +n; c++) { let x, z, ok = 0, tries = 0; do { x = rr(lo, w - 60); z = PROPS[k].solid ? rr(0, 16) : rr(4, 100); ok = 1; for (let i = NP; i < NE; i++) { const e = eb(i); if (S[e] === T.prop && abs(S[e + X] - px(x)) < px(PROPS[S[e + E.k]].hw + PROPS[k].hw + 4) && abs(S[e + Z] - px(z)) < px(22)) { ok = 0; break; } } } while (!ok && ++tries < 12); if (ok) spawnProp(k, px(x), px(z)); } }
}
function startRoom() {
	for (let i = NP; i < NE; i++) S.fill(0, eb(i), eb(i) + ES);
	const q = roomOf(S), carried = S[G.env] > 0 && S[G.env] <= NP; if (!carried) S[G.env] = 0;
	S[G.rw] = px(q.w); S[G.wave] = 0; S[G.wn] = 0; S[G.wleft] = 0; S[G.go] = 0; S[G.scroll] = q.scroll || 0; S[G.boss] = 0; S[G.hz1] = 0; S[G.hz2] = 0; S[G.t2] = 0; S[G.wtime] = 0; S[G.scene] = SC.fight; S[G.fade] = 0; S[G.clock] = 0;
	place(); scatter(q.props, q.w, q.boss ? 60 : 150);
	for (const [k, x, a] of q.hz || []) { const h = spawnHaz(HAZ[k], px(x), px(k === 'oil' ? rr(30, 80) : k === 'steam' ? rr(20, 90) : 54), a || 0); if (h >= 0) S[h + E.f] = rnd(100); }
	for (const x of q.glass || []) spawnProp(PK.glass, px(x), px(54));
	if (q.secret) spawnProp(PK.vent, px(q.secret), 0);
	if (S[G.mode] === MODE.story || S[G.mode] === MODE.daily) { if (S[G.room] >= 0 && !carried && !(S[G.floor] === 0 && S[G.room] === 0)) spawnPick(IK.envelope, px(120), px(60), 0, 40); }
	if (S[G.room] === -1) { S[G.tut] = 1; S[G.tutn] = 0; spawnFoe(EK.dummy, px(420), px(54)); spawnProp(PK.chair, px(280), px(20)); return; }
	if (S[G.scroll] && q.boss === undefined) S[G.wtime] = 60;
	if (q.boss) { // the boss walks in and says something
		const ids = q.boss.split(','); ids.forEach((id, n) => { const e = spawnFoe(EK[id], px(id === 'mainframe' ? q.w - 80 : q.w - 190 + n * 70), px(id === 'mainframe' ? 50 : 40 + n * 30)); S[e + E.fc] = -1; S[e + E.hx] = n; });
		S[G.boss] = 1; S[G.wave] = 1; if (EK[ids[0]] === EK.ceo && S[G.env]) { S[G.env] = 99; ev('envdrop', px(200), 0, 0, 0); }
		if (S[G.mode] === MODE.story) tell('in' + S[G.floor], NEXT.fight);
	}
	ev('room', 0, 0, 0, S[G.floor], S[G.room]);
}
function tell(key, next) { const k = STORYKEYS.indexOf(key); if (k < 0) return after(next); S[G.scene] = SC.story; S[G.story] = k; S[G.line] = 0; S[G.wtime] = 0; S[G.clock] = next; }
function after(next) {
	S[G.wtime] = 0;
	switch (next) {
		case NEXT.fight: S[G.scene] = SC.fight; break;
		case NEXT.report: report(); break;
		case NEXT.choose: S[G.scene] = SC.choose; S[G.wtime] = 0; clearReady(); break;
		case NEXT.brawl: brawl(); break;
		case NEXT.over: S[G.scene] = SC.over; clearReady(); break;
	}
}
const clearReady = () => { for (let i = 0; i < NP; i++) { const p = pb(i); S[p + P.ready] = 0; S[p + P.cur] = 0; S[p + P.sel] = 0; S[p + P.vote] = 0; } };

// ---- crowds
function queueWave(text) {
	S[G.wleft] = 0; const add = (k, el) => { if (S[G.wleft] < QN - 1) S[Q0 + S[G.wleft]++] = (k + 1) | (el << 8); };
	const n = S[G.nstart], D = S[G.diff], fl = S[G.floor], f = FLOORS[fl], elite = () => { let c = (S[G.mode] === MODE.endless ? min(30, S[G.endless] * 2) : fl * 2) + [0, 4, 12, 34][D]; if (S[G.mode] === MODE.daily && S[G.dmod] === 2) c = 34; return chance(c) ? 1 + rnd(5) : 0; };
	const list = []; for (const it of text.split(',')) { const [id, c] = it.trim().split(' '); for (let k = 0; k < +c; k++) list.push(EK[id]); }
	// More players: more people and more kinds of people, not thicker skin.
	const more = f.more; for (let k = 1; k < n; k++) { const base = list.length; list.push(EK[more[k % more.length]]); for (let j = 0; j < (base >> (k + 1)) + 1; j++) list.push(EK[more[(j + k) % 2]]); }
	if (D === 0 && list.length > 3) list.pop(); if (D > 1) list.push(EK[more[0]]); if (D > 2) list.push(EK[more[1]], EK[more[2]]);
	for (const k of list) add(k, elite());
	S[G.pend] = 0; ev('wave', 0, 0, 0, -1, S[G.wn]);
}
function popWave() {
	if (S[G.wleft] <= 0 || foes() >= min(16, 5 + S[G.nstart] * 3)) return; if (S[G.pend] > 0) { S[G.pend]--; return; }
	const q = S[Q0 + --S[G.wleft]]; walkIn((q & 255) - 1, chance(66), q >> 8); S[G.pend] = foes() < 3 ? 8 : 26;
}
// Endless waves are bought from a growing budget.
const PRICE = [['intern', 2], ['clerk', 3], ['runner', 3], ['stapler', 4], ['copy', 3], ['barista', 4], ['cable', 4], ['drone', 4], ['guard', 5], ['chef', 5], ['yoga', 5], ['sales', 5], ['hr', 5], ['manager', 5], ['courier', 5], ['lawyer', 5], ['consult', 6], ['share', 6], ['loader', 8], ['bodyguard', 9]];
function endlessWave() { const n = ++S[G.endless]; let b = 7 + n * 2 + ((n * n) >> 4), out = []; const top = min(PRICE.length, 3 + n); while (b > 1 && out.length < 14) { const q = PRICE[rnd(top)]; if (q[1] <= b) { out.push(q[0] + ' 1'); b -= q[1]; } else if (b < 3) break; } return out.join(',') || 'intern 2'; }

function camera() {
	let lo = 1e9, hi = -1e9; for (let i = 0; i < NP; i++) if (S[pb(i)] && S[eb(i) + SS] !== ST.out) { const x = S[eb(i) + X]; if (S[eb(i) + SS] === ST.ko && nplay() > 1) continue; lo = min(lo, x); hi = max(hi, x); }
	if (hi < 0 || S[G.wave] > 0 || S[G.scroll]) return;
	const t = clamp(((lo + hi) >> 1) - px(280), S[G.mode] === MODE.train || S[G.mode] === MODE.versus ? 0 : S[G.cam], max(0, S[G.rw] - px(VIEW))); S[G.cam] += clamp((t - S[G.cam]) >> 3, -px(5), px(5));
	if (S[G.cam] < t && t - S[G.cam] < 8) S[G.cam] = t;
}
function rooms() {
	const q = roomOf(S), m = S[G.mode];
	if (m === MODE.train) return;
	if (S[G.room] === -1) return tutorial();
	if (S[G.boss]) {
		let n = 0, hp = 0, mx = 0; for (let i = NP; i < NE; i++) { const e = eb(i); if (S[e] === T.enemy && ENEMIES[S[e + E.k]].boss) { if (S[e + HP] > 0) n++; hp += S[e + HP]; mx += S[e + MHP]; } }
		S[G.bosshp] = mx ? div(hp * 1000, mx) : 0;
		if (!n && S[G.boss] === 1) { S[G.boss] = 2; S[G.slow] = 70; S[G.wtime] = 0; ev('bossdown', S[G.cam] + px(320), 0, 0, S[G.floor]); for (let i = NP; i < NE; i++) { const e = eb(i); if (S[e] === T.enemy && S[e + HP] > 0) { S[e + HP] = 0; } if (S[e] === T.hazard && S[e + E.k] !== HAZ.belt) S[e] = T.none; if (S[e] === T.shot) S[e] = T.none; } for (let i = 0; i < NP; i++) if (S[eb(i) + SS] === ST.ko) { S[eb(i) + HP] = div(S[eb(i) + MHP] * 30, 100); setSt(eb(i), ST.getup); } }
		if (S[G.boss] === 2 && ++S[G.wtime] > 200) { S[G.boss] = 3; if (S[G.floor] === 0 && S[G.mode] === MODE.story && !S[G.env]) { spawnPick(IK.envelope, px(380), px(50), 0, 80); } S[G.env] = S[G.env] === 99 ? 0 : S[G.env]; for (let i = 0; i < NP; i++) if (S[pb(i)] && S[eb(i) + HP] > 0) { letGo(eb(i)); setSt(eb(i), ST.win); } if (m === MODE.story) tell('out' + S[G.floor], S[G.floor] === 8 ? NEXT.choose : NEXT.report); else report(); }
		return;
	}
	const total = m === MODE.endless ? 3 : q.waves.length;
	if (S[G.wave] === 0) {
		if (S[G.wn] < total) {
			const span = S[G.rw] - px(VIEW), at = span <= 0 ? 0 : div(span * (S[G.wn] * 2 + 1), total * 2);
			if (S[G.scroll] || span <= 0 ? S[G.wtime]-- <= 0 : S[G.cam] >= at) { S[G.wave] = 1; S[G.go] = 0; queueWave(m === MODE.endless ? endlessWave() : q.waves[S[G.wn]]); S[G.wn]++; }
		} else if (m === MODE.endless) { offerAll(); } else {
			S[G.go] = 1; let near = S[G.scroll] ? 1 : 0; for (let i = 0; i < NP; i++) if (S[pb(i)] && S[eb(i) + HP] > 0 && S[eb(i) + X] > S[G.rw] - px(44)) near = 1;
			if (near && ++S[G.fade] > (S[G.scroll] ? 100 : 26)) { for (let i = 0; i < NP; i++) if (S[eb(i) + SS] === ST.ko) { S[eb(i) + HP] = div(S[eb(i) + MHP], 4); } S[G.room]++; for (let i = 0; i < NP; i++) letGo(eb(i)); startRoom(); }
		}
		return;
	}
	popWave(); if (S[G.wleft] <= 0 && foes() === 0) { let mid = 0; for (let i = NP; i < NE; i++) if (S[eb(i)] === T.enemy && S[eb(i) + SS] !== ST.down) mid = 1; if (!mid) { S[G.wave] = 0; S[G.wtime] = 50; S[G.go] = 1; ev('clear', S[G.cam] + px(320), 0, 0, S[G.wn]); } }
}
const sumStat = (s) => { let n = 0; for (let i = 0; i < NP; i++) if (S[pb(i)]) n += S[pb(i) + STAT0 + s]; return n; };
function tutorial() {
	const t = S[G.tut], d = eb(NP), e0 = S[pb(0)] ? 0 : 1; let ok = 0, hold = 0;
	for (let i = 0; i < NP; i++) if (S[pb(i)] && S[pb(i) + P.inp] & B.start) hold = 1; S[G.hint] = hold ? S[G.hint] + 1 : 0; if (S[G.hint] > 45) { S[G.hint] = 0; S[G.tut] = 0; S[G.room] = 0; return startRoom(); }
	if (t === 1) { if (S[G.tutn] === 0) S[G.tutn] = S[eb(e0) + X]; ok = abs(S[eb(e0) + X] - S[G.tutn]) > px(80); } else if (t === 2) { for (let i = 0; i < NP; i++) if (S[pb(i) + P.combo] >= 3) ok = 1; } else if (t === 3) ok = S[d + SS] === ST.air; else if (t === 4) { ok = S[d + E.jg] >= 1; } else if (t === 5) ok = sumStat(STAT.grabbed) > 0 && sumStat(STAT.throws) > S[G.tutn]; else if (t === 6) ok = sumStat(STAT.throws) > S[G.tutn]; else if (t === 7) ok = sumStat(STAT.dodges) > S[G.tutn]; else if (t === 8) { for (let i = 0; i < NP; i++) for (let n = 0; n < 3; n++) if (S[eb(i) + E.c1 + n] > 0) ok = 1; } else if (t === 9) { if (++S[G.wtime] > 100) { S[G.tut] = 0; S[G.room] = 0; return startRoom(); } return; }
	if (S[G.wtime] > 0) { if (--S[G.wtime] === 0) { S[G.tut]++; const n = S[G.tut]; S[G.tutn] = n === 5 || n === 6 ? sumStat(STAT.throws) : n === 7 ? sumStat(STAT.dodges) : 0; if (n === 6) { let c = 0; for (let i = NP; i < NE; i++) if (S[eb(i)] === T.prop) c = 1; if (!c && !S[eb(e0) + E.it]) spawnProp(PK.chair, px(280), px(50)); } if (n === 9) { S[G.wtime] = 0; ev('tutdone', px(380), px(40), px(50)); } } return; }
	if (t === 6 && S[G.tick] % 200 === 0) { let c = 0; for (let i = NP; i < NE; i++) if (S[eb(i)] === T.prop) c = 1; if (!c && !S[eb(e0) + E.it]) spawnProp(PK.chair, px(280), px(50)); }
	if (ok) { S[G.wtime] = t === 3 ? 1 : 34; ev('tutok', S[eb(e0) + X], px(70), S[eb(e0) + Z], t); }
}

// ---- after a floor
function report() {
	let sty = 0, n = 0; for (let i = 0; i < NP; i++) if (S[pb(i)]) { sty += S[pb(i) + P.styl]; n++; }
	const secs = max(30, div(S[G.floort], 60)), v = div(sty * 60, secs * max(1, n)) - div(S[G.dmgt], max(1, n) * 12) + S[G.teamj] * 2; S[G.style] = v; S[G.rank] = v > 620 ? 5 : v > 480 ? 4 : v > 350 ? 3 : v > 220 ? 2 : v > 110 ? 1 : 0; S[G.teamj] = 0;
	const bonus = S[G.rank] * 5; S[G.money] += bonus; S[G.scene] = SC.results; S[G.wtime] = 0; clearReady(); ev('report', 0, 0, 0, S[G.rank]);
}
function randPerk(i) { for (let t = 0; t < 30; t++) { const k = rnd(PERKS.length); if (S[pb(i) + PERK0 + k] < PERKS[k].max) return k; } return 0; }
export function addPerk(i, k) { const e = eb(i), m = S[e + MHP]; S[pb(i) + PERK0 + k]++; S[e + MHP] = maxHp(i); S[e + HP] += max(0, S[e + MHP] - m); }
function offer(i) { const p = pb(i), a = []; while (a.length < 3) { const k = randPerk(i); if (!a.includes(k)) a.push(k); } a.forEach((k, n) => (S[p + OFFER0 + n] = k)); S[p + P.sel] = 0; S[p + P.cur] = 1; S[p + P.ready] = 0; S[p + P.buys] = 0; }
function offerAll() { S[G.scene] = SC.shop; S[G.wtime] = 0; for (let i = 0; i < NP; i++) if (S[pb(i)]) offer(i); const a = []; while (a.length < 6) { const k = rnd(SHOP.length); if (!a.includes(k)) a.push(k); } a.forEach((k, n) => (S[P0shop + n] = k)); ev('shop', 0, 0, 0); }
const P0shop = pb(0) + SHOP0;
const hit = (i, b) => S[pb(i) + P.inp] & b && !(S[pb(i) + P.prv] & b);
const confirm = (i) => hit(i, B.light) || hit(i, B.jump) || hit(i, B.start);
function allReady(limit) { let all = 1; for (let i = 0; i < NP; i++) if (S[pb(i)] && !S[pb(i) + P.ready]) all = 0; return all || ++S[G.wtime] > limit; }
function shopStep() {
	for (let i = 0; i < NP; i++) {
		const p = pb(i); if (!S[p] || S[p + P.ready]) continue; const n = S[p + P.sel] ? 7 : 3; let c = S[p + P.cur];
		if (hit(i, B.L)) c--; if (hit(i, B.R)) c++; if (S[p + P.sel] && hit(i, B.U)) c -= 3; if (S[p + P.sel] && hit(i, B.D)) c = c >= 3 ? 6 : c + 3; c = c < 0 ? (S[p + P.sel] ? 0 : n - 1) : c >= n ? (S[p + P.sel] ? n - 1 : 0) : c; if (c !== S[p + P.cur]) { S[p + P.cur] = c; ev('ui', 0, 0, 0, i, 0); }
		if (S[p + P.sel] && hit(i, B.heavy | B.dodge) && (hit(i, B.heavy) || hit(i, B.dodge))) { S[p + P.ready] = 1; ev('ui', 0, 0, 0, i, 2); continue; }
		if (!confirm(i)) continue;
		if (!S[p + P.sel]) { addPerk(i, S[p + OFFER0 + c]); ev('perk', 0, 0, 0, S[p + OFFER0 + c], i); S[p + P.sel] = 1; S[p + P.cur] = 6; continue; }
		if (c === 6) { S[p + P.ready] = 1; ev('ui', 0, 0, 0, i, 2); continue; }
		const k = S[P0shop + c], q = SHOP[k], e = eb(i); if (!q || k < 0 || S[G.money] < q.cost) { ev('ui', 0, 0, 0, i, 3); continue; }
		S[G.money] -= q.cost; S[p + P.buys] += q.cost; ev('buy', 0, 0, 0, k, i);
		if (q.id === 'perk') { const r = randPerk(i); addPerk(i, r); ev('perk', 0, 0, 0, r, i); S[P0shop + c] = -1; } else if (q.id === 'heal') { S[e + HP] = S[e + MHP]; S[p + P.meter] = max(S[p + P.meter], 500); } else if (q.id === 'sick') { S[G.lives]++; S[P0shop + c] = -1; } else if (q.id === 'armor') S[e + E.ar] = 60; else if (q.id === 'item') { S[e + E.it] = PK.club + 1; S[e + E.iu] = 12; } else if (q.id === 'round') { for (let j = 0; j < NP; j++) if (S[pb(j)]) S[eb(j) + HP] = S[eb(j) + MHP]; } else if (q.id === 'coffee') S[p + P.meter] = 1000; else if (q.id === 'bribe') { S[G.env] = i + 1; }
	}
	if (allReady(60 * 75)) {
		for (let i = 0; i < NP; i++) { const p = pb(i); if (S[p] && !S[p + P.sel]) addPerk(i, S[p + OFFER0]); if (S[p]) S[eb(i) + HP] = max(S[eb(i) + HP], div(S[eb(i) + MHP] * 70, 100)); }
		if (S[G.mode] === MODE.endless) { S[G.floor] = (S[G.floor] + 1 + rnd(3)) % 9; S[G.route] = rnd(2); S[G.room] = 0; return startRoom(); }
		if (!nextFloor(1)) return finish(0); if (S[G.mode] === MODE.rush) { nextFloor(0); return startFloor(0); }
		S[G.scene] = SC.vote; S[G.wtime] = 0; clearReady();
	}
}
// Where the lift goes next. peek: only say whether there is one.
function nextFloor(peek) { let n; if (S[G.mode] === MODE.daily) { const l = [S[G.daily] & 15, (S[G.daily] >> 4) & 15, (S[G.daily] >> 8) & 15], at = l.indexOf(S[G.floor]); if (at >= 2) return 0; n = l[at + 1]; } else { n = S[G.floor] + 1; if (n > 8) return 0; } if (!peek) { S[G.floor] = n; S[G.mark] = 0; } return n + 1; }
export const nextFloorOf = (s) => { bind(s, null); return nextFloor(1) - 1; };
function voteStep() {
	for (let i = 0; i < NP; i++) { const p = pb(i); if (!S[p]) continue; if (!S[p + P.ready]) { if (hit(i, B.L)) { S[p + P.vote] = 1; ev('ui', 0, 0, 0, i, 0); } if (hit(i, B.R)) { S[p + P.vote] = 2; ev('ui', 0, 0, 0, i, 0); } } if (S[p + P.vote] && confirm(i)) { S[p + P.ready] = 1; ev('ui', 0, 0, 0, i, 2); } }
	if (allReady(60 * 20)) { let a = 0, b = 0; for (let i = 0; i < NP; i++) { const v = S[pb(i) + P.vote]; if (S[pb(i)] && v === 1) a++; else if (S[pb(i)] && v === 2) b++; } S[G.route] = a === b ? rnd(2) : a > b ? 0 : 1; nextFloor(0); ev('ding', 0, 0, 0); startFloor(0); }
}
function storyStep() {
	const lines = STORY[STORYKEYS[S[G.story]]], t = ++S[G.wtime]; let go = 0, skip = 0; for (let i = 0; i < NP; i++) if (S[pb(i)]) { if (t > 6 && confirm(i)) go = 1; if (t > 6 && (hit(i, B.heavy) || hit(i, B.dodge))) skip = 1; }
	if (t > 130 + lines[S[G.line]][1].length * 3) go = 1; if (skip) S[G.line] = lines.length; else if (go) S[G.line]++; if (go || skip) { S[G.wtime] = 0; if (S[G.line] >= lines.length) { S[G.line] = 0; after(S[G.clock]); } }
}
// ---- the end
function chooseStep() {
	for (let i = 0; i < NP; i++) { const p = pb(i); if (!S[p] || S[p + P.ready] || S[G.wtime] < 30) continue; if (hit(i, B.light)) { S[p + P.choice] = 1; S[p + P.ready] = 1; ev('ui', 0, 0, 0, i, 2); } else if (hit(i, B.heavy)) { S[p + P.choice] = 2; S[p + P.ready] = 1; ev('ui', 0, 0, 0, i, 2); } }
	if (!allReady(60 * 40) || S[G.wtime] < 30) { S[G.wtime] += S[G.wtime] < 30 ? 1 : 0; return; }
	let takers = 0, n = 0, who = 0; for (let i = 0; i < NP; i++) if (S[pb(i)]) { n++; if (S[pb(i) + P.choice] === 2) { takers++; who = i; } }
	if (n === 1) return finish(takers ? 6 : 5, takers ? 'soloTake' : 'soloSplit'); if (!takers) return finish(1, 'split');
	S[G.taker] = takers === 1 ? who + 1 : 0; tell(takers === 1 ? 'betray' : 'greed', NEXT.brawl);
}
function brawl() { // friends, settling it
	for (let i = NP; i < NE; i++) S.fill(0, eb(i), eb(i) + ES); S[G.t4] = 1; S[G.boss] = 0; S[G.scene] = SC.fight; S[G.wave] = 1; S[G.wn] = 99; S[G.rtime] = 60 * 90; scatter('vase 2,chair 3,desk 1', 860, 90); let n = 0;
	for (let i = 0; i < NP; i++) if (S[pb(i)]) { setupBody(i, px(100 + n * 140), px(20 + n * 24)); const e = eb(i); S[e + E.tm] = S[G.taker] ? (S[G.taker] === i + 1 ? 5 : 0) : 10 + i; if (S[G.taker] === i + 1) { S[e + MHP] = S[e + HP] = div(S[e + MHP] * (80 + 45 * (S[G.nstart] - 1)), 100); S[pb(i) + P.meter] = 1000; } n++; }
	S[G.cam] = px(100); S[G.env] = S[G.taker] || 0; ev('round', 0, 0, 0, 1);
}
function brawlStep() {
	const a = aliveTeams(); if (S[G.end]) return; if (a.n > 1 && --S[G.rtime] > 0) return; for (let i = 0; i < NP; i++) if (S[eb(i) + HP] > 0) setSt(eb(i), ST.win);
	const t = a.n === 1 ? a.team : a.best; S[G.winner] = 0; for (let i = 0; i < NP; i++) if (S[pb(i)] && S[eb(i) + E.tm] === t) S[G.winner] = i + 1;
	S[G.t4] = 0; if (S[G.taker]) finish(t === 5 ? 2 : 3, t === 5 ? 'taker' : 'justice'); else finish(4, 'last');
}
function finish(end, key) { S[G.end] = end; if (end) S[G.gold] += 25; ev('ending', 0, 0, 0, end); if (key) tell(key, NEXT.over); else after(NEXT.over); }
function aliveTeams() { const seen = []; let best = -1, bh = -1; for (let i = 0; i < NP; i++) { if (!S[pb(i)]) continue; const e = eb(i), h = div(S[e + HP] * 1000, S[e + MHP]); if (h > bh) { bh = h; best = S[e + E.tm]; } if (S[e + HP] > 0 && !seen.includes(S[e + E.tm])) seen.push(S[e + E.tm]); } return { n: seen.length, team: seen[0], best }; }
function gameOver() {
	if (S[G.mode] === MODE.versus || S[G.mode] === MODE.train || S[G.t4] || S[G.boss] >= 2) return; let up = 0, can = S[G.lives] > 0; for (let i = 0; i < NP; i++) if (S[pb(i)] && S[eb(i) + HP] > 0) up = 1;
	if (up) { S[G.over] = 0; return; } if (can) return; if (++S[G.over] < 150) return; S[G.over] = 0; S[G.end] = 9; S[G.scene] = SC.over; S[G.wtime] = 0; clearReady(); ev('gameover', 0, 0, 0);
}
export const canRetry = (s) => s[G.end] === 9 && s[G.mode] !== MODE.endless && s[G.retry] < DIFFS[s[G.diff]].retries;
function overStep() { // after a defeat: light tries the floor again, heavy gives up
	if (S[G.done]) return; if (++S[G.wtime] < 40) return; for (let i = 0; i < NP; i++) { if (!S[pb(i)]) continue; if (canRetry(S) && confirm(i)) { S[G.retry]++; S[G.mark]++; S[G.end] = 0; S[G.money] >>= 1; S[G.lives] = max(1, DIFFS[S[G.diff]].lives - 1); S[G.env] = 0; S[G.tut] = 0; for (let j = 0; j < NP; j++) if (S[pb(j)]) { S[pb(j) + P.dead] = 0; S[eb(j) + HP] = S[eb(j) + MHP]; } startFloor(2); return; } if (canRetry(S) ? hit(i, B.heavy) : confirm(i)) { S[G.done] = 1; return; } }
}
// ---- versus
function startRound(n) {
	const q = ARENAS[S[G.arena]]; for (let i = NP; i < NE; i++) S.fill(0, eb(i), eb(i) + ES); S[G.round] = n; S[G.rtime] = 60 * 75; S[G.rw] = px(q.w); S[G.cam] = px((q.w - VIEW) >> 1); S[G.scroll] = q.scroll || 0; S[G.scene] = SC.versus; S[G.wtime] = 0; S[G.winner] = 0; S[G.t2] = 0; S[G.env] = 0; S[G.floor] = 0; let c = 0; const k = nplay();
	for (let i = 0; i < NP; i++) if (S[pb(i)]) { const side = c & 1; setupBody(i, px(side ? q.w / 2 + 110 + (c >> 1) * 70 : q.w / 2 - 110 - (c >> 1) * 70), px(k > 2 ? 26 + (c >> 1) * 50 : 54)); S[eb(i) + E.fc] = side ? -1 : 1; S[pb(i) + P.meter] = min(S[pb(i) + P.meter], 500); c++; }
	scatter(q.props, q.w, 60); for (const [h, x, a] of q.hz) spawnHaz(HAZ[h], px(x), px(54), a || 0); for (const x of q.glass || []) spawnProp(PK.glass, px(x), px(54)); ev('round', 0, 0, 0, n);
}
function versusStep() {
	const a = aliveTeams(); if (S[G.scene] === SC.vsend) { if (++S[G.wtime] > 170) { let best = 0; for (let i = 0; i < NP; i++) best = max(best, S[pb(i) + P.wins]); if (best >= S[G.vsgoal]) { S[G.scene] = SC.over; S[G.end] = 20; S[G.wtime] = 0; } else startRound(S[G.round] + 1); } return; }
	S[G.rtime]--; if (S[G.rtime] % 600 === 0 && S[G.rtime] > 0) { const l = ['chair', 'stapler', 'exting', 'club', 'box']; const e = spawnProp(PK[l[rnd(5)]], S[G.cam] + px(rr(80, 560)), px(rr(20, 90))); if (e >= 0) S[e + E.y] = 0; }
	if (a.n > 1 && S[G.rtime] > 0) return; const t = a.n ? (a.n === 1 ? a.team : a.best) : -1; S[G.winner] = 0; for (let i = 0; i < NP; i++) if (S[pb(i)] && S[eb(i) + E.tm] === t) { S[pb(i) + P.wins]++; S[G.winner] = i + 1; if (S[eb(i) + HP] > 0) { letGo(eb(i)); S[eb(i) + E.iv] = 200; } }
	S[G.scene] = SC.vsend; S[G.wtime] = 0; S[G.slow] = 50; ev('roundend', 0, 0, 0, S[G.winner]);
}

// ---- one tick
function fight() {
	if (S[G.freeze] > 0) { S[G.freeze]--; for (let i = 0; i < NP; i++) S[pb(i) + P.prv] = S[pb(i) + P.inp]; return; }
	if (S[G.slow] > 0) { S[G.slow]--; if (S[G.slow] % 3) return; }
	S[G.floort]++; if (S[G.combot] > 0 && --S[G.combot] === 0) S[G.combo] = 0;
	countTurns();
	for (let i = 0; i < NP; i++) if (S[pb(i)]) { if (S[pb(i) + P.stock] && S[eb(i) + SS] !== ST.ko) S[pb(i) + P.stock] = 0; if (!searchPockets(eb(i), i)) playerStep(eb(i)); else S[eb(i) + E.bt] = 0; }
	duoStep();
	for (let n = NP; n < NE; n++) { const e = eb(n); switch (S[e]) { case T.enemy: foeStep(e); break; case T.shot: shotStep(e); break; case T.pick: pickStep(e); break; case T.hazard: hazStep(e); break; case T.prop: propStep(e); break; } }
	if (S[G.env] >= 100 && S[eb(S[G.env] - 100)] !== T.enemy) S[G.env] = 0;
	push(); camera();
}
function propStep(e) {
	if (S[e + E.hs] > 0) S[e + E.hs]--; if (S[e + E.xt] > 0) S[e + E.xt]--; const q = PROPS[S[e + E.k]]; if (q.wall || q.secret) return;
	if (S[e + E.vx]) { S[e + X] = clamp(S[e + X] + S[e + E.vx], S[G.scroll] ? S[G.cam] + px(20) : px(16), (S[G.scroll] ? S[G.cam] + px(620) : S[G.rw] - px(16))); S[e + E.vx] = div(S[e + E.vx] * 80, 100); }
	if (S[e + E.y] > 0 || S[e + E.vy] > 0) { S[e + E.y] += S[e + E.vy]; S[e + E.vy] -= 78; if (S[e + E.y] <= 0) { S[e + E.y] = 0; S[e + E.vy] = 0; } }
}
// Big furniture and unbroken glass are solid.
function push() {
	for (let n = NP; n < NE; n++) { const e = eb(n); if (S[e] !== T.prop) continue; const q = PROPS[S[e + E.k]]; if (!q.solid && !q.wall) continue; for (let i = 0; i < NE; i++) { const v = eb(i); if ((S[v] !== T.fighter && S[v] !== T.enemy) || S[v + E.y] > px(q.wall ? 200 : q.hh - 6) || S[v + SS] === ST.held) continue; if (S[v] === T.enemy && (ENEMIES[S[v + E.k]].boss || S[v + E.fl] & FLG.entering || S[v + SS] === ST.attack && !q.wall)) continue; const dx = S[v + X] - S[e + X], w = px(q.hw + (q.wall ? 10 : 8)); if (abs(dx) >= w || abs(S[v + Z] - S[e + Z]) > px(q.wall ? 300 : 10)) continue; if (S[v] === T.enemy && q.wall) { S[v + X] += dx >= 0 ? 200 : -200; continue; } if (q.wall || abs(dx) * 2 > w) S[v + X] = S[e + X] + (dx >= 0 ? w : -w); else S[v + Z] = S[e + Z] + (S[v + Z] >= S[e + Z] ? px(11) : -px(11)); if (S[v + Z] < 0) S[v + Z] = S[e + Z] + px(11); } }
}
export function step(s, inputs, events) {
	bind(s, events); S[G.tick]++;
	for (let i = 0; i < NP; i++) { const p = pb(i); if (S[p]) { S[p + P.inp] = inputs[i] & 0x1fff; } }
	switch (S[G.scene]) {
		case SC.fight: fight(); if (S[G.scene] !== SC.fight) break; if (S[G.t4]) brawlStep(); else if (S[G.mode] === MODE.versus) versusStep(); else { rooms(); gameOver(); } break;
		case SC.versus: if (++S[G.wtime] > 100) { S[G.scene] = SC.fight; ev('fight', 0, 0, 0); } break;
		case SC.vsend: fight(); versusStep(); break;
		case SC.story: storyStep(); break;
		case SC.results: { for (let i = 0; i < NP; i++) if (S[pb(i)] && S[G.wtime] > 40 && confirm(i)) S[pb(i) + P.ready] = 1; if (allReady(60 * 25)) { if (S[G.wtime] < 40) break; if (nextFloor(1)) offerAll(); else finish(S[G.mode] === MODE.story ? 0 : 10); } break; }
		case SC.shop: shopStep(); break;
		case SC.vote: voteStep(); break;
		case SC.choose: chooseStep(); break;
		case SC.over: overStep(); break;
	}
	for (let i = 0; i < NP; i++) S[pb(i) + P.prv] = S[pb(i) + P.inp];
	return s;
}
// Debug: jump straight to a floor and room.
export function warp(s, floor, room, ending) { bind(s, null); S[G.floor] = floor; S[G.tut] = 0; S[G.over] = 0; S[G.end] = 0; if (ending) { S[G.floor] = 8; S[G.scene] = SC.choose; S[G.wtime] = 0; S[G.room] = 3; clearReady(); return s; } S[G.room] = min(room, 1 + FLOORS[floor].routes[S[G.route]].rooms.length); for (let i = 0; i < NP; i++) S[eb(i) + HP] = S[eb(i) + MHP]; startRoom(); return s; }
export function debugSpawn(s, k) { bind(s, null); return walkIn(k, 1, 0); }
