// Everything around a match: the front page, the room, settings.
import { el } from './dom.js';
import { Game } from './game.js';
import { Room } from '../net/room.js';
import { cleanCode } from '../net/net.js';
import { View } from '../view/scene.js';
import { Audio } from '../audio/audio.js';
import { DEPTS, DEPT_IDS, SQUADS, TEAMS } from '../data/rules.js';

const Q = new URLSearchParams(location.search), KEY = 'openplan';
class Store {
	constructor() { let d = {}; try { d = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { /* start fresh */ } this.name = d.name || ''; this.dep = DEPT_IDS.includes(d.dep) ? d.dep : 'sales'; this.hinted = !!d.hinted; this.prefs = { master: 0.8, music: 0.45, sfx: 0.8, voice: 0.7, mute: false, quality: 'medium', shake: true, edge: true, ...d.prefs }; }
	save() { try { localStorage.setItem(KEY, JSON.stringify({ name: this.name, dep: this.dep, hinted: this.hinted, prefs: this.prefs })); } catch { /* private window: play on without */ } }
}
export class App {
	constructor() {
		this.store = new Store(); this.prefs = this.store.prefs; this.audio = new Audio(this.prefs); this.canvas = document.getElementById('view'); this.root = el('div#menu'); document.body.append(this.root); this.forceHints = Q.has('hints');
		try { this.view = new View(this.canvas, this.prefs.quality); } catch (e) { console.error(e); this.page(el('h1', {}, 'Open Plan'), el('p', {}, 'This browser cannot draw 3D. Try an up-to-date Firefox or Chrome, or turn on hardware acceleration.')); return; }
		this.view.shakeOn = this.prefs.shake;
		const code = cleanCode(Q.get('room')); if (code.length === 4) this.joinPage(code); else this.home();
	}
	page(...k) { this.root.replaceChildren(el('div.page', {}, ...k)); this.root.classList.add('on'); }
	btn(t, f, c = '') { return el('button' + c, { onclick: () => { this.audio.wake(); this.audio.ui('click'); f(); } }, t); }
	note(t) { this.nt ??= document.body.appendChild(el('div.note')); this.nt.textContent = t; this.nt.classList.add('on'); clearTimeout(this.ntt); this.ntt = setTimeout(() => this.nt.classList.remove('on'), 4500); }
	nameBox() { return el('label.name', {}, 'Your name', el('input', { value: this.store.name, maxLength: 16, placeholder: 'New hire', oninput: (e) => { this.store.name = e.target.value.trim(); this.store.save(); } })); }
	get name() { return this.store.name || 'New hire'; }
	home() {
		const code = el('input', { placeholder: 'ABCD', maxLength: 4, oninput: () => { code.value = cleanCode(code.value); }, onkeydown: (e) => { if (e.key === 'Enter') go(); } }), go = () => (code.value.length === 4 ? this.joinPage(code.value) : this.note('A room code has four letters.'));
		this.page(el('h1', {}, 'Open Plan'), el('p.lead', {}, 'Two floors. One lease. Take the office department by department, and know when to run.'), this.nameBox(),
			el('div.row', {}, this.btn('Play with friends', () => this.host(true), '.go'), this.btn('Play with computers', () => this.host(false))), el('div.row', {}, el('label.name', {}, 'Room code', code), this.btn('Join', go)), el('details', {}, el('summary', {}, 'Settings'), this.settingsBox()), el('details', {}, el('summary', {}, 'Controls'), this.keysBox()));
	}
	newRoom() { if (this.room) this.room.close(); return (this.room = new Room({ change: () => { if (!this.game) this.lobby(); }, start: (s) => this.play(s), say: (t) => (this.game ? this.game.say(t) : this.note(t)), chat: (n, t) => (this.game ? this.game.chatMsg(n, t) : this.note(`${n}: ${t}`)), closed: (t) => this.closed(t), back: () => { this.endGame(); this.lobby(); } })); }
	async host(online) { const r = this.newRoom(); r.local(this.name, this.store.dep); this.lobby(); if (!online) return; this.opening = true; this.lobby(); try { await r.open(); } catch (e) { this.note(e.message + ' You can still play with computers.'); } this.opening = false; if (this.room === r && !this.game) this.lobby(); }
	joinPage(code) {
		const go = async () => { this.page(el('h1', {}, 'Joining ' + code), el('p', {}, 'Knocking on the door…')); const r = this.newRoom(); try { await r.join(code, this.name, this.store.dep); if (!this.game) this.lobby(); } catch (e) { r.close(); if (this.room === r) this.room = null; this.page(el('h1', {}, 'Could not join'), el('p', {}, e.message), el('div.row', {}, this.btn('Try again', () => this.joinPage(code), '.go'), this.btn('Main menu', () => this.leave()))); } };
		this.page(el('h1', {}, 'Room ' + code), this.nameBox(), el('p', {}, 'Coming back to a match? Use the same name and you get your office back.'), el('div.row', {}, this.btn('Join', go, '.go'), this.btn('Main menu', () => this.leave())));
	}
	lobby() {
		const r = this.room; if (!r || this.game) return; const L = r.lob, H = r.isHost;
		const seat = (i) => {
			const s = L.seats[i], me = i === r.me, can = me || (H && s.cpu);
			return el('div.seat' + (me ? '.me' : ''), {}, el('div.nm', {}, el('b', {}, s.name), el('small', {}, me ? 'you' : s.cpu ? 'computer' : ''), !me && s.cpu && r.me >= 0 ? this.btn('Sit here', () => r.sit(i), '.small') : '', H && !me && !s.cpu ? this.btn('Remove', () => r.kick(i), '.small') : ''),
				el('div.deps', {}, DEPT_IDS.map((d) => el('button.dep' + (s.dep === d ? '.on' : ''), { disabled: !can, onclick: () => { this.audio.wake(); this.audio.ui('click'); if (me) { this.store.dep = d; this.store.save(); } r.setDep(i, d); } }, el('b', {}, DEPTS[d].name), ' ' + DEPTS[d].does))));
		};
		const my = r.me >= 0 ? L.seats[r.me].dep : null, kinds = (d) => [...new Set(DEPTS[d].track.flatMap((t) => t.adds))];
		this.page(el('h1', {}, r.online ? 'Room ' + r.code : 'Pick a department'), H && this.opening ? el('p', {}, 'Opening the room…') : r.online ? el('div.row', {}, el('code', {}, r.link), this.btn('Copy the link', () => (navigator.clipboard ? navigator.clipboard.writeText(r.link) : Promise.reject()).then(() => this.note('Copied. Paste it in the call.'), () => this.note(r.link)))) : '',
			el('div.teams', {}, [0, 1].map((t) => el('section.t' + t, {}, el('h2', {}, TEAMS[t].name), seat(t * 2), seat(t * 2 + 1)))),
			my ? el('div.about', {}, el('p', {}, el('b', {}, DEPTS[my].name + '. '), DEPTS[my].text), el('div.kinds', {}, kinds(my).map((k) => el('div', {}, el('img', { src: this.view.icon(k, r.me >> 1), alt: '' }), el('b', {}, SQUADS[k].name), el('small', {}, SQUADS[k].blurb))))) : '',
			el('div.row', {}, H ? this.btn('Start', () => r.start(), '.go') : el('span', {}, 'Waiting for the host to start.'), this.btn('Leave', () => this.leave())));
	}
	play(ss) { this.endGame(); this.root.classList.remove('on'); this.root.replaceChildren(); this.game = window.game = new Game(this, ss, this.room); }
	endGame() { if (this.game) { this.game.close(); this.game = window.game = null; } }
	closed(text) { const code = this.room && this.room.code; if (this.game && this.game.s.over) { this.note(text); return; } this.endGame(); if (this.room) this.room.close(); this.room = null; this.page(el('h1', {}, 'Disconnected'), el('p', {}, text), el('div.row', {}, code ? this.btn('Try to get back in', () => this.joinPage(code), '.go') : '', this.btn('Main menu', () => this.leave()))); }
	leave() { this.endGame(); if (this.room) this.room.close(); this.room = null; history.replaceState(null, '', location.pathname + (Q.get('peer') ? '?peer=' + Q.get('peer') : '')); this.home(); }
	settingsBox() {
		const p = this.prefs, ch = () => { this.store.save(); this.audio.volumes(); this.view.shakeOn = p.shake; }, vol = (k, t) => el('label', {}, t, el('input', { type: 'range', min: 0, max: 1, step: 0.05, value: p[k], oninput: (e) => { p[k] = +e.target.value; ch(); } })), chk = (k, t) => el('label', {}, t, el('input', { type: 'checkbox', checked: p[k], onchange: (e) => { p[k] = e.target.checked; ch(); } }));
		return el('div.settings', {}, vol('master', 'Volume'), vol('music', 'Music'), vol('sfx', 'Fighting'), vol('voice', 'Voices and buttons'), chk('mute', 'Mute'), chk('shake', 'Screen shake'), chk('edge', 'Scroll at the screen edges'), el('label', {}, 'Picture', el('select', { onchange: (e) => { p.quality = e.target.value; ch(); this.view.setQuality(p.quality); } }, ['low', 'medium', 'high'].map((q) => el('option', { value: q, selected: q === p.quality }, q)))));
	}
	keysBox() { return el('div.keys', {}, [['1 to 6', 'select a squad, twice to go there'], ['Right-click', 'move, or attack who is there'], ['Right-drag', 'move and choose which way to face; from a gun: turn it'], ['R', 'run home'], ['E', 'set up a gun, ambush, urn or boxes: press the spot, drag to aim'], ['G', 'throw coffee'], ['A', 'advance and fight what they meet'], ['S', 'stop and take cover here'], ['F', 'move the flag for new squads'], ['Q', 'select everybody'], ['Space', 'go to the last alarm'], ['V', 'ping your partner'], ['Enter', 'chat'], ['P', 'pause (host)'], ['M', 'mute']].map(([k, t]) => el('div', {}, el('kbd', {}, k), t))); }
}
