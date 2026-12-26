// Town life: energy, food and drink, sleep, and where the cop is. No DOM, no
// network. The numbers are in town.js; room.js calls these from `request` and from its clock.
//
// - Energy: a 100-point bar. Only actions spend it (a hand, a crime).
//   Low energy does nothing until zero; at zero every action that costs energy is refused until
//   you eat, drink or sleep. Walking is free.
// - Health: a 100-point bar that only a fight takes (gang.js); time, sleep and a sandwich bring it back.
// - Sleep: at the motel (paid, safe) or on a bench in the square or the park (free, slower; anyone
//   can pick your pocket while you're out, and the cop moves you on from the park at dawn). Energy
//   comes back by the town hour; you wake when it and your health are full, or when you do anything.
import * as Town from './town.js';
import * as B from './bank.js';
import * as Items from './items.js';

const say = (room, text) => {
	room.log.push(text);
	if (room.log.length > 60) room.log.splice(0, room.log.length - 60);
};
export const hoursNow = (room, now = Date.now()) => Town.hoursAt(room.town.clock, now);
const isBotSeat = (s) => !!s && String(s.id).startsWith('bot:');

// ---------- where people are ----------

// Where seat i stands, if the host knows (room.where is set by the page; tests and the simulator
// leave it out, and then nothing checks places or distances).
export function posOf(room, i) {
	const p = room.where ? room.where(i) : null;
	return p && Number.isFinite(p.x) && Number.isFinite(p.z) ? p : null;
}
export function placeOf(room, i) {
	const p = posOf(room, i);
	return p ? Town.areaAt(p.x, p.z) : null;
}
// Refuses unless seat i is at `place` (when we know where it is).
export function needAt(room, i, place, what) {
	const here = placeOf(room, i);
	if (here == null) return;
	if (here === place) return;
	throw new Error(`${what} is at the ${Town.PLACES[place].name.toLowerCase().replace(/^the /, '')}.`);
}
export function needOpen(room, place, now) {
	if (room.town.allHours) return;
	if (!Town.isOpen(place, hoursNow(room, now))) throw new Error(`The ${Town.PLACES[place].name.toLowerCase()} is closed. It opens at ${Town.opensAt(place)}.`);
}

// ---------- energy ----------

export function energyOf(s, h) {
	if (!s) return 0;
	const e = s.energy ?? Town.ENERGY_MAX;
	if (!s.sleep) return e;
	return Math.min(Town.ENERGY_MAX, e + Town.SLEEP[s.sleep.where].perHour * Math.max(0, h - s.sleep.at));
}
export const asleep = (s) => !!(s && s.sleep);
export const worn = (s, h) => energyOf(s, h) <= 0;
export function needEnergy(room, i, now) {
	if (worn(room.seats[i], hoursNow(room, now))) throw new Error("You're worn out. Coffee, a drink or some sleep first.");
}
// Spends n energy (never below 0).
export function spend(room, i, n, now) {
	const s = room.seats[i];
	if (!s) return;
	const h = hoursNow(room, now);
	if (s.sleep) wake(room, i, now);
	s.energy = Math.max(0, energyOf(s, h) - n);
}
export function refresh(room, i, n, now = Date.now()) {
	return gain(room, i, n, now);
}
function gain(room, i, n, now) {
	const s = room.seats[i];
	s.energy = Math.min(Town.ENERGY_MAX, energyOf(s, hoursNow(room, now)) + n);
}

// ---------- health ----------

// Kept as what it was at a moment (s.hp at s.hpAt, in town hours) plus the healing since.
export function healthOf(s, h) {
	if (!s) return 0;
	const rate = s.sleep ? Town.SLEEP[s.sleep.where].heal : Town.HEAL_HOUR;
	return Math.min(Town.HEALTH_MAX, (s.hp ?? Town.HEALTH_MAX) + rate * Math.max(0, h - (s.hpAt ?? h)));
}
export function setHealth(s, n, h) {
	s.hp = Math.max(0, Math.min(Town.HEALTH_MAX, n));
	s.hpAt = h;
}

// ---------- food and drink ----------

// Clean cash only. The money leaves the town.
// Booze blurs your view for a while (s.blurTo, in town hours).
export function buyFood(room, i, item, now = Date.now()) {
	const F = Town.FOOD[item];
	const s = room.seats[i];
	if (!F || !s) throw new Error('Nothing like that on the menu.');
	if (s.dead) throw new Error("You're dead.");
	if (B.jailed(s, now)) throw new Error("You're in jail.");
	needAt(room, i, F.place, F.title);
	needOpen(room, F.place, now);
	const h = hoursNow(room, now);
	if (F.place === 'bar' && Items.vipTonight(room, s, now)) {
		gain(room, i, F.energy, now);
		drink(s, F, h);
		return void say(room, `${s.name} has a drink on the house: VIP.`);
	}
	if (B.cash(s) < F.price) throw new Error(`${F.title} costs ${F.price} in clean cash.`);
	B.spendCash(room, i, F.price, -1);
	gain(room, i, F.energy, now);
	if (F.health) setHealth(s, healthOf(s, h) + F.health, h);
	drink(s, F, h);
	say(room, `${s.name} has ${F.title.toLowerCase().replace(/^a /, 'a ')}.`);
}
function drink(s, F, h) {
	if (!F.blur) return;
	s.blurTo = Math.min(h + Town.BLUR_MAX, Math.max(h, s.blurTo || 0) + F.blur);
}
// How drunk seat s is at h: 0 (sober) to 1 (as blurred as it gets).
export const blurOf = (s, h) => (s && s.blurTo > h ? Math.min(1, (s.blurTo - h) / Town.BLUR_MAX) : 0);

