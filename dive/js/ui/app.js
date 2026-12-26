// Menus around the night: name, hosting, joining by link, the four seats in the boat.
import { h } from './dom.js';
import { Play } from './play.js';
import { Room } from '../net/room.js';
import { cleanCode } from '../net/net.js';
import { Audio } from '../audio/audio.js';
import { COLORS } from '../data/numbers.js';
import { TITLE, SUB } from '../data/text.js';

export class App {
	constructor() {
		this.q = new URLSearchParams(location.search); this.root = document.getElementById('app'); let p = {}; try { p = JSON.parse(localStorage.getItem('iseveryoneon') || '{}'); } catch { /* private window */ }
		this.prefs = { name: '', master: 80, mute: false, sens: 1, calm: false, hints: [], ...p }; this.prefs.key ||= Math.random().toString(36).slice(2, 12); this.audio = new Audio({ master: this.prefs.master, mute: this.prefs.mute }); this.save(); addEventListener('pointerdown', () => this.audio.start()); this.menu();
	}
	save() { this.audio.vol.master = this.prefs.master; this.audio.vol.mute = this.prefs.mute; this.audio.apply(); try { localStorage.setItem('iseveryoneon', JSON.stringify(this.prefs)); } catch { /* not kept */ } }
	show(el) { this.root.replaceChildren(el); }
	soundRow() { return h('div.opts', h('label', 'Volume', h('input', { type: 'range', min: 0, max: 100, value: this.prefs.master, oninput: (e) => { this.prefs.master = +e.target.value; this.save(); } })), h('label', h('input', { type: 'checkbox', checked: this.prefs.mute, onchange: (e) => { this.prefs.mute = e.target.checked; this.save(); } }), 'Mute (M)')); }
	lookRow() { return h('div.opts', h('label', 'Mouse', h('input', { type: 'range', min: 0.3, max: 2.5, step: 0.05, value: this.prefs.sens, oninput: (e) => { this.prefs.sens = +e.target.value; this.save(); } })), h('label', h('input', { type: 'checkbox', checked: this.prefs.calm, onchange: (e) => { this.prefs.calm = e.target.checked; this.save(); } }), 'No sway or shaking')); }
	page(...kids) { this.show(h('div.menu', h('div.panel', ...kids))); }
	seed() { return this.q.has('seed') ? +this.q.get('seed') || 1 : undefined; }
	menu(err = '') {
		this.over(); const code = cleanCode(this.q.get('room')), name = h('input', { type: 'text', placeholder: 'Your name', maxLength: 14, value: this.prefs.name, oninput: (e) => { this.prefs.name = e.target.value; this.save(); } }), box = h('input.code', { type: 'text', placeholder: 'Code', maxLength: 4, value: code }), msg = h('p.err', err);
		const busy = async (f) => { this.audio.start(); msg.textContent = 'One moment...'; try { await f(); } catch (e) { this.closeRoom(); msg.textContent = e.message; } }, need = () => { if (this.prefs.name.trim()) return true; msg.textContent = 'Fill in a name first, so they know who is missing.'; name.focus(); return false; }, join = () => { const c = cleanCode(box.value); if (c.length !== 4) { msg.textContent = 'A code has four letters.'; return; } if (need()) busy(() => this.join(c)); };
		box.onkeydown = (e) => { if (e.key === 'Enter') join(); }; name.onkeydown = (e) => { if (e.key === 'Enter' && code) join(); };
		this.page(h('h1', TITLE), h('p.sub', SUB), name, code ? h('button.go', { onclick: join }, 'Get in the boat (' + code + ')') : h('button.go', { onclick: () => need() && busy(() => this.hostGame()) }, 'Dive with friends'), h('button', { onclick: () => { this.audio.start(); this.solo(); } }, 'Dive with strangers'), code ? null : h('div.row', box, h('button', { onclick: join }, 'Join')), msg, this.soundRow(), this.lookRow());
	}
	makeRoom() {
		this.room = new Room({ change: () => { if (this.inLobby) this.lobby(); }, start: (seats, me) => this.begin(me), data: (m) => { if (this.play) this.play.data(m); }, note: (t) => { if (this.play) this.play.note(t); }, closed: (t) => { this.closeRoom(); this.menu(t); }, again: () => { this.over(); this.inLobby = true; this.lobby(); } }); this.room.skip = this.q.get('skip') || ''; return this.room;
	}
	solo() { this.makeRoom().local(this.prefs.name || 'Skipper'); this.room.start(this.seed()); }
	async hostGame() { const r = this.makeRoom(); r.local(this.prefs.name); await r.open(); this.inLobby = true; this.lobby(); }
	async join(code) { const r = this.makeRoom(); await r.join(code, this.prefs.name, this.prefs.key); if (!this.play) { this.inLobby = true; this.lobby(); } }
	lobby() {
		const r = this.room, seat = (s, i) => { const d = h('div.seat' + (s ? '' : '.empty'), h('b', s ? s.name : 'empty'), h('span', s ? (i === r.me ? 'you' : i === 0 ? 'at the tiller' : 'ready') : 'a computer dives here')); d.style.setProperty('--c', COLORS[i]); return d; }, copy = h('button', { onclick: async () => { try { await navigator.clipboard.writeText(r.link); copy.textContent = 'Copied'; } catch { link.select(); } } }, 'Copy'), link = h('input', { type: 'text', readOnly: true, value: r.link });
		this.page(h('h1', 'The jetty'), h('p.sub', 'Send this link to your friends, and get on a call together: the game has no voice of its own.'), h('div.row', link, copy), h('p.code', r.code), h('div.seats', ...r.seats.map(seat)), r.isHost ? h('button.go', { onclick: () => r.start(this.seed()) }, 'Cast off') : h('p', 'Waiting for ' + (r.seats[0]?.name || 'the host') + ' to cast off.'), h('button', { onclick: () => this.leave() }, 'Leave'));
	}
	begin(me) { this.over(); this.inLobby = false; this.play = new Play(this, me); if (!this.q.has('small') && navigator.userActivation?.isActive) this.play.lock(); }
	over() { if (this.play) { this.play.close(); this.play = null; } }
	closeRoom() { this.over(); this.inLobby = false; if (this.room) this.room.close(); this.room = null; }
	leave() { this.closeRoom(); this.menu(); }
}
