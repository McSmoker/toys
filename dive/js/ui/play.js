// One seat's screen during a night: hands and eyes in, picture, sound and words out. It only knows what the host sent.
// Your own swimming and shooting run here at once; everybody and everything else is drawn 150 ms late, always between two messages.
import { Scene } from '../view/scene.js';
import { swim, walk, tugOf, flySpear, loadOf } from '../sim/swim.js';
import { Bot, THINK } from '../sim/bots.js';
import { crateTime } from '../sim/truths.js';
import { inRock, toWorld } from '../sim/world.js';
import { clamp, turn, yawTo, pitchTo, dirOf, len, toSegment, xyz, dist } from '../sim/math.js';
import { N, TPS, BOAT, COLORS } from '../data/numbers.js';
import { FISH } from '../data/fish.js';
import { LESSONS, CAN, KEYS, HORN, FATE, TRUTH, TRUTH_ONE, AWARDS, END, PALE, fill, names } from '../data/text.js';
import { h } from './dom.js';

const MS = 1000 / TPS, LAG = 3; // ticks: 150 ms
const mix = (a, b, k) => a + (b - a) * k, wet = (m) => m === 'water' || m === 'drowned';

export class Play {
	constructor(app, me) {
		this.app = app; this.me = me; this.room = app.room; this.audio = app.audio; this.snaps = []; this.v = null; this.offset = null; this.rt = 0; this.queue = []; this.look = { yaw: 0, pitch: -0.05 }; this.keys = new Set(); this.mouse = false; this.aim = false; this.torch = false; this.mode = ''; this.off = { x: 0, y: 0, z: 0 }; this.hist = new Map(); this.n = 0; this.sentAt = 0; this.fixN = -1; this.t = 0; this.shot = null; this.back = null; this.wait = 0; this.haul = false; this.fired = false; this.dropAt = 0; this.lesson = 0; this.msgs = {}; this.black = 1; this.warm = false;
		this.d = { x: 0, y: 2, z: 0, vx: 0, vy: 0, vz: 0, by: 0, bp: 0, lx: 0, lz: 0, kick: 0 }; this.auto = null; this.bot = app.q.has('auto') ? new Bot(me, app.q.get('auto') || 'greedy', 77 + me) : null; this.botEv = []; this.botAt = -9;
		this.build(); this.scene = new Scene(this.canvas, me, { small: app.q.has('small'), bright: app.q.has('bright') }); this.resize(); this.on = []; const on = (el, k, f, o) => { el.addEventListener(k, f, o); this.on.push(() => el.removeEventListener(k, f, o)); };
		on(window, 'resize', () => this.resize()); on(document, 'pointerlockchange', () => this.locked()); on(document, 'mousemove', (e) => { if (document.pointerLockElement !== this.canvas) return; const s = 0.0021 * app.prefs.sens * (this.aim ? 0.6 : 1); this.look.yaw -= clamp(e.movementX, -400, 400) * s; this.look.pitch = clamp(this.look.pitch - clamp(e.movementY, -400, 400) * s, -1.5, 1.5); });
		on(this.canvas, 'mousedown', (e) => { if (!app.q.has('small') && document.pointerLockElement !== this.canvas) return this.lock(); if (e.button === 0) this.click(); if (e.button === 2) this.aim = true; }); on(window, 'mouseup', (e) => { if (e.button === 0) { this.mouse = false; this.setHaul(false); } if (e.button === 2) this.aim = false; }); on(this.canvas, 'contextmenu', (e) => e.preventDefault());
		on(window, 'keydown', (e) => this.key(e, true)); on(window, 'keyup', (e) => this.key(e, false)); on(window, 'blur', () => this.release()); this.last = performance.now(); const loop = (now) => { if (this.closed) return; requestAnimationFrame(loop); if (app.minFrame && now - this.last < app.minFrame) return; const dt = Math.min(0.1, (now - this.last) / 1000); this.last = now; try { this.frame(now, dt); } catch (e) { console.error(e); this.closed = !app.q.has('small'); } }; requestAnimationFrame(loop);
	}
	build() {
		const q = (this.ui = {}); this.canvas = h('canvas.view'); q.vig = h('div.vig'); q.black = h('div.black'); q.dot = h('div.dot'); q.can = h('div.can', (q.canT = h('span')), (q.bar = h('i'))); q.say = h('div.say'); q.hint = h('div.hint'); q.note = h('div.note'); q.tags = [0, 1, 2, 3].map((i) => { const d = h('div.tag', h('b'), h('span')); d.style.setProperty('--c', COLORS[i]); return d; });
		q.air = h('div.air', h('i')); q.belt = h('div.belt', ...[0, 1, 2, 3].map(() => h('i'))); q.depth = h('span.depth'); q.crate = h('span.crateSum'); q.me = h('div.mine', q.air, h('div.line', q.belt, q.depth, q.crate)); q.end = h('div.end'); q.end.hidden = true; q.pause = h('div.pause'); q.pause.hidden = true; this.el = h('div.play', this.canvas, h('div.hud', q.vig, q.black, q.dot, q.can, q.say, q.hint, q.note, ...q.tags, q.me), q.end, q.pause); this.app.show(this.el);
	}
	resize() { const r = this.el.getBoundingClientRect(); this.w = r.width || innerWidth; this.hgt = r.height || innerHeight; this.scene.size(this.w, this.hgt); }
	lock() { try { const p = this.canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* not allowed yet: a click will do */ } }
	locked() { const on = document.pointerLockElement === this.canvas; if (on) this.ui.pause.hidden = true; else { this.release(); if (this.ui.end.hidden && !this.app.q.has('small')) this.pause(); } }
	pause() { const p = this.ui.pause, A = this.app; p.replaceChildren(h('div.panel', h('h2', 'Still going'), h('p', 'The night does not wait for you.'), h('button.go', { onclick: () => this.lock() }, 'Back to it'), A.soundRow(), A.lookRow(), h('button', { onclick: () => A.leave() }, 'Leave the night'))); p.hidden = false; }
	release() { this.keys.clear(); this.mouse = this.aim = false; this.setHaul(false); this.act({ a: 'use', on: false }); this.dropAt = 0; }
	act(a) { if (this.v) this.room.act(a); }
	setHaul(on) { if (this.haul !== on) { this.haul = on; this.act({ a: 'haul', on }); } }
	key(e, down) {
		if (e.target instanceof HTMLInputElement) return; const k = e.code; if (down && e.repeat) { if (k === 'Space') e.preventDefault(); return; } if (['Space', 'Tab', 'AltLeft'].includes(k)) e.preventDefault(); if (down) this.keys.add(k); else this.keys.delete(k); const m = this.mode;
		if (k === 'KeyE') this.act({ a: 'use', on: down }); if (k === 'KeyG' && m === 'water') { if (down) this.dropAt = this.t; else if (this.dropAt) { this.act({ a: 'drop' }); this.dropAt = 0; } } if (!down) return;
		if (k === 'KeyF') { if (m === 'drowned') this.act({ a: 'flick' }); else this.setTorch(!this.torch); } else if (k === 'Space' && m === 'deck') this.act({ a: 'jump' }); else if (k === 'KeyX') this.act({ a: 'cut' }); else if (k === 'KeyM') { this.app.prefs.mute = !this.app.prefs.mute; this.app.save(); this.note(this.app.prefs.mute ? 'Sound off' : 'Sound on'); }
	}
	setTorch(on) { if (this.mode === 'sit') return; this.torch = on; this.act({ a: 'torch', on }); this.audio.click(); }
	click() { this.mouse = true; if (this.mode === 'drowned') return this.act({ a: 'call' }); if (this.gunState() === 'hooked') return this.setHaul(true); this.fire(); }
	gunState() { return this.shot ? (this.shot.stuck ? 'hooked' : 'out') : this.back ? 'back' : this.v ? this.v.mine.gun : ''; }
	fire() { // at once, here; the host hears about it and about what it hit
		if (this.mode !== 'water' || this.gunState() !== 'ready' || this.wait > this.t) return; const { yaw, pitch } = this.look, D = dirOf(yaw, pitch), o = this.d, v = N.spearSpeed; this.shot = { x: o.x, y: o.y, z: o.z, vx: D.x * v + o.vx * 0.5, vy: D.y * v + o.vy * 0.5, vz: D.z * v + o.vz * 0.5, gone: 0, at: this.t }; this.wait = this.t + 0.7; this.fired = true; this.send(true); this.act({ a: 'shoot', own: true, x: o.x, y: o.y, z: o.z, yaw, pitch }); this.audio.shoot();
	}
	fly(dt, W) {
		const s = this.shot; if (!s) return; if (s.stuck) { if (this.v.mine.gun === 'hooked' || this.t - s.at > 1.2) { if (this.v.mine.gun !== 'hooked') this.back = xyz(s); this.shot = null; if (this.mouse || this.bot?.haul) this.setHaul(true); } else { const f = W.fish.find((q) => q.id === s.stuck); if (f) Object.assign(s, { x: f.x, y: f.y, z: f.z }); } return; }
		const a = xyz(s), go = flySpear(s, dt); let best = null, bn = 99; for (const f of W.fish) { if (f.hook) continue; if (toSegment(f, a, s) < FISH[f.k].size * 0.42 + 0.13) { const n = dist(f, a); if (n < bn) { bn = n; best = f; } } }
		if (best) { s.stuck = best.id; this.act({ a: 'hit', id: best.id, x: best.x, y: best.y, z: best.z }); this.audio.thunk(); return; }
		const b = W.beast; if (b && [[b.x, b.y, b.z], ...b.body.slice(0, 5)].some((q, i) => toSegment({ x: q[0], y: q[1], z: q[2] }, a, s) < (i ? 1.25 - i * 0.1 : 1.7))) { this.act({ a: 'hit', beast: true, x: s.x, y: s.y, z: s.z }); this.audio.thunk(1); return this.reel(); }
		for (let i = 0; i < 4; i++) { const o = W.divers[i]; if (i !== this.me && o && o.m === 'water' && toSegment(o, a, s) < 0.45) { this.act({ a: 'stop', p: i }); this.audio.clink(s); return this.reel(); } }
		if (!go || s.y > 0 || inRock(s)) { this.act({ a: 'stop' }); if (go && s.y < 0) this.audio.clink(s); this.reel(); }
	}
	reel() { this.back = xyz(this.shot); this.shot = null; }

