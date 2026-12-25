// Words. {a} and {b} are names.
import { VALUES } from './values.js';
export const TITLE = 'Small Promises';
const I = VALUES.map((v) => `<i title="${v.name}">${v.icon}</i>`);
export const people = (n) => (n === 1 ? '1 person' : `${n} people`);
// One short line for each thing that happened: what met what, and what came of it.
export function line(d) {
	switch (d.k) {
		case 'feast': return `${d.x} ${I[0]} met ${d.y} ${I[0]}: both grow by ${d.n}`;
		case 'raid': return `${d.x} ${I[1]}${d.wall ? ` (${d.wall} stopped by ${I[2]})` : ''} met ${d.y} ${I[0]}: ${people(d.n)} taken`;
		case 'wall': return `${d.x} ${I[1]} met ${d.y} ${I[2]}: ${d.lost ? `${d.lost} lost, ` : ''}${d.n} stayed behind`;
		case 'theft': return `${d.x} ${I[3]} met ${d.y} ${I[2]}: ${people(d.n)} carried off`;
		case 'charm': return `${d.x} ${I[3]} met ${d.y} ${I[1]}: ${people(d.n)} won over`;
		case 'guest': return `${d.x} ${I[0]} met ${d.y} ${I[3]}: ${people(d.n)} stayed for dinner`;
		case 'swap': return `${d.x} ${I[3]} met ${d.y} ${I[3]}: robbed each other, nobody wins`;
		default: return 'Nothing met anything. Awkward.';
	}
}
export const TAGS = { bet: '💔 betrayed a friend +2', gr: '🔥 grudge +2', help: '🤝 a friend helped −2' };
export const HEAD = { feast: '{a} and {b} feast', raid: '{a} raids {b}', wall: '{b}’s walls stop {a}', theft: '{a} robs {b}', charm: '{a} charms {b}’s soldiers', guest: '{a} feeds {b}’s sneaks', swap: '{a} and {b} rob each other', none: '{a} meets {b}' };
export const HINTS = [ // day 1 only
	'Pick up a coin and throw it at a spot. Your split works against <b>everyone at once</b>.',
	'🍲 grows with other 🍲 · ⚔️ raids 🍲 · 🧱 stops ⚔️ · 🎭 robs 🧱 and charms ⚔️, but stays for dinner at 🍲',
	'Raise a banner: one public promise. It may be a lie. A kept one earns a coin for tomorrow.',
	'Now talk to the others. Promise things. Lock in when you are done.',
];
export const AWARDS = [ // the first that fits and is not taken; f gets { me, stats, all }
	{ name: 'The Golden Crossed Fingers', why: 'broke {broken} of {banners} banners', f: (s, all) => s.broken >= 2 && s.broken === Math.max(...all.map((x) => x.broken)) },
	{ name: 'The Friend-Shaped Hole', why: 'betrayed a friend {bets} times', f: (s, all) => s.bets >= 1 && s.bets === Math.max(...all.map((x) => x.bets)) },
	{ name: 'The Welcome Mat', why: 'was raided or robbed {hurt} times', f: (s, all) => s.hurt >= 4 && s.hurt === Math.max(...all.map((x) => x.hurt)) },
	{ name: 'Flat Nose of the Year', why: 'ran into a wall {splats} times', f: (s, all) => s.splats >= 3 && s.splats === Math.max(...all.map((x) => x.splats)) },
	{ name: 'The Wobbly Halo', why: 'kept every one of {banners} banners', f: (s) => s.banners >= 3 && !s.broken },
	{ name: 'The Bottomless Soup', why: 'fed {guests} sneaks who never left', f: (s, all) => s.guests >= 3 && s.guests === Math.max(...all.map((x) => x.guests)) },
	{ name: 'The Heavy Sack', why: 'carried off {stolen} people', f: (s, all) => s.stolen >= 5 && s.stolen === Math.max(...all.map((x) => x.stolen)) },
	{ name: 'The Long Handshake', why: 'made friends {friends} times', f: (s) => s.friends >= 2 },
	{ name: 'The Quiet Corner', why: 'raised only {banners} banners', f: (s) => s.banners <= 2 },
	{ name: 'The Participation Turnip', why: 'was definitely there', f: () => true },
];
// Names for a people: first word from what they promised most, second from what they mostly were.
export const FIRST = [['Smiling', 'Generous', 'Hungry'], ['Shouting', 'Fearsome', 'Stamping'], ['Careful', 'Sensible', 'Sturdy'], ['Winking', 'Whispering', 'Slippery'], ['Silent', 'Mysterious', 'Unasked']];
export const SECOND = [['Spoons', 'Soup-Lovers', 'Big Bellies'], ['Knives', 'Elbows', 'Helmets'], ['Bricks', 'Doorstops', 'Hedgehogs'], ['Pockets', 'Shadows', 'Foxes']];
export const TWICE = ['never', 'once', 'twice', 'three times', 'four times', 'five times'];
