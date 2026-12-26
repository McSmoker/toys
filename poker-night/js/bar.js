// The Hustle cards, and bounties. No DOM, no network.
//
// The cards are shelved (The family business, 12-23), like Hold'em: nobody sells or gives one any
// more, but the rules stay for tests and later. Every card table still knows them.
// - Peek: during a hand you're still in, see one face-down card of another player
//   who's still in, picked at random. They're told someone peeked, not who. Once a hand.
// - Mulligan: at a card table, on your turn, once a hand, swap one of your face-down
//   cards for a new one. At Street Dice, a shooter who rolls craps on the come-out may roll again
//   (dice.js asks; see `mulligan` there). Everyone at the table sees "Mulligan!".
// - Ace up the Sleeve: at a card table, once a hand, on your turn, swap a face-down card for an ace
//   that's still in the deck. If the dealer notices (1 in 5), you're folded (your chips stay in the
//   pot), stood up and sent to jail.
// - Loaded Dice: as the shooter, before the come-out, your roll is a sure 7 or 11. If a fader
//   spots it, you pay every fader double their bet, lose the dice and go to jail.
//
// Bounties are live: put cash on another player's head (walk up to them, or the phone's Court app).
// Whoever tackles them collects it (court.js); at the end of the night an uncollected bounty goes
// back to whoever put it up. Bots don't put up bounties.
import { draw, say, rankOf } from './poker.js';
import { loadedRoll } from './dice.js';
import { CHEAT_CATCH } from './odds.js';
import * as B from './bank.js';

export const CARDS = {
	peek: { title: 'Peek', blurb: "See one face-down card of a player still in the hand. They hear someone peeked, not who. Once a hand." },
	mull: { title: 'Mulligan', blurb: 'On your turn, swap one of your face-down cards for a new one. At Street Dice: roll again after craps on the come-out.' },
	sleeve: { title: 'Ace up the Sleeve', blurb: 'On your turn, swap a face-down card for an ace from the deck. Caught: folded, stood up and jailed.' },
	loaded: { title: 'Loaded Dice', blurb: 'Shooting at Street Dice: your come-out is a sure 7 or 11. Caught: you pay every fader double and go to jail.' },
};
const caught = (rand) => rand(1000) < CHEAT_CATCH * 1000;
export const BOUNTY_MIN = 100;

export const cardsOf = (s) => {
	s.cards = s.cards || {};
	for (const k of Object.keys(CARDS)) s.cards[k] = s.cards[k] || 0;
	return s.cards;
};
export const bountyMin = () => BOUNTY_MIN;

// The card tables: Stud, Five Card Draw and Blackjack all deal from a deck with face-down cards.
const CARD_GAMES = ['stud', 'draw', 'bj', 'poker', 'holdem'];
const cardTable = (t) => CARD_GAMES.includes(t.game);
const still = (s) => !!s && s.inHand && !s.folded;
const ACE = 12;
// Aces still in the undealt part of the deck, by position.
const acesLeft = (h) => h.deck.map((c, p) => (p >= h.ptr && rankOf(c) === ACE ? p : -1)).filter((p) => p >= 0);

// What seat i could play at table t right now (card tables; dice cards are moves in dice.js).
export function hustleFor(t, i) {
	const s = t && t.g.seats[i];
	if (!s || !cardTable(t)) return null;
	const h = t.g.hand;
	const cards = cardsOf(s);
	if (!h || h.phase === 'done' || !still(s)) return null;
	const out = {};
	if (cards.peek && !(h.peeks && h.peeks[i])) {
		const who = t.g.seats.map((o, j) => (j !== i && still(o) && o.up.some((u) => !u) ? j : -1)).filter((j) => j >= 0);
		if (who.length) out.peek = who;
	}
	if (cards.mull && h.toAct === i && !(h.mulls && h.mulls.includes(i))) {
		const down = s.up.map((u, k) => (u ? -1 : k)).filter((k) => k >= 0);
		if (down.length) out.mull = down;
	}
	if (cards.sleeve && h.toAct === i && !(h.sleeves && h.sleeves.includes(i)) && acesLeft(h).length) {
		const down = s.up.map((u, k) => (u || rankOf(s.hole[k]) === ACE ? -1 : k)).filter((k) => k >= 0);
		if (down.length) out.sleeve = down;
	}
	return Object.keys(out).length ? out : null;
}