	// ---- messages
	data({ v, ev }) {
		const now = performance.now(), o = now - v.tick * MS; if (this.offset === null || Math.abs(o - this.offset) > 1500) this.offset = o; else this.offset += (o - this.offset) * (o < this.offset ? 0.3 : 0.01); if (!this.v) this.rt = v.tick; this.v = v; this.snaps.push(v); while (this.snaps.length > 60 || (this.snaps.length > 2 && this.snaps[1].tick < this.rt - 8)) this.snaps.shift();
		for (const e of ev) { if (this.bot) this.botEv.push(e); if (e.p === this.me || e.k === 'phase') this.event(e); else this.queue.push([v.tick, e]); }
	}
	event(e) {
		const S = this.scene; switch (e.k) {
			case 'blood': S.blood.add(e.x, e.y, e.z, e.m, e.old || 0); return; case 'horn': this.say(HORN, 6); break; case 'phase': if (e.p === 'home') this.say('', 0); break; case 'drowned': this.say(PALE, 6); this.black = 1; this.torch = false; break; case 'grab': if (e.p === this.me) this.audio.taken(); break;
			case 'land': this.say(FISH[e.n].name + '  ' + FISH[e.n].value, 1.6, 'small'); break; case 'clipped': this.say('It hangs on them now.', 2, 'small'); break; case 'engine': if (e.p === this.me) break; break; case 'shot': case 'hit': if (e.p === this.me) return; break;
		}
		this.audio.event(e, this);
	}
	say(t, sec, cls = '') { const s = this.ui.say; s.textContent = t; s.className = 'say ' + cls + (t ? ' on' : ''); this.sayEnd = this.t + sec; }
	note(t) { this.ui.note.textContent = t; this.ui.note.classList.add('on'); clearTimeout(this.noteT); this.noteT = setTimeout(() => this.ui.note.classList.remove('on'), 5000); }

