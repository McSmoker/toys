// The train in, and a room at Gus's. No DOM, no network: room.js calls these from `request`, its clock
// and its views.
//
// - The train: a room that opens in train mode (the game's own, not the tests') starts with its
//   clock stopped. Everyone who joins sits in the carriage until the host pulls the cord; then the
//   clock starts at 14:00 and the train rolls in to the station (RIDE_MS). Someone who joins after
//   that rides the next train alone (LATE_RIDE_MS) and steps off at the same platform.
// - Your room (The family business, 12-23): nobody has one until they ask. Gus, the slumlord, is shut
//   the first night; from 06:00 on day 2 you can walk in and rent one at his desk: RENT clean, and it
//   comes with a bed and a lockbox (the stash). From then on RENT is due every 06:00; pay on the
//   phone (Home) or at the desk, up to AHEAD days ahead. Not paid by 06:00: locked out, your stash with
//   it. Pay today's rent to get your key back. Never going costs nothing: benches are free.
import * as Town from './town.js';
import * as Life from './life.js';
import * as B from './bank.js';

export const ROOMS = 8;
export const RENT = 60;
export const AHEAD = 3; // days of rent you can pay ahead
export const RIDE_MS = 9000; // the first train, from the cord to the platform
export const LATE_RIDE_MS = 20000; // the next train, for someone who joins late
export const LANDLORD = 'Gus';
// A rent day runs dawn to dawn: day 1 is 14:00 on day 1 (the start) to 06:00 on day 2.
export const rentDay = (h) => Town.dayOf(h - 6);

const say = (room, text) => {
	room.log.push(text);
	if (room.log.length > 60) room.log.splice(0, room.log.length - 60);
};

// ---------- the train ----------

export const trainMode = (room) => !!(room.town && room.town.train);
export const departed = (room) => !trainMode(room) || room.town.departAt != null;
// Seat s is still on a train: in the carriage before the cord, or riding in after it.
export function aboard(s, now = Date.now()) {
	if (!s) return false;
	if (s.rideUntil != null) return now < s.rideUntil;
	return !!s.aboard;
}
// A seat comes into a train-mode room: aboard the carriage, or on the next train if it has left.
export function board(room, i, now = Date.now()) {
	const s = room.seats[i];
	if (!trainMode(room) || !s || s.townie) return;
	if (room.town.departAt == null) {
		s.aboard = true;
		s.rideUntil = null;
		return;
	}
	s.aboard = true;
	s.rideUntil = now + LATE_RIDE_MS;
	room.town.trains.push({ arrive: s.rideUntil, who: [i] });
}
// The host pulls the cord: the clock starts and the train rolls in.
export function depart(room, i, now = Date.now()) {
	if (!trainMode(room)) throw new Error('There is no train.');
	if (i !== room.host) throw new Error('Only the host pulls the cord.');
	if (room.town.departAt != null) throw new Error('The train has left.');
	const T = room.town;
	T.departAt = now;
	T.clock.at = now;
	T.clock.frozen = false;
	T.lastH = Life.hoursNow(room, now);
	const who = [];
	room.seats.forEach((s, j) => {
		if (!s || s.townie || !s.aboard) return;
		s.rideUntil = now + RIDE_MS;
		who.push(j);
	});
	T.trains.push({ arrive: now + RIDE_MS, who });
	say(room, `${room.seats[i].name} pulls the cord. All aboard!`);
}

// ---------- rooms ----------

// Gus is open from dawn on day 2 (always, where the clock doesn't matter).
export const gusOpen = (room, h) => room.town.allHours || rentDay(h) >= 2;

