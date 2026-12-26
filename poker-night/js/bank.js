// Back to the Table, the vault and crime: what a player can do with money outside the games.
// No DOM, no network.
//
// - Loans: lenders post them on the board (an amount, interest 0–50%, +0–5% a day, a garnish of
//   0–50% of wins); a borrower takes one at a time and pays part or all of it back any
//   time. The bank itself doesn't lend.
// - The vault: deposit clean cash at the bank's counter by day; take it out there or at any ATM. Banked
//   money can't be bet, robbed or shot; it counts in the standings.
// - Crime (CRIMES): the only work in town (Dirty Start, 12-22). It comes from people (jobs.js: a
//   break-in, paid by the guard) or goes to a goon (gang.js: a roll at the odds). It pays
//   dirty chips. Crimes that work earn XP, and XP climbs the LEVELS: Crook, Goon, Henchman, Don.
//   Caught: the take is gone and you go to jail. There are no fines, and nothing follows you
//   around afterwards.
//
// Money comes in three kinds. Banked money sits in the vault. In your stack, dirty chips came from
// crime, and cash is the rest. Bets come out of dirty chips first. A hand or a spin washes only as
// much of your dirty bet as somebody matched: at the casino, what you end up ahead (bankgames.js). Dirty
// chips buy nothing, from anyone: they can only be bet. Clean money comes only off the tables. Dirty chips count for nothing in the standings
// until they're washed. A loan's cash is plain cash; what you owe on it and on any debt counts
// against your score, and takes its cut of every win. Bail, raids and what a shot takes vanish.
//
// Wins and losses are counted per hand (or dice round): `markRound` notes every stack when a
// hand starts and `settleRound` compares when it's over. Getting your own bet back is not a win.
import { inPlay, putIn, calledIn, busy as seatBusy, inLiveHand, table, tableOf } from './room.js';
import { randInt } from './poker.js';
import * as Town from './town.js';
import * as Life from './life.js';
import * as Items from './items.js';
import * as Odds from './odds.js';
import * as Gang from './gang.js';

export const SETTINGS = {
	garnish: 0.05, // a debt without its own garnish takes 5% of what you win (the host can change it)
	garnishCap: 0.5, // those debts together take at most half
	jailMinMs: 60000, // a cheat caught at a card table: 1 to 5 minutes
	jailMaxMs: 300000,
	botCrime: 'victimless', // how far bots go: 'off' (their jobs only), 'victimless' (goons after bots) or 'everyone'
};

// The ladder: XP you need for each level. You keep the crimes below.
export const LEVELS = [
	['Crook', 0],
	['Goon', 15],
	['Henchman', 45],
	['Don', 90],
];

// Every crime, in chips; jail in seconds. Nothing here grows with the stakes. Tuned with
// test/sim.js.
// hit / hitXp: a job by hand (jobs.js) pays this much dirty for every bag, and this much XP.
// odds / take / xp: the same crime done by a goon: a roll, for about what three or four hits pay.
//   Odds are at the crime's own level: every level you climb past it adds climb (CLIMB unless the
//   crime says), up to max if it has one. A pickpocket goes 60% → 70% → 75% as a Don.
// share: the part of the victim's cash in hand you go for (min: at least this).
export const CRIMES = {
	shoplift: { title: 'Lift from the shelves', level: 0, hit: 25, hitXp: 2, odds: 0.75, take: [60, 100], jail: [30, 90], xp: 4 },
	barburg: { title: 'The stock room', level: 0, hit: 45, hitXp: 3, odds: 0.6, take: [110, 180], jail: [60, 120], xp: 8 },
	cage: { title: 'Skim the cage', level: 1, hit: 50, hitXp: 4, odds: 0.55, take: [130, 200], jail: [60, 150], xp: 10 },
	bankburg: { title: 'The back door', level: 1, hit: 60, hitXp: 4, odds: 0.5, take: [150, 240], jail: [90, 180], xp: 12 },
	evidence: { title: 'The evidence room', level: 2, hit: 70, hitXp: 5, odds: 0.45, take: [180, 280], jail: [120, 210], xp: 15 },
	crack: { title: 'Crack a lockbox', level: 1, hitXp: 4, odds: 0.6, jail: [60, 100], xp: 8, target: 'lockbox' },
	pick: { title: 'Pickpocket', by: 'goon', level: 1, odds: 0.6, climb: 0.1, max: 0.75, share: 0.1, min: 50, jail: [30, 60], xp: 6, target: 'player' },
	robpot: { title: 'Rob the pot', by: 'goon', level: 2, odds: 0.3, jail: [60, 100], xp: 15, target: 'table' },
	rob: { title: 'Rob', by: 'goon', level: 2, odds: 0.25, share: 0.5, min: 0, jail: [80, 100], xp: 15, target: 'player' },
};
export const CLIMB = 0.05;
// The odds of crime C for someone at `level`.
export const oddsAt = (C, level) => Math.min(C.max ?? 1, C.odds + (C.climb ?? CLIMB) * Math.max(0, level - C.level));
// The gun: sold under the bar's counter to a Don, for clean money. One shot ends the game, and
// whoever fired it wins.
export const GUN = { level: 3, price: 2000 };

export function initBank(room, opts = {}) {
	const o = opts.bank || {};
	const crimes = Object.fromEntries(Object.entries(CRIMES).map(([k, c]) => [k, { ...c, ...((o.crimes || {})[k] || {}) }]));
	room.bank = { settings: { ...SETTINGS, ...o, crimes }, board: [], nextId: 1, crimes: [], potJobs: [] };
	room.rand = opts.rand ?? randInt;
}