	// ---- the moment to draw, between two messages
	sample() {
		const S = this.snaps, rt = this.rt; let i = S.length - 1; while (i > 0 && S[i].tick > rt) i--; const a = S[i], b = S[i + 1] || a, k = b === a ? 0 : clamp((rt - a.tick) / (b.tick - a.tick), 0, 1), over = b === a ? Math.min(2.4, Math.max(0, rt - a.tick)) : 0, p = S[i - 1]; // nothing newer yet: go on a little
		const pos = (q, w, o) => { let x = mix(q.x, w.x, k), y = mix(q.y, w.y, k), z = mix(q.z, w.z, k); if (Math.abs(q.x - w.x) + Math.abs(q.z - w.z) + Math.abs(q.y - w.y) > 5) { x = w.x; y = w.y; z = w.z; } else if (over && o) { const n = over / Math.max(1, a.tick - p.tick), g = (c) => clamp((q[c] - o[c]) * n, -1.2, 1.2); x += g('x'); y += g('y'); z += g('z'); } return { x, y, z }; };
		const map = (v) => (v._f ||= (() => { const m = new Map(), f = v.fish; for (let j = 0; j < f.length; j += 6) m.set(f[j], { x: f[j + 2] / 100, y: f[j + 3] / 100, z: f[j + 4] / 100, yaw: f[j + 5] / 1000, k: f[j + 1] & 31, hook: !!(f[j + 1] & 32) }); return m; })()), A = map(a), B = map(b), P = p ? map(p) : null, fish = []; for (const [id, w] of B) { const q = A.get(id) || w, r = pos(q, w, P && P.get(id)), dx = (w.x - q.x) * TPS, dy = (w.y - q.y) * TPS, dz = (w.z - q.z) * TPS, sp = b.tick > a.tick ? len(dx, dy, dz) / (b.tick - a.tick) : 1; fish.push({ id, k: w.k, hook: w.hook, ...r, yaw: q.yaw + turn(q.yaw, w.yaw) * k, v: Math.min(8, sp), pitch: clamp(Math.atan2(dy, Math.hypot(dx, dz) + 0.6), -0.9, 0.9) }); }
		const byId = new Map(fish.map((f) => [f.id, f])), divers = b.divers.map((w, j) => { if (!w) return null; const q = a.divers[j] && a.divers[j].m === w.m ? a.divers[j] : w, o = p && p.divers[j], r = { ...w, ...pos(q, w, o), yaw: q.yaw + turn(q.yaw, w.yaw) * k, pitch: mix(q.pitch, w.pitch, k), v: mix(q.v, w.v, k), k: q.k <= w.k ? mix(q.k, w.k, k) : w.k, lx: mix(q.lx, w.lx, k), lz: mix(q.lz, w.lz, k), go: Math.abs(q.lx - w.lx) + Math.abs(q.lz - w.lz) > 0.01, hookAt: null, spearAt: null }; if (w.hook && byId.has(w.hook)) r.hookAt = byId.get(w.hook); if (w.spear) { const u = q.spear || w.spear; r.spearAt = { x: mix(u[0], w.spear[0], k), y: mix(u[1], w.spear[1], k), z: mix(u[2], w.spear[2], k) }; } return r; });
		const lights = b.lights.map((l) => { const q = a.lights.find((o) => o[0] === l[0]) || l; return { id: l[0], ...pos({ x: q[1], y: q[2], z: q[3] }, { x: l[1], y: l[2], z: l[3] }), yaw: q[4] + turn(q[4], l[4]) * k, pitch: mix(q[5], l[5], k) }; });
		let beast = null; if (b.beast) { const w = b.beast, q = a.beast || w, o = p && p.beast; beast = { ...w, ...pos(q, w, o), vx: mix(q.vx, w.vx, k), vy: mix(q.vy, w.vy, k), vz: mix(q.vz, w.vz, k), body: w.body.map((c, j) => c.map((e, n) => mix(q.body[j][n], e, k))) }; }
		const bo = b.boat, ao = a.boat, bp = pos({ ...ao, y: 0 }, { ...bo, y: 0 }, p && { ...p.boat, y: 0 }); return { phase: a.phase, late: mix(a.late, b.late, k), horn: b.horn, boat: { ...bo, x: bp.x, z: bp.z, h: ao.h + turn(ao.h, bo.h) * k, v: mix(ao.v, bo.v, k), up: mix(ao.up, bo.up, k) }, divers, fish, lights, beast, drops: b.drops, end: b.end };
	}
	inputs() { if (this.auto) return this.auto; const K = this.keys, x = (a, b) => (K.has(a) || K.has(b) ? 1 : 0); return { yaw: this.look.yaw, pitch: this.look.pitch, f: x('KeyW', 'ArrowUp') - x('KeyS', 'ArrowDown'), s: x('KeyD', 'ArrowRight') - x('KeyA', 'ArrowLeft'), u: x('Space') - x('KeyC'), sprint: x('ShiftLeft', 'ShiftRight') === 1 && !this.aim }; }
	send(now) { // twenty times a second: where you are
		if (!now && this.t - this.sentAt < 0.048) return; this.sentAt = this.t; const d = this.d, i = this.inp || {}, deck = this.mode === 'deck', n = ++this.n; this.hist.set(n, xyz(d)); this.hist.delete(n - 80); this.act({ a: 'at', n, m: this.mode, x: deck ? d.lx : d.x, y: d.y, z: deck ? d.lz : d.z, vx: d.vx, vy: d.vy, vz: d.vz, yaw: this.look.yaw, pitch: this.look.pitch, s: i.s || 0, sprint: !!this.sprinting, kick: d.kick });
	}
	autoplay(dt) {
		const v = this.v; if (v.tick - this.botAt >= THINK) { this.botAt = v.tick; for (const a of this.bot.tick(v, this.botEv)) { if (a.a === 'in') this.auto = { ...a, look: { yaw: a.yaw, pitch: a.pitch } }; else if (a.a === 'shoot') { this.look.yaw = a.yaw; this.look.pitch = clamp(a.pitch, -1.5, 1.5); this.fire(); } else if (a.a === 'torch') { this.torch = a.on; this.act(a); } else if (a.a === 'haul') this.setHaul(a.on); else this.act(a); } this.botEv = []; }
		if (this.auto) { const k = 1 - Math.exp(-dt * 7); this.look.yaw += turn(this.look.yaw, this.auto.look.yaw) * k; this.look.pitch += (this.auto.look.pitch - this.look.pitch) * k; this.auto.yaw = this.look.yaw; this.auto.pitch = this.look.pitch; }
	}

