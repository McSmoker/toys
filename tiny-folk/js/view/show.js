// Plays the recording of a night: the coins, everybody out on the meadow at once, the bell, the morning. All of it is worked
// out from the time since dusk, on the clock that draws the frames, so any refresh rate is smooth and a late friend can drop in.
import { THREE, stand, clamp, lerp, smooth, outBack, h01, turnTo } from './kit.js';
import { coinMesh } from './hand.js';
import { prop } from './props.js';
import { place } from './village.js';
import { Arrow } from './arrow.js';
import { DO } from '../sim/crowd.js';
import { MOVES } from '../sim/night.js';
import { tapeAt, withRam } from '../show/plan.js';
import { OPEN, SIZE, LINES, ALONE, COUNT } from '../data/show.js';
import { PACK } from '../data/texts.js';
import { NIGHT, TICK, LAND } from '../data/numbers.js';
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;

// How each thing somebody can be doing looks from far away: pose and face.
const LOOK = {
	[DO.sleep]: ['lie', 'sleep'], [DO.walk]: ['stand', 'flat'], [DO.table]: ['carry', 'happy'], [DO.eat]: ['eat', 'yum'], [DO.flee]: ['flee', 'shock'], [DO.charge]: ['charge', 'angry'], [DO.grab]: ['push', 'angry'], [DO.carry]: ['carry', 'smug'], [DO.held]: ['carried', 'sad'], [DO.fight]: ['angry', 'angry'],
	[DO.dizzy]: ['dizzy', 'dizzy'], [DO.guard]: ['guard', 'flat'], [DO.sneak]: ['sneak', 'sly'], [DO.wake]: ['bow', 'sly'], [DO.lead]: ['sneak', 'smug'], [DO.led]: ['push', 'sleep'], [DO.talk]: ['wave', 'talk'], [DO.cheer]: ['cheer', 'happy'], [DO.home]: ['stand', 'happy'], [DO.bump]: ['splat', 'dizzy'], [DO.rally]: ['angry', 'angry'], [DO.safe]: ['shy', 'shock'], [DO.hit]: ['push', 'angry'], [DO.limp]: ['stand', 'sad'],
};
const ARMED = [DO.charge, DO.rally, DO.fight, DO.walk, DO.home], WALKS = ['stand', 'sneak', 'carry', 'push'];
const HEARD = { table: ['thud', 0.3], new: ['pop', 0.2], grab: ['scream', 1.1], robbed: ['bonk', 0.2], clash: ['crash', 1], bump: ['splat', 0.4], lead: ['tiptoe', 2], smell: ['aww', 1], sit: ['burp', 1], turned: ['poof', 0.3], hide: ['knock', 0.5], trap: ['slide', 0.4], lure: ['hello', 1.5], talk: ['hello', 1.5], dizzy: ['slide', 0.8] };
const SPARKS = { table: ['dust', 0.4], new: ['hearts', 1], robbed: ['stars', 1.2], bump: ['stars', 1.2], dizzy: ['stars', 1.2], turned: ['poof', 0.6], trap: ['dust', 0.4], lure: ['poof', 0.6], sit: ['poof', 0.6], freed: ['spark', 1], late: ['spark', 1] };
const BUBBLES = { grab: ['❗', 1.1], turned: ['💡', 1.4], smell: ['🍲', 1.8], chef: ['👨‍🍳', 2.6], trap: ['🕳️', 1.6], lure: ['🍰', 1.6], sit: ['🥄', 1.6], late: ['😤', 1.5], hide: ['😮‍💨', 1.3] };
const OVER = -13, PULL = { grab: 3, clash: 8, strike: 6, robbed: 4, bump: 2, caught: 3, trap: 4, lure: 3, lead: 1, sit: 2 }; // OVER: how far in front of a village its coins turn over; PULL: what the camera leans to

