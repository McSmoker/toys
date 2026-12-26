// Shooting, suppression, things that burst.
import { C, hyp, atan2, turn, rnd, sin, cos } from './math.js';
import { coverAt, coverProp, los, pane } from './cover.js';
import { RULES, SQUADS, WEAPONS, SHELLS, SETUPS } from '../data/rules.js';
import { atHome, hurtProp, moving, cellOf, face } from './sim.js';

const cell = (v) => v >> 10;
export const hidden = (s, q) => atHome(s, q); // nobody can shoot into an office, or out of it
// arc and range of a squad's weapon; a label gun's depend on how it was placed
export const span = (q) => { const W = WEAPONS[SQUADS[q.k].w]; return W.modes ? W.modes[q.gun.w] : W; };
export const gunSees = (q, x, y) => { const W = span(q), g = q.m[0]; return Math.abs(turn(q.gun.f, atan2(y - g.y, x - g.x))) <= W.arc; };

function pick(s, q, W, R) { // the squad to shoot at
	let best = 0, bv = 1e9;
	const want = q.ord && q.ord.k === 'attack' ? q.ord.id : 0;
	for (const e of s.squads) {
		if (e.t === q.t || hidden(s, e)) continue;
		const d = hyp(e.x - q.x, e.y - q.y);
		if (d > R + 1500 || (W.min && d < W.min * C)) continue;
		if (q.gun && q.gun.st === 2 && W.arc < 128 && !e.m.some((m) => gunSees(q, m.x, m.y))) continue;
		const a = q.gun ? q.m[0] : q;
		if (!W.shell && !e.m.some((m) => los(s, a.x, a.y, m.x, m.y))) continue;
		const v = d + (e.st === 'flee' ? 3500 : 0) + (e.pin === 2 && q.gun ? 2500 : 0) + coverAt(s, cell(e.x), cell(e.y), atan2(q.y - e.y, q.x - e.x)) * 700 + (W.shell || pane(s, a.x, a.y, e.x, e.y) < 0 ? 0 : 4000) - (e.id === want ? 1e6 : 0) - (e.id === q.foe ? 600 : 0);
		if (v < bv) { bv = v; best = e.id; }
	}
	return best;
}

