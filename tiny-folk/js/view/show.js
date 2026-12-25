// Plays a finished night: the reveal, the meetings on the meadow, the way home. Everything on screen is worked out from the
// time since dusk, on the same clock that draws the frames, so any refresh rate is smooth and a late friend can drop in halfway.
import { THREE, stand, spot3, clamp, lerp, smooth, outBack, outBounce, h01, turnTo } from './kit.js';
import { coinMesh } from './hand.js';
import { prop } from './props.js';
import { place } from './village.js';
import { SCENES, GEAR, SCENE_SECONDS } from '../data/scenes.js';
import { MEET, HOME } from '../data/show.js';
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = (x, y, z) => new THREE.Vector3(x, y, z);
const HOLD = [0, 0.05, 0.09, 0.14], PIVOT = { turnip: 0.8, table: 0.5, tent: 1, weed: 0.6, bush: 0.7 };
const SKEW = 0.42; // rows slant a little, so nobody hides behind the first
const steal = { raid: 1, theft: 1, charm: 1, guest: 1 };

// ---- one acted-out result
function compile(beat, meet) {
	const { d } = beat, sc = SCENES[d.k][beat.v], f = beat.dur / SCENE_SECONDS, flip = d.a !== meet.m.a ? -1 : 1, A = {}, props = [], cues = [];
	for (const s of ['a', 'b']) for (let i = 0; i < 5; i++) A[s + i] = { s, i, side: s === 'a' ? d.a : d.b, other: s === 'a' ? d.b : d.a, gear: GEAR[d.k][s === 'a' ? 0 : 1], home: [(s === 'a' ? -4.4 : 4.4) + (i - 2) * 0.95 * SKEW, (i - 2) * 0.95], seg: [], do: [], face: [], hold: [], look: [], y: [], vis: [], back: [], yaw: null };
	if (d.k === 'raid' || d.k === 'wall') for (let i = 0; i < 5; i++) A['a' + i].hold.push([0, 'spear']); if (d.k === 'charm') for (let i = 0; i < 5; i++) A['b' + i].hold.push([0, 'spear']); if (d.k === 'theft') A.a0.hold.push([0, 'lantern']);
	const who = (w) => { const s = w[0], r = w.slice(1); if (!r) return [0, 1, 2, 3, 4].map((i) => A[s + i]); const [p, q] = r.split('-').map(Number); return Array.from({ length: (q ?? p) - p + 1 }, (_, i) => A[s + (p + i)]); };
	for (const c of sc.go) {
		const t = c.t * f, x = c.x;
		if (c.who === '*') {
			if (c.k === 'prop') props.push({ id: x[0], type: x[1], x: x[2] * flip, z: x[3], y: c.o.y || 0, r: (c.o.r || 0) * flip, s: c.o.s || 1, t, mv: [], gone: 1e9 });
			else if (c.k === 'move') props.findLast((p) => p.id === x[0]).mv.push({ t, dur: x[1] * f, x: x[2] * flip, z: x[3], y: c.o.y, arc: c.o.arc || 0, r: c.o.r === undefined ? undefined : c.o.r * flip });
			else if (c.k === 'gone') props.findLast((p) => p.id === x[0]).gone = t; else if (c.k === 'fx') cues.push({ t, k: 'fx', n: x[0], x: x[1] * flip, z: x[2] }); else cues.push({ t, k: c.k, n: x[0] });
			continue;
		}
		for (const a of who(c.who)) {
			const one = who(c.who).length === 1;
			if (c.k === 'to') a.seg.push({ t, dur: x[0] * f, to: form(a.i, x[1], x[2], one ? '' : x[3], x[4], a.s) }); else if (c.k === 'ring') a.seg.push({ t, dur: x[0] * f, ring: x.slice(1) });
			else if (c.k === 'do' || c.k === 'face') a[c.k].push([t, x[0]]); else if (c.k === 'hold') a.hold.push([t, x[0] === 'none' ? null : x[0]]); else if (c.k === 'look') a.look.push([t, x[0], x[1]]); else if (c.k === 'y') a.y.push([t, x[0], x[1] * f]);
			else if (c.k === 'hide') a.vis.push([t, 0]); else if (c.k === 'show') a.vis.push([t, 1]); else if (c.k === 'back') a.back.push([t, 1]); else if (c.k === 'front') a.back.push([t, 0]); else if (c.k === 'poof') a.poof = t; else if (c.k === 'ride') { a.ride = A[x[0]]; a.rideAt = t; } else if (c.k === 'bub') cues.push({ t, k: 'bub', n: x[0], a, d: 1.3 * f });
		}
	}
	return { A: Object.values(A), props, cues: cues.sort((p, q) => p.t - q.t), hits: cues.filter((c) => c.k === 'hit').map((c) => [c.t, c.n]), flip, name: sc.name, d };
}
function form(i, x, z, shape, gap = 0.9, s) {
	const k = i - 2; if (shape === 'x') return [x + k * gap, z]; if (shape === 'z') return [x + k * gap * SKEW, z + k * gap]; if (shape === 'pins') return [x + [0, 0.7, 0.7, 1.4, 1.4][i] * gap, z + [0, -0.6, 0.6, -1.2, 1.2][i] * gap];
	if (shape === 'mob') { const a = i * 2.51 + (s === 'a' ? 0.3 : 1), r = i ? 0.75 + 0.35 * h01(i, 4) : 0; return [x + Math.cos(a) * r * gap, z + Math.sin(a) * r * gap * 1.2]; } return [x, z];
}
const last = (list, t, no) => { let v = no; for (const e of list) { if (e[0] > t + 1e-6) break; v = e[1]; } return v; };
function where(a, t) { // place on the stage at a moment, how fast it is going and which way
	let [x, z] = a.home, mv = 0, dx = 0, dz = 0;
	for (let i = 0; i < a.seg.length; i++) {
		const s = a.seg[i]; if (t < s.t) break; const n = a.seg[i + 1], e = clamp((Math.min(t, n ? n.t : 1e9) - s.t) / s.dur), live = e < 1 && (!n || t < n.t);
		if (s.ring) { const [cx, cz, r, ang, turns] = s.ring, w = (ang + a.i / 10 + turns * e) * 6.283, k = clamp(e * 7), tx = cx + Math.cos(w) * r, tz = cz + Math.sin(w) * r; x = lerp(x, tx, k); z = lerp(z, tz, k); if (live && turns > 0.2) { mv = 3; dx = -Math.sin(w); dz = Math.cos(w); } else { dx = cx - x; dz = cz - z; mv = 0; } continue; }
		const k = s.dur > 0.5 ? smooth(e) * 0.6 + e * 0.4 : e; dx = s.to[0] - x; dz = s.to[1] - z; const len = Math.hypot(dx, dz); mv = live && len > 0.05 ? len / s.dur : 0; x += dx * k; z += dz * k;
	}
	return [x, z, mv, dx, dz];
}
const height = (a, t) => { let y = 0; for (const [t0, to, dur] of a.y) { if (t < t0) break; y = lerp(y, to, smooth((t - t0) / Math.max(0.01, dur))); } return y; };

