// The casino's bank games (The family business, 12-23): roulette, blackjack against the dealer and
// the slots. You play the house here, alone if you like. No DOM, no network.
//
// - Roulette: one wheel for everyone, a single zero. Put 5 to 100 a spin on the felt, on as many
//   spots as you like. The wheel runs on a clock and waits for nobody: it goes SPIN_IN_MS after the
//   first bet, whoever made it, or at once when everyone real at the table has said Spin.
//   Every bet costs the same: 1 in 37 goes to the house.
// - Blackjack: up to six against the dealer. Bet 10 to 100 and the cards come; hit, stand or double.
//   The cards wait for the people here to bet, WAIT_MS at most once one has. The dealer stands on 17, and a blackjack pays 3 to 2.
// - Slots: 5 or 20 a pull, about 92% back. Three sevens pay a hundred times the bet.
//
// Washing: bets come out of dirty chips first. What you end up ahead on a spin or a hand is what
// washes, up to the dirty chips you bet: 100 dirty on red that wins is 200 clean, but red and black
// together only ever finish level, and level is as dirty as it went.
//
// Roulette and blackjack are tables like the card room's (room.js GAMES): they keep `seats`, and
// `hand` while a round is on. `G.dealIn(g)` says when the next round starts.
import { newDeck, cardName, handFields, randInt, recordPot } from './poker.js';
import { total } from './blackjack.js';
import * as Town from './town.js';
import * as Life from './life.js';
import * as Items from './items.js';
import * as B from './bank.js';

export const WAIT_MS = 10000; // blackjack: the others have this long once somebody has bet
export const SPIN_IN_MS = 20000; // roulette: the time to bet, from the first chip on the felt
const READY_MS = 700;

const say = (g, text) => {
	g.log.push(text);
	if (g.log.length > 60) g.log.splice(0, g.log.length - 60);
};
const live = (g) => !!g.hand && g.hand.phase !== 'done';
const inIt = (g, i) => live(g) && !!g.seats[i] && !!g.seats[i].inHand;
const seats = (g) => g.seats.map((s, i) => (s ? i : -1)).filter((i) => i >= 0);
const dealt = (g) => seats(g).filter((i) => g.seats[i].inHand);
// The people sitting here; bots and townies never hurry a round along while there are any.
const people = (g) => seats(g).filter((i) => g.seats[i].connected && !Life.isBotSeat(g.seats[i]));
const amountOf = (x) => {
	const n = Math.floor(Number(x));
	if (!Number.isFinite(n) || n < 0) throw new Error('Pick an amount.');
	return n;
};
// What seat i ends up ahead on the round just over: that much of a dirty bet washes.
const ahead = (g, i) => {
	const s = g.seats[i];
	return s && s.inHand && !live(g) ? Math.max(0, Math.min(s.total, (s.paid || 0) - s.total)) : 0;
};

// What both tables do the same way.
const shared = {
	bank: true, // the house pays and collects: money comes into town and leaves it here
	live,
	busy: inIt,
	dealtIn: inIt,
	inPlay: (g, i) => (inIt(g, i) ? g.seats[i].total : 0),
	putIn: (g, i) => (g.hand && g.seats[i] && g.seats[i].inHand ? g.seats[i].total : 0),
	called: ahead,
	joined: (g, i) => Object.assign(g.seats[i], handFields(), { inHand: false, wager: null, ready: false, paid: 0, outcome: null }),
	abort(g) {
		if (!live(g)) return;
		for (const i of dealt(g)) {
			g.seats[i].stack += g.seats[i].total;
			g.seats[i].total = 0;
		}
		Object.assign(g.hand, { phase: 'done', toAct: -1 });
		say(g, 'The game stops. All bets go back.');
	},
	bigBet: () => 100,
	stakes: (g) => `bets ${g.min}–${g.max}`,
};
const newBank = (room, min, max) => ({ seats: Array(room.seats.length).fill(null), log: [], stats: room.stats, min, max, mult: 1, handNo: 0, hand: null });
// Pays seat i for the round: `back` is everything it gets, its own bet included.
function pay(g, i, back) {
	const s = g.seats[i];
	s.stack += back;
	s.paid = back;
	s.outcome = { net: back - s.total, back };
}
const seatView = (g, i, extra) => {
	const s = g.seats[i];
	return s && { name: s.name, stack: s.stack, connected: s.connected, sittingOut: false, inHand: !!s.inHand, folded: false, allIn: false, hole: [], up: [], best: null, bestCards: null, put: s.inHand ? s.total : 0, outcome: s.inHand && !live(g) ? s.outcome : null, bet: 0, ...extra(s) };
};