export class Show {
	constructor(stage, crowd, sound) { this.stage = stage; this.crowd = crowd; this.sound = sound; this.g = new THREE.Group(); stage.scene.add(this.g); this.p = { x: 0, y: 0 }; this.heard = {}; this.lean = V(0, 0, 0); this.end(); }
	begin(night, seats, me, angles, poles) {
		this.end(); Object.assign(this, { night, seats, me, angles, poles, n: seats.length, tape: night.tape, show: night.show, res: night.res, prev: null, yaw: [], at: [] }); this.lean.set(0, 0, 0);
		const a = PI / 2 + (me / this.n) * PI * 2, T = this.tape; this.ca = Math.cos(a); this.sa = Math.sin(a); // turned so that my own village is in front
		// every coin has the person it wakes
		this.coins = this.res.splits.map((s, i) => { const who = T.people.filter((p) => p.from === i && p.base >= 0 && p.born === 0), n = s.reduce((x, y) => x + y), out = []; s.forEach((c, v) => { for (let k = 0; k < c; k++) { const m = coinMesh(v), j = out.length; m.visible = false; this.g.add(m); out.push({ v, k, j, n, id: who[j].id, m, land: OPEN.drop + (j % 5) * 0.09 + v * 0.05 }); } }); return out; });
		this.awake = new Map(this.coins.flat().map((c) => [c.id, c.land]));
		this.tables = T.tables.map((t) => { const m = prop('table'); m.visible = false; this.g.add(m); return { ...t, m, men: T.people.filter((p) => p.from === t.i && p.base === 0 && p.born === 0).map((p) => p.id), hits: [], wobs: [] }; });
		// where everybody was sent: seen by all once the coins are open
		this.arrows = this.res.aims.flatMap((a, i) => a.map((to, q) => (to < 0 ? null : new Arrow(this.g, i, to, q ? 3 : 1, angles)))).filter(Boolean);
		this.jokes();
	}
	// Small jokes, read from the recording. They never change it: a table that flies when raiders reach it and lands where it
	// stood, soup on a head, raiders who wave before they attack.
	jokes() {
		const T = this.tape, met = new Set(); this.bubs = []; this.hats = []; this.knock = []; const bub = (id, t, d, n) => this.bubs.push({ id, t, d, n });
		for (const e of this.show.cues) {
			const mid = e.x * e.x + e.y * e.y < 640000; if (BUBBLES[e.k]) bub(e.i, e.at, BUBBLES[e.k][1], BUBBLES[e.k][0]); if (e.k === 'talk') bub(e.by, e.at, 1.6, '💬');
			if (e.k === 'strike') for (const tb of this.tables) { // it wobbles while the pack comes; enough raiders flip it, fewer do not
				if (!tb.down || tb.down >= e.t) continue; const over = e.over.includes(tb.i); tb.wobs.push([e.at - 1, e.at + (over ? 0 : 1)]); if (!over || tb.hits.length) continue;
				tb.hits.push(e.at + 0.15); const w = tb.men.find((id) => id !== e.i); if (w !== undefined) this.hats.push({ id: w, t: e.at + 1.4, d: 5 });
			}
			const guest = e.k === 'bump' ? e.i : e.k === 'grab' && T.people[e.i].base < 0 && !mid ? e.by : -1; if (guest < 0) continue;
			const id = `${T.people[guest].from}>${e.k === 'bump' ? e.a : e.b}`; if (!met.has(id)) { met.add(id); bub(guest, e.at - 1.5, 0.8, '👋'); bub(guest, e.at - 0.6, 0.7, '⚔️'); this.knock.push(e.at - 1.5); }
			if (e.k === 'bump' && e.i % 2) this.hats.push({ id: e.i, t: e.at + 0.1, d: 2.6 });
		}
		this.empty = !this.tables.length && this.res.splits.every((s) => !s[1]);
	}
	end() { for (const a of this.arrows || []) a.gone(); this.arrows = []; while (this.g.children.length) this.g.remove(this.g.children[0]); this.night = null; this.tables = []; this.coins = []; this.pools = {}; }
	xy(x, y) { return [(this.ca * x + this.sa * y) / 100, (this.sa * x - this.ca * y) / 100]; }
	counts(t) { const c = this.night.was.pop.slice(); for (const e of this.show.cues) if (e.at <= t && MOVES.includes(e.k)) { c[e.a]++; if (e.b >= 0) c[e.b]--; } return c; }
	changed(i, t) { let a = 9, s = 0; for (const e of this.show.cues) if (e.at <= t && t - e.at < a && (e.a === i || e.b === i) && MOVES.includes(e.k)) { a = t - e.at; s = e.a === i ? 1 : -1; } return [a, s]; } // how long ago a count moved, and which way
	settled(t) { return t > this.show.home; }
	hit(n) { this.stage.shake = Math.max(this.stage.shake, n * 0.12); }
	hear(name, gap = 0.5, a = 0) { const t = this.time, was = this.heard[name] ?? -9; if (t >= was && t - was < gap) return; this.heard[name] = t; this.sound.play(name, a); }
	next(type) { const i = this.used[type] || 0, l = (this.pools[type] ??= []); this.used[type] = i + 1; if (!l[i]) { l[i] = prop(type); this.g.add(l[i]); } l[i].visible = true; return l[i]; }
	put(m, x, z, h, yaw, s) { stand(M, x, z, h, yaw, s); M.decompose(m.position, m.quaternion, m.scale); return m; }
	spin(m, x, y, z) { m.quaternion.multiply(Q.setFromEuler(E.set(x, y, z))); }