function say(room, text) {
	room.log.push(text);
	if (room.log.length > 60) room.log.splice(0, room.log.length - 60);
}

const debtsOf = (s) => s.debts || (s.debts = []);
// What a seat has put into the hand going on so far (its stack is lower than when it started).
const spent = (s) => (s.mark != null ? Math.max(0, s.mark - s.stack) : 0);
// Dirty chips left right now: bets are spent from them first.
export const dirty = (s) => (s ? Math.max(0, (s.dirty || 0) - spent(s)) : 0);
// Clean cash in hand: what you can spend, lend, bank or flip for. (A loan is plain cash: what
// you owe is counted against your score instead.)
export const cash = (s) => (s ? s.stack + (s.pocket || 0) - dirty(s) : 0);
export const banked = (s) => (s ? s.banked || 0 : 0);
// Clean cash out of reach that still counts: the motel lockbox (items.js), the bank of the street
// table they run (s.house, house.js), and the loans they've posted on the board (s.posted).
export const kept = (s) => (s ? (s.stash || 0) + (s.house || 0) + (s.posted || 0) : 0);
// What a robber can reach: everything in hand, the chips at a table and the pocket.
const inHand = (s) => (s ? s.stack + (s.pocket || 0) : 0);
export const inHandOf = inHand;
// What's owed to the 'bank' leaves the game.
const AWAY = new Set(['bank']);
const seatByName = (room, name) => (AWAY.has(name) ? -1 : room.seats.findIndex((s) => s && s.name === name));
const lenderName = (to) => (to === 'bank' ? 'the bank' : to);
export const busy = (room, i) => seatBusy(room, i);
export const jailed = (s, now) => !!s && (s.jailUntil || 0) > now;

// Moves chips in or out of a stack outside the game, so they don't count as a win or a loss.
// Seated at a tier (s.pocket set), money comes and goes through the pocket first.
function move(room, i, n) {
	const s = room.seats[i];
	if (s.pocket != null) {
		if (n >= 0) {
			s.pocket += n;
			return;
		}
		const k = Math.min(s.pocket, -n);
		s.pocket -= k;
		n += k;
	}
	s.stack += n;
	if (s.mark != null) s.mark += n;
}
export const moveFor = (room, i, n) => move(room, i, n);
// The buy-in (room.js): n chips off the table into the pocket, and back. Neither is a win or a loss.
export function toPocket(s, n) {
	s.pocket = (s.pocket || 0) + n;
	s.stack -= n;
	if (s.mark != null) s.mark -= n;
}
// n from the pocket onto the table (all of it, and the pocket closes, when n is left out).
export function fromPocket(s, n) {
	const all = n == null;
	const k = all ? s.pocket || 0 : Math.min(n, s.pocket || 0);
	s.stack += k;
	if (s.mark != null) s.mark += k;
	if (all) delete s.pocket;
	else s.pocket -= k;
}

// Clean cash in or out of seat i's hands from elsewhere (a lockbox, loot tackled back, a bounty).
export const payOut = (room, i, n) => move(room, i, n);

// ---------- the hour's books ----------
// What each seat made and lost this town hour, by kind: crime (what jobs and goons
// brought in, dirty), gambling (what a hand or a coin flip won or lost) and debt (a loan in, paying back, lending
// out). On the hour room.js closes the books: everyone gets everyone's line (room.report).
export function book(room, i, kind, n) {
	const s = room.seats[i];
	if (!s || !n) return;
	const b = s.books || (s.books = { crime: 0, gamble: 0, debt: 0 });
	b[kind] += n;
}
// Cash, the bank and what's in a pot still being played for (it isn't lost or won yet).
const worth = (room, i) => room.seats[i].stack + (room.seats[i].pocket || 0) + banked(room.seats[i]) + kept(room.seats[i]) + (inLiveHand(room, i) ? putIn(room, i) : 0);
// The hour's line for seat i so far: the three kinds, the rest (food, rent, items, tips, loot) and
// the change in cash and bank together.
export function booksOf(room, i) {
	const s = room.seats[i];
	const b = s.books || { crime: 0, gamble: 0, debt: 0 };
	const net = worth(room, i) - (s.booksFrom ?? worth(room, i));
	return { crime: b.crime, gamble: b.gamble, debt: b.debt, other: net - b.crime - b.gamble - b.debt, net, cash: s.stack + (s.pocket || 0), bank: banked(s) };
}
export function closeBooks(room, h) {
	const rows = [];
	room.seats.forEach((s, i) => {
		if (!s || s.townie) return; // townies (room.js) keep no books
		rows.push({ seat: i, name: s.name, ...booksOf(room, i) });
		s.books = null;
		s.booksFrom = worth(room, i);
	});
	room.report = { id: (room.report ? room.report.id : 0) + 1, h, rows };
}

// Seat i pays n of its clean cash to seat `to`, or out of the game (to < 0): food, rent, items, bail.
// room.flow, if set (the simulator), counts money in and out of the town.
export function spendCash(room, i, n, to = -1) {
	move(room, i, -n);
	if (to >= 0 && room.seats[to]) move(room, to, n);
	else if (room.flow) room.flow.spent += n;
}

// Seat i loses n of its dirty chips (a bet lost at a street table, house.js).
export function payDirty(room, i, n) {
	const s = room.seats[i];
	s.dirty = (s.dirty || 0) - n;
	move(room, i, -n);
	if (room.flow) room.flow.spent += n;
}