// ---------- roulette ----------

export const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26]; // the numbers round the wheel
export const colourOf = (n) => (n === 0 ? 'green' : RED.has(n) ? 'red' : 'black');
export const SPIN_MS = 6000; // the ball goes round this long
// Every spot on the felt: what it's called, what it pays to 1, and which numbers win.
export const SPOTS = {
	red: { title: 'Red', pays: 1, wins: (n) => RED.has(n) },
	black: { title: 'Black', pays: 1, wins: (n) => n > 0 && !RED.has(n) },
	odd: { title: 'Odd', pays: 1, wins: (n) => n % 2 === 1 },
	even: { title: 'Even', pays: 1, wins: (n) => n > 0 && n % 2 === 0 },
	low: { title: '1–18', pays: 1, wins: (n) => n >= 1 && n <= 18 },
	high: { title: '19–36', pays: 1, wins: (n) => n >= 19 },
	d1: { title: '1st 12', pays: 2, wins: (n) => n >= 1 && n <= 12 },
	d2: { title: '2nd 12', pays: 2, wins: (n) => n >= 13 && n <= 24 },
	d3: { title: '3rd 12', pays: 2, wins: (n) => n >= 25 },
};
for (let n = 0; n <= 36; n++) SPOTS['n' + n] = { title: String(n), pays: 35, wins: (x) => x === n };
const sum = (w) => Object.values(w || {}).reduce((a, n) => a + n, 0);