	frame(t, now, dt, L) { // t: seconds since dusk; L draws labels
		const prev = this.prev === null || t < this.prev || t - this.prev > 0.6 ? t : this.prev; this.prev = this.time = t; this.crossed = (x) => prev < x && t >= x; this.stage.shake *= Math.exp(-7 * dt); this.used = {}; this.shown = 0;
		this.changes = Array.from({ length: this.n }, (_, i) => this.changed(i, t));
		this.camera(t, dt); this.people(t, now, dt, L); this.opening(t, now, L); this.things(t, now); this.work(t, L); this.tally(t, L); this.events(t, L); this.words(t, L);
		for (const k in this.pools) this.pools[k].forEach((m, i) => { if (i >= (this.used[k] || 0)) m.visible = false; });
	}
	// One wide view of everything. It never cuts, and only leans a little towards the biggest thing going on.
	camera(t, dt) {
		const S = this.show; let x = 0, z = 0, w = 0; const add = (e, k) => { const [px, pz] = this.xy(e.x, e.y); x += px * k; z += pz * k; w += k; };
		for (const e of S.cues) { const a = e.at - t; if (a > -2.5 && a < 1.5 && PULL[e.k]) add(e, PULL[e.k]); } for (const b of S.bets) if (Math.abs(b.at - t) < 1.6) add(b, 25);
		const k = 1 - Math.exp(-0.9 * dt), f = w ? Math.min(1, w / 10) * 0.13 : 0, L = this.lean; L.x += ((w ? x / w : 0) * f - L.x) * k; L.z += ((w ? z / w : 0) * f - L.z) * k;
		const wide = clamp(this.stage.cam.aspect / 1.78, 0.7, 1); this.stage.view(V(L.x, 34 / wide, 29.5 / wide + L.z * 0.7), V(L.x, -3.5, 0.9 + L.z), 1.8);
	}

