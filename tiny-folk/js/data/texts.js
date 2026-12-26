// Words. {a} and {b} are names.
import { VALUES } from './values.js';
export const TITLE = 'Small Promises';
const I = VALUES.map((v) => `<i title="${v.name}">${v.icon}</i>`);
export const people = (n) => (n === 1 ? '1 person' : `${n} people`);
// Why a people grew or shrank: one short line for each reason. me is the people the line is for; f gives a name.
export function why(d, me, f) {
	const got = d.to === me, n = `<b class="${got ? 'up' : 'down'}">${got ? '+' : '−'}${d.n}</b>`, o = got && d.from < 0 ? 'the table' : f(got ? d.from : d.to);
	switch (d.k) {
		case 'born': return `${n} ${I[0]} new at the table`;
		case 'raid': return got ? `${n} ${I[1]} carried off from ${o}` : `${n} ${I[1]} carried off by ${o}`;
		case 'theft': return got ? `${n} ${I[3]} led out of ${o}’s beds` : `${n} ${I[3]} led out of bed by ${o}`;
		case 'caught': return got ? `${n} ${I[2]} caught from ${o}’s raiders` : `${n} ${I[2]} raiders kept by ${o}’s walls`;
		case 'charm': return got ? `${n} ${I[3]} talked round from ${o}’s raiders` : `${n} ${I[3]} raiders talked round by ${o}`;
		case 'guest': return got ? `${n} ${I[0]} sneaks of ${o} stayed for soup` : `${n} ${I[0]} sneaks stayed for ${o}’s soup`;
	}
	return '';
}
export const SAVED = (n) => `🏃 ${people(n)} nearly taken, but got home`;
export const BET = (a, b, n) => `💔 ${a} betrayed ${b}, a friend${n ? `: ${people(n)} taken` : ''}`;
// Where today's coins come from
export const PURSE_WORDS = { base: 'new today', kept: 'you kept your promise', friend: 'you made a friend' };
export const KEEP = (n) => (n ? `Your biggest pile = promise kept: <b>+${n} 🪙</b> tomorrow` : 'Last night: no more coins to earn');
// The list of everybody's banners, at the side
export const VOWS = { title: 'Promised tonight', wait: 'nothing yet', none: 'no banner', kept: 'kept', broken: 'LIED' };
export const ALONE = '🐌 1 alone';
export const CLOCK = { bell: (s) => `Bell in ${s}`, close: (s) => `Gates shut in ${s}`, shut: 'Gates shut' };
// Said while it happens. {a} does it, {b} is the other one.
export const LIVE = {
	bet: ['💔 {a} turns on {b}. They were friends!', '💔 {b} left the gate open for a friend: {a}!'], bell: ['🔔 The bell! Everybody run home!'],
	robbed: ['{a} robs {b} on the way home!', '{b} had somebody. Now {a} does!'], back: ['{a} gets their own people back from {b}!'], hide: ['{b} runs and hides behind {a}’s walls!'], home: ['{a}’s people run home behind their own walls!'],
	clash: ['{a} and {b} run into each other!', '{a} and {b} both wanted that. Now they fight!'], sit: ['A sneak of {b} smells {a}’s soup, and stays', '{b}’s sneak is caught with a spoon at {a}’s table'],
	turned: ['{a} talks a lonely raider of {b} round!'], caught: ['{a}’s walls keep one of {b}’s raiders!', '{b} meets {a}’s walls. Splat.'], party: ['{a} and {b} push their tables together'],
	freed: ['{a}’s walls make {b} drop somebody!'], lead: ['{a} is in {b}’s bedroom!', '{a} leads a sleeper out of {b}’s village!'], grab: ['{a} grabs somebody from {b}!', 'Drop them, {a}! That one is {b}’s!'],
};
export const HINTS = [ // day 1 only
	'You get 10 coins every day. Every coin wakes <b>one of your people</b> tonight and gives them that job. Pick one up and throw it at a spot.',
	'🍲 eats together in the middle · ⚔️ runs there and carries people off · 🧱 guards your gate · 🎭 leads sleepers out of the biggest village, but loves soup',
	'⚔️ and 🎭 work <b>in pairs</b>: two bring one person home. An odd one is slow 🐌, and often too late.',
	'Raise a banner: one public promise. It may be a lie. Make it your biggest pile and you kept it: that earns extra coins tomorrow.',
	'Now talk to the others. Tonight everybody is out <b>at the same time</b>. People count where they are when the gates close.',
];
export const AWARDS = [ // the first that fits and is not taken; f gets { me, stats, all }
	{ name: 'The Golden Crossed Fingers', why: 'broke {broken} of {banners} banners', f: (s, all) => s.broken >= 2 && s.broken === Math.max(...all.map((x) => x.broken)) },
	{ name: 'The Friend-Shaped Hole', why: 'betrayed a friend {bets} times', f: (s, all) => s.bets >= 1 && s.bets === Math.max(...all.map((x) => x.bets)) },
	{ name: 'The Welcome Mat', why: 'lost {hurt} people to raids and sneaks', f: (s, all) => s.hurt >= 5 && s.hurt === Math.max(...all.map((x) => x.hurt)) },
	{ name: 'Flat Nose of the Year', why: 'lost {splats} raiders to other people’s walls', f: (s, all) => s.splats >= 2 && s.splats === Math.max(...all.map((x) => x.splats)) },
	{ name: 'The Wobbly Halo', why: 'kept every one of {banners} banners', f: (s) => s.banners >= 3 && !s.broken },
	{ name: 'The Bottomless Soup', why: 'fed {guests} sneaks who never left', f: (s, all) => s.guests >= 2 && s.guests === Math.max(...all.map((x) => x.guests)) },
	{ name: 'The Heavy Sack', why: 'carried off {stolen} people', f: (s, all) => s.stolen >= 6 && s.stolen === Math.max(...all.map((x) => x.stolen)) },
	{ name: 'The Big Table', why: 'fed {born} new people', f: (s, all) => s.born >= 8 && s.born === Math.max(...all.map((x) => x.born)) },
	{ name: 'The Long Handshake', why: 'made friends {friends} times', f: (s) => s.friends >= 2 },
	{ name: 'The Quiet Corner', why: 'raised only {banners} banners', f: (s) => s.banners <= 2 },
	{ name: 'The Participation Turnip', why: 'was definitely there', f: () => true },
];
// Names for a people: first word from what they promised most, second from what they mostly were.
export const FIRST = [['Smiling', 'Generous', 'Hungry'], ['Shouting', 'Fearsome', 'Stamping'], ['Careful', 'Sensible', 'Sturdy'], ['Winking', 'Whispering', 'Slippery'], ['Silent', 'Mysterious', 'Unasked']];
export const SECOND = [['Spoons', 'Soup-Lovers', 'Big Bellies'], ['Knives', 'Elbows', 'Helmets'], ['Bricks', 'Doorstops', 'Hedgehogs'], ['Pockets', 'Shadows', 'Foxes']];
export const TWICE = ['never', 'once', 'twice', 'three times', 'four times', 'five times'];