// Takes everything a seat has in 'hand' (all its chips) or in the 'bank' out of the game: it
// vanishes.
export function seize(room, i, what) {
	const s = room.seats[i];
	let n;
	if (what === 'bank') {
		n = banked(s);
		s.banked = 0;
	} else {
		n = inHand(s);
		move(room, i, -n);
		s.dirty = 0;
	}
	if (room.flow) room.flow.spent += n;
	return n;
}

// Chips everyone has: stacks, the bank and what's in play.
export function circulation(room) {
	return room.seats.reduce((t, s, i) => t + (s ? s.stack + (s.pocket || 0) + banked(s) + inPlay(room, i) : 0), 0);
}

// What a seat owes (its loan and its debts), and what others owe it.
export function owes(room, i) {
	const s = room.seats[i];
	if (!s) return 0;
	return (s.loan ? s.loan.owed : 0) + debtsOf(s).reduce((t, d) => t + d.amount, 0);
}
export function owedTo(room, i) {
	const me = room.seats[i];
	if (!me) return 0;
	let t = 0;
	for (const s of room.seats) {
		if (!s || s === me) continue;
		if (s.loan && s.loan.from === me.name) t += s.loan.owed;
		for (const d of debtsOf(s)) if (d.to === me.name) t += d.amount;
	}
	return t;
}

export function broke(room, i, now = Date.now()) {
	const s = room.seats[i];
	return !!s && inHand(s) === 0 && !banked(s) && !s.dead && !busy(room, i) && !jailed(s, now);
}

// ---------- the loan board ----------
// Lenders post loans: an amount and three terms (LOAN). The money leaves their cash for the board
// until someone takes it or they pull it. A borrower takes one loan at a time: they owe the amount
// plus the interest at once, the debt grows by the daily rate each town day, and the garnish takes
// that share of every win until it's paid. Pay part or all of it back any time.

export const LOAN = { rate: 0.5, daily: 0.05, garnish: 0.5, min: 10 };

const wholeChips = (x, max) => {
	const n = Math.floor(Number(x));
	if (!Number.isFinite(n) || n < 1) throw new Error('Pick an amount.');
	if (n > max) throw new Error(`You can get at most ${max}.`);
	return n;
};
const term = (x, max, what) => {
	const n = Math.round(Number(x) * 1000) / 1000;
	if (!Number.isFinite(n) || n < 0 || n > max) throw new Error(`${what}: from 0 to ${Math.round(max * 100)}%.`);
	return n;
};
const dayNow = (room, now) => Town.dayOf(Life.hoursNow(room, now));

export function postLoan(room, i, { amount, rate = 0, daily = 0, garnish = 0, to = null }, now = Date.now()) {
	const s = room.seats[i];
	if (!s || s.dead) throw new Error('No such seat.');
	if (to != null && (to === i || !room.seats[to] || room.seats[to].townie)) throw new Error('Lend to whom?');
	if (jailed(s, now)) throw new Error("You're in jail.");
	if (busy(room, i)) throw new Error('Wait until this hand is over.');
	if (cash(s) < LOAN.min) throw new Error(dirty(s) ? 'Only clean cash can be lent.' : 'You have no cash to lend.');
	const n = wholeChips(amount, cash(s));
	if (n < LOAN.min) throw new Error(`Lend at least ${LOAN.min}.`);
	const post = { id: room.bank.nextId++, from: i, amount: n, rate: term(rate, LOAN.rate, 'Interest'), daily: term(daily, LOAN.daily, 'Per day'), garnish: term(garnish, LOAN.garnish, 'Garnish'), to: to == null ? null : Number(to) };
	move(room, i, -n);
	s.posted = (s.posted || 0) + n;
	s.lentOnce = true;
	room.bank.board.push(post);
	if (post.to != null) noteNews(room, { kind: 'offered', seat: i, on: post.to, amount: n, only: [post.to] });
	say(room, `${s.name} ${post.to != null ? `offers ${room.seats[post.to].name}` : 'posts'} a loan of ${n}: ${pct(post.rate)} interest, +${pct(post.daily)} a day, ${pct(post.garnish)} of wins.`);
	return post.id;
}
const pct = (x) => `${Math.round(x * 100)}%`;

// A tip: clean cash, hand to hand.
export function give(room, i, j, amount, now = Date.now()) {
	const s = room.seats[i];
	const o = room.seats[j];
	if (!s || !o || i === j || o.dead || o.townie) throw new Error('Give it to whom?');
	if (jailed(s, now)) throw new Error("You're in jail.");
	if (busy(room, i)) throw new Error('Wait until this hand is over.');
	const n = wholeChips(amount, cash(s));
	if (n < 1) throw new Error(dirty(s) ? 'Only clean cash can be given.' : 'You have no cash to give.');
	move(room, i, -n);
	payOut(room, j, n);
	noteNews(room, { kind: 'tipped', seat: i, on: j, amount: n, only: [j] });
	say(room, `${s.name} slips ${o.name} ${n}.`);
}

export function pullLoan(room, i, id) {
	const p = room.bank.board.find((x) => x.id === Number(id) && x.from === i);
	if (!p) throw new Error('That loan is gone.');
	room.bank.board = room.bank.board.filter((x) => x !== p);
	const s = room.seats[i];
	s.posted -= p.amount;
	move(room, i, p.amount);
}

// What a borrower owes the moment it takes post p.
export const owedFor = (p) => Math.ceil((p.amount * (1000 + Math.round(p.rate * 1000))) / 1000);

