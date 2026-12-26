// Hustle cards at a table (rules in js/bar.js). Shelved: nobody sells them, so nobody holds any.
import { $, el } from './ui.js';
import { CHEAT_CATCH } from './odds.js';
import { cardName } from './poker.js';

const caughtText = `${Math.round(CHEAT_CATCH * 100)}%`;

export const INFO = {
	peek: ['img/props/t-siren.png', '👁', 'At a card table (Stud, Draw, Blackjack), see one face-down card of a player who is still in. They find out someone looked, not who. Once a hand.'],
	mull: ['img/props/t-hourglass.png', '↺', 'At a card table, on your turn, swap one of your face-down cards for a new one. At Street Dice, roll a come-out craps again.'],
	sleeve: ['img/props/t-trophy.png', 'A', 'At a card table, on your turn, swap a face-down card for an ace. If the dealer notices, you fold, lose what you put in and go to jail.'],
	loaded: ['img/chips-dice.png', '⚅', 'At Street Dice, as the shooter, your come-out is a sure 7 or 11. If a fader spots it, you pay them double and go to jail.'],
};

let send = null;
let view = null;

// A little Hustle card: the picture the table shows under itself, and the bar shows on its menu.
export function hustleCard(kind, cls = '') {
	const c = el('span', `hcard hcard-${kind} ${cls}`.trim());
	c.append(el('b', '', INFO[kind][1]));
	return c;
}

// One of your face-down cards, by what it is (you can see your own).
function downName(v, k) {
	const me = v.seats && v.seats[v.you];
	const c = me && me.hole ? me.hole[k] : null;
	return c != null ? `your ${cardName(c)}` : `face-down card ${k + 1}`;
}

// Your Hustle cards, laid out under the table. The ones you can play right now light up; click
// one to see what it does here.
let hustleOpen = null;
const HUSTLE_NAMES = { peek: 'Peek', mull: 'Mulligan', sleeve: 'Sleeve', loaded: 'Loaded' };
export function renderHustle(v, sendFn) {
	send = sendFn;
	view = v;
	let box = $('hustle');
	if (!box) {
		box = el('div', 'hustle');
		box.id = 'hustle';
		$('actions').after(box);
	}
	box.replaceChildren();
	if (v.watching) return;
	const cards = v.cards || {};
	const H = { ...(v.hustle || {}) };
	if (v.legal && v.legal.loaded) H.loaded = true;
	const row = el('div', 'hcards');
	for (const kind of Object.keys(HUSTLE_NAMES)) {
		for (let n = 0; n < (cards[kind] || 0); n++) {
			const live = n === 0 && !!H[kind];
			const c = el('button', `hslot${live ? ' live' : ''}${hustleOpen === kind && live ? ' open' : ''}`);
			c.append(hustleCard(kind), el('small', '', HUSTLE_NAMES[kind]));
			c.title = INFO[kind][2];
			c.disabled = !live;
			c.addEventListener('click', () => {
				if (kind === 'loaded') return send({ t: 'game', table: v.at, move: 'loaded' });
				hustleOpen = hustleOpen === kind ? null : kind;
				renderHustle(view, send);
			});
			row.append(c);
		}
	}
	if (!row.childElementCount) return;
	box.append(row);
	const open = hustleOpen && H[hustleOpen] ? hustleOpen : null;
	if (!open) return;
	const pick = el('div', 'hpick');
	const opt = (label, msg) => {
		const b = el('button', 'small', label);
		b.addEventListener('click', () => {
			hustleOpen = null;
			send({ table: v.at, ...msg });
		});
		pick.append(b);
	};
	if (open === 'peek') {
		pick.append(el('span', 'label', 'Peek at'));
		for (const j of H.peek) opt((v.players[j] ? v.players[j].name : 'Someone'), { t: 'peek', seat: j });
	} else if (open === 'mull') {
		pick.append(el('span', 'label', 'Mulligan: swap'));
		H.mull.forEach((k) => opt(downName(v, k), { t: 'mulligan', card: k }));
	} else if (open === 'sleeve') {
		pick.append(el('span', 'label', 'Ace up the sleeve for'));
		H.sleeve.forEach((k) => opt(downName(v, k), { t: 'sleeve', card: k }));
		pick.append(el('small', 'hint', `Caught ${caughtText} of the time.`));
	}
	box.append(pick);
}