export function combat(s) {
	// turn about, so that being first in the list is no advantage
	const l = s.squads, n = l.length;
	for (let i = 0; i < n; i++) fight(s, l[s.tick & 1 ? n - 1 - i : i]);
}
function fight(s, q) {
	const K = SQUADS[q.k], W = WEAPONS[K.w], side = K.side ? WEAPONS[K.side] : null;
	if (q.st === 'flee' || q.act || hidden(s, q)) { q.foe = 0; return; }
	if (q.set && q.set.st === 1) { q.foe = 0; return; } // hands full
	if (q.set && q.set.k === 'ambush' && !spring(s, q)) { q.foe = 0; return; }
	const main = !q.gun || q.gun.st === 2;
	let e = s._by.get(q.foe);
	if (!e || hidden(s, e) || (s.tick + q.id) % 4 === 0) { q.foe = pick(s, q, main ? W : side || W, Math.floor((main ? (q.gun ? span(q) : W) : side || W).range * C)); e = s._by.get(q.foe); }
	if (q.gun && main && W.shell) { mortar(s, q, W); }
	for (let i = 0; i < q.m.length; i++) {
		const m = q.m[i];
		if (m.hp <= 0) continue;
		if (m.cd > 0) { m.cd--; continue; }
		if (!e) continue;
		const g = q.gun && i === 0, w = q.gun ? (g ? W : side) : W;
		if (g && (!main || W.shell)) continue;
		const walk = m.p.length > 0;
		if (walk && !w.mv) continue;
		shoot(s, q, m, e, w, walk, g);
	}
}
// Waiting in ambush: nobody shoots until an enemy walks into the area. Then all at once.
export function inAmbush(q, x, y) { const S = SETUPS.ambush, A = q.set, d = hyp(x - A.x, y - A.y); return d <= S.range * C && (d < 1200 || Math.abs(turn(A.f, atan2(y - A.y, x - A.x))) <= S.arc); }
function spring(s, q) {
	const S = SETUPS.ambush; let best = null, bd = 1e9;
	for (const e of s.squads) if (e.t !== q.t && e.st !== 'flee' && !hidden(s, e)) for (const m of e.m) { const { x, y } = q.set, d = hyp(m.x - x, m.y - y); if (d < bd && inAmbush(q, m.x, m.y) && los(s, x, y, m.x, m.y) && pane(s, x, y, m.x, m.y) < 0) { bd = d; best = e; } }
	if (!best) return false;
	q.set = null; q.scd = S.cd; q.foe = best.id; best.hot = 0;
	for (const m of q.m) { m.amb = S.shots; m.cd = rnd(s, 3); }
	press(best, S.sup); s.ev.push({ t: 'sprung', id: q.id, o: q.o, x: q.x, y: q.y, fo: best.id });
	return true;
}
function shoot(s, q, m, e, W, walk, gun) {
	const R = Math.floor((gun ? span(q) : W).range * C);
	let t = null, bv = 1e9, td = 0;
	for (const o of e.m) {
		if (o.hp <= 0) continue;
		const d = hyp(o.x - m.x, o.y - m.y);
		if (d > R || (gun && !gunSees(q, o.x, o.y))) continue;
		const a = atan2(m.y - o.y, m.x - o.x), v = d + (d > RULES.close ? coverAt(s, cell(o.x), cell(o.y), a) * 900 : 0) + rnd(s, 2600);
		if (v < bv && los(s, m.x, m.y, o.x, o.y)) { bv = v; t = o; td = d; }
	}
	if (!t) { m.cd = 2; return; }
	const S = RULES.sup, dir = atan2(t.y - m.y, t.x - m.x), back = (dir + 128) & 255, E = SQUADS[e.k];
	m.f = dir;
	if (W.burst) { if (m.b <= 0) m.b = W.burst; m.b--; m.cd = m.b > 0 ? W.rof - 1 : W.pause; } else m.cd = W.rof - 2 + rnd(s, 5);
	m.cd = Math.floor((m.cd * S.rof[q.pin]) / 100);
	const g = pane(s, m.x, m.y, t.x, t.y);
	if (g >= 0) { // glass is in the way: it takes the shot, and in the end it breaks
		s.ev.push({ t: 'shot', w: gun ? q.k : W === WEAPONS[SQUADS[q.k].w] ? q.k : SQUADS[q.k].side, id: q.id, m: m.id, x: m.x, y: m.y, tx: t.x, ty: t.y, to: t.id, fo: e.id, hit: 0, c: 0, side: 0, p: g });
		hurtProp(s, g, W.dmg); return;
	}
	if (e.set && e.set.k === 'urn' && e.set.st === 2 && rnd(s, 100) < SETUPS.urn.aim && los(s, m.x, m.y, e.set.x, e.set.y)) { // go for the urn
		e.hot = 0; s.ev.push({ t: 'shot', w: gun ? q.k : W === WEAPONS[SQUADS[q.k].w] ? q.k : SQUADS[q.k].side, id: q.id, m: m.id, x: m.x, y: m.y, tx: e.set.x, ty: e.set.y, to: t.id, fo: e.id, hit: 0, c: 1, side: 0, p: e.set.p });
		press(e, Math.floor(W.sup / 2)); hurtProp(s, e.set.p, W.dmg); return;
	}
	const c = E.wheels || td <= RULES.close ? 0 : coverAt(s, cell(t.x), cell(t.y), back);
	let acc = (W.near * 100 + Math.trunc(((W.far - W.near) * 100 * td) / R)) * RULES.coverHit[c]; // out of 1 000 000
	acc = Math.floor((acc * S.acc[q.pin]) / 100);
	acc = Math.floor((acc * (100 + q.rank * RULES.rankAcc)) / 100);
	if (walk) acc = Math.floor((acc * W.mv) / 100);
	const amb = m.amb > 0; if (amb) { m.amb--; acc = Math.floor((acc * SETUPS.ambush.acc) / 100); }
	if (E.wheels) acc = Math.floor((acc * 150) / 100);
	else if (e.st === 'flee') acc = Math.floor((acc * RULES.retreatHit) / 100);
	else if (e.pin === 2) acc = Math.floor((acc * 72) / 100); // flat on the floor
	else if (t.p.length) acc = Math.floor((acc * RULES.moveHit) / 100);
	const hit = rnd(s, 1000000) < acc;
	const ev = { t: 'shot', w: gun ? SQUADS[q.k].w : W === WEAPONS[SQUADS[q.k].w] ? SQUADS[q.k].w : SQUADS[q.k].side, id: q.id, m: m.id, x: m.x, y: m.y, tx: t.x, ty: t.y, to: t.id, fo: e.id, hit: hit ? 1 : 0, c, side: 0 };
	// caught from the side: they have cover, but not against this
	if (!c && td > RULES.close && !E.wheels && !t.p.length) for (let k = 48; k <= 208 && !ev.side; k += 32) if (coverAt(s, cell(t.x), cell(t.y), (back + k) & 255)) ev.side = 1;
	e.hot = 0;
	if (hit) hurt(s, q, e, t, amb ? Math.floor((W.dmg * SETUPS.ambush.dmg) / 100) : W.dmg);
	else if (c) { const p = coverProp(s, cell(t.x), cell(t.y), back); if (p >= 0) { ev.p = p; hurtProp(s, p, Math.ceil(W.dmg / 3)); } }
	s.ev.push(ev);
	press(e, Math.floor((W.sup * RULES.coverSup[c]) / 100));
	if (W.wide) for (const o of s.squads) if (o !== e && o.t === e.t && hyp(o.x - t.x, o.y - t.y) < W.wide && !hidden(s, o)) { o.hot = 0; press(o, Math.floor((W.sup * RULES.coverSup[coverAt(s, cell(o.x), cell(o.y), back)] * 60) / 10000)); }
}
export const press = (q, v) => { if (!SQUADS[q.k].wheels && q.st !== 'flee') q.sup = Math.min(1000, q.sup + v); };
function hurt(s, q, e, t, dmg) {
	const E = SQUADS[e.k];
	dmg = Math.floor((dmg * (100 - e.rank * RULES.rankTough) * (E.tough || 100)) / 10000);
	t.hp -= dmg; e.hot = 0;
	if (q) { q.xp += dmg; while (q.rank < 2 && q.xp >= RULES.ranks[q.rank + 1]) { q.rank++; s.ev.push({ t: 'rank', id: q.id, o: q.o, x: q.x, y: q.y, r: q.rank }); } }
	if (t.hp > 0) return;
	if (q) s.players[q.o].st.ko++;
	s.ev.push({ t: 'down', k: e.k, id: e.id, m: t.id, o: e.o, x: t.x, y: t.y, a: q ? atan2(t.y - q.y, t.x - q.x) : 0, left: e.m.filter((m) => m.hp > 0).length });
}