export function takeLoan(room, i, id, now = Date.now()) {
	const s = room.seats[i];
	if (!s || s.dead) throw new Error('No such seat.');
	if (jailed(s, now)) throw new Error("You're in jail.");
	if (busy(room, i)) throw new Error('Wait until this hand is over.');
	if (s.loan) throw new Error('One loan at a time: pay this one off first.');
	const p = room.bank.board.find((x) => x.id === Number(id));
	if (!p) throw new Error('That loan is gone.');
	if (p.from === i) throw new Error('That one is yours: pull it instead.');
	if (p.to != null && p.to !== i) throw new Error('That loan is for someone else.');
	const lender = room.seats[p.from];
	room.bank.board = room.bank.board.filter((x) => x !== p);
	if (lender) lender.posted -= p.amount;
	s.loan = { from: lender ? lender.name : 'bank', amount: p.amount, owed: owedFor(p), rate: p.rate, daily: p.daily, garnish: p.garnish, day: dayNow(room, now) };
	move(room, i, p.amount);
	book(room, i, 'debt', p.amount);
	if (lender) book(room, p.from, 'debt', -p.amount); // lent out
	say(room, `${s.name} takes ${lender ? lender.name + "'s" : 'a'} loan of ${p.amount} and owes ${s.loan.owed}.`);
	if (lender) noteNews(room, { kind: 'taken', seat: i, amount: p.amount, owed: s.loan.owed, only: [p.from] });
	return s.loan;
}

// Someone left the room: their posts come off the board.
export function forgetSeat(room, i) {
	room.bank.board = room.bank.board.filter((p) => p.from !== i);
}

// Interest by the day: every loan and every debt with a daily rate grows once per town day.
export function grow(room, now = Date.now()) {
	const day = dayNow(room, now);
	for (const s of room.seats) {
		if (!s) continue;
		for (const d of [s.loan, ...(s.debts || [])]) {
			if (!d || !d.daily || d.day == null) continue;
			while (d.day < day) {
				d.day++;
				const before = d.owed ?? d.amount;
				const after = Math.ceil((before * (1000 + Math.round(d.daily * 1000))) / 1000);
				if (d.owed != null) d.owed = after;
				else d.amount = after;
			}
		}
	}
}

// ---------- paying back ----------

// Pays `to` (a name, or 'bank') from seat i's cash. The bank's share just leaves the game.
function payTo(room, i, to, n) {
	if (n <= 0) return;
	move(room, i, -n);
	book(room, i, 'debt', -n);
	const j = seatByName(room, to);
	if (j >= 0) move(room, j, n);
	book(room, j, 'debt', n);
}

// A loan or debt paid in full: news for the lender only (a person, not the bank or the court).
function notePaidOff(room, i, to, what) {
	const j = seatByName(room, to);
	if (j >= 0) noteNews(room, { kind: 'paid', seat: i, what, only: [j] });
}

// Pay `amount` (or 'all') toward the loan from clean cash.
export function payBack(room, i, amount = 'all') {
	const s = room.seats[i];
	if (!s || !s.loan) throw new Error('You have no loan.');
	if (busy(room, i)) throw new Error('Wait until this hand is over.');
	const L = s.loan;
	if (cash(s) <= 0) throw new Error('You have no clean cash to pay with.');
	const n = amount === 'all' ? Math.min(cash(s), L.owed) : wholeChips(amount, Math.min(cash(s), L.owed));
	payTo(room, i, L.from, n);
	L.owed -= n;
	if (L.owed === 0) {
		s.loan = null;
		say(room, `${s.name} pays off ${lenderName(L.from)}.`);
		notePaidOff(room, i, L.from, 'loan');
	} else say(room, `${s.name} pays ${n} toward the loan from ${lenderName(L.from)}; ${L.owed} still owed.`);
}
export const payEarly = (room, i) => payBack(room, i, 'all');

// ---------- the vault ----------

// Clean cash only, on the floor (room.js checks), never in the middle of a hand.
// `forced`: the night ends with a shot and the dead player's cash goes in, whatever it is.
export function deposit(room, i, amount, forced = false) {
	const s = room.seats[i];
	if (!s) throw new Error('No such seat.');
	if (forced) {
		const n = cash(s);
		move(room, i, -n);
		s.banked = banked(s) + n;
		return;
	}
	if (busy(room, i)) throw new Error('Wait until this hand is over.');
	const have = cash(s);
	if (have < 1) throw new Error(dirty(s) ? 'The bank only takes clean cash. Wash the dirty chips at a table first.' : 'You have no cash to bank.');
	const n = amount === 'all' ? have : wholeChips(amount, have);
	move(room, i, -n);
	s.banked = banked(s) + n;
	say(room, `${s.name} banks ${n}.`);
}

export function withdraw(room, i, amount) {
	const s = room.seats[i];
	if (!s) throw new Error('No such seat.');
	if (s.dead) throw new Error("You're dead.");
	if (busy(room, i)) throw new Error('Wait until this hand is over.');
	if (!banked(s)) throw new Error('You have nothing in the bank.');
	const n = amount === 'all' ? banked(s) : wholeChips(amount, banked(s));
	s.banked -= n;
	move(room, i, n);
	say(room, `${s.name} takes ${n} out of the bank.`);
}

// ---------- crime ----------

const roll = (room, lo, hi, step = 1) => lo + room.rand(Math.floor((hi - lo) / step) + 1) * step;