	// ---- the gates open: coins over every village, banners that break, and one person woken by each coin
	opening(t, now, L) {
		const st = this.stage, W = this.res, hot = clamp((t - OPEN.up) / (OPEN.flip - OPEN.up)), lies = W.kept.some((k) => !k);
		if (this.crossed(0.1)) this.sound.play('coins'); if (this.crossed(OPEN.up)) this.sound.roll(OPEN.flip - OPEN.up - 0.1); if (this.crossed(OPEN.flip)) { this.sound.play('flip'); this.hit(3); } if (lies && this.crossed(OPEN.snap)) { this.sound.play('snap'); this.sound.play('scream'); this.hit(3); } if (this.crossed(OPEN.drop + 0.1)) this.sound.play('cheer');
		this.coins.forEach((list, i) => {
			const a = this.angles[i], s = W.splits[i], bad = !W.kept[i], after = t - OPEN.snap;
			for (const c of list) {
				const who = this.at[c.id]; c.m.visible = t < c.land; if (!c.m.visible) { if (t < c.land + 0.7 && who) st.fx.burst('spark', who[0], who[1], 0.6, t - c.land, c.id, st.cam); continue; }
				const fall = clamp((t - c.land + 0.4) / 0.4), up = outBack(clamp((t - c.j * 0.02) / 0.6)), fl = clamp((t - OPEN.flip) / 0.4), row = smooth((t - OPEN.flip - 0.35) / 0.35), shake = t > OPEN.up && t < OPEN.flip ? hot * 0.06 * Math.sin(now * 60 + c.j * 2) : 0;
				const u0 = (c.j - (c.n - 1) / 2) * (8.6 / Math.max(1, c.n - 1)), u1 = (c.v - 1.5) * 2.7 + ((c.k % 5) - (Math.min(5, s[c.v]) - 1) / 2) * 0.42; let [x, z] = place(a, lerp(u0, u1, row), OVER + (c.k > 4 ? 0.6 * row : 0)), h = 1.6 * up + Math.sin(fl * PI) * 2 + shake;
				if (fall > 0 && who) { x = lerp(x, who[0], fall); z = lerp(z, who[1], fall); h = lerp(h, 0.9, fall * fall); } this.put(c.m, x, z, h, 0, 1.12); c.m.quaternion.setFromEuler(E.set(0.75 + fl * PI, 0, shake * 2)); // tipped towards the camera
			}
			this.poles[i].fall = bad ? clamp(after / 0.5) : 0; if (bad && after > 0 && after < 1.2) { const [x, z] = place(a, -10.4, 1.5); st.fx.burst('crumbs', x, z, 3.5, after, i + 5, st.cam); }
			if (t > OPEN.flip + 0.6 && t < OPEN.drop + 0.2) s.forEach((c, v) => { if (!c) return; const [x, z] = place(a, (v - 1.5) * 2.7, OVER); st.project(x, z, 3.4, this.p); L.put(`cnt${i}${v}`, 'cnt', this.p.x, this.p.y, c); });
		});
		for (const a of this.arrows) a.frame(now, (t - OPEN.arrows) / 0.9, clamp((OPEN.gone - t) / 0.8)); if (this.arrows.length && this.crossed(OPEN.arrows)) this.sound.play('toss');
		const liars = W.kept.map((k, i) => (k ? '' : `<b class="p${i}">${L.name(i)}</b>`)).filter(Boolean).join(' and ');
		if (t < OPEN.flip) L.title(`Night ${W.day} falls`); else if (t < 6.2) L.title(lies && t > OPEN.snap ? `${liars} lied!` : 'The truth is out'); else L.title('');
	}