	frame(now, dt) {
		this.t += dt; const v = this.v; if (!v) return; const want = (now - this.offset) / MS - LAG, gap = want - this.rt; this.rt = Math.abs(gap) > 12 ? want : this.rt + dt * TPS + (gap - dt * TPS) * Math.min(1, dt * 3); while (this.queue.length && this.queue[0][0] <= this.rt) this.event(this.queue.shift()[1]);
		if (this.bot) this.autoplay(dt); const W = this.sample(), d = this.d, m = v.mine, mode = m.mode, host = v.divers[this.me], old = { x: d.x + this.off.x, y: d.y + this.off.y, z: d.z + this.off.z }, inp = (this.inp = this.inputs()); this.sprinting = false;
		if (mode !== this.mode) { // the host moved you to another state: take its position, keep the picture whole
			const first = !this.mode; this.mode = mode; if (wet(mode)) { Object.assign(d, { x: host.x, y: host.y, z: host.z, vx: 0, vy: old.y > 0.3 ? -2.4 : 0, vz: 0, by: this.look.yaw, bp: this.look.pitch }); } else if (mode === 'deck' || mode === 'sit') { d.lx = host.lx; d.lz = host.lz; if (mode === 'deck' && !first) this.torch = false; if (mode === 'deck') this.act({ a: 'torch', on: false }); if (first) this.look.yaw = v.boat.h; } this.jump = !first; this.shot = this.back = null; this.fixN = m.fix ? m.fix.n : -1;
		} else this.jump = false;
		if (wet(mode)) { const f = m.gun === 'hooked' && W.divers[this.me]?.hookAt, tug = f ? tugOf(d, f, m.pull, m.line) : null; for (let left = dt; left > 0; left -= 0.034) this.sprinting = swim(d, inp, Math.min(left, 0.034), v.boat, { tug, ghost: mode === 'drowned', load: mode === 'water' ? loadOf(host.belt.map((k) => FISH[k])) : 0, time: v.tick / TPS }); if (m.fix && m.fix.n > this.fixN) { this.fixN = m.fix.n; const q = this.hist.get(m.fix.n); if (q) { const e = { x: m.fix.x - q.x, y: m.fix.y - q.y, z: m.fix.z - q.z }; for (const c of ['x', 'y', 'z']) { d[c] += e[c]; this.off[c] -= e[c]; } } } }
		else if (mode === 'deck' || mode === 'sit') { if (mode === 'deck') walk(d, inp, dt, W.boat); else { d.by = inp.yaw; d.bp = inp.pitch; } const w = toWorld(W.boat, d.lx, d.lz); d.x = w.x; d.z = w.z; d.y = BOAT.deck + BOAT.eye - (mode === 'sit' ? 0.55 : 0); d.vx = d.vy = d.vz = 0; }
		else { const q = W.divers[this.me] || host; d.x = q.x; d.y = q.y; d.z = q.z; d.by += turn(d.by, this.look.yaw) * Math.min(1, dt * 5); d.bp += (this.look.pitch - d.bp) * Math.min(1, dt * 5); }
		if (this.jump) { this.off = { x: old.x - d.x, y: old.y - d.y, z: old.z - d.z }; if (len(this.off.x, this.off.y, this.off.z) > 6) this.off = { x: 0, y: 0, z: 0 }; } { const e = Math.exp(-dt * 7); this.off.x *= e; this.off.y *= e; this.off.z *= e; }
		this.fly(dt, W); if (this.back) { const b = this.back, l = dist(b, d) || 1, s = Math.min(1, (N.returnSpeed * 1.25 * dt) / l); b.x += (d.x - b.x) * s; b.y += (d.y - 0.15 - b.y) * s; b.z += (d.z - b.z) * s; if (l < 0.8 || (m.gun !== 'back' && m.gun !== 'out' && this.wait < this.t)) this.back = null; } if (this.dropAt && this.t - this.dropAt > 0.5) { this.dropAt = 0; this.act({ a: 'drop', all: true }); } if (m.gun !== 'hooked' && this.haul && !this.shot) this.haul = false; this.send(false);
		// put it together
		const sway = !this.app.prefs.calm, cam = { x: d.x + this.off.x, y: d.y + this.off.y + (sway && wet(mode) ? Math.sin(d.kick) * 0.018 : 0) + (mode === 'deck' && sway ? Math.sin(this.t * 1.1) * 0.04 : 0), z: d.z + this.off.z, yaw: this.look.yaw, pitch: this.look.pitch }; if (mode === 'water') { const up = clamp((d.y + 0.52) / 0.3, 0, 1); cam.y += up * up * (0.44 + (sway ? 0.05 * Math.sin(this.t * 1.3) : 0)); } // at the surface your eyes come out
		if (mode === 'held' && W.beast) { // in its mouth: you are turned to look at it, just clear of its teeth
			const b = W.beast, x = d.x - b.x, y = d.y - b.y, z = d.z - b.z, l = len(x, y, z) || 1, k = 1 - Math.exp(-dt * 6), q = { x: b.x + (x / l) * 3.1, y: b.y + (y / l) * 3.1, z: b.z + (z / l) * 3.1 }; if (l > 0.3 && !inRock(q)) { cam.x = q.x + this.off.x; cam.y = q.y + this.off.y; cam.z = q.z + this.off.z; }
			this.look.yaw += turn(this.look.yaw, yawTo(-x, -z)) * k; this.look.pitch += (clamp(pitchTo(-x, -y, -z), -1.5, 1.5) - this.look.pitch) * k; cam.yaw = this.look.yaw; cam.pitch = this.look.pitch;
		}
		const own = { ...(W.divers[this.me] || host), ...xyz(d), yaw: d.by, pitch: d.bp, m: mode, v: len(d.vx, d.vy, d.vz), k: d.kick, belt: host.belt, go: !!(inp.f || inp.s) }; W.divers[this.me] = own;
		const quay = W.end ? this.harbour(W, dt) : null, gun = this.gunState(); Object.assign(W, { cam, body: { yaw: d.by, pitch: d.bp }, torch: this.torch && mode !== 'drowned', sway, lag: { x: turn(this.look.yaw, d.by), y: d.bp - this.look.pitch }, quay, shake: sway && mode === 'held' ? 0.05 : 0, me: { mode, gun, gt: m.gt, pull: m.pull, aim: this.aim, fired: this.fired, k: d.kick, spear: this.shot || this.back } }); this.fired = false; this.W = W;
		this.scene.skipDraw = this.app.noDraw; this.scene.frame(W, dt); this.hud(W, dt, gun); this.audio.frame(dt, this, W);
	}