// A cheat's jail sentence at a card table, in ms, between the settings' min and max.
export function sentence(room) {
	const st = room.bank.settings;
	return roll(room, st.jailMinMs / 1000, st.jailMaxMs / 1000) * 1000;
}

export const xpOf = (s) => (s && s.xp) || 0;
// The level index for an XP count: 0 Crook … 3 Don.
export const levelOf = (xp) => LEVELS.reduce((l, [, need], k) => (xp >= need ? k : l), 0);
export const crimeSpec = (room, kind) => room.bank.settings.crimes[kind];
// Crime doesn't grow with the stakes: takes, fines and the gun's price stay the same all night
// (a pickpocket, a robber and a pot robber still go after what their victim has).
export const gunPrice = () => GUN.price;

// Why seat i can't do crime right now, or ''.
export function crimeBlock(room, i, now = Date.now()) {
	const s = room.seats[i];
	if (!s) return 'No such seat.';
	if (room.ended) return 'The night is over.';
	if (s.dead) return "You're dead.";
	if (jailed(s, now)) return "You're in jail.";
	if (busy(room, i)) return 'Wait until this hand is over.';
	if (Life.worn(s, Life.hoursNow(room, now))) return "You're worn out. Coffee, a drink or some sleep first.";
	return '';
}
function needCrime(room, i, now) {
	const why = crimeBlock(room, i, now);
	if (why) throw new Error(why);
	return room.seats[i];
}

// What a thief can take from seat j: what's in hand, but never someone's last chip while they're
// in a hand (the chips in the pot are out of reach anyway).
// Townies (room.js) are marks too, but what's stolen off them is new money in town: a little a night.
export const TOWNIE_THEFT = 150;
const townieLeft = (room) => Math.max(0, TOWNIE_THEFT - (room.townieTaken || 0));
const reach = (room, j) => {
	const n = Math.max(0, inHand(room.seats[j]) - (busy(room, j) ? 1 : 0));
	return room.seats[j] && room.seats[j].townie ? Math.min(n, townieLeft(room)) : n;
};
export const reachOf = reach;
// Who seat i could pick or rob: anyone else with something within reach, at a table or not,
// but not in jail, and not the one you went after last time (never the same mark twice in a row).
export function pickable(room, i, now = Date.now()) {
	const last = room.seats[i] && room.seats[i].lastMark;
	return room.seats.map((o, j) => (o && j !== i && j !== last && !o.dead && !jailed(o, now) && !(o.sleep && o.sleep.where !== 'bench') && reach(room, j) > 0 ? j : -1)).filter((j) => j >= 0);
}
// Tables with a hand going, whose pot seat i could snatch at the showdown.
export function robbable(room, i) {
	const mine = tableOf(room, i);
	return room.tables.filter((t) => t !== mine && t.G.live(t.g) && !room.bank.potJobs.some((j) => j.table === t.id)).map((t) => t.id);
}

// Dirty chips land in seat i's stack.
export const gainDirtyFor = (room, i, n) => gainDirty(room, i, n);
function gainDirty(room, i, n) {
	move(room, i, n);
	book(room, i, 'crime', n);
	if (room.flow) room.flow.crime = (room.flow.crime || 0) + n;
	room.seats[i].dirty = (room.seats[i].dirty || 0) + n;
}

// Takes n from what victim j has in hand; dirty chips go in proportion.
export const stealFrom = (room, j, n) => steal(room, j, n);
function steal(room, j, n) {
	const o = room.seats[j];
	const d = Math.min(dirty(o), Math.round((n * dirty(o)) / (inHand(o) || 1)));
	o.dirty = (o.dirty || 0) - d;
	move(room, j, -n);
	if (o.townie) room.townieTaken = (room.townieTaken || 0) + n;
}

// Jail: the crime's time.
export function jail(room, i, C, now) {
	const s = room.seats[i];
	const ms = Math.round(roll(room, C.jail[0], C.jail[1]) * 1000);
	s.jailUntil = now + ms;
	s.visit = false;
	return ms;
}

export const earnXp = (room, i, xp) => earn(room, i, xp);
function earn(room, i, xp) {
	const s = room.seats[i];
	const was = levelOf(xpOf(s));
	s.xp = xpOf(s) + xp;
	const now = levelOf(s.xp);
	return now > was ? LEVELS[now][0] : null;
}

// A jail sentence in words: "45 seconds", "2 minutes", "1 minute and 30 seconds".
export function duration(ms) {
	const t = Math.round(ms / 1000);
	const m = Math.floor(t / 60);
	const s = t % 60;
	const unit = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
	if (!m) return unit(s, 'second');
	return s ? `${unit(m, 'minute')} and ${unit(s, 'second')}` : unit(m, 'minute');
}

// The risk on a crime of kind C by seat i, standing where it stands (or a goon of i's at `at`):
// { odds, reasons, cop }. Only the cop counts against it; copShare: how much of the cop this goon feels.
export function riskOf(room, i, C, now = Date.now(), { at = null, broken = false, copShare = 1 } = {}) {
	const level = levelOf(xpOf(room.seats[i]));
	const cop = at ? Life.lawAt(room, at, now) : Life.lawOn(room, i, now);
	return { ...Odds.risk({ base: C.odds, bonus: oddsAt(C, level) - C.odds, levelName: LEVELS[level][0], cop, copShare, broken }), cop };
}

// A broken door: somebody burgled the place today without lockpicks, so the owner is on edge and a
// goon's odds there halve.
const BURGLARIES = ['barburg', 'cage', 'bankburg', 'evidence'];
export const brokenAt = (room, kind, now = Date.now()) => BURGLARIES.includes(kind) && (room.town.broken || {})[Town.CRIME_PLACE[kind]] === Town.dayOf(Life.hoursNow(room, now) - 6);