export const rouletteGame = {
	...shared,
	name: 'roulette',
	title: 'Roulette',
	max: 8,
	create: (room) => ({ ...newBank(room, 5, 100), rand: (n) => (room.rand || randInt)(n), last: [] }),
	canDeal: (g) => !live(g) && seats(g).some((i) => g.seats[i].connected && sum(g.seats[i].wager) > 0),
	// When the ball goes: SPIN_IN_MS after the first bet, or soon if every person here says Spin.
	dealIn(g, now = Date.now()) {
		const here = people(g);
		const on = here.length ? here : seats(g).filter((i) => g.seats[i].connected && sum(g.seats[i].wager) > 0);
		const ready = on.filter((i) => g.seats[i].ready && sum(g.seats[i].wager) > 0);
		if (!this.canDeal(g)) return -1;
		const left = Math.max(0, (g.betsAt ?? now) + SPIN_IN_MS - now);
		return ready.length === on.length ? Math.min(left, READY_MS) : left;
	},
	action(g, i, msg, now = Date.now()) {
		const s = g.seats[i];
		if (live(g)) throw new Error('No more bets: the ball is rolling.');
		const w = { ...(s.wager || {}) };
		const max = Math.min(g.max, s.stack);
		const first = !seats(g).some((j) => sum(g.seats[j].wager) > 0);
		if (msg.move === 'bet') {
			const spot = String(msg.spot);
			if (!Object.hasOwn(SPOTS, spot)) throw new Error('Bet on what?');
			const n = amountOf(msg.amount);
			if (n < g.min) throw new Error(`Bets start at ${g.min}.`);
			if (sum(w) + n > max) throw new Error(s.stack < g.max ? `You have ${s.stack} here.` : `${g.max} a spin at most.`);
			w[spot] = (w[spot] || 0) + n;
			s.wager = w;
			s.ready = false;
		} else if (msg.move === 'clear') Object.assign(s, { wager: null, ready: false });
		else if (msg.move === 'again') {
			if (!s.lastWager || sum(s.lastWager) > max) throw new Error("You can't cover the same again.");
			Object.assign(s, { wager: { ...s.lastWager }, ready: false });
		} else if (msg.move === 'spin') {
			if (!sum(w)) throw new Error('Put something on the felt first.');
			s.ready = true;
		} else throw new Error('Bet, or spin.');
		if (first && sum(s.wager)) g.betsAt = now; // the first chips down start the clock
	},
	deal(g, now = Date.now()) {
		if (!this.canDeal(g)) throw new Error('Nobody has bet.');
		g.handNo++;
		for (const i of seats(g)) {
			const s = g.seats[i];
			const n = sum(s.wager);
			const on = s.connected && n > 0 && n <= s.stack;
			Object.assign(s, { inHand: on, total: on ? n : 0, bets: on ? s.wager : null, lastWager: on ? s.wager : s.lastWager, wager: null, ready: false, paid: 0, outcome: null });
			if (on) s.stack -= n;
		}
		g.hand = { no: g.handNo, phase: 'spin', toAct: -1, number: g.rand(37), until: now + SPIN_MS };
		say(g, 'No more bets.');
	},
	// The ball stops when its time is up (or when nobody waits for it: timeout).
	tick(g, now) {
		if (!live(g) || now < g.hand.until) return false;
		this.timeout(g);
		return true;
	},
	timeout(g) {
		if (!live(g)) return;
		const n = g.hand.number;
		g.hand.phase = 'done';
		g.last = [n, ...g.last].slice(0, 12);
		say(g, `${n} ${colourOf(n)}.`);
		for (const i of dealt(g)) {
			const s = g.seats[i];
			let back = 0;
			for (const [spot, amt] of Object.entries(s.bets)) if (SPOTS[spot].wins(n)) back += amt * (SPOTS[spot].pays + 1);
			pay(g, i, back);
			if (back > s.total && g.stats) recordPot(g.stats, back, s.name, 'Roulette');
		}
	},
	leave() {}, // what's on the felt rides on
	viewFor(g, viewer) {
		const h = g.hand;
		const me = g.seats[viewer];
		const bets = {};
		for (const i of seats(g)) {
			const s = g.seats[i];
			const w = live(g) || (h && !s.wager) ? s.inHand && s.bets : s.wager;
			if (w) bets[i] = { ...w };
		}
		return {
			you: viewer,
			variant: 'roulette',
			handNo: g.handNo,
			canDeal: this.canDeal(g),
			seats: g.seats.map((_, i) => seatView(g, i, (s) => ({ ready: !!s.ready, bet: sum(live(g) ? s.inHand && s.bets : s.wager) || 0 }))),
			hand: h && { phase: h.phase, board: [], toAct: -1, pot: dealt(g).reduce((t, i) => t + g.seats[i].total, 0), showdown: false, results: null },
			wheel: { number: h ? h.number : null, spinning: live(g), bets, last: g.last.slice(), waiting: live(g) ? [] : people(g).filter((i) => !g.seats[i].ready), ready: live(g) ? [] : people(g).filter((i) => g.seats[i].ready) },
			legal: me && !live(g) ? { roulette: true, min: g.min, max: Math.min(g.max, me.stack), on: sum(me.wager), ready: !!me.ready, again: !!me.lastWager && sum(me.lastWager) <= Math.min(g.max, me.stack) && !sum(me.wager) } : null,
			log: g.log.slice(-40),
		};
	},
};

// ---------- blackjack, against the dealer ----------

const isBlackjack = (cards) => cards.length === 2 && total(cards) === 21;
const playing = (g) => dealt(g).filter((i) => !g.seats[i].stood && !g.seats[i].busted);