function mortar(s, q, W) {
	const g = q.m[0];
	if (g.cd > 0) return;
	const want = q.ord && q.ord.k === 'attack' ? q.ord.id : 0;
	let best = null, bv = 0;
	for (const e of s.squads) { // somebody has to be close enough to call it in
		if (e.t === q.t || hidden(s, e) || e.st === 'flee') continue;
		const d = hyp(e.x - g.x, e.y - g.y);
		if (d > W.range * C || d < W.min * C || !s.squads.some((o) => o.t === q.t && hyp(o.x - e.x, o.y - e.y) < 12 * C)) continue;
		const v = (e.id === want ? 1000 : 0) + (moving(e) ? 5 : 60) + (e.gun ? 50 : 0) + e.pin * 15 + e.m.length * 4;
		if (v > bv) { bv = v; best = e; }
	}
	if (!best) return;
	g.cd = Math.floor((W.rof * RULES.sup.rof[q.pin]) / 100);
	const t = best.m[rnd(s, best.m.length)], a = rnd(s, 256), r = rnd(s, SHELLS[W.shell].scatter);
	g.f = q.gun.f = atan2(t.y - g.y, t.x - g.x);
	throwShell(s, q, W.shell, g.x, g.y, t.x + Math.trunc((cos(a) * r) / C), t.y + Math.trunc((sin(a) * r) / C));
}
export function throwShell(s, q, k, x, y, x1, y1) {
	const S = SHELLS[k], a = rnd(s, 256), r = k === 'coffee' ? rnd(s, S.scatter) : 0;
	x1 += Math.trunc((cos(a) * r) / C); y1 += Math.trunc((sin(a) * r) / C);
	s.shells.push({ k, o: q.o, tm: q.t, from: q.id, x, y, x1, y1, t: S.fly, n: S.fly });
	s.ev.push({ t: 'toss', k, id: q.id, x, y, x1, y1 });
}
export function shells(s) {
	if (!s.shells.length) return;
	for (const b of s.shells) {
		if (--b.t > 0) continue;
		const S = SHELLS[b.k], from = s._by.get(b.from) || null, seen = new Set();
		s.ev.push({ t: 'burst', k: b.k, x: b.x1, y: b.y1 });
		for (const e of s.squads) {
			if (e.t === b.tm || hidden(s, e)) continue;
			let near = false;
			for (const m of e.m) {
				const d = hyp(m.x - b.x1, m.y - b.y1);
				if (m.hp <= 0 || d > S.r || !los(s, b.x1, b.y1, m.x, m.y) || pane(s, b.x1, b.y1, m.x, m.y) >= 0) continue;
				near = true;
				const c = d > 700 ? coverAt(s, cell(m.x), cell(m.y), atan2(b.y1 - m.y, b.x1 - m.x)) : 0;
				let dmg = Math.floor((S.dmg * (100 - Math.floor((60 * d) / S.r)) * RULES.coverBlast[c]) / 10000);
				if (e.st === 'flee') dmg >>= 1;
				if (SQUADS[e.k].wheels) dmg *= 3;
				hurt(s, from, e, m, dmg);
			}
			if (near) press(e, S.sup);
		}
		const r = Math.ceil(S.r / C), cx = b.x1 >> 10, cy = b.y1 >> 10;
		for (let y = Math.max(0, cy - r); y <= Math.min(s.h - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(s.w - 1, cx + r); x++) {
			const p = s._pid[y * s.w + x];
			if (p && !seen.has(p) && hyp(x * C + 512 - b.x1, y * C + 512 - b.y1) <= S.r) { seen.add(p); hurtProp(s, p - 1, S.prop); }
		}
	}
	s.shells = s.shells.filter((b) => b.t > 0);
}
export { cellOf, face };