	// ---- everybody
	people(t, now, dt, L) {
		const T = this.tape, q = clamp(tapeAt(this.show, t) * TICK, 0, T.ticks - 1), k = Math.floor(q), f = q - k, F = (i) => T.frames[clamp(i, 0, T.ticks - 1)], A = F(k - 1), B = F(k), C = F(k + 1), D = F(k + 2), count = B.length / 5, fights = []; this.tick = q; this.now = B; let eating = 0;
		for (let j = 0, o = 0; j < count; j++, o += 5) { // where: the average of three ticks, sliding along
			const a = o < A.length ? A : B, X = B[o] + C[o], Y = B[o + 1] + C[o + 1], x0 = (a[o] + X) / 3, y0 = (a[o + 1] + Y) / 3, x1 = (X + D[o]) / 3, y1 = (Y + D[o + 1]) / 3, v = (this.at[j] ??= [0, 0, 0, 0, 0, 0]);
			[v[0], v[1]] = this.xy(lerp(x0, x1, f), lerp(y0, y1, f)); [v[2], v[3]] = this.xy(x1 - x0, y1 - y0);
		}
		for (let j = 0, o = 0; j < count; j++, o += 5) {
			const P = T.people[j], d = B[o + 2], side = B[o + 3], by = B[o + 4], v = this.at[j]; let [x, z, dx, dz] = v, h = 0, [pose, face] = LOOK[d], gear = P.base < 4 ? P.base : -1, sp = Math.hypot(dx, dz) * TICK, size = SIZE, hold = null, yaw;
			if (gear === 1 && ARMED.includes(d)) hold = 'spear'; else if (gear === 3 && (d === DO.sneak || d === DO.lead)) hold = 'lantern'; else if (d === DO.eat || (d === DO.cheer && gear !== 1 && gear !== 3)) hold = 'mug'; if (d === DO.walk && gear === 1) face = 'angry';
			if (P.born > 0) size *= outBack(clamp((q - P.born) / 5));
			const woke = this.awake.get(j), age = t - woke; if (age < 0) { gear = -1; hold = null; pose = 'lie'; face = 'sleep'; } else if (age < 0.5) { h = Math.sin(age * 2 * PI) * 1.4; pose = 'cheer'; face = 'shock'; }
			if (d === DO.home) {
				const [ago, way] = this.changes[side], net = this.res.after[side] - this.res.before[side]; if (t > this.show.home) { pose = net > 0 ? ['cheer', 'dance', 'wave'][j % 3] : net < 0 ? ['shrug', 'stand', 'cry'][j % 3] : 'stand'; face = net > 0 ? 'happy' : net < 0 ? 'sad' : 'flat'; } else if (ago < 2.2 && !(age < 0.5)) { pose = way > 0 ? 'cheer' : 'cry'; face = way > 0 ? 'happy' : 'sad'; }
			}
			if (by >= 0) { // held, carried over somebody's head, or led by the hand
				const c = this.at[by]; if (d !== DO.held) sp = Math.max(sp, 0.8); else { sp = 0; if (B[by * 5 + 2] === DO.carry) { x = c[0]; z = c[1]; h = 1.42 * SIZE; yaw = Math.atan2(-c[3], c[2]); } else { pose = 'shock'; face = 'shock'; x += Math.sin(now * 40 + j) * 0.05; } }
			}
			if (d === DO.talk && gear === 1) { pose = 'shy'; face = 'love'; hold = 'flower'; } if (d === DO.guard) hold = 'brick'; if (d === DO.eat) eating++; if (d === DO.fight && fights.length < 5) fights.push(j);
			// which way they look: where they go, else what they are busy with
			if (yaw === undefined) {
				if (sp > 0.5) yaw = Math.atan2(dx, dz); else if (d === DO.eat || (d === DO.cheer && P.born)) { const [tx, tz] = this.xy(B[o], 0); yaw = Math.atan2(tx - x, tz - z); } else if (d === DO.guard || d === DO.rally) yaw = Math.atan2(-x, -z);
				else if (d === DO.fight || d === DO.hit || d === DO.grab) { let bd = 9; yaw = 0; for (let e = 0; e < count; e++) if (B[e * 5 + 3] !== side) { const m = this.at[e], r = Math.hypot(m[0] - x, m[1] - z); if (r < bd) { bd = r; yaw = Math.atan2(m[0] - x, m[1] - z); } } } else yaw = (h01(j, 4) - 0.5) * 1.8;
			}
			if (pose === 'lie') yaw = h01(j, 5) * 6; const y0 = this.yaw[j]; yaw = this.yaw[j] = y0 === undefined ? yaw : turnTo(y0, yaw, 1 - Math.exp(-11 * dt)); v[4] = yaw; v[5] = h;
			if (d === DO.sneak && this.pastGuards(x, z, side)) { this.put(this.next('bush'), x, z, Math.abs(Math.sin(now * 7 + j)) * 0.12, yaw, 0.95); h = -0.75; size *= 0.8; this.hear('rustle', 3); } // a perfectly normal bush
			this.crowd.add({ x, z, h, yaw, look: side, gear, pose, face, hold, spot: by < 0 && pose !== 'lie', t: now, k: h01(j, 8), move: WALKS.includes(pose) && sp > 0.4 ? sp : 0, s: size });
			if (d === DO.led && (t * 0.7 + j * 0.3) % 1 < 0.6) this.bubble(L, 'z' + j, j, '💤', 0.75);
		}
		for (const j of fights) { const c = t * 1.3 + h01(j, 2), n = Math.floor(c); this.stage.fx.burst('dust', this.at[j][0], this.at[j][1], 0.2, c - n, j + n * 31, this.stage.cam); } if (fights.length) this.hear('bonk', 0.45);
		if (eating > 1) this.hear('munch', 1.6); if (eating > 5) this.hear('jig', 5.2);
	}
	pastGuards(x, z, side) { const r = LAND.inside / 100; for (let j = 0; j < this.n; j++) if (j !== side && this.res.splits[j][2] && Math.hypot(Math.cos(this.angles[j]) * r - x, Math.sin(this.angles[j]) * r - z) < 3.4) return true; return false; }
	bubble(L, id, j, n, s = 1) { const v = this.at[j]; if (!v || this.shown > 7) return; this.shown++; this.stage.project(v[0], v[1], v[5] + 2.7, this.p); L.put(id, 'bub', this.p.x, this.p.y, n, s); }

