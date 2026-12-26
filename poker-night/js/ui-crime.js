// Crime on the page: a note when a goon brings its take home, the mugshot when you go up a level, and
// the "Washed" pop when a won pot cleans your dirty chips. A job by hand plays out in burst.js.
import { $, el, fmt, toast } from './ui.js';
import { avatar } from './sprites.js';
import { play } from './sound.js';

const MUG_MS = 2600;
const seen = new Set();
let ready = false;
export function showCrimes(v) {
	const crimes = (v.bank && v.bank.crimes) || [];
	const fresh = crimes.filter((c) => !seen.has(c.id));
	crimes.forEach((c) => seen.add(c.id));
	if (!ready) {
		ready = true; // crimes from before this page opened don't replay
		return;
	}
	// Your goons' jobs: a note in the corner, not the show (you weren't there).
	for (const g of fresh.filter((x) => x.goon)) goonNote(g);
}

function goonNote(c) {
	if (c.ok) {
		toast(`🧥 Your goon is back with ${fmt(c.amount + (c.cut || 0))}${c.victim ? ` from ${c.victim}` : ''}: it keeps ${fmt(c.cut || 0)}, and ${fmt(c.amount)} is your dirty money. +${c.xp} XP${c.levelUp ? `: you're a ${c.levelUp} now` : ''}.`, 7000);
		play('chips');
	}
	// Caught, chained or tackled: the news says so (app.js).
}

// Level up: a flash, and you against the height chart holding your new title.
export function mugshot(me, level) {
	const d = $('heist');
	if (!d) return;
	const board = el('div', 'mug');
	const chart = el('div', 'mug-chart');
	chart.append(avatar(me, 'still', 'mug'));
	const plate = el('div', 'mug-plate');
	plate.append(el('b', '', me.name), el('small', '', level.toUpperCase()));
	chart.append(plate);
	board.append(chart);
	d.className = 'heist mugshot';
	d.replaceChildren(el('p', 'heist-title', `You're a ${level} now.`), board, el('p', 'heist-out', { Goon: 'People trust you with more: the bank, the casino cage, a lockbox. And somebody wants to work for you.', Henchman: 'Up to four bags a job now, the evidence room is open to you, there is room for a second goon, and the pawn counter will sell you a pistol.', Don: 'Up to five bags a job, a third goon, and the barman has something for you under the counter.' }[level] || ''));
	if (!d.open) d.showModal();
	play('flash');
	setTimeout(() => d.open && d.close(), MUG_MS);
}

// You won with dirty chips: "Washed 240" pops up over the table.
export function washPop(amount) {
	const host = $('table-view');
	if (!host || host.hidden) return;
	const p = el('div', 'wash-pop');
	p.append(el('i', 'chip c-g'), ` Washed ${fmt(amount)}`);
	host.append(p);
	play('register');
	setTimeout(() => p.remove(), 2400);
}
