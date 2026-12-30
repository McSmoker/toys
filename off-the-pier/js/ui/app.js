import { h } from './dom.js';
import { Room, cleanName } from '../net/room.js';
import { cleanCode } from '../net/net.js';
import { Play } from './play.js';
import { Scene } from '../view/scene.js';
import { Audio } from '../audio/audio.js';
import { CLASSES, ORDER } from '../data/classes.js';
import { TITLE, T } from '../data/text.js';

const Q = new URLSearchParams(location.search), get = (k, d) => { try { return JSON.parse(localStorage[k]) ?? d; } catch { return d; } }, put = (k, v) => { try { localStorage[k] = JSON.stringify(v); } catch {} };
const id = () => Math.random().toString(36).slice(2);
const BLURB = { bouncer: 'Shotgun. Throws anything, friends too.', plumber: 'Nailgun. A hose that shoves, and makes things slippery.' };

export class App {
	constructor() {
		this.root = document.getElementById('app'); this.canvas = h('canvas.game'); this.panel = h('div.panel'); this.panel.hidden = true; this.root.append(this.canvas, this.panel);
		this.audio = new Audio(get('pierVol', {})); this.key = get('pierKey', null) || id() + id(); put('pierKey', this.key); addEventListener('resize', () => this.scene && this.scene.size()); this.menu();
		let last = performance.now(); const loop = (t) => { requestAnimationFrame(loop); if (this.minFrame && t - last < this.minFrame) return; const dt = Math.max(0, Math.min(0.25, (t - last) / 1000)); last = t; this.frame(dt); }; requestAnimationFrame(loop);
	}
	frame(dt) { const p = this.play; if (!p) return; p.frame(dt); if (this.scene && !this.noDraw) this.scene.draw(p.m, dt, { aim: p.aim, fixed: this.fixed }); }
	menu(err = '') {
		const code = cleanCode(Q.get('room')), name = h('input', { placeholder: 'Your name', value: get('pierName', ''), maxLength: 12 }), msg = h('p.err', err), cin = h('input.code', { placeholder: 'CODE', maxLength: 4 }); this.cls ??= get('pierCls', code ? 'plumber' : 'bouncer'); if (this.menuEl) this.menuEl.remove();
		const me = () => { const n = cleanName(name.value) || (code ? 'Friend' : 'Host'); put('pierName', n); put('pierCls', this.cls); return n; };
		const run = (b, text, f) => async () => { this.audio.start(); const was = b.textContent; b.disabled = true; b.textContent = text; try { await f(); } catch (e) { b.disabled = false; b.textContent = was; this.leave(e.message); } };
		const host = h('button', 'Host for friends'), solo = h('button.quiet', 'Try it alone'), join = h('button', code ? 'Join ' + code : 'Join'); host.onclick = run(host, 'Opening...', () => this.host(me(), true)); solo.onclick = run(solo, 'Loading...', () => this.host(me(), false));
		join.onclick = () => { const c = code || cleanCode(cin.value); if (c.length !== 4) { msg.textContent = 'A room code is four letters.'; return; } run(join, 'Joining...', () => this.join(c, me()))(); }; (code ? join : host).classList.add('go');
		const pick = h('div.pick', ORDER.map((c) => { const b = h('button.' + c, h('b', CLASSES[c].name), h('span', BLURB[c])); b.onclick = () => { this.cls = c; for (const q of pick.children) q.classList.toggle('on', q === b); }; if (c === this.cls) b.classList.add('on'); return b; }));
		this.menuEl = h('div.menu', h('div.card', h('h1', TITLE), h('p.sub', T.sub), name, pick, code ? join : [host, h('div.or', cin, join), solo], msg, h('div.keylist', T.keys.map(([a, b]) => h('span', h('b', a), b)))));
		this.root.append(this.menuEl); name.focus(); name.onkeydown = (e) => { if (e.key === 'Enter') { e.stopPropagation(); (code ? join : host).click(); } };
	}
	go(me, local) { this.menuEl.remove(); this.scene ??= Q.has('nodraw') ? null : new Scene(this.canvas); this.play = new Play(this, me, local); this.bar(); }
	hooks(wait) { return { msg: (m) => (this.play ? this.play.m.msg(m) : wait.push(m)), snap: (b) => this.play && this.play.m.snap(b), change: () => this.bar(), note: (t) => this.play && this.play.say(t), closed: (t) => this.leave(t) }; }
	async host(name, online) { const [{ default: P }, { Game }] = await Promise.all([import('../../vendor/rapier.mjs'), import('../sim/game.js')]); await P.init(); this.room = new Room(this.hooks([])); if (online) await this.room.open(); this.go(0, true); this.room.begin(new Game(P, +(Q.get('seed') || 0) || (Math.random() * 1e9) | 0), name, this.cls); this.bar(); }
	async join(code, name) { const wait = []; this.room = new Room(this.hooks(wait)); await this.room.join(code, name, this.key, this.cls); this.go(this.room.me, false); for (const m of wait) this.play.m.msg(m); }
	bar() {
		if (!this.room || !this.play) return; this.panel.hidden = false; const v = this.audio.vol, r = this.room, copy = h('button', 'Copy invite link'); copy.onclick = async () => { try { await navigator.clipboard.writeText(r.link); copy.textContent = 'Copied'; } catch { prompt('Send this link to your friends:', r.link); } setTimeout(() => this.bar(), 1500); };
		const slide = (title, min, max, step, value, f) => h('label', title, h('input', { type: 'range', min, max, step, value, oninput: (e) => f(+e.target.value) }));
		this.panel.replaceChildren(...(r.online && r.isHost ? [h('b', r.code), copy] : []), slide('Sound', 0, 100, 1, v.master, (x) => { v.master = x; v.mute = false; this.vol(); }), h('button', { onclick: () => this.mute() }, v.mute ? 'Unmute' : 'Mute'), slide('Mouse', 0.3, 2.5, 0.1, this.play.sens, (x) => { this.play.sens = x; localStorage.pierSens = x; }), h('button', { onclick: () => this.leave() }, 'Leave'));
	}
	vol() { this.audio.apply(); put('pierVol', this.audio.vol); }
	mute() { this.audio.vol.mute = !this.audio.vol.mute; this.vol(); this.bar(); }
	lock() { if (this.free) return; const ask = (o) => { try { const p = this.canvas.requestPointerLock(o); if (p && p.catch) p.catch(() => o && ask()); } catch { if (o) ask(); } }; ask({ unadjustedMovement: true }); }
	leave(err = '') { if (this.play) this.play.close(); this.play = null; if (this.room) this.room.close(); this.room = null; this.panel.hidden = true; if (document.pointerLockElement) document.exitPointerLock(); this.menu(err); }
}