export const homeOf = (s) => (s && s.home) || null;
const taken = (room) => new Set(room.seats.filter((s) => s && s.home).map((s) => s.home.n));
// Seat i rents the first free room, at Gus's desk: today's rent, clean, and the key is theirs.
export function rentRoom(room, i, now = Date.now()) {
	const s = room.seats[i];
	const h = Life.hoursNow(room, now);
	if (s.dead) throw new Error("You're dead.");
	if (B.jailed(s, now)) throw new Error("You're in jail.");
	if (s.home) throw new Error(`Room ${s.home.n} is yours already.`);
	if (!gusOpen(room, h)) throw new Error('Gus is shut until the morning.');
	Life.needAt(room, i, 'motel', LANDLORD);
	const used = taken(room);
	let n = 1;
	while (used.has(n)) n++;
	if (n > ROOMS) throw new Error('Gus has every room let.');
	B.payClean(room, i, RENT, 'A room');
	giveRoom(room, i, n, now);
	say(room, `${s.name} takes room ${n} at ${LANDLORD}'s.`);
}
// The key to room n, paid for today. The lockbox comes with the room.
export function giveRoom(room, i, n, now = Date.now()) {
	const s = room.seats[i];
	s.home = { n, paidThrough: rentDay(Life.hoursNow(room, now)), out: false };
	(s.items || (s.items = {})).lockbox = 1;
	s.stash = s.stash || 0;
}

// Where seat s stands with its rent at h: 'none', 'out', 'paid' (tomorrow's is paid too) or 'due'.
export function rentState(s, h) {
	const H = homeOf(s);
	if (!H) return 'none';
	if (H.out) return 'out';
	return H.paidThrough > rentDay(h) ? 'paid' : 'due';
}
// Seat i pays a day's rent: locked out, it buys today back (and the key); otherwise the next day.
export function payRent(room, i, now = Date.now()) {
	const s = room.seats[i];
	const H = homeOf(s);
	if (!H) throw new Error('You have no room. Gus lets them, at his desk.');
	if (s.dead) throw new Error("You're dead.");
	const day = rentDay(Life.hoursNow(room, now));
	if (!H.out && H.paidThrough >= day + AHEAD) throw new Error(`Paid ${AHEAD} days ahead already.`);
	B.payClean(room, i, RENT, 'Rent');
	if (H.out) {
		H.out = false;
		H.paidThrough = day;
		say(room, `${s.name} pays ${LANDLORD} and gets the key back.`);
	} else {
		H.paidThrough++;
		say(room, `${s.name} pays the rent.`);
	}
}

// 06:00: anyone whose rent isn't paid for the new day is locked out (and woken, if asleep inside).
export function dawn(room, mark, now = Date.now()) {
	const day = rentDay(mark);
	room.seats.forEach((s, i) => {
		const H = homeOf(s);
		if (!H || H.out || s.dead) return;
		if (H.paidThrough >= day) return;
		H.out = true;
		if (s.sleep && s.sleep.where === 'motel') Life.wake(room, i, now);
		say(room, `${LANDLORD} locks ${s.name} out of room ${H.n}: no rent.`);
		B.noteNews(room, { kind: 'lockedOut', seat: i, n: H.n, only: [i] });
	});
}

// Why seat i can't sleep in its room ('' if it can).
export function bedBlock(room, i) {
	const H = homeOf(room.seats[i]);
	if (!H) return "You have no room here. Gus lets them, at his desk; benches are free.";
	if (H.out) return `Room ${H.n} is locked: pay today's rent (${RENT}) to get your key back.`;
	return '';
}

// What seat `viewer` sees of all this.
export function homeView(room, viewer, now = Date.now()) {
	const s = room.seats[viewer];
	const h = Life.hoursNow(room, now);
	const H = homeOf(s);
	const T = room.town;
	return {
		train: trainMode(room),
		departed: departed(room),
		aboard: aboard(s, now),
		rideMs: s && s.rideUntil != null ? Math.max(0, s.rideUntil - now) : null,
		// Trains due in, or in the last minute: { inMs (negative: arrived that long ago), who }.
		trains: trainMode(room) ? T.trains.filter((t) => t.arrive > now - 60000).map((t) => ({ inMs: t.arrive - now, who: t.who.slice() })) : [],
		me: H && { n: H.n, state: rentState(s, h), paidThrough: H.paidThrough, out: H.out, stash: s.stash || 0 },
		rooms: room.seats.map((o, j) => (o && o.home ? { seat: j, n: o.home.n, name: o.name, state: rentState(o, h) } : null)).filter(Boolean).sort((a, b) => a.n - b.n),
		rent: RENT,
		ahead: AHEAD,
		landlord: LANDLORD,
		open: gusOpen(room, h),
		full: taken(room).size >= ROOMS,
		day: rentDay(h),
	};
}