	// ---- what takes time: a ring that fills over a bedside and over a table, a light patch under a pair, a snail over whoever works alone
	work(t, L) {
		const T = this.tape, k = clamp(Math.floor(this.tick), 0, T.ticks - 1), B = T.frames[k], X = T.notes[k], back = Math.max(0, k - Math.round(ALONE * TICK)), B0 = T.frames[back], X0 = T.notes[back], slow = [DO.wake, DO.lead, DO.carry]; if (t > this.show.close) return;
		const ring = (id, j, side, pc, mark, off) => L.put(id, `ring p${side} ${off ? 'off' : ''}`, this.p.x, this.p.y, `<i style="--p:${pc - (pc % 2)}">${mark}</i>`);
		for (let j = 0, n = X.length / 2; j < n; j++) {
			const d = B[j * 5 + 2]; if (!slow.includes(d)) continue; const v = this.at[j], pal = X[j * 2], pc = X[j * 2 + 1], alone = pal < 0 && j * 2 < X0.length && X0[j * 2] < 0 && slow.includes(B0[j * 5 + 2]);
			if (pal > j) { const o = this.at[pal], m = this.next('link'), dx = o[0] - v[0], dz = o[1] - v[1]; this.put(m, (v[0] + o[0]) / 2, (v[1] + o[1]) / 2, 0.03, Math.atan2(-dz, dx), 1); m.scale.set(Math.hypot(dx, dz) + 3, 1, 2.6); m.castShadow = false; }
			if (pc < 0 && !alone) continue; this.stage.project(v[0], v[1], 3.1, this.p);
			if (pc >= 0) ring('w' + j, j, B[j * 5 + 3], pc, alone ? '🐌' : '💤'); else L.put('w' + j, 'snail', this.p.x, this.p.y, '🐌');
		}
		if (t < this.show.bell) for (const tb of this.tables) { if (!tb.down || this.tick < tb.down || tb.hits.some((a) => t > a)) continue; const f = T.pots[k][tb.i], [x, z] = this.xy(tb.slot, 0); this.stage.project(x, z, 3.6, this.p); ring('t' + tb.i, 0, tb.i, Math.abs(f), '🍲', f <= 0); }
	}