export class Show {
	constructor(stage, crowd, sound) { this.stage = stage; this.crowd = crowd; this.sound = sound; this.g = new THREE.Group(); stage.scene.add(this.g); this.p = { x: 0, y: 0 }; }
	begin(night, seats, me, angles) {
		this.end(); Object.assign(this, { night, seats, me, angles, n: seats.length }); this.show = night.show; this.res = night.res;
		this.meets = this.show.meets.map((mt) => ({ ...mt, beats: mt.beats.map((b) => ({ ...b, c: compile(b, mt), got: null })) }));
		// reveal: a tray for each people, their coins face down
		this.trays = seats.map((_, i) => { const g = new THREE.Group(), z = this.rowZ(i), t = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.16, 1.65), new THREE.MeshLambertMaterial({ color: '#7a5236' })); t.position.set(0.9, 0.62, z); t.receiveShadow = t.castShadow = true; g.add(t); const coins = []; this.res.splits[i].forEach((c, v) => { for (let k = 0; k < c; k++) coins.push({ v, k }); }); coins.sort((p, q) => h01(p.v, p.k, i) - h01(q.v, q.k, i)); coins.forEach((c, j) => { c.j = j; c.n = coins.length; c.g = coinMesh(c.v); g.add(c.g); }); this.g.add(g); return { g, coins, z }; });
		this.walkers = this.homeward(); this.prev = null; this.mood = null;
	}
	rowZ(i) { return (i - (this.n - 1) / 2) * 2.3 + 0.4; }
	end() { while (this.g.children.length) this.g.remove(this.g.children[0]); this.night = null; this.meets = []; }
	// who walks from where to where, in the end
	homeward() {
		const list = [], add = (n, o) => { for (let i = 0; i < n; i++) list.push({ ...o, k: h01(list.length, 8) }); };
		for (const m of this.res.meets) for (const d of m.res) { if (steal[d.k]) add(d.n, { from: d.b, to: d.a, how: d.k }); else if (d.k === 'wall') { add(d.n, { from: d.a, to: d.b, how: 'stuck' }); add(d.lost, { from: d.a, to: -1, how: 'lost' }); } else if (d.k === 'feast') { add(d.n, { from: -1, to: d.a, how: 'new' }); add(d.n, { from: -1, to: d.b, how: 'new' }); } }
		list.sort((p, q) => p.k - q.k); list.forEach((w, i) => { w.t = 0.7 + (i / Math.max(1, list.length)) * 3.6; w.dur = w.how === 'new' ? 0.8 : 2.3; w.i = i; }); return list;
	}
	counts(t) { const c = this.night.was.pop.slice(), s = t - this.show.home; for (const w of this.walkers) { if (w.from >= 0 && s > w.t) c[w.from]--; if (w.to >= 0 && s > w.t + w.dur) c[w.to]++; } return c; }
	settled(t) { return t > this.show.home + 6.8; }

	frame(t, now, dt, L) { // t: seconds since dusk; L draws labels
		const S = this.show, st = this.stage, prev = this.prev === null || t < this.prev || t - this.prev > 0.6 ? t : this.prev; this.prev = t; this.crossed = (x) => prev < x && t >= x; st.shake *= Math.exp(-7 * dt); this.dt = dt;
		if (t < S.reveal.end) this.reveal(t, now, L); else for (const tr of this.trays) tr.g.visible = false;
		let on = null; for (const m of this.meets) { const a = t >= m.t0 && t < m.t1; if (a) on = m; else for (const b of m.beats) this.strike(b); }
		if (on) this.meeting(on, t, now, L); if (t >= S.home) this.home(t - S.home, now, L);
		this.now = on;
	}
	hit(n) { this.stage.shake = Math.max(this.stage.shake, n * 0.16); }

	// ---- 1. the reveal
	reveal(t, now, L) {
		const T = this.show.reveal, st = this.stage, W = this.res, hot = clamp((t - T.drum) / (T.flip - T.drum)), wide = this.n < 3 ? 0.8 : 1;
		const zoom = t < T.flip ? lerp(1.12, 0.94, smooth(hot)) : 1; st.view(V(0.7, 16.8 * zoom * wide, 15.2 * zoom * wide), V(0.7, 0, 0.1), 4);
		if (this.crossed(0.25)) this.sound.play('coins'); if (this.crossed(T.drum)) this.sound.roll(T.flip - T.drum - 0.35);
		if (this.crossed(T.flip)) { this.sound.play('flip'); this.hit(3); }
		if (t > T.drum && t < T.flip - 0.35) st.shake = Math.max(st.shake, 0.045 * hot);
		const broken = W.kept.some((k, i) => !k); if (broken && this.crossed(T.snap)) { this.sound.play('snap'); this.sound.play('scream'); this.hit(3); }
		this.trays.forEach((tr, i) => {
			tr.g.visible = true; const inn = outBack(clamp((t - i * 0.12) / 0.6)); tr.g.position.y = (1 - inn) * -3;
			for (const c of tr.coins) {
				const gap = Math.min(0.92, 8.8 / c.n), x0 = -2.6 + c.j * gap, x1 = -2.85 + c.v * 2.42 + (c.k % 5) * 0.27, z1 = tr.z + (c.k >= 5 ? 0.34 : c.k < 5 && W.splits[i][c.v] > 5 ? -0.28 : 0), d = clamp((t - 0.5 - c.j * 0.05 - i * 0.1) / 0.5), sort = smooth((t - T.sort - c.j * 0.03) / 0.6), fl = clamp((t - T.flip) / 0.5);
				const tremble = t > T.drum && t < T.flip - 0.35 ? hot * 0.05 * Math.sin(now * 60 + c.j * 2) : 0; let y = 0.84 + (1 - outBounce(d)) * 7 + Math.sin(fl * Math.PI) * 2.4 + Math.sin(sort * Math.PI) * 0.7 + (sort > 0.5 ? c.k * 0.045 : 0);
				c.g.visible = t > 0.5 + c.j * 0.05 + i * 0.1; c.g.position.set(lerp(x0, x1, sort), y + Math.abs(tremble), lerp(tr.z, z1, sort)); c.g.rotation.set(fl * Math.PI + (t < T.flip ? tremble * 3 : 0), 0, tremble * 2);
			}
			// three of them watch from the end of the tray, and cannot hide a thing
			const lied = !W.kept[i], after = t > T.flip + 0.25 + i * 0.08, late = t > T.snap; for (let k = 0; k < 3; k++) this.crowd.add({ x: 7.7 + k * 0.95, z: tr.z - 0.1 + (k % 2) * 0.35, h: 0, yaw: after ? (lied && late ? 0.2 : -0.5) : -0.9, look: i, gear: -1, pose: !after ? (t > T.drum ? 'stare' : 'stand') : lied && late ? 'laugh' : late && broken ? 'angry' : 'shock', face: !after ? 'flat' : lied && late ? 'smug' : late && broken ? 'angry' : 'shock', t: now, k: h01(k, i), s: 1.2 * clamp(t * 3 - i * 0.3) });
			if (W.banners[i] >= 0) st.fx.burst(lied ? 'crumbs' : 'gold', -6.5, tr.z, 1, t - T.snap, i + 5, st.cam); st.fx.burst('spark', -1 + i * 1.4, tr.z, 1, t - T.flip, i, st.cam);
			// the banner next to the coins, and what became of it
			const b = W.banners[i], snap = clamp((t - T.snap) / 0.5), bad = !W.kept[i]; st.project(-6.5, tr.z, 0.8, this.p); const look = t > T.flip + 0.2;
			L.put('tray' + i, `tray ${bad && snap > 0 ? 'broken' : ''} ${W.kept[i] && b >= 0 && snap > 0 ? 'true' : ''} p${i}`, this.p.x, this.p.y, `<b>${L.name(i)}</b><span class="cloth l">${b < 0 ? 'no banner' : `promised ${L.icon(b)}`}</span><span class="cloth r">${b < 0 ? '' : `promised ${L.icon(b)}`}</span><em>${snap <= 0 ? '' : bad ? 'BROKEN' : b >= 0 ? 'kept +1 coin' : ''}</em>`);
			if (t > T.sort + 0.9) W.splits[i].forEach((c, v) => { st.project(-3.75 + v * 2.42, tr.z, 1.1, this.p); L.put(`cnt${i}${v}`, `cnt ${c ? '' : 'nil'}`, this.p.x, this.p.y, c || '·'); });
		});
		if (t < T.flip) L.title(t < T.drum ? 'Night falls' : 'And the coins say…', `Night ${W.day}`); else if (t > T.flip + 0.3) L.title(broken && t > T.snap ? W.kept.map((k, i) => (k ? '' : L.name(i))).filter(Boolean).join(' and ') + ' lied!' : 'The truth is out', broken && t > T.snap ? 'Go on. Say something.' : '');
	}

	// ---- 2. a meeting
	strike(b) { if (!b.got) return; for (const p of b.got) this.g.remove(p.m); b.got = null; }
	meeting(m, t, now, L) {
		const st = this.stage; let b = m.beats[0], bi = 0; m.beats.forEach((x, i) => { if (t >= x.t0) { b = x; bi = i; } else this.strike(x); }); for (const x of m.beats) if (x !== b) this.strike(x);
		const c = b.c, raw = t - b.t0, first = bi === 0, final = bi === m.beats.length - 1; let lt = raw; for (const [h, n] of c.hits) if (lt > h) lt = lt < h + HOLD[n] ? h : lt - HOLD[n]; // the picture holds for a moment on every hit
		const out = clamp((raw - b.dur) / MEET.leave), d = b.d, face = { feast: 'happy', none: 'flat' }[d.k] || 'flat', big = m.i === this.meets.length - 1 && this.meets.length > 1;
		st.view(V(0, 4.9, 11.9), V(0, 1.2, 0), 4.5);
		for (const q of c.cues) { const at = q.t + 0.0001; if (this.crossed(b.t0 + at + c.hits.reduce((s, [h, n]) => s + (h < q.t ? HOLD[n] : 0), 0))) { if (q.k === 'snd') this.sound.play(q.n); if (q.k === 'hit') { this.hit(q.n); this.sound.duck(); } } if (q.k === 'fx') st.fx.burst(q.n, q.x, q.z, 0, lt - q.t, Math.floor(q.t * 977) + 3, st.cam); if (q.k === 'bub' && lt > q.t && lt < q.t + q.d && q.a.at) { st.project(q.a.at[0], q.a.at[1], q.a.at[2] + 1.95, this.p); L.put('bub' + q.a.s + q.a.i, 'bub', this.p.x, this.p.y, q.n, outBack(clamp((lt - q.t) * 6))); } }
		if (this.crossed(m.t0)) this.sound.play('enter');
		// props
		if (!b.got) b.got = c.props.map((p) => { const mm = prop(p.type); this.g.add(mm); return { p, m: mm }; });
		for (const { p, m: mm } of b.got) { let { x, y, z, r } = p; for (const v of p.mv) { if (lt < v.t) break; const e = clamp((lt - v.t) / v.dur); x = lerp(x, v.x, e); z = lerp(z, v.z, e); if (v.y !== undefined) y = lerp(y, v.y, e); if (v.r !== undefined) r = lerp(r, v.r, e); if (e < 1 || !v.arc) y += v.arc * 4 * e * (1 - e); } const s = p.s * outBack(clamp(((first ? raw + 0.8 : raw) - p.t) * 4)) * (1 - out); mm.visible = lt < p.gone && s > 0.01 && Math.abs(x) < 13; stand(M, x, z, y + (PIVOT[p.type] || 0) * p.s, p.type === 'wall' && c.flip < 0 ? -0.8 : 0, Math.max(0.01, s)); M.decompose(mm.position, mm.quaternion, mm.scale); mm.quaternion.multiply(Q.setFromEuler(E.set(0, 0, -r))); if (PIVOT[p.type]) mm.translateY(-PIVOT[p.type] * p.s); }
		// people
		const all = []; for (const a of c.A) all.push([a, this.actor(a, c, lt, raw, out, first, final, b, now, face)]);
		for (const [a, o] of all) if (a.ride && lt >= a.rideAt) { const k = smooth((lt - a.rideAt) * 5), q = a.ride.at; if (q) { o.x = lerp(o.x, q[0], k); o.z = lerp(o.z, q[1], k); o.h = lerp(o.h, q[2] + 1.42, k); o.yaw = q[3]; o.pose = 'carried'; o.move = 0; a.at = [o.x, o.z, o.h, o.yaw]; } } 
		for (const [, o] of all) if (o) this.crowd.add(o);
		// words: who, what, and what it cost
		const nm = (i) => `<b class="p${i}">${L.name(i)}</b>`, lie = d.lie && this.res.banners[d.a] >= 0, told = lt > b.dur * 0.55;
		L.title(L.head(d, nm), d.bet ? '<span class="bet">Betrayal!</span> They were friends.' : lie ? `<span class="bet">Liar!</span> ${L.name(d.a)} had promised ${L.icon(this.res.banners[d.a])}` : big && bi === 0 && raw < 0 ? 'And last…' : '');
		if (told) { L.line(d); for (const [s, i] of [[-1, m.m.a], [1, m.m.b]]) { const g = delta(d, i); if (g) { st.project(s * 4.6, 0.4, 3.3, this.p); const e = clamp((lt - b.dur * 0.55) * 2.5); L.put('chg' + s, `chg ${g > 0 ? 'up' : 'down'}`, this.p.x, this.p.y - outBack(e) * 14, `${g > 0 ? '+' : '−'}${Math.abs(g)}`, outBack(e)); if (this.crossed(b.t0 + b.dur * 0.55)) this.sound.play(g > 0 ? 'gain' : 'lose'); } } }
	}
	actor(a, c, lt, raw, out, first, final, b, now, face) {
		let [x, z, mv, dx, dz] = where(a, Math.max(0, lt)), s = 1, h = height(a, lt), poseN = last(a.do, lt, 'stand'), away = false;
		if (first && raw < 0) { const k = clamp(-raw / MEET.walk), sx = a.s === 'a' ? -1 : 1; x += sx * k * 7.5; mv = 4; dx = -sx; dz = 0; poseN = 'stand'; }
		if (!first) s = outBack(clamp(raw * 4)); if (!final) s *= clamp((b.dur - raw) * 5);
		const mine = a.poof !== undefined && lt >= a.poof; if (out > 0 && final) { const left = a.s === 'a' || mine || (a.ride && lt >= a.rideAt); const sx = left ? -1 : 1; x += sx * out * out * 9; mv = 5; dx = sx; dz = 0; away = true; if (['lie', 'shock', 'splat'].includes(poseN)) poseN = 'stand'; }
		if (last(a.vis, lt, 1) === 0 && !(raw < 0)) s = 0; if (raw < 0 && a.vis.length && a.vis[0][0] === 0 && !a.vis[0][1]) s = 0;
		const f = c.flip; x *= f; dx *= f; let yaw; const lk = a.look.length && lt >= a.look[0][0] ? a.look.findLast((q) => q[0] <= lt) : null;
		if (mv > 0.1) yaw = Math.atan2(dx, dz + Math.abs(dx) * 0.75); else if (lk) yaw = Math.atan2(lk[1] * f - x, lk[2] - z + 0.01); else { const to = (a.s === 'a' ? 1 : -1) * f; yaw = a.seg.length && a.seg.at(-1).ring && lt > a.seg.at(-1).t ? Math.atan2(dx, dz) : Math.atan2(to, 0.95); if (poseN === 'cheer' || poseN === 'dance' || poseN === 'laugh') yaw = Math.atan2(to * 0.5, 1); }
		if (last(a.back, lt, 0)) yaw += Math.PI; if (poseN === 'lie' || poseN === 'splat' || poseN === 'tumble') yaw = Math.atan2(f, 0) + (poseN === 'lie' && a.s === 'b' ? Math.PI : 0);
		a.yaw = a.yaw === null ? yaw : turnTo(a.yaw, yaw, 1 - Math.exp(-14 * this.dt)); a.at = [x, z, h, a.yaw]; void away;
		let look = mine ? a.other : a.side, hold = last(a.hold, lt, null); if (mine && hold === 'spear') hold = null; const pop = mine ? 1 + 0.4 * Math.max(0, 1 - (lt - a.poof) * 4) : 1;
		return { x, z, h, yaw: a.yaw, look, gear: mine ? GEAR[c.d.k][0] : a.gear >= 0 ? a.gear : this.mainOf(a.side), pose: poseN, face: last(a.face, lt, face), hold, t: now, k: h01(a.i, a.s === 'a' ? 1 : 2), move: mv, s: Math.max(0, s * pop * 1.12) };
	}
	mainOf(i) { const s = this.res.splits[i]; return s.indexOf(Math.max(...s)); }

	// ---- 3. going home
	home(s, now, L) {
		const st = this.stage; st.view(V(0, 33, 40), V(0, -4.5, 3), 2.2); L.title('Everybody goes home', ''); if (this.crossed(this.show.home + 0.1)) this.sound.play('home');
		for (const w of this.walkers) {
			const e = (s - w.t) / w.dur, to = w.to; if (this.crossed(this.show.home + w.t + w.dur) && to >= 0) this.sound.play('count', w.i); if (e < 0 || e > 1) { if (e > 1 && e < 1.6 && to >= 0) { const [x, z] = place(this.angles[to], (w.k - 0.5) * 4, -5.4); st.fx.burst('spark', x, z, 0.5, (e - 1) * w.dur, w.i, st.cam); } continue; }
			let pts, look; const gate = (i, u) => place(this.angles[i], u, -8.5), end = (i) => place(this.angles[i], (w.k - 0.5) * 4, -5.4);
			if (w.how === 'new') { const [x, z] = place(this.angles[to], -3 + w.k * 6, -5); this.crowd.add({ x, z, h: Math.sin(e * Math.PI) * 2.6, yaw: Math.atan2(x, z) + e * 6.3, look: to, gear: 0, pose: 'cheer', face: 'happy', t: now, k: w.k, s: 1.2 * smooth(e * 2) }); if (e < 0.5) st.fx.burst('hearts', x, z, 1, e * 2, w.i, st.cam); continue; }
			const off = [(w.k - 0.5) * 3.5, (h01(w.i, 5) - 0.5) * 3.5]; if (to < 0) { const a = this.angles[w.from] + 0.55 + w.k * 0.3; pts = [end(w.from), gate(w.from, 0), [Math.cos(a) * 14, Math.sin(a) * 14], [Math.cos(a) * 24, Math.sin(a) * 24]]; } else pts = [end(w.from), gate(w.from, (w.k - 0.5) * 1.2), off, gate(to, (w.k - 0.5) * 1.2), end(to)];
			const L_ = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])), tot = L_.reduce((p, q) => p + q); let r = e * tot, i = 0; while (i < L_.length - 1 && r > L_[i]) r -= L_[i++]; const p = pts[i], q = pts[i + 1], k = r / L_[i], x = lerp(p[0], q[0], k), z = lerp(p[1], q[1], k); look = e > 0.5 && to >= 0 ? to : w.from; if (to >= 0 && e > 0.5 && e < 0.8) st.fx.burst('poof', off[0], off[1], 0.4, (e - 0.5) * w.dur, w.i, st.cam);
			this.crowd.add({ x, z, yaw: Math.atan2(q[0] - p[0], q[1] - p[1]), look, gear: -1, pose: w.how === 'raid' || w.how === 'theft' ? 'flee' : w.how === 'lost' ? 'dizzy' : 'stand', face: w.how === 'lost' ? 'dizzy' : w.how === 'raid' || w.how === 'theft' ? 'sad' : 'happy', t: now, k: w.k, move: 4, s: 1.25 });
		}
	}
}
export function delta(d, i) { if (d.k === 'feast') return d.n; if (d.k === 'wall') return d.a === i ? -(d.n + d.lost) : d.n; if (steal[d.k]) return d.a === i ? d.n : -d.n; return 0; }
export { HOME, spot3 };