	// ---- the little there is on screen
	hud(W, dt, gun) {
		const q = this.ui, v = this.v, m = v.mine, mode = this.mode, set = (k, el, f, val) => { if (this.msgs[k] !== val) { this.msgs[k] = val; f(el, val); } }, text = (e, t) => { e.textContent = t; }, water = mode === 'water' || mode === 'held', sec = v.pt / TPS, dive = W.phase === 'dive' || W.phase === 'home';
		if (this.sayEnd && this.t > this.sayEnd) { this.sayEnd = 0; q.say.classList.remove('on'); } set('me', q.me, (e, t) => (e.hidden = !t), dive && (water || mode === 'deck')); set('air', q.air.firstChild, (e, t) => { e.style.transform = `scaleX(${t})`; q.air.classList.toggle('low', t < 0.25); }, Math.max(0, Math.round(m.air * 200) / 200)); const belt = v.divers[this.me].belt; set('belt', q.belt, (e) => [...e.children].forEach((c, i) => { c.style.background = belt[i] === undefined ? '' : FISH[belt[i]].look.c; }), belt.join()); set('depth', q.depth, text, water ? Math.max(0, Math.round(-this.d.y)) + ' m' : ''); set('crate', q.crate, text, mode === 'deck' ? 'your crate  ' + m.crate.reduce((n, f) => n + f.value, 0) : '');
		set('dot', q.dot, (e, t) => (e.className = 'dot ' + t), mode === 'water' ? (gun === 'ready' ? (this.aim ? 'on aim' : 'on') : gun === 'load' ? 'on load' : 'on dim') : ''); if (gun === 'load') q.dot.style.setProperty('--p', 1 - m.gt / N.load); const can = CAN[m.can] || ''; set('can', q.canT, text, can); const need = { clip: N.clip, take: 0.4, anchor: N.dropAnchor, engine: N.engine }[m.can], part = m.can === 'haul' ? v.boat.up : need ? m.did / need : 0; set('bar', q.bar, (e, t) => (e.style.transform = `scaleX(${t})`), Math.round(clamp(part, 0, 1) * 100) / 100);
		// hints: only until you have done it once
		const P = this.app.prefs, done = P.hints, know = (k) => { if (!done.includes(k)) { done.push(k); this.app.save(); } }; let hint = ''; if (W.phase === 'out') { hint = sec < 1.5 || (v.boat.helm === this.me && sec > 26) ? (v.boat.helm === this.me ? KEYS.helm : KEYS.sit) : LESSONS.findLast((l) => sec >= l[0])?.[1] || ''; if (this.inp.s && v.boat.helm === this.me) know('helm'); } else if (mode === 'drowned') hint = (m.call ? 'call in ' + m.call : KEYS.drowned.split('    ')[0]) + '     ' + (m.flick ? 'torch in ' + m.flick : 'F  flick a pale torch'); else if (m.left) hint = KEYS.left; else if (dive && !can) { if (mode === 'deck' && !done.includes('jump')) hint = KEYS.deck; else if (mode === 'water') { know('jump'); if (gun === 'hooked') { if (this.haul && m.line < 2.5) know('haul'); if (!done.includes('haul')) hint = KEYS.hooked; } else if (belt.length && done.includes('gun') && !done.includes('belt')) { this.beltT = (this.beltT || 0) + dt; hint = KEYS.belt; if (this.beltT > 8) know('belt'); } else if (!done.includes('gun')) { this.wetT = (this.wetT || 0) + dt; hint = this.wetT < 9 ? KEYS.water : KEYS.gun; if (this.wetT > 20 || (this.wetT > 9 && gun !== 'ready')) know('gun'); } } } set('hint', q.hint, text, hint);
		// darkness closing in: out of breath, silence, its mouth
		this.black = Math.max(0, this.black - dt * 0.6); let dark = m.hush ? 0.55 : 0.18; if (water && m.air < 0.1) dark = Math.max(dark, 0.5 + (0.1 - m.air) * 3); if (mode === 'held') { this.heldT = (this.heldT || 0) + dt; dark = 0.6 + this.heldT * 0.1; } else this.heldT = 0; if (mode === 'drowned' || W.phase === 'out' || mode === 'deck') dark = 0.12; this.vig = (this.vig || 0) + (clamp(dark, 0, 1) - (this.vig || 0)) * Math.min(1, dt * 1.5); q.vig.style.opacity = this.vig.toFixed(3); q.black.style.opacity = Math.max(this.black, m.air < 0 && water ? clamp(-m.air * 14, 0, 0.92) : 0).toFixed(3);
		// names: on the way out and home, and on the quay
		const show = ((W.phase === 'out' || W.phase === 'home') && (mode === 'sit' || mode === 'deck')) || W.quay; if (show || this.tagged) { this.tagged = show; q.tags.forEach((t, i) => { const d = W.divers[i]; let p = null; if (W.quay) { if (!W.quay.shut && v.end.home.includes(i)) p = [3.9 - i * 2.6, 3.0, 232.5]; } else if (show && i !== this.me && d && (d.m === 'sit' || d.m === 'deck')) p = [d.x, d.y + 0.36, d.z]; const s = p && this.scene.project(...p); t.style.opacity = s ? 1 : 0; if (!s) return; t.style.transform = `translate(${s.x * this.w}px, ${s.y * this.hgt}px) translate(-50%, -100%)`; const n = this.room.seats[i]?.name || '', x = W.quay && W.quay.sum[i] >= 0 ? String(W.quay.sum[i]) : ''; if (t.firstChild.textContent !== n) t.firstChild.textContent = n; if (t.lastChild.textContent !== x) t.lastChild.textContent = x; t.classList.toggle('sum', !!W.quay); }); }
	}
	harbour(W, dt) { // which crate is open, and how far
		const e = W.end, sec = Math.max(0, (this.v.pt + (performance.now() - this.offset) / MS - this.v.tick) / TPS), open = [-1, -1, -1, -1], sum = [-1, -1, -1, -1]; let t = N.crateFirst, at = -1; if (this.v.phase !== 'harbour') t = -1e4; for (const i of e.order) { const all = [...e.own[i], ...e.share[i]].sort((a, b) => a.value - b.value), k = sec - t; if (k >= 0) { at = i; const n = Math.max(0, (k - 0.5) / N.crateFish), show = all.length > 10 ? n * (all.length / 10) : n; open[i] = Math.min(12, n); sum[i] = all.slice(0, Math.floor(show)).reduce((a, f) => a + f.value, 0); if (n > all.length || n > 10) sum[i] = e.sums[i]; const c = Math.min(10, Math.floor(n), all.length); if ((this.heard ||= {})[i] !== c) { if (c) this.audio.fishOut(c); else this.audio.lid(); this.heard[i] = c; } } t += crateTime(all.length); }
		if (sec > t + (e.order.length ? N.afterCrates : 1.5) && this.ui.end.hidden) this.results(e); return { open, sum, at, shut: !this.ui.end.hidden };
	}
	results(e) {
		const nm = (i) => this.room.seats[i]?.name || '?', list = (l) => names((l || []).map(nm)), F = (x) => fill((x.k === 'calls' ? (x.m === 0 ? TRUTH_ONE.calls0 : x.m === 1 ? TRUTH_ONE.calls1 : TRUTH.calls) : x.n === 1 && TRUTH_ONE[x.k]) || TRUTH[x.k], { a: nm(x.a), b: nm(x.b), l: list(x.l), n: x.n, m: x.m, f: ['clip', 'clipKept'].includes(x.k) ? FISH[x.n].name.replace(/^The /, '') : '' }), won = e.home.length ? fill(e.winners.length > 1 ? END.many : END.won, { l: list(e.winners) }) : e.winners.length ? END.drowned : END.nobody, R = this.room, w = this.ui.end;
		w.replaceChildren(h('div.panel.results', h('h2', won), h('div.sums', ...[0, 1, 2, 3].map((i) => { const d = h('div', h('b', nm(i)), h('em', e.home.includes(i) ? String(e.sums[i]) : FATE[e.fate[i]]), h('strong', AWARDS[e.awards[i]] || '')); d.style.setProperty('--c', COLORS[i]); if (!e.home.includes(i)) d.classList.add('gone'); return d; })), h('ul', ...e.truths.map((x) => h('li', F(x)))), h('div.row', R.isHost ? h('button.go', { onclick: () => R.start() }, 'Go out again') : h('p', 'Waiting for ' + nm(0) + ' to go out again.'), R.isHost && R.online ? h('button', { onclick: () => R.again() }, 'Back to the jetty') : null, h('button', { onclick: () => this.app.leave() }, 'Leave')))); w.hidden = false; if (document.pointerLockElement) document.exitPointerLock(); this.audio.done(e.winners.includes(this.me));
	}
	close() { this.closed = true; this.on.forEach((f) => f()); clearTimeout(this.noteT); if (document.pointerLockElement) document.exitPointerLock(); this.audio.quiet(); this.scene.close(); }
}
