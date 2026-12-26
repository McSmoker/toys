// About a minute of hints inside the first match. Each waits for the thing to happen, or gives up after a while.
import { el } from './dom.js';

const HINTS = [
	{ text: 'Click your Temps, or press 1. The arrow keys or the screen edges move the view.', done: (g) => g.sel.size > 0, max: 18 },
	{ text: 'Point at the floor. The dots show where each person will stand: green is heavy cover, yellow is light. Right-click to send them.', done: (g, h) => h.acts.move, max: 18 },
	{ text: 'Stand in a circle to take the room. Your squads heal in rooms you hold. Whoever holds fewer loses score, and zero loses the match.', done: () => false, max: 9 },
	{ text: 'Cover only works from the front. If a gun pins you, keep it busy and send a second squad round the side.', done: () => false, max: 9 },
	{ text: 'Press 2, then E. Press the mouse on a good spot and drag to aim. Guns, ambushes, coffee urns and boxes are all set up like this.', done: (g, h) => h.acts.setup, max: 14 },
	{ text: 'In trouble? Press R. They run home, come back at full strength, and keep what they have learned.', done: (g, h) => h.acts.flee, max: 11 },
];
export class Hints {
	constructor(g) { this.g = g; this.i = -1; this.acts = {}; this.next(); }
	did(k) { this.acts[k] = 1; }
	next() {
		this.i++; const h = HINTS[this.i]; this.t = 0; if (!h) return this.end();
		this.g.hint.replaceChildren(el('small', {}, `${this.i + 1} of ${HINTS.length}`), el('p', {}, h.text), el('button', { onclick: () => this.end() }, 'No more hints')); this.g.hint.classList.add('on');
	}
	step() { if (this.over) return; const h = HINTS[this.i]; this.t++; if (this.t > h.max * 10 || (this.t > 15 && h.done(this.g, this))) this.next(); }
	end() { if (this.over) return; this.over = true; this.g.hint.classList.remove('on'); this.g.app.store.hinted = true; this.g.app.store.save(); }
}