export const twentyoneGame = {
	...shared,
	name: 'twentyone',
	title: 'Blackjack',
	max: 6,
	create: (room) => newBank(room, 10, 100),
	canDeal: (g) => !live(g) && seats(g).some((i) => g.seats[i].connected && g.seats[i].wager > 0),
	dealIn(g) {
		const here = people(g).length ? people(g) : seats(g).filter((i) => g.seats[i].connected);
		const bet = here.filter((i) => g.seats[i].wager > 0);
		if (!bet.length) return -1;
		return bet.length === here.length ? READY_MS : WAIT_MS;
	},
	action(g, i, msg) {
		const s = g.seats[i];
		if (msg.move === 'bet') {
			if (live(g)) throw new Error('Wait for the next hand.');
			const n = amountOf(msg.amount);
			if (!n) return void (s.wager = null);
			if (n < g.min || n > g.max) throw new Error(`Bets from ${g.min} to ${g.max} here.`);
			if (n > s.stack) throw new Error(`You have ${s.stack} here.`);
			s.wager = n;
			return;
		}
		const L = this.legal(g, i);
		if (!L || !L.stand) throw new Error("It's not your turn.");
		if (msg.move === 'stand') s.stood = true;
		else if (msg.move === 'hit' && L.hit) this.card(g, i);
		else if (msg.move === 'double' && L.double) {
			s.stack -= s.wagered;
			s.total += s.wagered;
			this.card(g, i);
			s.stood = true;
			say(g, `${s.name} doubles.`);
		} else throw new Error('Hit or stand.');
		this.next(g);
	},
	card(g, i) {
		const h = g.hand;
		const s = g.seats[i];
		s.hole.push(h.deck[h.ptr++]);
		s.up.push(true);
		if (total(s.hole) > 21) s.busted = true;
		else if (total(s.hole) === 21) s.stood = true;
	},
	legal(g, i) {
		const s = g.seats[i];
		if (!s) return null;
		if (!live(g)) return { bank: true, min: g.min, max: Math.min(g.max, s.stack), on: s.wager || 0, last: s.lastWager && s.lastWager <= s.stack ? s.lastWager : 0 };
		if (g.hand.toAct !== i) return null;
		return { bank: true, stand: true, hit: true, double: s.hole.length === 2 && s.stack >= s.wagered ? s.wagered : 0 };
	},
	// opts.deck: a fixed order (tests): two cards to everyone in seat order, one round at a time, the
	// dealer last.
	deal(g, now, opts = {}) {
		if (!this.canDeal(g)) throw new Error('Nobody has bet.');
		g.handNo++;
		for (const i of seats(g)) {
			const s = g.seats[i];
			const n = s.wager || 0;
			const on = s.connected && n > 0 && n <= s.stack;
			Object.assign(s, handFields(), { stood: false, busted: false, inHand: on, wagered: n, total: on ? n : 0, lastWager: on ? n : s.lastWager, wager: null, paid: 0, outcome: null });
			if (on) s.stack -= n;
		}
		const h = (g.hand = { no: g.handNo, phase: 'play', toAct: -1, deck: opts.deck ? opts.deck.slice() : newDeck(), ptr: 0, dealer: [] });
		for (let k = 0; k < 2; k++) {
			for (const i of dealt(g)) {
				g.seats[i].hole.push(h.deck[h.ptr++]);
				g.seats[i].up.push(true);
			}
			h.dealer.push(h.deck[h.ptr++]);
		}
		for (const i of dealt(g)) if (total(g.seats[i].hole) === 21) g.seats[i].stood = true;
		// The dealer looks at the face-down card first: a blackjack ends it here.
		if (isBlackjack(h.dealer)) return this.finish(g);
		this.next(g);
	},
	// Round the table to whoever still plays; then the dealer.
	next(g) {
		const left = playing(g);
		// Someone who isn't there stands on what they have.
		while (left.length && !g.seats[left[0]].connected) g.seats[left.shift()].stood = true;
		if (left.length) return void (g.hand.toAct = left[0]);
		this.finish(g);
	},
	finish(g) {
		const h = g.hand;
		const against = dealt(g).filter((i) => !g.seats[i].busted && !isBlackjack(g.seats[i].hole));
		if (against.length) while (total(h.dealer) < 17) h.dealer.push(h.deck[h.ptr++]);
		h.phase = 'done';
		h.toAct = -1;
		const t = total(h.dealer);
		const bj = isBlackjack(h.dealer);
		say(g, `The dealer shows ${h.dealer.map(cardName).join(' ')}: ${bj ? 'blackjack' : t > 21 ? `${t}, bust` : t}.`);
		for (const i of dealt(g)) {
			const s = g.seats[i];
			const mine = total(s.hole);
			const my = isBlackjack(s.hole);
			let back = 0;
			if (s.busted) back = 0;
			else if (my && !bj) back = Math.floor(s.total * 2.5);
			else if (bj && !my) back = 0;
			else if (t > 21 || mine > t) back = s.total * 2;
			else if (mine === t) back = s.total;
			pay(g, i, back);
			s.best = s.busted ? 'Bust' : my ? 'Blackjack' : String(mine);
			if (back > s.total && g.stats) recordPot(g.stats, back, s.name, 'Blackjack');
		}
	},
	timeout(g) {
		if (!live(g)) return;
		const s = g.seats[g.hand.toAct];
		if (s) s.stood = true;
		this.next(g);
	},
	leave(g, i) {
		if (live(g) && g.hand.toAct === i) this.next(g);
	},
	fold(g, i) {
		// Walking off: you stand on what you have.
		if (!inIt(g, i) || g.seats[i].stood || g.seats[i].busted) return;
		g.seats[i].stood = true;
		this.next(g);
	},
	viewFor(g, viewer) {
		const h = g.hand;
		const on = live(g);
		return {
			you: viewer,
			variant: 'twentyone',
			handNo: g.handNo,
			canDeal: this.canDeal(g),
			seats: g.seats.map((_, i) =>
				seatView(g, i, (s) => ({ bet: s.wager || (s.inHand && on ? s.total : 0), wager: s.wager || 0, hole: s.inHand ? s.hole.slice() : [], up: s.inHand ? s.up.slice() : [], total: s.inHand ? total(s.hole) : null, stood: !!s.stood, busted: !!(s.inHand && s.busted), best: s.inHand && !on ? s.best : null })),
			),
			// The dealer's cards lie in the middle, the second face down until the end.
			hand: h && { phase: h.phase, toAct: h.toAct, board: h.dealer.map((c, k) => (on && k === 1 ? null : c)), dealer: on ? total(h.dealer.slice(0, 1)) : total(h.dealer), middle: 0, pot: dealt(g).reduce((t, i) => t + g.seats[i].total, 0), showdown: !on, results: null },
			legal: this.legal(g, viewer),
			log: g.log.slice(-40),
		};
	},
};