	// ---- what can be counted: how many run in each pack, how many sit at the table, and what came of it when they meet
	tally(t, L) {
		const T = this.tape, S = this.show, k = clamp(Math.floor(this.tick), 0, T.ticks - 1), f = this.tick - k, A = T.packs[k], B = T.packs[Math.min(k + 1, T.ticks - 1)], busy = new Set(); if (t > S.bell + 1) return;
		const put = (id, x, y, h, cls, html, s) => { const [px, pz] = this.xy(x, y); this.stage.project(px, pz, h, this.p); L.put(id, cls, this.p.x, Math.max(120, this.p.y), html, s); }, pop = (a) => outBack(clamp(a * 5));
		for (const e of S.cues) {
			const a = t - e.at; if (e.k === 'clash' && a > 0 && a < COUNT.fight) { const end = S.cues.find((x) => x.k === 'beaten' && x.at >= e.at && x.x === e.x && x.y === e.y); if (end && t >= end.at) continue; e.size.forEach(([i]) => busy.add(i)); put('fight' + e.t, e.x, e.y, 5, 'fight', e.size.map((x) => `<b class="p${x[0]}">${withRam(x)}</b>`).join('<i>⚔️</i>'), pop(a)); }
			if (e.k === 'beaten' && a > 0 && a < COUNT.after) { busy.add(e.a); put('fight' + e.t, e.x, e.y, 5, 'fight', e.left ? PACK.left(`p${e.a}`, e.left) : PACK.draw, pop(a)); }
			if (e.k === 'strike' && a > 0 && a < COUNT.strike) { busy.add(e.a); this.stage.project(0, 7.4, 0, this.p); L.put('raid' + e.t, 'fight', this.p.x, this.p.y, PACK.strike(`p${e.a}`, withRam([0, e.n, e.up]), e.got, e.flip), pop(a)); } // under the table, clear of the fight
		}
		for (let i = 0; i < this.n; i++) if (A[i * 3] && !busy.has(i) && this.tick >= NIGHT.open + 15) { const go = B[i * 3] === A[i * 3] ? f : 0; put('pack' + i, lerp(A[i * 3 + 1], B[i * 3 + 1], go), lerp(A[i * 3 + 2], B[i * 3 + 2], go), 4.4, `pack p${i}`, PACK.pack(withRam([0, A[i * 3], T.ups[i][1]]))); }
		const sat = T.sat[k]; if (sat && t < S.bell && this.tables.some((b) => b.down && this.tick >= b.down)) { this.stage.project(0, 3.4, 0, this.p); L.put('sat', 'sat', this.p.x, this.p.y, PACK.table(sat, T.needs[k])); }
	}

	// ---- tables, soup on heads, a lonely tumbleweed
	things(t, now) {
		const B = this.now, st = this.stage, fx = (k, x, z, h, a, s) => st.fx.burst(k, x, z, h, a, s, st.cam);
		for (const tb of this.tables) {
			let x = 0, z = 0, h = 0, r = 0, w = 0;
			if (!tb.down || this.tick < tb.down) { for (const id of tb.men) if (B[id * 5 + 2] === DO.table && !(t < this.awake.get(id) + 0.5)) { x += this.at[id][0]; z += this.at[id][1]; w++; } if (w) { x /= w; z /= w; h = 2.05 + Math.abs(Math.sin(now * 8)) * 0.1; } } else {
				[x, z] = this.xy(tb.slot, 0); w = 1; for (const a of tb.hits) { const g = t - a, e = g / 1.5; if (e > 0 && e < 1) { h = 17 * e * (1 - e); r = e * PI * 5; } else if (e >= 1) { r = PI; h = 1.1; } // upside down: dinner is over
				 if (this.crossed(a)) { this.sound.play('crash'); this.hit(2); } if (g > 0 && g < 1.2) { fx('crumbs', x, z, 0.8, g, 77); fx('dust', x, z, 0.2, g, 78); } }
			}
			tb.m.visible = w > 0; if (w) { this.put(tb.m, x, z, h, -Math.atan2(this.sa, this.ca), 1.25); if (r) this.spin(tb.m, r, 0, 0); else if (tb.wobs.some(([a, b]) => t > a && t < b)) { this.spin(tb.m, Math.sin(now * 26) * 0.16, 0, Math.sin(now * 19) * 0.1); this.hear('thud', 0.3); } }
		}
		for (const h of this.hats) { const v = this.at[h.id], a = t - h.t; if (a < 0 || a > h.d || !v) continue; const m = this.put(this.next('pot'), v[0], v[1], v[5] + 1.75 + (1 - clamp(a / 0.25)) * 3, v[4], 1.15); this.spin(m, PI, 0, 0.2); if (this.crossed(h.t + 0.25)) this.hear('pot', 1); }
		if (this.empty) { const e = (t - 14) / 9; if (e > 0 && e < 1) { const m = this.put(this.next('weed'), -10 + e * 20, 2 - e * 3, Math.abs(Math.sin(e * 22)) * 1.2 + 0.5, 0, 1.6); this.spin(m, 0, 0, -e * 20); } if (this.crossed(14)) this.sound.play('wind'); if (this.crossed(19)) this.sound.play('cough'); }
	}