export function peek(t, i, target, rand) {
	const H = hustleFor(t, i);
	if (!H || !H.peek || !H.peek.includes(target)) throw new Error("You can't peek at them now.");
	const h = t.g.hand;
	const o = t.g.seats[target];
	const down = o.up.map((u, k) => (u ? -1 : k)).filter((k) => k >= 0);
	const k = down[rand(down.length)];
	h.peeks = h.peeks || {};
	h.peeks[i] = { seat: target, k };
	h.peeked = [...(h.peeked || []), target];
	t.g.seats[i].cards.peek--;
	say(t.g, `Someone peeked at ${o.name}'s cards.`);
}

export function mulligan(t, i, k) {
	const H = hustleFor(t, i);
	if (!H || !H.mull || !H.mull.includes(k)) throw new Error("You can't play a Mulligan now.");
	const g = t.g;
	const s = g.seats[i];
	s.hole[k] = draw(g);
	g.hand.mulls = [...(g.hand.mulls || []), i];
	s.cards.mull--;
	say(g, `Mulligan! ${s.name} swaps a face-down card.`);
}

// ---------- cheating ----------

// `jail(i, why)` sends seat i to jail and stands them up when the hand is over (room.js).
export function sleeve(t, i, k, rand, jail) {
	const H = hustleFor(t, i);
	if (!H || !H.sleeve || !H.sleeve.includes(k)) throw new Error("You can't use your sleeve now.");
	const g = t.g;
	const h = g.hand;
	const s = g.seats[i];
	s.cards.sleeve--;
	h.sleeves = [...(h.sleeves || []), i];
	const got = caught(rand);
	if (got) {
		say(g, `The dealer grabs ${s.name}'s wrist: an ace up the sleeve! Caught cheating.`);
		t.G.action(g, i, { move: 'fold' });
		jail(i, 'sleeve');
		return { caught: true };
	}
	const aces = acesLeft(h);
	const p = aces[rand(aces.length)];
	[h.deck[p], s.hole[k]] = [s.hole[k], h.deck[p]];
	return { caught: false };
}

export function loaded(t, i, rand, jail) {
	if (t.game !== 'dice') throw new Error('Loaded Dice are for Street Dice.');
	const g = t.g;
	const s = g.seats[i];
	const L = t.G.viewFor(g, i).legal;
	if (!L || !L.loaded) throw new Error("You can't swap the dice now.");
	s.cards.loaded--;
	const got = caught(rand);
	loadedRoll(g, got);
	if (got) jail(i, 'loaded');
	return { caught: got };
}

// ---------- bounties ----------

const bountiesOf = (room) => room.bounties || (room.bounties = []);
export const bountyOn = (room, j) => bountiesOf(room).filter((b) => b.on === j).reduce((a, b) => a + b.amount, 0);

export function placeBounty(room, i, on, amount, cash) {
	const s = room.seats[i];
	const o = room.seats[on];
	if (!o || on === i || o.townie) throw new Error('Pick another player.');
	const n = Math.floor(Number(amount));
	const min = bountyMin();
	if (!Number.isFinite(n) || n < min) throw new Error(`A bounty is at least ${min}.`);
	if (n > cash) throw new Error(`You have ${cash} in cash for a bounty.`);
	B.moveFor(room, i, -n);
	bountiesOf(room).push({ on, from: i, amount: n });
	say(room, `${s.name} puts a ${n} bounty on ${o.name}'s head.`);
}

// A tackle collects every bounty on seat j (court.js): they come off the list, the total is returned.
export function claim(room, j) {
	const total = bountyOn(room, j);
	room.bounties = bountiesOf(room).filter((b) => b.on !== j);
	return total;
}

// The night is over: every bounty nobody collected goes back to whoever put it up.
export function returnBounties(room) {
	for (const b of bountiesOf(room)) if (room.seats[b.from]) B.moveFor(room, b.from, b.amount);
	room.bounties = [];
}