// ---------- the slots ----------

export const SLOT_BETS = [5, 20];
// Each reel: how many of its 20 stops show each symbol; three alike pay this many times the bet
// (your bet included). Two cherries give the bet back.
export const REEL = { cherry: 7, lemon: 6, bell: 4, bar: 2, seven: 1 };
export const SLOT_PAYS = { cherry: 5, lemon: 9, bell: 17, bar: 75, seven: 100 };
const STOPS = Object.entries(REEL).flatMap(([k, n]) => Array(n).fill(k));
export function slotPays(reels) {
	if (reels.every((r) => r === reels[0])) return SLOT_PAYS[reels[0]];
	return reels.filter((r) => r === 'cherry').length === 2 ? 1 : 0;
}
// What comes back of every chip put in, over every way the reels can stop.
export function slotReturn() {
	let back = 0;
	for (const a of STOPS) for (const b of STOPS) for (const c of STOPS) back += slotPays([a, b, c]);
	return back / STOPS.length ** 3;
}

// One pull by seat i at machine m. Over at once: { reels, pays, net }.
export function pull(room, i, { m = 0, bet = SLOT_BETS[0] }, now = Date.now()) {
	const s = room.seats[i];
	const n = Number(bet);
	if (!SLOT_BETS.includes(n)) throw new Error(`Pulls are ${SLOT_BETS.join(' or ')}.`);
	if (s.dead || B.jailed(s, now)) throw new Error("You can't right now.");
	Life.needAt(room, i, 'casino', 'The slots');
	if (!room.town.allHours && (room.closing || !Town.isOpen('casino', Life.hoursNow(room, now)))) throw new Error('The casino is closed. It opens at 20:00.');
	const M = Town.SLOTS[Number(m)];
	if (!M) throw new Error('Which machine?');
	const p = Life.posOf(room, i);
	if (p && Math.hypot(p.x - M.x, p.z - M.z) > Town.REACH + 1) throw new Error('Walk up to the machine.');
	if (s.stack < n) throw new Error(`A pull is ${n}: you have ${s.stack}.`);
	const reels = [0, 1, 2].map(() => STOPS[room.rand(STOPS.length)]);
	const pays = slotPays(reels);
	const net = n * pays - n;
	const d = Math.min(B.dirty(s), n); // dirty chips go in first
	const washed = net > 0 ? Math.min(d, net) : 0;
	const lost = net < 0 ? Math.min(d, -net) : 0;
	s.dirty = (s.dirty || 0) - washed - lost;
	B.moveFor(room, i, net);
	B.book(room, i, 'gamble', net);
	if (room.flow) room.flow.house = (room.flow.house || 0) - net;
	if (net > 0) {
		B.garnish(room, i, net);
		if (n * pays >= 100) Items.noteWin(room, i, net, 'at the slots', now);
	}
	if (washed) {
		s.washed = (s.washed || 0) + washed;
		B.noteNews(room, { kind: 'washed', seat: i, amount: washed, table: null, only: [i] });
	}
	const r = { no: ((s.slot && s.slot.no) || 0) + 1, m: Number(m), bet: n, reels, pays, net, washed };
	s.slot = r;
	return r;
}