	// ---- what just happened: sounds, sparks, broken hearts
	events(t, L) {
		const st = this.stage, S = this.show;
		for (const b of S.bets) { const a = t - b.at; if (this.crossed(b.at)) { this.sound.play('sting'); this.sound.play('scream'); this.hit(4); this.sound.duck(); } if (a < 0 || a > 3) continue; const [x, z] = this.xy(b.x, b.y); st.project(x, z, 5, this.p); L.put('heart' + b.i, 'heart', this.p.x, this.p.y - a * 8, '💔', outBack(clamp(a * 4)) * clamp((3 - a) / 0.4)); st.fx.burst('hearts', x, z, 1.5, a, b.i, st.cam); }
		for (const k of this.knock) if (this.crossed(k)) this.hear('hello', 2);
		for (const e of S.cues) {
			const a = t - e.at; if (a < 0 || a > 2.2) continue; const [x, z] = this.xy(e.x, e.y), fx = (k, h) => st.fx.burst(k, x, z, h, a, e.i * 7 + e.t, st.cam), moved = MOVES.includes(e.k);
			if (this.crossed(e.at)) { if (HEARD[e.k]) this.hear(...HEARD[e.k]); if (e.k === 'clash' || e.k === 'bump') this.hit(1); if (moved) { this.hear('count', 0.05, e.n); if (e.b === this.me) this.hear('lose', 0.6); else if (e.a === this.me && e.k !== 'born') this.hear('gain', 0.6); if (e.k === 'raid') this.hear('laugh', 2); } }
			if (moved) fx(e.k === 'born' ? 'hearts' : 'poof', 1); else if (SPARKS[e.k]) fx(...SPARKS[e.k]);
		}
		for (const b of this.bubs) { const a = t - b.t; if (a > 0 && a < b.d) this.bubble(L, 'b' + b.id + b.n, b.id, b.n, outBack(clamp(a * 6))); }
		if (this.crossed(OPEN.start + NIGHT.rally / TICK) && this.res.splits.some((s) => s[1])) this.sound.play('horn'); if (this.crossed(OPEN.start + (NIGHT.rally + 12) / TICK) && this.res.splits.some((s) => s[1])) this.sound.play('march');
		for (let k = 0; k < 5; k++) if (this.crossed(S.bell + (k * (S.close - S.bell)) / 5)) this.sound.play('bell'); if (this.crossed(S.close)) { this.sound.play('gate'); this.hit(2); } if (this.crossed(S.home)) this.sound.play('home');
	}
	words(t, L) {
		const S = this.show; if (t > S.bell && t < S.close) L.title(''); else if (t >= S.close && t < S.home) L.title('The gates are shut'); else if (t >= S.home) L.title('Morning');
		const l = S.lines.find((x) => t >= x.t && t < x.t + LINES.hold); if (l) L.live(l);
	}
	// where everybody ended up, so that the day can start from there
	left() { const at = Array.from({ length: this.n }, () => []), F = this.tape.frames.at(-1); for (let o = 0; o < F.length; o += 5) at[F[o + 3]].push(this.xy(F[o], F[o + 1])); return at; }
}
