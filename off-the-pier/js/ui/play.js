// One player's evening: keys and mouse in, HUD out.
import { h } from './dom.js';
import { Mirror } from '../net/mirror.js';
import { CLASSES } from '../data/classes.js';
import { SHOVE } from '../data/numbers.js';
import { T } from '../data/text.js';
import { clamp } from '../sim/math.js';

const MOVE = { KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
const OWN = new Set(['shot', 'shove', 'reload', 'wriggle']); // already shown and heard when the key went down

export class Play {
	constructor(app, me, local) {
		this.app = app; this.me = me; this.m = new Mirror(me, local); this.m.send = (m, pack) => app.room.input(m, pack);
		this.keys = new Set(); this.sens = +localStorage.pierSens || 1; this.off = []; this.trigger = false; this.auto = null;
		const el = (c, ...k) => h('div.' + c, ...k);
		const u = (this.ui = { wave: el('wave'), cross: el('cross'), hp: el('fill'), hpn: el('hpn'), ammo: el('ammo'), tank: el('fill.water'), tip: el('tip'), big: el('big'), notes: el('notes'), hurt: el('hurt'), team: el('team'), hit: el('hitmark'), dir: el('dir'), prog: el('fill.green'), lock: el('lock', 'Click to look around'), help: el('keys', ...T.keys.map(([a, b]) => h('span', h('b', a), b))) });
		this.tankBar = el('bar.tank', u.tank); this.progBar = el('bar.prog', u.prog);
		this.hud = el('hud', u.hurt, u.dir, u.wave, u.team, u.cross, u.hit, u.tip, this.progBar, u.big, u.notes, el('low', el('bar.hp', u.hp, u.hpn), this.tankBar), u.ammo, u.help, u.lock); app.root.append(this.hud); const t = setTimeout(() => u.help.classList.add('off'), 40000); this.off.push(() => clearTimeout(t));
		const on = (o, k, f) => { o.addEventListener(k, f); this.off.push(() => o.removeEventListener(k, f)); };
		on(document, 'keydown', (e) => { if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return; if (e.ctrlKey || e.metaKey || e.altKey) return; if (MOVE[e.code] || ['Space', 'KeyE', 'KeyF', 'KeyR', 'Tab', 'Enter'].includes(e.code)) e.preventDefault(); if (!e.repeat) this.key(e.code); });
		on(document, 'keyup', (e) => this.up(e.code)); on(window, 'blur', () => this.letGo());
		on(document, 'mousemove', (e) => { if (!document.pointerLockElement) return; const k = 0.0022 * this.sens, x = clamp(e.movementX, -400, 400), y = clamp(e.movementY, -400, 400), a = this.m.in; a.yaw -= x * k; a.pitch = clamp(a.pitch - y * k, -1.5, 1.5); });
		on(app.canvas, 'mousedown', (e) => { app.audio.start(); if (!document.pointerLockElement && !app.free) return app.lock(); if (e.button === 0) this.fire(true); if (e.button === 2) this.shove(); });
		on(document, 'mouseup', (e) => { if (e.button === 0) this.trigger = false; }); on(document, 'contextmenu', (e) => e.preventDefault()); on(document, 'pointerlockchange', () => { if (!document.pointerLockElement) this.letGo(); });
	}
	get scene() { return this.app.scene; }
	letGo() { this.keys.clear(); this.trigger = false; this.m.in.hose = this.m.in.help = false; }
	act(a) { if (!a) return; const { fx, ...m } = a; this.app.room.act(m); }
	sound(k, o = {}) { this.app.audio.play({ k, ...o }, this.m); }
	look() { return { yaw: this.m.in.yaw, pitch: this.m.in.pitch }; }
	key(c) {
		this.keys.add(c); const m = this.m, s = m.self;
		switch (c) {
			case 'Space': { const r = m.press(); if (r === true) this.sound('jump'); else if (r) this.sound('wriggle', { i: this.me }); break; }
			case 'KeyE': if (CLASSES[s.cls].toy === 'hose') m.in.hose = true; else if (s.hold) this.toss(); else this.grab(); break;
			case 'KeyF': m.in.help = true; break;
			case 'KeyR': { const r = m.reload(); if (r) { this.act(r); this.sound('reload'); } break; }
			case 'Digit1': this.act({ a: 'class', cls: 'bouncer' }); break;
			case 'Digit2': this.act({ a: 'class', cls: 'plumber' }); break;
			case 'KeyM': this.app.mute(); break;
			case 'KeyH': this.ui.help.classList.toggle('off'); break;
			case 'Enter': if (m.s.over || (this.app.room.isHost && this.sure > performance.now())) this.act({ a: 'again' }); else if (this.app.room.isHost) { this.sure = performance.now() + 1500; this.say('Enter once more to start again'); } break;
		}
	}
	up(c) { this.keys.delete(c); if (c === 'KeyE') this.m.in.hose = false; if (c === 'KeyF') this.m.in.help = false; }
	// ---- hands
	grab() { const t = this.m.aimed(); if (this.scene) this.scene.shoveT = 0.05; if (t && !t.soon) this.act({ a: 'grab', id: t.id, ...this.look() }); }
	toss() { const a = this.m.toss(); if (!a) return; this.act(a); this.trigger = false; if (this.scene) this.scene.throwT = 0; }
	fire(first) {
		this.trigger = true; const s = this.m.self; if (s.hold) return first && this.toss(); if (s.hosing) return;
		const a = this.m.shoot(); if (!a) return; this.act(a); if (a.a === 'reload') { this.sound('empty'); this.sound('reload'); return; }
		this.sound('shot', { i: this.me }); if (this.scene) this.scene.shot(a.fx, this.m);
		if (a.hits.some(([id]) => id > 99)) { this.mark = 0.12; this.sound('hit', { part: a.hits.some((q) => q[1] === 1) ? 1 : 0 }); }
	}
	shove() {
		const m = this.m, s = m.self; if (s.hold) return this.act({ a: 'drop', ...this.look() });
		if (s.down || s.mode === 'held' || s.mode === 'swim' || m.n - s.shoveAt < SHOVE.wait) return;
		s.shoveAt = m.n; this.act({ a: 'shove', ...this.look() }); this.sound('shove', { i: this.me }); if (this.scene) this.scene.shoveT = 0;
	}
	// ---- every frame
	frame(dt) {
		const m = this.m, a = m.in; if (this.auto) this.auto(dt);
		let x = 0, z = 0; for (const k of this.keys) if (MOVE[k]) { x += MOVE[k][0]; z += MOVE[k][1]; } a.mx = clamp(x, -1, 1); a.mz = clamp(z, -1, 1);
		if (this.trigger && !m.self.hold && CLASSES[m.self.cls].gun.wait < 20) this.fire(false);
		m.frame(dt); this.aim = m.aimed(); for (const e of m.ev.splice(0)) this.event(e); this.app.audio.loops(m); this.draw(dt);
	}
	event(e) {
		const m = this.m, mine = e.i === this.me, name = (i) => (i === this.me ? 'You' : m.name(i));
		if (!(mine && (OWN.has(e.k) || e.k === 'hit'))) this.app.audio.play(e, m);
		if (this.scene && !(mine && (e.k === 'shot' || (e.k === 'hit' && !e.dead)))) this.scene.event(e, m);
		switch (e.k) {
			case 'ouch': if (mine) { this.hurt = 1; const x = e.fx - m.self.x, z = e.fz - m.self.z; if (e.fx || e.fz) { this.dirA = Math.atan2(x, -z) + m.in.yaw; this.dirT = 0.8; } } break;
			case 'wave': this.big(T.wave(e.n), 1.8); break;
			case 'reset': this.big('Here they come', 1.6); break;
			case 'throw': if (e.id < 5) this.say(`${name(e.i)} threw ${e.id === m.id ? 'you' : m.name(e.id - 1)}`); break;
			case 'down': this.say(mine ? 'You are down' : `${m.name(e.i)} is down!`); break;
			case 'getup': this.say(`${name(e.by)} got ${mine ? 'you' : m.name(e.i)} up`); break;
			case 'splash': if (e.i !== undefined) this.say(`${name(e.i)} went off the pier`); break;
			case 'tired': if (mine) this.say('Your arms gave up'); break;
			case 'class': this.say(`${name(e.i)}: ${CLASSES[e.cls].name}`); if (mine) this.say(CLASSES[e.cls].tip); break;
		}
	}
	say(t) { const n = h('div.note', t); this.ui.notes.append(n); while (this.ui.notes.children.length > 4) this.ui.notes.firstChild.remove(); setTimeout(() => n.remove(), 4500); }
	big(t, s) { this.ui.big.textContent = t; this.ui.big.style.opacity = t ? 1 : 0; this.bigT = s; }
	set(el, k, v) { if (el['_' + k] === v) return; el['_' + k] = v; if (k === 'text') el.textContent = v; else if (k === 'show') el.style.display = v ? '' : 'none'; else el.style.setProperty(k, v); }
	tip() { // -> [text, how far the bar is]
		const m = this.m, s = m.self, a = this.aim, f = m.helpable(); if (m.s.over) return ['', 0];
		if (s.mode === 'held') return [`${T.heldBy(s.by ? m.name(s.by - 1) : '')}. ${T.held}`, 0];
		if (s.mode === 'fly' && !s.landed) return [T.fly, 0]; if (s.mode === 'swim') return [T.swim, 0]; if (s.down) return [T.down, s.help];
		if (f) return [T.help(m.name(f.id)), f.help]; if (a && a.k === 'p') return [(a.soon ? T.soon : T.grab)(m.name(a.id - 1)), 0]; return ['', 0];
	}
	draw(dt) {
		const u = this.ui, m = this.m, s = m.self, c = CLASSES[s.cls], set = this.set, ebb = (k, v = 1) => (this[k] = Math.max(0, (this[k] || 0) - dt * v));
		ebb('hurt', 2.2); ebb('mark'); ebb('dirT'); if (this.bigT > 0 && (this.bigT -= dt) <= 0) u.big.style.opacity = 0;
		set(u.hurt, 'opacity', (s.down ? 0.75 : Math.max(this.hurt * 0.7, s.hp < c.hp * 0.3 ? 0.35 : 0)).toFixed(2)); set(u.dir, 'opacity', this.dirT.toFixed(2)); if (this.dirT) set(u.dir, 'transform', `rotate(${(this.dirA || 0).toFixed(2)}rad)`); set(u.hit, 'opacity', this.mark > 0 ? 1 : 0);
		set(u.hp, 'width', Math.round((s.hp / c.hp) * 100) + '%'); set(u.hpn, 'text', s.down ? 'DOWN' : String(Math.max(0, Math.round(s.hp)))); set(u.ammo, 'text', s.hold ? 'THROW' : s.reload ? 'reloading' : `${s.ammo} / ${c.gun.mag}`); set(this.tankBar, 'show', c.toy === 'hose'); set(u.tank, 'width', Math.round(s.tank / 3) + '%');
		set(u.wave, 'text', `${m.s.wave ? T.wave(m.s.wave) : 'Get ready'}   ${m.s.left || 0} left   ${m.s.kills || 0} down`); set(u.team, 'text', [...m.players.values()].filter((p) => p.id !== m.me && m.s.who[p.id]).map((p) => `${m.name(p.id)}  ${p.down ? 'DOWN' : p.hp}`).join('\n'));
		const [tip, prog] = this.tip(); set(u.tip, 'text', tip); set(this.progBar, 'show', prog > 0); set(u.prog, 'width', Math.round((prog || 0) * 100) + '%');
		if (m.s.over && !this.ended) { this.ended = true; this.big(`${T.over}\nWave ${m.s.wave}, ${m.s.kills} zombies\n${T.again}`, 0); } if (!m.s.over && this.ended) this.ended = false;
		set(u.lock, 'show', !document.pointerLockElement && !this.app.free); set(u.cross, 'show', !m.s.over);
	}
	close() { for (const f of this.off) f(); this.hud.remove(); }
}