// ---------- sleep ----------

// At the motel (in a bed, paid) or on a bench in the square or the park (free).
export function sleep(room, i, where, now = Date.now()) {
	const s = room.seats[i];
	const S = Town.SLEEP[where];
	if (!s || !S) throw new Error('Sleep where?');
	if (s.dead) throw new Error("You're dead.");
	if (B.jailed(s, now)) throw new Error("You're in jail.");
	if (s.sleep) return;
	if (room.tables.some((t) => t.g.seats[i])) throw new Error('Get up from the table first.');
	if (B.busy(room, i)) throw new Error('Wait until this hand is over.');
	if (where === 'motel') needAt(room, i, 'motel', 'A bed');
	else {
		const p = posOf(room, i);
		if (p && Town.nearBench(p.x, p.z) < 0) throw new Error('Find a bench first: the square and the park have them.');
	}
	if (S.price) {
		if (B.cash(s) < S.price) throw new Error(`A bed costs ${S.price} in clean cash.`);
		B.spendCash(room, i, S.price, -1);
	}
	s.energy = energyOf(s, hoursNow(room, now));
	setHealth(s, healthOf(s, hoursNow(room, now)), hoursNow(room, now)); // from here on it heals at the bed's rate
	s.sleep = { where, at: hoursNow(room, now) };
	say(room, `${s.name} goes to sleep at ${S.title}.`);
}

export function wake(room, i, now = Date.now()) {
	const s = room.seats[i];
	if (!s || !s.sleep) return;
	s.energy = energyOf(s, hoursNow(room, now));
	setHealth(s, healthOf(s, hoursNow(room, now)), hoursNow(room, now));
	s.sleep = null;
}

// Everyone whose energy and health are back to full wakes up. At dawn the cop on the beat moves the park's
// sleepers on: from 06:00 to 10:00, while the cop stands at the park, anyone asleep there wakes.
export function wakeRested(room, now) {
	const h = hoursNow(room, now);
	room.seats.forEach((s, i) => s && s.sleep && energyOf(s, h) >= Town.ENERGY_MAX && healthOf(s, h) >= Town.HEALTH_MAX && wake(room, i, now));
	// Nobody comes out of a cell worse off than off the floor.
	for (const s of room.seats) if (B.jailed(s, now) && healthOf(s, h) < Town.HEALTH_UP) setHealth(s, Town.HEALTH_UP, h);
	const hr = Town.hourOf(h);
	const cop = Town.copAt(h);
	if (room.town.allHours || hr < 6 || hr >= 10 || cop.walking || Town.BEAT[cop.stop] !== 'park') return;
	room.seats.forEach((s, i) => {
		if (!s || !s.sleep || s.sleep.where !== 'bench' || placeOf(room, i) !== 'park') return;
		wake(room, i, now);
		say(room, `The cop moves ${s.name} on: no sleeping in the park after dawn.`);
		B.noteNews(room, { kind: 'movedOn', seat: i, only: [i] });
	});
}

// ---------- the law ----------

// The cop on a crime by seat i, standing where it stands: 'here', 'near' or 'clear'. Without
// positions (tests, the simulator): 'clear'.
export function lawOn(room, i, now = Date.now()) {
	const p = posOf(room, i);
	return p ? lawAt(room, p, now) : 'clear';
}
// The same at a point (where a goon stands, or a job is).
export const lawAt = (room, p, now = Date.now()) => Town.copHeat(p.x, p.z, hoursNow(room, now));

// What the town shows each seat about itself (energy, sleep), plus the clock.
export function townView(room, viewer, now = Date.now()) {
	const h = hoursNow(room, now);
	const s = room.seats[viewer];
	const open = Object.fromEntries(Town.PLACE_IDS.map((p) => [p, Town.isOpen(p, h)]));
	return {
		h,
		at: now,
		night: Town.nightOf(h),
		open: room.town.allHours ? { ...open, casino: true, bar: true } : open,
		allHours: room.town.allHours,
		closing: !!room.closing,
		me: s && {
			blur: blurOf(s, h),
			energy: Math.floor(energyOf(s, h)),
			energyExact: energyOf(s, h), // asleep, the page counts it up between views
			health: healthOf(s, h), // the page counts it up between views
			downMs: Math.max(0, (s.koTo || 0) - now), // knocked out: this much longer on the ground
			sleep: s.sleep ? { ...s.sleep } : null,
			place: placeOf(room, viewer),
			pos: (() => {
				const p = posOf(room, viewer);
				return p ? { x: p.x, z: p.z } : null;
			})(),
			bench: (() => {
				const p = posOf(room, viewer);
				return p ? Town.nearBench(p.x, p.z) >= 0 : null;
			})(),
			unlocked: { ...(s.unlocked || {}) },
		},
		// The last hour's books, everyone's line, and yours so far this hour.
		report: room.report || null,
		books: s ? B.booksOf(room, viewer) : null,
	};
}

export { isBotSeat };