// How a crime by hand came out, from its burst (jobs.js), which has counted the hits already:
// `win`, and burst: { amount (dirty), or victim and share (of that lockbox), xp }. `extra` rides along on the crime's record. Tests may leave `win` out:
// then it rolls the odds a goon would have, for a goon's take.
export function crime(room, i, kind, target, now = Date.now(), { win = null, burst = null, extra = {} } = {}) {
	const C = crimeSpec(room, kind);
	if (!C) throw new Error('No such crime.');
	if (C.by === 'goon') throw new Error(`${C.title} is a goon's job: turn to yours and press E.`);
	const s = burst ? room.seats[i] : needCrime(room, i, now);
	if (!burst && levelOf(xpOf(s)) < C.level) throw new Error(`${C.title} opens up at ${LEVELS[C.level][0]} (${LEVELS[C.level][1]} XP).`);
	let victim = burst ? burst.victim ?? -1 : -1;
	if (C.target === 'lockbox' && !burst) {
		// The fattest lockbox at the rooms that isn't yours.
		const boxes = Items.crackable(room, i).sort((a, b) => room.seats[b].stash - room.seats[a].stash);
		if (!boxes.length) throw new Error('No lockbox here has anything in it.');
		victim = boxes[0];
	}
	const o = room.seats[victim];
	const h = Life.hoursNow(room, now);
	const place = Town.CRIME_PLACE[kind];
	const broken = brokenAt(room, kind, now);
	const R = riskOf(room, i, C, now, { broken });
	s.jobs = (s.jobs || 0) + 1;
	const base = { kind, odds: R.odds, reasons: R.reasons, broken, ...extra };
	if (win == null ? room.rand(1000) < R.odds * 1000 : win) {
		let amount;
		if (C.target === 'lockbox') {
			amount = o ? Math.min(o.stash || 0, Math.ceil((o.stash || 0) * (burst ? burst.share : 1))) : 0;
			if (o) o.stash -= amount;
		} else amount = burst ? burst.amount : roll(room, C.take[0], C.take[1], 10);
		gainDirty(room, i, amount);
		// A burglary leaves a broken door, unless you picked the lock.
		const burglary = BURGLARIES.includes(kind);
		const silent = burglary && Items.use(s, 'picks');
		if (burglary && !silent) (room.town.broken = room.town.broken || {})[place] = Town.dayOf(h - 6);
		const xp = burst ? burst.xp : C.xp;
		const up = earn(room, i, xp);
		if (kind === 'crack') {
			say(room, `Someone cracks ${o ? o.name : 'a'}${o ? "'s" : ''} lockbox at the rooms: ${amount} gone.`);
			if (o) noteNews(room, { kind: 'cracked', amount, only: [victim] });
		} else say(room, `Someone comes away from ${WHERE[kind]} with ${amount} in dirty money.`);
		return noteCrime(room, i, { ...base, ok: true, amount, xp, levelUp: up, victim: o ? o.name : undefined, silent });
	}
	// Caught: no take, and jail.
	const ms = jail(room, i, C, now);
	if (o) noteNews(room, { kind: 'crackCaught', seat: i, on: victim, only: [victim] });
	say(room, `${s.name} is caught at ${o ? `${o.name}'s lockbox` : WHERE[kind]}: ${duration(ms)} in jail.`);
	return noteCrime(room, i, { ...base, ok: false, ms, victim: o ? o.name : undefined });
}
const WHERE = { shoplift: "Lou's shelves", barburg: "the bar's stock room", cage: 'the casino cage', bankburg: "the bank's back door", evidence: 'the evidence room' };

// Rob the pot: a goon waits by the table and snatches the pot at the showdown, before the winner
// collects. Whether it works is rolled now, at the goon's spot; it plays out
// when the hand is over (settleRound), and gang.js takes it from there.
export function potJob(room, boss, id, now, goon, at = null, copShare = 1) {
	const t = table(room, id);
	const C = crimeSpec(room, 'robpot');
	const R = riskOf(room, boss, C, now, { at, copShare });
	room.bank.potJobs.push({ seat: boss, goon, table: id, hand: t.dealt, ok: room.rand(1000) < R.odds * 1000, at: now });
}

// Called by settleRound for a table whose hand is over: the pot vanishes into the goon's hands, or
// the goon is caught at it.
function snatch(room, job, hand, now) {
	const t = table(room, job.table);
	const put = hand.map((k) => [k, putIn(room, k)]).filter(([, n]) => n > 0);
	const pot = put.reduce((a, [, n]) => a + n, 0);
	if (pot && job.ok) {
		// Everyone who collected from this pot gives it up: it counts as a loss for them.
		for (const k of hand) {
			const o = room.seats[k];
			const got = o.stack - o.mark + putIn(room, k);
			if (got > 0) o.stack -= got;
		}
		say(room, `Pot robbed at ${t.title}! A goon grabs the ${pot} before anyone can collect.`);
	} else if (pot) say(room, `A goon grabs for the pot at ${t.title} and gets caught.`);
	Gang.potDone(room, job.goon, { ok: job.ok, pot, put, title: t.title }, now);
}

// Pot robberies whose table's hand is over. `done` says which seats settle now.
function resolvePotJobs(room, done, now) {
	for (const job of room.bank.potJobs.slice()) {
		const t = table(room, job.table);
		if (!t) {
			room.bank.potJobs = room.bank.potJobs.filter((j) => j !== job);
			continue;
		}
		if (t.G.live(t.g)) continue;
		room.bank.potJobs = room.bank.potJobs.filter((j) => j !== job);
		if (t.dealt !== job.hand) continue; // the hand got away (the table started over)
		const hand = room.seats.map((s, k) => (s && done[k] && s.round && tableOf(room, k) === t ? k : -1)).filter((k) => k >= 0);
		snatch(room, job, hand, now);
	}
}

// ---------- the gun ----------

// A Don buys the gun under the bar's counter, with clean money: cash, then the bank (room.js: on the floor).
export function buyGun(room, i, now = Date.now()) {
	const s = room.seats[i];
	if (!s || s.dead) throw new Error('No such seat.');
	if (jailed(s, now)) throw new Error("You're in jail.");
	if (levelOf(xpOf(s)) < GUN.level) throw new Error(`The barman only sells that to a ${LEVELS[GUN.level][0]}.`);
	if (s.gun) throw new Error('You already have one.');
	const price = gunPrice(room);
	payClean(room, i, price, 'The gun');
	s.gun = true;
	s.shell = 1; // its one bullet (arms.js)
	// Everyone hears that it's gone, nobody hears to whom.
	say(room, 'The barman has sold what he kept under the counter.');
	noteNews(room, { kind: 'gunSold' });
}

// Clean money from seat i, out of the game: cash first, then the bank (the rent, the gun).
export function payClean(room, i, n, why) {
	const s = room.seats[i];
	if (busy(room, i)) throw new Error('Wait until this hand is over.');
	const have = cash(s) + banked(s);
	if (have < n) throw new Error(`${why} is ${n} in clean money: cash or the bank. You have ${have}.`);
	const fromCash = Math.min(n, cash(s));
	if (fromCash) spendCash(room, i, fromCash);
	s.banked = banked(s) - (n - fromCash);
	if (room.flow) room.flow.spent += n - fromCash;
}

// Who seat i could shoot: any family alive (players and bots, never a townie). room.js ends the game.
export function needShot(room, i, j, now = Date.now()) {
	const s = room.seats[i];
	if (!s || s.dead) throw new Error("You can't right now.");
	if (room.ended) throw new Error('The game is over.');
	if (jailed(s, now)) throw new Error("You're in jail.");
	if (!s.gun) throw new Error('You need a gun. The bar sells one to a Don.');
	const o = room.seats[j];
	if (!o || j === i || o.dead || o.townie) throw new Error('Pick someone else.');
	if (jailed(o, now)) throw new Error(`${o.name} is in a cell.`);
	return [s, o];
}

// News the floor shows as a banner: cheats caught, bounties collected, a lighter wallet.
// `only` limits who sees it.
export function noteNews(room, item) {
	const n = room.news || (room.news = []);
	n.push({ id: room.bank.nextId++, ...item });
	if (n.length > 20) n.shift();
}

// The last few crimes, so the player's screen can play how it went.
export function noteCrime(room, i, result) {
	const c = room.bank.crimes || (room.bank.crimes = []);
	c.push({ id: room.bank.nextId++, seat: i, ...result });
	if (c.length > 20) c.shift();
	return result;
}

// When the next jail sentence ends, or 0.
export function nextRelease(room, now = Date.now()) {
	const t = room.seats.filter((s) => jailed(s, now)).map((s) => s.jailUntil);
	return t.length ? Math.min(...t) : 0;
}

// ---------- hands ----------

// Notes the stacks of the seats dealt in (all of them if `seats` is left out).
// `round` says they were dealt into a hand at their table (not just in a coin flip).
export function markRound(room, seats) {
	for (const i of seats ?? room.seats.keys()) {
		const s = room.seats[i];
		if (!s) continue;
		s.mark = s.stack;
		s.round = true;
	}
}

// Once a seat's hand is over: wins pay the loan's and the debts' garnish, dirty chips burn or wash.
// Seats whose table still has a hand going wait for it.
// Dirty chips: a loss spends them first; a win washes what you put in that someone matched.
export function settleRound(room, now = Date.now()) {
	const done = room.seats.map((s, i) => !!s && s.mark != null && !inLiveHand(room, i));
	if (!done.some(Boolean)) return null;
	resolvePotJobs(room, done, now);
	const deltas = room.seats.map((s, i) => (done[i] ? s.stack - s.mark : 0));
	deltas.forEach((d, i) => {
		book(room, i, 'gamble', d);
		const t = done[i] && tableOf(room, i);
		if (t && t.G.bank && room.flow) room.flow.house = (room.flow.house || 0) - d; // the simulator's books
	});
	const put = room.seats.map((s, i) => (done[i] && s.round ? putIn(room, i) : 0));
	// Only what someone matched washes: an all-in nobody called comes back as dirty as it went.
	const matched = room.seats.map((s, i) => (done[i] && s.round ? calledIn(room, i) : 0));
	room.seats.forEach((s, i) => {
		if (!done[i]) return;
		const t = tableOf(room, i);
		if (s.round && put[i] > 0 && t && t.place === 'cardroom') s.carded = { net: deltas[i] }; // the story listens (story.js)
		delete s.mark;
		delete s.round;
	});
	room.seats.forEach((s, i) => {
		if (!done[i]) return;
		const d = deltas[i];
		const lost = Math.max(0, -d);
		if (s.dirty) {
			if (d < 0) {
				s.dirty -= Math.min(s.dirty, lost, put[i]);
			} else if (d > 0 && matched[i]) {
				const washed = Math.min(s.dirty, matched[i]);
				s.dirty -= washed;
				const t = tableOf(room, i);
				if (washed) noteNews(room, { kind: 'washed', seat: i, amount: washed, table: t ? t.id : null, only: [i] });
				if (washed) s.washed = (s.washed || 0) + washed; // the story listens for the first (story.js)
			}
		}
		if (d > 0) garnish(room, i, d);
	});
	return { done, deltas };
}

// A cut of every win goes first to the loan, its own garnish share; then to each debt,
// oldest first. A debt with its own garnish (a stiffed street table's: half) takes that; the rest
// take the settings' share each, together at most the cap.
export function garnish(room, i, won) {
	const s = room.seats[i];
	const L = s.loan;
	if (L && L.garnish > 0) {
		const cut = Math.min(Math.floor(won * L.garnish), L.owed, cash(s));
		if (cut > 0) {
			payTo(room, i, L.from, cut);
			L.owed -= cut;
			say(room, `${cut} of ${s.name}'s money goes to ${lenderName(L.from)}${L.owed ? ` (${L.owed} left)` : ', loan paid off'}.`);
			if (!L.owed) {
				s.loan = null;
				notePaidOff(room, i, L.from, 'loan');
			}
		}
	}
	const debts = debtsOf(s);
	if (!debts.length) return;
	const st = room.bank.settings;
	let budget = Math.floor(won * st.garnishCap);
	for (const d of debts) {
		const cut = Math.min(Math.floor(won * (d.garnish ?? st.garnish)), d.amount, d.garnish != null ? Infinity : budget, cash(s));
		if (cut <= 0) continue;
		payTo(room, i, d.to, cut);
		d.amount -= cut;
		budget -= cut;
		say(room, `${cut} of ${s.name}'s money goes to ${lenderName(d.to)}${d.amount ? ` (${d.amount} left)` : ', debt paid off'}.`);
		if (!d.amount) notePaidOff(room, i, d.to, 'debt');
	}
	s.debts = debts.filter((d) => d.amount > 0);
}

// ---------- the view ----------

// The crime menu as seat i sees it: every crime with its numbers at today's stakes and its odds
// at i's level (bonus: what the levels above the crime's own add).
function crimeMenu(room, level) {
	return Object.fromEntries(
		Object.entries(room.bank.settings.crimes).map(([kind, C]) => [
			kind,
			{ title: C.title, level: C.level, odds: oddsAt(C, level), bonus: oddsAt(C, level) - oddsAt(C, C.level), take: C.take, hit: C.hit || null, share: C.share, min: C.min, jail: C.jail, xp: C.xp, target: C.target || null, by: C.by || 'hand' },
		]),
	);
}

export function bankView(room, viewer, now = Date.now()) {
	const st = room.bank.settings;
	const me = room.seats[viewer];
	const seat = (s, i) =>
		s && {
			owes: owes(room, i),
			debts: debtsOf(s).map((d) => ({ to: lenderName(d.to), amount: d.amount, daily: d.daily || 0, garnish: d.garnish ?? null })),
			jailMs: jailed(s, now) ? s.jailUntil - now : 0,
			broke: inHand(s) === 0 && !banked(s),
			lent: room.seats.filter((o) => o && o.loan && o.loan.from === s.name).length,
		};
	// The loan board, and the loans out there that are owed to the viewer.
	const board = room.bank.board.filter((p) => p.to == null || p.to === viewer || p.from === viewer).map((p) => ({ ...p, name: room.seats[p.from] ? room.seats[p.from].name : '?', owed: owedFor(p), mine: p.from === viewer, forMe: p.to === viewer, forName: p.to != null && room.seats[p.to] ? room.seats[p.to].name : null }));
	const lentOut = me ? room.seats.map((o, j) => (o && o.loan && o.loan.from === me.name ? { seat: j, name: o.name, ...o.loan } : null)).filter(Boolean) : [];
	const xp = xpOf(me);
	const level = levelOf(xp);
	return {
		seats: room.seats.map(seat),
		board,
		lentOut,
		loanMax: LOAN,
		crimes: (room.bank.crimes || []).filter((c) => c.seat === viewer).slice(-3).map((c) => ({ ...c })),
		me: me && {
			cash: cash(me),
			dirty: dirty(me),
			banked: banked(me),
			broke: broke(room, viewer, now),
			busy: busy(room, viewer),
			loan: me.loan && { ...me.loan, from: lenderName(me.loan.from) },
			owedTo: owedTo(room, viewer),
			posted: me.posted || 0,
			jobs: me.jobs || 0,
			xp,
			level,
			next: LEVELS[level + 1] ? LEVELS[level + 1][1] : null,
			crimeBlock: crimeBlock(room, viewer, now),
			pickable: pickable(room, viewer, now),
			lastMark: me.lastMark ?? null,
			pockets: Object.fromEntries(pickable(room, viewer, now).map((j) => [j, inHand(room.seats[j])])), // what each mark has in hand
			robbable: robbable(room, viewer),
			gun: !!me.gun,
			shell: me.shell || 0,
			pistol: !!me.pistol,
			bullets: me.bullets || 0,
			dead: !!me.dead,
		},
		levels: LEVELS,
		crimeMenu: crimeMenu(room, level),
		gun: { level: GUN.level, price: gunPrice(room) },
		botCrime: st.botCrime,
		garnish: st.garnish,
		garnishCap: st.garnishCap,
	};
}
