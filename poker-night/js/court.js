// The court: getting out of jail, and bounties. No DOM, no network.
//
// - Bail: BAIL_PER_MIN for every real minute (a town hour) left on your sentence, from clean cash
//   first, then the bank. It vanishes.
// - Argue your case: the judge draws a card; call the next one higher or lower, three times in a
//   row, and you walk. A miss adds ARGUE_MISS_MS to the sentence, and you can argue again only after
//   ARGUE_WAIT_MS. A card the same as the last is drawn again.
// - Bounties (bar.js keeps the list): put up from the phone or face to face, collected by
//   tackling: walk up to them and press E. The tackler takes every bounty on them, and they spend
//   TACKLE_JAIL seconds in a cell.
import * as B from './bank.js';
import * as Bar from './bar.js';
import * as Life from './life.js';
import * as Town from './town.js';

export const BAIL_PER_MIN = 50;
export const ARGUE_ROUNDS = 3;
export const ARGUE_MISS_MS = 60000;
export const ARGUE_WAIT_MS = 120000;
export const TACKLE_JAIL = [60, 120]; // seconds

const say = (room, text) => {
	room.log.push(text);
	if (room.log.length > 60) room.log.splice(0, room.log.length - 60);
};

export function bailOf(room, i, now = Date.now()) {
	const s = room.seats[i];
	if (!s || !B.jailed(s, now) || s.dead) return 0;
	return Math.ceil((s.jailUntil - now) / 60000) * BAIL_PER_MIN;
}

export function payBail(room, i, now = Date.now()) {
	const s = room.seats[i];
	const n = bailOf(room, i, now);
	if (!n) throw new Error(B.jailed(s, now) ? 'No bail for this one.' : "You're not in jail.");
	const cash = B.cash(s);
	if (cash + B.banked(s) < n) throw new Error(`Bail is ${n}: you have ${cash} in cash and ${B.banked(s)} in the bank.`);
	const fromCash = Math.min(cash, n);
	B.payOut(room, i, -fromCash);
	s.banked -= n - fromCash;
	if (room.flow) room.flow.spent += n;
	s.jailUntil = now;
	s.argue = null;
	say(room, `${s.name} posts ${n} bail and walks out.`);
	return n;
}

// A card from the judge's deck: 0 (a two) to 12 (an ace).
const draw = (room) => room.rand(13);

export function argueStart(room, i, now = Date.now()) {
	const s = room.seats[i];
	if (!s || !B.jailed(s, now)) throw new Error("You're not in jail.");
	if (s.argueAfter && s.argueAfter > now) throw new Error(`The judge will hear you again in ${B.duration(s.argueAfter - now)}.`);
	s.argue = { cards: [draw(room)], right: 0 };
	return s.argue;
}

export function argueCall(room, i, higher, now = Date.now()) {
	const s = room.seats[i];
	const A = s && s.argue;
	if (!A || !B.jailed(s, now)) throw new Error('Start arguing your case first.');
	const last = A.cards[A.cards.length - 1];
	let next = draw(room);
	for (let k = 0; next === last && k < 20; k++) next = draw(room);
	A.cards.push(next);
	if (next > last === !!higher) {
		A.right++;
		if (A.right >= ARGUE_ROUNDS) {
			s.jailUntil = now;
			s.argue = null;
			say(room, `${s.name} argues their case and the judge lets them go.`);
			return { free: true, cards: A.cards };
		}
		return { right: A.right, cards: A.cards };
	}
	s.jailUntil += ARGUE_MISS_MS;
	s.argueAfter = now + ARGUE_WAIT_MS;
	s.argue = null;
	return { missed: true, cards: A.cards };
}

// Seat i tackles seat j for the bounties on them.
export function tackle(room, i, j, now = Date.now()) {
	const s = room.seats[i];
	const o = room.seats[j];
	if (!s || !o || i === j) throw new Error('Tackle whom?');
	const total = Bar.bountyOn(room, j);
	if (!total) throw new Error(`There's no bounty on ${o.name}.`);
	if (B.jailed(s, now) || s.dead) throw new Error("You can't right now.");
	if (B.jailed(o, now) || o.dead) throw new Error(`${o.name} is out of reach.`);
	const a = Life.posOf(room, i);
	const b = Life.posOf(room, j);
	if (a && b && Math.hypot(a.x - b.x, a.z - b.z) > Town.REACH + 0.5) throw new Error(`Get closer to ${o.name} first.`);
	if (o.sleep) Life.wake(room, j, now);
	const got = Bar.claim(room, j);
	B.payOut(room, i, got);
	B.book(room, i, 'other', got);
	const ms = (TACKLE_JAIL[0] + room.rand(TACKLE_JAIL[1] - TACKLE_JAIL[0] + 1)) * 1000;
	o.jailUntil = now + ms;
	say(room, `${s.name} tackles ${o.name} and collects the ${got} bounty. ${o.name} cools off in a cell for ${B.duration(ms)}.`);
	B.noteNews(room, { kind: 'bounty', seat: i, on: j, amount: got });
	return { amount: got, ms };
}

export function courtView(room, viewer, now = Date.now()) {
	const s = room.seats[viewer];
	return {
		bail: bailOf(room, viewer, now),
		argue: s && s.argue ? { cards: s.argue.cards.slice(), right: s.argue.right } : null,
		argueIn: s && s.argueAfter > now ? s.argueAfter - now : 0,
		rounds: ARGUE_ROUNDS,
		perMin: BAIL_PER_MIN,
		bounties: room.seats.map((o, j) => (o ? Bar.bountyOn(room, j) : 0)),
		bountyMin: Bar.bountyMin(),
	};
}
