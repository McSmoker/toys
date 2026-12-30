// What one player knows of the game. Yourself: moved here at once. The rest: a moment in the past, smoothed.
import { DT, G, HOLD, PLAYER } from '../data/numbers.js';
import { CLASSES } from '../data/classes.js';
import { openSnap, packIn } from './pack.js';
import { walk, jump, fly, swim } from '../sim/move.js';
import { collide } from '../sim/geo.js';
import { PROP, PROPS } from '../data/room.js';
import { holdAt } from '../sim/game.js';
import { RUN, ATK, CLIMB, STUM, HELD, LOOSE } from '../sim/zombies.js';
import { shoot, reach } from '../sim/aim.js';
import { V, look, qyaw, qmul, qaxis, clamp } from '../sim/math.js';
const mix = (a, b, k) => a + (b - a) * k, turnTo = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k, FALL = qaxis(1, 0, 0, -Math.PI / 2);
export const nlerp = (a, b, k) => { const s = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w < 0 ? -1 : 1, x = mix(a.x, b.x * s, k), y = mix(a.y, b.y * s, k), z = mix(a.z, b.z * s, k), w = mix(a.w, b.w * s, k), l = Math.hypot(x, y, z, w) || 1; return { x: x / l, y: y / l, z: z / l, w: w / l }; };
export const up = (st) => st === RUN || st === ATK || st === CLIMB || st === STUM || st === HELD;
export class Mirror {
	constructor(me, local) {
		this.me = me; this.id = me + 1; this.local = local; this.s = { pud: [], who: [], wave: 0, kills: 0, over: 0 }; this.players = new Map(); this.zombies = new Map(); this.props = new Map(); this.off = null; this.late = local ? 1.5 : 6; this.ev = []; this.wait = []; this.acc = 0; this.seq = 0; this.n = 0; this.now = 0;
		this.in = { mx: 0, mz: 0, yaw: 0, pitch: 0, hose: false, help: false, jn: 0 }; this.self = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, on: true, mode: 'walk', ep: 0, age: 0, by: 0, ready: false, cls: 'bouncer', down: false, hp: 1, ammo: 0, reload: 0, shotAt: -99, shoveAt: -99, hold: 0, tank: 300, landed: false }; this.err = V(); this.was = V(); this.hist = []; this.puddles = [];
	}
	// ---- from the host
	msg(m) {
		if (m.s) { Object.assign(this.s, m.s); if (m.s.pud) this.puddles = m.s.pud.map(([x, y, z, r]) => ({ x, y, z, r })); if (m.s.who) { const w = m.s.who[this.me]; if (w && w.c !== this.self.cls) { this.self.cls = w.c; this.self.ammo = CLASSES[w.c].gun.mag; this.self.reload = 0; } } }
		if (m.t === 'all') { this.self.ready = false; this.moved(m.mode); this.self.ready = true; this.err = V(); }
		if (m.ev) for (const e of m.ev) { if (e.k === 'mode') { if (e.i === this.me) this.moved(e); continue; } if (e.k === 'push') { if (e.i === this.me) this.pushed(e); continue; } if (this.local || e.i === this.me || e.k === 'throw') this.ev.push(e); else this.wait.push([m.k, e]); }
	}
	pushed(e) { const s = this.self; if (s.mode === 'held' || s.mode === 'swim') return; s.vx += e.vx; s.vy += e.vy; s.vz += e.vz; s.give = 10; if (e.vy > 1) s.on = false; }
	moved(e) { // the host says I move in another way from now on. What I see slides over to it.
		const s = this.self, at = this.shown(); Object.assign(s, { mode: e.m, ep: e.ep, age: e.age, by: e.by, landed: false, on: e.m === 'walk' && !e.vy }); this.hist.length = 0; if (e.m !== 'held') { s.x = e.x; s.y = e.y; s.z = e.z; s.vx = e.vx; s.vy = e.vy; s.vz = e.vz; s.sx = e.sx; s.sz = e.sz; } else { const h = this.heldAt(); if (h) { s.x = h.x; s.y = h.y; s.z = h.z; } }
		if (s.ready) { this.err = V(at.x - s.x, at.y - s.y, at.z - s.z); if (Math.hypot(this.err.x, this.err.y, this.err.z) > 4) this.err = V(); } this.was = V(s.x, s.y, s.z);
	}
	snap(buf) {
		if (ArrayBuffer.isView(buf)) buf = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength); const s = openSnap(buf), now = performance.now() * 0.06, o = s.tick - now; if (this.off === null || Math.abs(o - this.off) > 40) this.off = o; else { const e = o - this.off; this.off += e * 0.04; if (!this.local) this.late += (clamp(4.5 + Math.abs(e) * 2.5, 5, 14) - this.late) * 0.03; }
		const into = (map, list, key) => { for (const x of list) { x.tick = s.tick; let q = map.get(x[key]); if (!q) map.set(x[key], (q = { id: x[key], buf: [], off: V() })); q.seen = Math.max(q.seen || 0, s.tick); push(q.buf, x); } }; into(this.players, s.players, 'i'); into(this.zombies, s.zombies, 'id'); into(this.props, s.props, 'id'); this.top = Math.max(this.top || 0, s.tick);
		const p = s.players.find((p) => p.i === this.me); if (p && s.tick >= this.top) this.correct(p);
	}
	correct(p) {
		const s = this.self; s.hp = p.hp; if (p.down && !s.down) s.reload = 0; s.down = p.down; s.help = p.help; s.fish = p.fish; s.wet = p.wet; s.immune = p.immune; s.hold = this.let && this.n - this.let < 40 && p.hold === this.letId ? 0 : p.hold; if (!p.hold) this.let = 0; if (!s.tank || Math.abs(s.tank - p.tank) > 25) s.tank = p.tank; if (this.n - s.shotAt > 30 && !s.reload && !p.reload) s.ammo = p.ammo;
		if (s.mode === 'fly' && p.mode === 'fly' && p.ep === s.ep && !this.local) { const h = this.hist[p.age]; if (h) { const k = 0.2, x = (p.x - h.x) * k, y = (p.y - h.y) * k, z = (p.z - h.z) * k; s.x += x; s.y += y; s.z += z; this.was.x += x; this.was.y += y; this.was.z += z; this.err.x -= x; this.err.y -= y; this.err.z -= z; for (const q of this.hist) if (q) { q.x += x; q.y += y; q.z += z; } } }
	}
	// ---- me
	shown() { const s = this.self, k = clamp(this.acc / DT, 0, 1), w = this.was, e = this.err; return V(mix(w.x, s.x, k) + e.x, mix(w.y, s.y, k) + e.y, mix(w.z, s.z, k) + e.z); }
	eye() { const p = this.shown(), s = this.self; return V(p.x, p.y + (s.down ? PLAYER.sit : PLAYER.eye * CLASSES[s.cls].size), p.z); }
	heldAt() { const h = this.players.get(this.self.by - 1); if (!h || h.x === undefined) return null; const p = holdAt(h, 'p'); collide(p, 0.35, 1.6, 0.1); return p; }
	env() { return { puddles: this.puddles, props: [...this.props.values()].filter((t) => t.x !== undefined && !t.by).map((t) => ({ x: t.x, y: t.y, z: t.z, r: PROP[PROPS[t.id - 10][0]].r, h: PROP[PROPS[t.id - 10][0]].h })), crowd: (p) => { for (const z of this.zombies.values()) if (z.st !== HELD && up(z.st) && Math.abs(z.x - p.x) < 0.7 && Math.abs(z.z - p.z) < 0.7 && Math.abs(z.y - 0.92 - p.y) < 1) return true; return false; } }; }
	press() { this.in.jn = (this.in.jn + 1) & 255; const s = this.self; if (s.mode === 'walk' && !s.down && jump(s)) return true; return s.mode === 'held' ? 'wriggle' : false; }
	tick() {
		const s = this.self, a = this.in, c = CLASSES[s.cls]; this.n++; this.was = V(s.x, s.y, s.z); s.age++; if (s.reload > 0 && --s.reload === 0) s.ammo = c.gun.mag; if (!s.ready) return;
		const e = this.env(); if (s.mode === 'walk' || (s.mode === 'fly' && s.landed)) walk(s, a, c.speed * (s.hold ? 0.85 : 1), e, s.down); else if (s.mode === 'fly') { s.landed = fly(s, a, e); this.hist[s.age] = V(s.x, s.y, s.z); } else if (s.mode === 'held') { const h = this.heldAt(); if (h) { s.x = h.x; s.y = h.y; s.z = h.z; } } else if (s.age <= 246) swim(s);
		s.hosing = a.hose && c.toy === 'hose' && !s.down && s.mode !== 'swim' && s.tank > (s.hosing ? 0 : 40); s.tank = s.hosing ? Math.max(0, s.tank - 1) : Math.min(300, s.tank + 1.5);
		if (this.local || this.n % 2 === 0) { const m = { ...a, seq: ++this.seq & 0x7fff }; if (s.mode === 'walk') Object.assign(m, { ep: s.ep, on: s.on, x: s.x, y: s.y, z: s.z, vx: s.vx, vy: s.vy, vz: s.vz }); this.send(m, packIn); }
	}
	// ---- my hands, answered at once. Each gives what to tell the host, or null.
	targets(friends = true) { const a = []; for (const z of this.zombies.values()) if (z.x !== undefined && z.alive && z.id !== this.self.hold) a.push({ id: z.id, x: z.x, y: z.y - (up(z.st) ? 0.92 : 0.4), z: z.z, lying: !up(z.st) }); if (friends) for (const p of this.players.values()) if (p.id !== this.me && p.x !== undefined && p.id + 1 !== this.self.hold && p.id + 1 !== this.self.by) a.push({ id: p.id + 1, x: p.x, y: p.y, z: p.z, lying: p.down, s: CLASSES[this.cls(p.id)].size }); for (const t of this.props.values()) if (t.x !== undefined && !t.by) a.push({ id: t.id, x: t.x, y: t.y - 0.4, z: t.z, lying: true }); return a; }
	cls(i) { const w = this.s.who[i]; return w ? w.c : 'bouncer'; }
	name(i) { const w = this.s.who[i]; return w ? w.n : '?'; }
	shoot() { const s = this.self, g = CLASSES[s.cls].gun; if (s.hold || s.reload || this.n - s.shotAt < g.wait || (s.mode === 'swim' && s.age < 25)) return null; if (s.ammo <= 0) { return this.reload() || null; } s.ammo--; s.shotAt = this.n; const o = this.eye(), r = shoot(g, o, this.in.yaw, this.in.pitch, this.targets(), Math.random); return { a: 'shot', yaw: this.in.yaw, pitch: this.in.pitch, hits: r.hits, fx: { o, ...r } }; }
	reload() { const s = this.self, g = CLASSES[s.cls].gun; if (s.reload || s.ammo >= g.mag) return null; s.reload = g.reload; return { a: 'reload' }; }
	aimed() { const s = this.self; if (CLASSES[s.cls].toy !== 'grab' || s.hold || s.down || s.mode === 'held' || s.mode === 'swim') return null; const a = []; for (const z of this.zombies.values()) if (z.x !== undefined && z.alive && z.st !== HELD) a.push({ id: z.id, x: z.x, y: z.y, z: z.z, k: 'z' }); for (const p of this.players.values()) if (p.id !== this.me && p.x !== undefined && p.mode !== 'swim' && !p.held && s.by !== p.id + 1) a.push({ id: p.id + 1, x: p.x, y: p.y + 0.9, z: p.z, k: 'p', soon: p.immune }); for (const t of this.props.values()) if (t.x !== undefined && !t.by && t.y > -3) a.push({ id: t.id, x: t.x, y: t.y, z: t.z, k: 't' });
		const o = this.eye(), d = look(this.in.yaw, this.in.pitch), f = reach(o, d, a.filter((t) => t.k === 'p'), HOLD.pick + 0.6, 0.86); return f || reach(o, d, a, HOLD.pick, 0.78); } // friends first: they are what you came for
	toss() { const s = this.self, id = s.hold; if (!id) return null; const d = look(this.in.yaw, clamp(this.in.pitch, -1.2, 1.35)), k = id < 5 ? 'p' : id < 100 ? 't' : 'z', o = id < 5 ? this.players.get(id - 1) : id < 100 ? this.props.get(id) : this.zombies.get(id); if (o && !this.local) { const h = holdAt({ ...this.shown(), yaw: this.in.yaw }, k); o.ghost = { ...h, vx: d.x * HOLD.speed + s.vx * 0.4, vy: d.y * HOLD.speed + HOLD.lift, vz: d.z * HOLD.speed + s.vz * 0.4, t: 0 }; } s.hold = 0; this.let = this.n; this.letId = id; return { a: 'throw', yaw: this.in.yaw, pitch: this.in.pitch }; }
	arc() { const s = this.self; if (!s.hold) return null; const d = look(this.in.yaw, clamp(this.in.pitch, -1.2, 1.35)); return { o: holdAt({ ...this.shown(), yaw: this.in.yaw }, s.hold < 5 ? 'p' : 't'), v: V(d.x * HOLD.speed + s.vx * 0.4, d.y * HOLD.speed + HOLD.lift, d.z * HOLD.speed + s.vz * 0.4) }; }
	helpable() { const s = this.self; if (s.down || s.hold || s.mode !== 'walk') return null; let b = null, d = 2.3; for (const p of this.players.values()) if (p.id !== this.me && p.down && p.mode === 'walk') { const q = Math.hypot(p.x - s.x, p.y - s.y, p.z - s.z); if (q < d) { d = q; b = p; } } return b; }
	// ---- everything for drawing
	frame(dt) {
		this.acc += dt; let k = 0; while (this.acc >= DT && k++ < 8) { this.acc -= DT; this.tick(); } if (this.acc >= DT) this.acc = 0; const f = Math.exp(-dt * 9); this.err = V(this.err.x * f, this.err.y * f, this.err.z * f);
		const T = (this.T = performance.now() * 0.06 + (this.off || 0) - this.late); while (this.wait.length && this.wait[0][0] <= T) this.ev.push(this.wait.shift()[1]); for (const map of [this.players, this.zombies, this.props]) for (const [id, q] of map) if ((this.top || 0) - q.seen > 1 && T > q.seen + 1) map.delete(id);
		const by = new Map();
		for (const p of this.players.values()) { const [a, b, k] = around(p.buf, T); if (!a) continue; const { x: _x, y: _y, z: _z, buf, ...rest } = b; Object.assign(p, rest, { id: b.i, yaw: turnTo(a.yaw, b.yaw, k), pitch: mix(a.pitch, b.pitch, k), vx: mix(a.vx, b.vx, k), vz: mix(a.vz, b.vz, k) }); this.place(p, mix(a.x, b.x, k), mix(a.y, b.y, k), mix(a.z, b.z, k), dt, b.mode === 'held'); if (b.hold && !(p.id === this.me)) by.set(b.hold, p); }
		const m = this.players.get(this.me); if (m) { const o = this.shown(), s = this.self; Object.assign(m, { x: o.x, y: o.y, z: o.z, yaw: this.in.yaw, pitch: this.in.pitch, mode: s.mode, hosing: s.hosing, down: s.down }); if (s.hold) by.set(s.hold, m); }
		const seat = (q, h, k) => { const at = holdAt(h, k); q.ghost = null; q.off = V(); if (k === 'p') collide(at, 0.35, 1.6, 0.1); q.x = at.x; q.y = at.y; q.z = at.z; }; // hanging from somebody's hand: exactly where that hand is drawn
		for (const p of this.players.values()) { const h = by.get(p.id + 1); if (h && p.id !== this.me && p.x !== undefined) seat(p, h, 'p'); }
		for (const z of this.zombies.values()) { const [a, b, k] = around(z.buf, T); if (!a) continue; const A = mid(a), B = mid(b); Object.assign(z, { st: b.st, hat: b.hat, wet: b.wet, alive: b.alive, yaw: turnTo(a.yaw, b.yaw, k) }); const h = by.get(z.id); if (h) { seat(z, h, 'z'); z.yaw = h.yaw; z.st = HELD; } else this.place(z, mix(a.x, b.x, k), mix(A, B, k), mix(a.z, b.z, k), dt, b.st === HELD); const g = z.lx === undefined ? 0 : Math.hypot(z.x - z.lx, z.z - z.lz) / Math.max(dt, 1e-3); z.pace = mix(z.pace || 0, Math.min(g, 9), 0.2); z.lx = z.x; z.lz = z.z; const want = b.q ? (a.q ? nlerp(a.q, b.q, k) : b.q) : up(z.st) ? qyaw(z.yaw) : qmul(qyaw(z.yaw), FALL); z.q = z.q ? nlerp(z.q, want, 1 - Math.exp(-dt * (b.q ? 40 : 11))) : want; }
		for (const t of this.props.values()) { const [a, b, k] = around(t.buf, T); if (!a) continue; const h = by.get(t.id); t.by = h ? h.id + 1 : 0; if (h) { seat(t, h, 't'); t.q = qyaw(h.yaw); } else { this.place(t, mix(a.x, b.x, k), mix(a.y, b.y, k), mix(a.z, b.z, k), dt, false); t.q = nlerp(a.q, b.q, k); } }
	}
	place(o, x, y, z, dt, held) { // something I threw flies on my own screen first, until the host's flight shows up, and then slides into it
		const g = o.ghost; if (g) { g.t += dt; g.vy -= G * dt; g.x += g.vx * dt; g.y = Math.max(0.1, g.y + g.vy * dt); g.z += g.vz * dt; const went = g.gone || (g.t > 0.08 && !held && Math.hypot(x - g.x, z - g.z) < 9 && this.n - this.let > 3 && this.let + 60 > this.n ? this.flying(o) : false); if (!went && g.t < 0.6) { o.x = g.x; o.y = g.y; o.z = g.z; return; } o.off = V(g.x - x, g.y - y, g.z - z); o.slow = true; o.ghost = null; if (Math.hypot(o.off.x, o.off.y, o.off.z) > 7) o.off = V(); }
		const w = o.off, l = o.x === undefined ? 0 : Math.hypot(o.x - x - w.x, o.y - y - w.y, o.z - z - w.z); if (o.hung && l > 0.3 && l < 4) { o.off = V(o.x - x, o.y - y, o.z - z); o.slow = false; } const f = Math.exp(-dt * (o.slow ? 3.5 : 9)); o.off = V(o.off.x * f, o.off.y * f, o.off.z * f); o.x = x + o.off.x; o.y = y + o.off.y; o.z = z + o.off.z; o.hung = held;
	}
	flying(o) { const b = o.buf.at(-1), T = this.T; return b && o.buf.some((s) => s.tick <= T && s.tick > T - 12 && (s.st === LOOSE || s.mode === 'fly' || (s.q && !s.st && Math.hypot(b.x - s.x, b.z - s.z) > 0.2))); }
}
const mid = (z) => z.y + (z.st === LOOSE ? 0 : up(z.st) ? 0.92 : 0.3);
function push(buf, x) { let i = buf.length; if (i && x.tick <= buf[i - 1].tick) { while (i && buf[i - 1].tick > x.tick) i--; if (i && buf[i - 1].tick === x.tick) return; } buf.splice(i, 0, x); if (buf.length > 24) buf.shift(); }
function around(buf, T) { const n = buf.length; if (!n) return [null]; if (T >= buf[n - 1].tick) return [buf[n - 1], buf[n - 1], 0]; let i = n - 1; while (i > 0 && buf[i - 1].tick > T) i--; if (!i) return [buf[0], buf[0], 0]; const a = buf[i - 1], b = buf[i], from = Math.max(a.tick, b.tick - 12); return [a, b, T < from ? 0 : (T - from) / (b.tick - from)]; }
