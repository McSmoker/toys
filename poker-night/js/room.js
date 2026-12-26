// The room: one set of players and chip stacks, and several game tables running at once. At the
// casino you play the house (bankgames.js: roulette, blackjack, the slots) or each other (stud, draw); in
// the card room behind the Alley you play your own family (pot-limit Hold'em). Your stack walks with you between tables, and you
// sit at one table at a time. No DOM, no network.
//
// Every table keeps its own seats array, indexed like `room.seats`: `t.g.seats[i]` is the same
// player object as `room.seats[i]` while player i sits there, and null otherwise. So seat numbers
// mean the same thing everywhere: in the games, the bank, the views and the bots.
//
// - Every table has a dealer (an intern) who deals by itself: the first hand soon after two
//   players sit, then each next one after a short pause. The poker button still moves every hand.
//   A bank game goes when the people who bet are ready.
// - The casino is one place in a small town (town.js) with a clock: one real minute is one town
//   hour. It opens at 20:00; at 04:00 the hands going on finish, then it shuts and everyone
//   stands up. The card room never shuts. Townies keep out of it, and bots only sit down there with
//   somebody real; when you do, everyone hears about it (chat.js announce).
// - The story (story.js): the town opens one part at a time, by message.
// - Stake tiers (Table Limits, 12-20): a card room table has a tier on its sign: Penny, Low, Mid or
//   High. The tier multiplies the game's bets, and sets the buy-in: you sit
//   with up to its max and the rest of your cash waits in your pocket (s.pocket); between hands
//   you may top up to the max; when you stand up, the chips come back as cash. Moving up a tier
//   is the progression. The stakes don't change with the clock.
// - Townies (opts.townies): the cast (jobs.js) comes to the casino at night with its day's pay, and
//   leaves broke or doubled. Each gives up its seat to a person. They don't count in the standings.
// - Jobs (Dirty Start, 12-22): crime is the only work, and people in town message you with it
//   (jobs.js). It pays dirty money, which can only be bet. Players message each other too (chat.js).
// - Energy, food and sleep: life.js. A hand costs everyone dealt in 1 energy; at zero you
//   stand up when the hand is over.
// - Leaving in the middle of a hand stands you up when the hand is over.
// - Watching from the rail: you see the table as a player would, without any face-down cards.
// - Challenge: a coin flip between two of the family, on the spot. The challenger sets the stake.
// - The host's End the game: every table plays one more hand, then the final standings.
//
// There are no rebuys: a player at 0 takes a loan off the board (bank.js) or does a job.
// A Don with a gun can end the game with one shot, and wins it: every hand stops and its chips go
// back, and the town reads about it on the front page.
import { pokerGame, holdemGame, recordPot } from './poker.js';
import { studGame } from './stud.js';
import { diceGame } from './dice.js';
import { drawGame } from './draw.js';
import { blackjackGame } from './blackjack.js';
import * as Bank from './bankgames.js';
import * as B from './bank.js';
import * as Bar from './bar.js';
import * as Court from './court.js';
import { LOOKS, INTERNS } from './art-data.js';
import * as Town from './town.js';
import * as Life from './life.js';
import * as Gang from './gang.js';
import * as Items from './items.js';
import * as House from './house.js';
import * as Jobs from './jobs.js';
import * as Arms from './arms.js';
import * as Chat from './chat.js';
import * as Home from './home.js';
import * as Story from './story.js';

// Every game the room knows. No-limit Hold'em, blackjack between players and Street Dice are off the floor
// (FLOOR), but their rules stay for tests and later.
export const GAMES = [pokerGame, holdemGame, studGame, drawGame, blackjackGame, diceGame, Bank.rouletteGame, Bank.twentyoneGame];
// The tiers: the multiplier on the game's bets, the buy-in, and the hour it opens (if not 20:00).
export const TIERS = {
	penny: { name: 'Penny', mult: 1, min: 40, max: 100 },
	low: { name: 'Low', mult: 2, min: 100, max: 200 },
	mid: { name: 'Mid', mult: 4, min: 200, max: 400 },
	high: { name: 'High', mult: 10, min: 500, max: 1000, opens: 0 },
};
// What's out: [game, tier, id, place]. Where each stands: town.js TABLES.
export const FLOOR = [
	['roulette', null, 'roulette', 'casino'],
	['twentyone', null, 'blackjack', 'casino'],
	['stud', 'penny', 'stud', 'casino'],
	['draw', 'penny', 'draw', 'casino'],
	['holdem', 'penny', 'holdem', 'cardroom'],
];
export const TIER_BETS = { bj: 10, dice: { minBet: 5, maxBet: 25 } }; // × the tier
export const TOWNIES = 2; // the cast lives in town (Town.CAST); 0: they stay away from the tables
// A townie's day (A Day's Work): work at its building for TOWNIE_WAGE an hour, in TOWNIE_HOURS
// (the bar's people later); at 20:00 today's pay goes in its hand and it walks to the casino; it
// plays until that's gone, it has doubled it, or the casino shuts; at dawn what's left goes home to
// its savings.
export const TOWNIE_WAGE = 15;
export const TOWNIE_HOURS = { default: [8, 17], bar: [11, 19] };
export const TOWNIE_SAVINGS = [100, 250];
export const isTownie = (s) => !!s && !!s.townie;
export const TABLE_SEATS = 8;
export const FIRST_DEAL_MS = 1500; // the dealer starts the first hand this soon after two players sit
export const DEAL_PAUSE_MS = 5000; // and pauses this long between hands, to see who won
export const START_STACK = 250; // the reference stack: the money rules scale by it
export const START_CASH = 0; // everyone starts with nothing, bots too: the afternoon's jobs pay the first stake, dirty
export const HOT_POT = 500; // a pot this big makes the table glow on the floor
export const LAST_CALL_MS = 90000; // a table that doesn't deal its last hand by then is skipped

const gameOf = (name) => GAMES.find((x) => x.name === name);

export function newRoom(opts = {}) {
	const room = {
		seats: Array(opts.maxSeats ?? 40).fill(null),
		log: [],
		startStack: opts.startStack ?? START_STACK,
		startCash: opts.startCash ?? opts.startStack ?? START_CASH,
		tables: [],
		host: opts.host ?? 0,
		story: opts.story ?? !opts.allHours, // the town opens by message (story.js); not in the old tests
		stats: { biggestPot: null, hotStreak: null },
		challenges: [],
		flips: [], // the last coin flips, newest last
		nextId: 1,
		clock: 0, // counts sit-downs, so "seated longest" is well defined
		lastCall: null, // { at } once the host ends the night
		ended: false,
		shot: null, // { by, on, byName, onName } when a shot ended the night
		mult: 1,
		townies: opts.townies ?? 0, // townies at each table (TOWNIES in the game; none in the old tests)
		townieNo: 0,
		closing: null, // { at } from 04:00 until every table has played its last hand
		// allHours: the casino never shuts and the clock does nothing at its hours (the old tests).
		town: { clock: Town.newClock(opts.now ?? Date.now(), opts.startHour ?? Town.START_HOUR), lastH: null, allHours: !!opts.allHours, train: !!opts.train, trains: [], departAt: null },
		where: opts.where || null, // (seat) => { x, z } where it stands, if the page knows
	};
	if (room.town.train) room.town.clock.frozen = true; // All Aboard: the clock waits for the cord
	B.initBank(room, opts);
	House.initHouse(room);
	if (room.townies) makeCast(room, opts.now ?? Date.now());
	for (const x of opts.tables ?? FLOOR) {
		if (Array.isArray(x)) openTable(room, x[0], { tier: x[1], id: x[2], place: x[3] });
		else openTable(room, x, { id: x, tier: opts.tier });
	}
	return room;
}

function say(room, text) {
	room.log.push(text);
	if (room.log.length > 60) room.log.splice(0, room.log.length - 60);
}

export function openTable(room, game, opts = {}) {
	const G = gameOf(game);
	if (!G) throw new Error('Unknown game.');
	const tier = opts.tier && TIERS[opts.tier] ? opts.tier : null;
	const t = {
		id: opts.id ?? G.name,
		game: G.name,
		tier, // null: no tier (the old tests), any stack plays
		place: opts.place || 'casino', // or 'cardroom'
		title: tier && !opts.place ? `${TIERS[tier].name} ${G.title}` : G.title,
		max: opts.max ?? G.max ?? TABLE_SEATS,
		G,
		g: G.create(room),
		since: {}, // seat -> when they sat down (room.clock)
		dealt: 0, // hands dealt here since someone sat down at an empty table
		leaving: [], // seats that stand up when this hand is over
		watchers: [],
		last: null, // during last call: 'one' (may deal one more), 'playing', 'done'
	};
	t.g.mult = tier ? TIERS[tier].mult : 1;
	// At a tier the house games bet small, with a cap: blackjack's one bet is 10, and the dice line
	// bet goes from 5 to 25 (both × the tier).
	if (tier && G.name === 'bj') t.g.bet = TIER_BETS.bj;
	if (tier && G.name === 'dice') Object.assign(t.g, TIER_BETS.dice);
	room.tables.push(t);
	return t;
}
export const tierOf = (t) => (t && t.tier ? TIERS[t.tier] : null);
// A tier that opens late (High, at midnight): shut until then, each night.
export function tierOpen(room, t, now = Date.now()) {
	const T = tierOf(t);
	if (!T || T.opens == null || room.town.allHours) return true;
	const hr = Town.hourOf(Life.hoursNow(room, now));
	return hr >= T.opens && hr < 20;
}

export const table = (room, id) => room.tables.find((t) => t.id === id) || null;
export const tableOf = (room, i) => room.tables.find((t) => t.g.seats[i]) || null;
export const watching = (room, i) => room.tables.find((t) => t.watchers.includes(i)) || null;
export const seated = (t) => t.g.seats.map((s, i) => (s ? i : -1)).filter((i) => i >= 0);
const live = (t) => t.G.live(t.g);

// Chips seat i has riding on a hand right now, wherever it sits.
export function inPlay(room, i) {
	const t = tableOf(room, i);
	return t && t.G.inPlay ? t.G.inPlay(t.g, i) : 0;
}

// Chips seat i put into the hand at its table, live or just over (until the next deal).
export function putIn(room, i) {
	const t = tableOf(room, i);
	return t && t.G.putIn ? t.G.putIn(t.g, i) : 0;
}

// The part of that someone else matched (a dice bet is cut to what was covered already).
export function calledIn(room, i) {
	const t = tableOf(room, i);
	if (!t) return 0;
	return t.G.called ? t.G.called(t.g, i) : putIn(room, i);
}

// Seat i is in a hand that isn't over: its chips can't move outside the game.
export function busy(room, i) {
	const t = tableOf(room, i);
	return !!t && t.G.busy(t.g, i);
}

// Seat i's table has a hand going (folded or not, the hand isn't settled yet).
export function inLiveHand(room, i) {
	const t = tableOf(room, i);
	return !!t && live(t);
}

// Seats a player on the floor, or gives a disconnected player their seat (and table) back by name.
// `look` is the coworker they picked in the lobby; if someone has it already they get a free one.
// Bots get the intern their name is after ("Bot Fox" is the fox).
export function addPlayer(room, id, rawName, look, now = Date.now()) {
	const name = String(rawName ?? '').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Player';
	const key = name.toLowerCase();
	const back = room.seats.findIndex((s) => s && !s.connected && s.name.toLowerCase() === key);
	if (back >= 0) {
		room.seats[back].id = id;
		room.seats[back].connected = true;
		if (LOOKS.includes(look) && !lookTaken(room, look, back)) room.seats[back].look = look;
		say(room, `${name} is back.`);
		return back;
	}
	if (room.seats.some((s) => s && s.name.toLowerCase() === key)) throw new Error('That name is taken in this room. If it was you, wait a few seconds and join again.');
	const i = room.seats.indexOf(null);
	if (i < 0) throw new Error('The room is full.');
	const stack = room.startCash;
	room.seats[i] = { id, name, look: pickLook(room, String(id).startsWith('bot:'), name, look), stack, connected: true, sittingOut: false, buyins: 1, loan: null, debts: [], jailUntil: 0, energy: Town.ENERGY_MAX, sleep: null, books: null, booksFrom: stack };
	Home.board(room, i, now);
	say(room, Home.trainMode(room) ? `${name} gets on the train.` : `${name} walks in.`);
	return i;
}

// On the train, a new look from the phone's ticket (if nobody else has it).
export function setLook(room, i, look, now = Date.now()) {
	const s = room.seats[i];
	if (!s) throw new Error('No such seat.');
	if (!Home.aboard(s, now)) throw new Error('Pick your look on the train.');
	if (!LOOKS.includes(look)) throw new Error('No such look.');
	if (lookTaken(room, look, i)) throw new Error('Someone on the train has that look.');
	s.look = look;
}

const lookTaken = (room, look, but = -1) => room.seats.some((s, j) => s && j !== but && s.look === look && !String(s.id).startsWith('bot:'));
function pickLook(room, bot, name, look) {
	if (bot) {
		const n = name.replace(/^Bot /, '').toLowerCase();
		const free = INTERNS.filter((x) => !Town.CAST_LOOKS.includes(x));
		return free.includes(n) ? n : free[room.seats.filter(Boolean).length % free.length];
	}
	if (LOOKS.includes(look) && !lookTaken(room, look)) return look;
	return LOOKS.find((l) => !lookTaken(room, l)) || LOOKS[room.seats.filter(Boolean).length % LOOKS.length];
}

export function disconnect(room, i, now = Date.now()) {
	const s = room.seats[i];
	if (!s || !s.connected) return;
	Jobs.dropped(room, i, now);
	s.connected = false;
	const w = watching(room, i);
	if (w) w.watchers = w.watchers.filter((j) => j !== i);
	room.challenges = room.challenges.filter((c) => c.from !== i && c.to !== i);
	B.forgetSeat(room, i);
	const t = tableOf(room, i);
	if (t) t.G.leave(t.g, i); // plays a default move if it was their turn
}

// Frees the seat of someone who left the room, once they're out of any hand.
export function removeSeat(room, i) {
	const s = room.seats[i];
	if (!s || s.connected) return false;
	const t = tableOf(room, i);
	if (t && live(t) && heldBy(t, i)) return false;
	if (t) standUp(room, t, i);
	B.forgetSeat(room, i);
	Chat.forget(room, i);
	room.seats[i] = null;
	return true;
}

// Seat i was dealt into the hand going on at t: it stays until the hand is over.
function heldBy(t, i) {
	return t.G.dealtIn ? t.G.dealtIn(t.g, i) : t.G.busy(t.g, i);
}

// ---------- sitting, leaving, watching ----------

export function sit(room, i, id, now = Date.now()) {
	const s = room.seats[i];
	if (!s) throw new Error('No such seat.');
	if (room.ended) throw new Error('The night is over.');
	const t = table(room, id);
	if (!t) throw new Error('That table is gone.');
	if (t.g.seats[i]) return;
	if (tableOf(room, i)) throw new Error('Leave your table first.');
	if (s.dead) throw new Error("You're dead.");
	if (B.jailed(s, now)) throw new Error("You're in jail.");
	const ours = t.place === 'cardroom';
	if (room.lastCall || (!ours && room.closing)) throw new Error('Last call: no new players tonight.');
	if (!ours && !casinoOpen(room, now)) throw new Error('The casino is closed. It opens at 20:00.');
	if (ours && Life.isBotSeat(s) && !seated(t).some((j) => !Life.isBotSeat(room.seats[j]))) throw new Error('The card room is for the family: bots only join somebody.');
	if (ours && isTownie(s)) throw new Error('The card room is for the family.');
	Life.needAt(room, i, t.place, 'The table');
	Life.needEnergy(room, i, now);
	const T = tierOf(t);
	if (!tierOpen(room, t, now)) throw new Error(`${t.title} opens at ${Town.hhmm(T.opens)}.`);
	if (T && s.stack < T.min) throw new Error(`${t.title} takes a buy-in of ${T.min}–${T.max}: you have ${s.stack}.`);
	// A townie gives up its seat to a person.
	if (seated(t).length >= t.max && !isTownie(s)) {
		const tw = seated(t).filter((j) => isTownie(room.seats[j]) && !t.leaving.includes(j));
		const j = tw.find((k) => !inLiveHand(room, k));
		if (j != null) {
			say(room, `${room.seats[j].name} gives up a seat for ${s.name}.`);
			standUp(room, t, j);
		} else if (tw.length) {
			leave(room, tw[0]);
			throw new Error(`${room.seats[tw[0]].name} gets up after this hand: the seat is yours then.`);
		}
	}
	if (seated(t).length >= t.max) {
		// A VIP: a bot at the table gives up its seat (one not in a hand, if there is one).
		const bots = seated(t).filter((j) => String(room.seats[j].id).startsWith('bot:') && !t.leaving.includes(j));
		if (!Items.vipTonight(room, s, now) || !bots.length) throw new Error('That table is full.');
		const j = bots.find((k) => !inLiveHand(room, k)) ?? bots[0];
		say(room, `${room.seats[j].name} gives up a seat for ${s.name}: VIP.`);
		if (inLiveHand(room, j)) {
			leave(room, j, { fold: true });
			throw new Error(`${room.seats[j].name} folds and gives you their seat: it's yours when this hand is over.`);
		}
		standUp(room, t, j);
	}
	if (s.stack <= 0) throw new Error('You have no chips. Ask a friend for a loan, or earn some.');
	const w = watching(room, i);
	if (w) w.watchers = w.watchers.filter((j) => j !== i);
	t.g.seats[i] = s;
	t.since[i] = ++room.clock;
	if (t.G.joined) t.G.joined(t.g, i);
	// The buy-in: up to the tier's max at the table, the rest in your pocket.
	if (T) B.toPocket(s, Math.max(0, s.stack - T.max));
	say(room, `${s.name} sits down at ${t.title}${T ? ` with ${s.stack}` : ''}.`);
	if (ours) Chat.announce(room, i, `${s.name} is at the ${{ stud: 'stud', draw: 'draw', holdem: "Hold'em" }[t.game] || 'card'} table.`, t.id, now);
}

// Leave now, or when the hand you're in is over. `fold`: give up the hand you're in first (the
// first-person floor stands you up at once); your chips stay in the pot and the seat frees up when
// the hand is over.
export function leave(room, i, { fold = false } = {}) {
	const t = tableOf(room, i);
	if (!t) return 'floor';
	if (fold && live(t) && t.G.fold) t.G.fold(t.g, i);
	if (live(t) && heldBy(t, i)) {
		if (!t.leaving.includes(i)) t.leaving.push(i);
		return 'after';
	}
	standUp(room, t, i);
	return 'now';
}

export function stay(room, i) {
	const t = tableOf(room, i);
	if (t) t.leaving = t.leaving.filter((j) => j !== i);
}

function standUp(room, t, i) {
	const s = t.g.seats[i];
	t.g.seats[i] = null;
	delete t.since[i];
	t.leaving = t.leaving.filter((j) => j !== i);
	if (t.G.removed) t.G.removed(t.g, i);
	if (s) {
		s.wager = null; // a bank game's bet that never went
		B.fromPocket(s); // your chips come back as cash
		say(room, `${s.name} leaves ${t.title}.`);
	}
	t.dealt = seated(t).length ? t.dealt : 0;
}

// Between hands: chips from your pocket up to the tier's max.
export function topUp(room, i) {
	const t = tableOf(room, i);
	const T = tierOf(t);
	if (!t || !T) throw new Error('Sit at a table first.');
	if (live(t) && heldBy(t, i)) throw new Error('Top up between hands.');
	const s = room.seats[i];
	const n = Math.min(s.pocket || 0, T.max - s.stack);
	if (n <= 0) throw new Error(s.stack >= T.max ? `You have the most ${t.title} takes: ${T.max}.` : 'Your pocket is empty.');
	B.fromPocket(s, n);
	say(room, `${s.name} tops up to ${s.stack}.`);
	return n;
}

// ---------- townies ----------

// The cast moves in when the room opens: a seat each, with savings at home and nothing in hand.
function makeCast(room, now) {
	room.cast = Town.CAST.map((c, k) => {
		const i = room.seats.indexOf(null);
		const [lo, hi] = TOWNIE_SAVINGS;
		room.seats[i] = { id: `bot:townie:${k + 1}`, name: c.name, look: c.look, connected: true, sittingOut: false, stack: 0, pocket: 0, townie: true, work: c.work, savings: lo + room.rand(Math.floor((hi - lo) / 10) + 1) * 10, today: 0, brought: 0, energy: Town.ENERGY_MAX, debts: [], jailUntil: 0 };
		// The first day: paid for the hours it has already worked when the room opens.
		const [a, b] = townieHours(room.seats[i]);
		const h0 = Town.hourOf(room.town.clock.start);
		room.seats[i].today = Math.max(0, Math.min(h0, b) - a) * TOWNIE_WAGE;
		return { ...c, seat: i };
	});
	void now;
}
export const townieHours = (s) => TOWNIE_HOURS[s && s.work] || TOWNIE_HOURS.default;
// The town clock passes hour `hr` (of the day) for the cast: a working hour pays, 20:00 puts today's
// pay in hand, dawn sends what's left home.
function townieHour(room, hr) {
	for (const c of room.cast || []) {
		const s = room.seats[c.seat];
		if (!s) continue;
		const [a, b] = townieHours(s);
		if (hr > a && hr <= b) s.today = (s.today || 0) + TOWNIE_WAGE; // the hour from a to a+1 is paid at a+1
		if (hr === 20) {
			if (room.townies) {
				s.stack += s.today || 0;
				s.brought = s.stack + (s.pocket || 0);
			} else s.savings = (s.savings || 0) + (s.today || 0);
			s.today = 0;
		}
		if (hr === 6 && !tableOf(room, c.seat)) {
			s.savings = (s.savings || 0) + s.stack + (s.pocket || 0);
			s.stack = 0;
			s.pocket = 0;
			s.dirty = 0;
			s.energy = Town.ENERGY_MAX;
		}
	}
}
// A townie at a table stands up when it's broke or has doubled what it brought; its chips go back
// in its hand (and home at dawn).
function townies(room) {
	for (const t of room.tables) {
		if (live(t)) continue;
		for (const j of seated(t)) {
			const s = room.seats[j];
			if (!isTownie(s)) continue;
			const has = s.stack + (s.pocket || 0);
			const broke = has <= 0;
			const doubled = s.brought > 0 && has >= 2 * s.brought;
			if (!broke && !doubled && room.townies) continue;
			standUp(room, t, j);
			say(room, `${s.name} ${broke ? 'is broke and goes home' : doubled ? 'has done well and goes home' : 'goes home'}.`);
			s.brought = 0;
		}
	}
}

export function watch(room, i, id) {
	const t = table(room, id);
	if (!t) throw new Error('That table is gone.');
	if (tableOf(room, i)) throw new Error('Leave your table first.');
	const w = watching(room, i);
	if (w) w.watchers = w.watchers.filter((j) => j !== i);
	t.watchers.push(i);
}

export function stopWatching(room, i) {
	const w = watching(room, i);
	if (w) w.watchers = w.watchers.filter((j) => j !== i);
}

// Settles finished hands with the bank.
function settle(room, now = Date.now()) {
	B.settleRound(room, now);
}

// A cheat caught at table t (the shelved Hustle cards): jail, no fine, and they stand up when the hand
// is over. The floor hears it.
const jailer = (room, t, now) => (i, card) => {
	const s = room.seats[i];
	const ms = B.sentence(room);
	s.jailUntil = now + ms;
	if (!t.leaving.includes(i)) t.leaving.push(i);
	say(room, `${s.name} is caught cheating at ${t.title}: ${B.duration(ms)} in jail.`);
	B.noteNews(room, { kind: 'cheat', seat: i, card, table: t.title, ms });
};

// Stands up whoever asked to leave once their hand is over, and fits the stakes to who's left.
// Call after anything that may have ended a hand.
export function tidy(room, now = Date.now()) {
	settle(room, now);
	for (const t of room.tables) {
		if (live(t)) continue;
		for (const i of t.leaving.slice()) standUp(room, t, i);
		// Worn out: you stand up when the hand is over.
		for (const i of seated(t)) if (!isTownie(room.seats[i]) && Life.worn(room.seats[i], Life.hoursNow(room, now))) {
			standUp(room, t, i);
			say(room, `${room.seats[i].name} is too tired to play on.`);
		}
		if (ending(room, t) && t.last === 'playing') t.last = 'done';
	}
	townies(room);
	room.tables.forEach((t) => (t.watchers = t.watchers.filter((i) => room.seats[i])));
	if (room.lastCall && !room.ended) {
		const idle = room.tables.every((t) => !live(t));
		const done = room.tables.every((t) => t.last === 'done' || (t.last === 'one' && !canDealAt(room, t, now)));
		if (idle && (done || now - room.lastCall.at >= LAST_CALL_MS)) finishNight(room, now);
	}
	if (room.closing && !room.ended) {
		const mine = room.tables.filter((t) => t.place === 'casino');
		const idle = mine.every((t) => !live(t));
		const done = mine.every((t) => t.last === 'done' || (t.last === 'one' && !canDealAt(room, t, now)));
		if (idle && (done || now - room.closing.at >= LAST_CALL_MS)) closeCasino(room);
	}
}

// ---------- coin flips ----------

// A challenge is a coin flip for a stake the challenger sets. If the other player accepts, the coin
// flips on the spot and the winner takes both stakes. Nobody changes tables.
export function challenge(room, from, to, stake) {
	if (room.ended || room.lastCall) throw new Error('The night is ending.');
	const a = room.seats[from];
	const b = room.seats[to];
	if (!a || !b || from === to || a.dead || b.dead || isTownie(b)) throw new Error('Pick another player.');
	if (!b.connected) throw new Error(`${b.name} is away.`);
	const n = Math.floor(Number(stake));
	if (!Number.isFinite(n) || n < 1) throw new Error('Pick a stake.');
	if (n > a.stack - B.dirty(a)) throw new Error(B.dirty(a) ? `Dirty chips only wash in a pot: you have ${a.stack - B.dirty(a)} clean to put up.` : `You have ${a.stack} to put up.`);
	room.challenges = room.challenges.filter((c) => !(c.from === from && c.to === to));
	const c = { id: room.nextId++, from, to, stake: n };
	room.challenges.push(c);
	say(room, `${a.name} challenges ${b.name} to a coin flip for ${n}.`);
	return c.id;
}

export function answer(room, i, id, yes, now = Date.now()) {
	const c = room.challenges.find((x) => x.id === id && (x.to === i || (x.from === i && !yes)));
	if (!c) throw new Error('That challenge is gone.');
	room.challenges = room.challenges.filter((x) => x !== c);
	if (!yes) {
		if (c.to === i) say(room, `${room.seats[i].name} turns down the coin flip.`);
		return null;
	}
	const pair = [c.from, c.to];
	for (const j of pair) {
		const s = room.seats[j];
		if (!s || !s.connected) throw new Error('They walked away.');
		if (s.stack - B.dirty(s) < c.stake) throw new Error(`${s.name} doesn't have ${c.stake} clean on hand any more.`);
	}
	// Counted like a hand: a loss uses up loaned chips, a win pays debts. A seat in a hand
	// right now is settled with that hand.
	for (const j of pair) if (room.seats[j].mark == null) room.seats[j].mark = room.seats[j].stack;
	const winner = room.rand(2) ? c.from : c.to;
	const loser = winner === c.from ? c.to : c.from;
	room.seats[loser].stack -= c.stake;
	room.seats[winner].stack += c.stake;
	const flip = { id: c.id, a: c.from, b: c.to, stake: c.stake, winner, at: now };
	room.flips.push(flip);
	if (room.flips.length > 20) room.flips.shift();
	recordPot(room.stats, 2 * c.stake, room.seats[winner].name, 'Coin flip');
	say(room, `The coin flips for ${room.seats[winner].name}: they win ${c.stake} from ${room.seats[loser].name}.`);
	return flip;
}

// ---------- dealing ----------

export function canDealAt(room, t, now = Date.now()) {
	if (room.ended || live(t)) return false;
	if (ending(room, t) && t.last !== 'one') return false;
	if (!ending(room, t) && t.place === 'casino' && !casinoOpen(room, now)) return false;
	if (!tierOpen(room, t, now)) return false;
	return t.G.canDeal(t.g);
}
// Table t is on its last hand: the host ends the game, or 04:00 at the casino.
const ending = (room, t) => !!room.lastCall || (!!room.closing && t.place === 'casino');
const casinoOpen = (room, now) => room.town.allHours || Town.isOpen('casino', Life.hoursNow(room, now));

// Starts the next hand or dice round at a table. The dealer does this on their own (dealIn says
// when); tests and the simulator call it directly.
export function deal(room, id, now = Date.now()) {
	const t = table(room, id);
	if (!t) throw new Error('That table is gone.');
	if (room.ended) throw new Error('The night is over.');
	if (ending(room, t) && t.last !== 'one') throw new Error("Last call: this table's last hand is played.");
	if (!ending(room, t) && t.place === 'casino' && !casinoOpen(room, now)) throw new Error('The casino is closed.');
	settle(room, now);
	tick(room, now, t);
	B.markRound(room, seated(t));
	t.G.deal(t.g, t.G.bank ? now : undefined);
	t.dealt++;
	for (const i of seated(t)) if (heldBy(t, i) && !isTownie(room.seats[i])) Life.spend(room, i, Town.COST.hand, now);
	if (ending(room, t)) t.last = 'playing';
}

// The town clock: on every hour mark passed since the last call, what happens at that hour. Dawn
// (06:00) Gus wants his rent; 20:00 opens the casino; 04:00 rings its last call.
// Then the rested wake up, the roulette ball stops, and the story and the jobs go on. `quiet` is a table the caller fits itself.
export function tick(room, now = Date.now(), quiet = null) {
	if (room.ended) return;
	const T = room.town;
	if (T.clock.frozen) return; // the train hasn't left: nothing in town moves yet
	const h = Life.hoursNow(room, now);
	void quiet;
	if (T.lastH == null) T.lastH = h;
	for (let mark = Math.floor(T.lastH) + 1; mark <= Math.floor(h) && !T.allHours; mark++) {
		const hr = Town.hourOf(mark);
		townieHour(room, hr);
		if (hr === 6) {
			say(room, `Dawn on day ${Town.dayOf(mark)}.`);
			Home.dawn(room, mark, now);
		} else if (hr === 20) {
			say(room, `The casino opens for night ${Town.nightOf(mark)}.`);
			room.townieTaken = 0;
		} else if (hr === 4) lastCall(room, now);
	}
	// On the hour: the hour's books close (everyone's line goes to everyone).
	if (Math.floor(h) > Math.floor(T.lastH) && !T.allHours) B.closeBooks(room, Math.floor(h));
	T.lastH = Math.max(T.lastH, h);
	Life.wakeRested(room, now);
	House.tick(room, now);
	for (const t of room.tables) if (t.G.tick) t.G.tick(t.g, now);
	Story.step(room, now);
	Jobs.step(room, now);
	B.grow(room, now);
	room.seats.forEach((s, i) => s && unlock(room, i, now));
}

// The host moves the town clock on an hour (for trying things out).
export function skipHour(room, now = Date.now()) {
	room.town.clock.skipped++;
	tick(room, now);
	say(room, `The host moves the clock on to ${Town.hhmm(Life.hoursNow(room, now))}.`);
}

// 04:00: the hands going on finish, then the casino shuts.
function lastCall(room, now) {
	if (room.lastCall || room.closing) return;
	room.closing = { at: now };
	for (const t of room.tables) if (t.place === 'casino') t.last = live(t) ? 'playing' : 'done';
	say(room, '— 04:00: the hands going on are the last, then the casino shuts —');
}

// Every table there has played its last hand: everyone stands up until 20:00.
function closeCasino(room) {
	room.closing = null;
	for (const t of room.tables.filter((x) => x.place === 'casino')) {
		for (const i of seated(t)) standUp(room, t, i);
		t.watchers = [];
		t.last = null;
	}
	say(room, '— The casino shuts until 20:00 —');
}

// When the town clock next passes an hour mark (the host's page wakes up then), or 0.
export const nextTick = (room, now = Date.now()) => {
	if (room.ended || room.town.clock.frozen) return 0;
	const h = Life.hoursNow(room, now);
	return now + Math.max(0, Math.floor(h) + 1 - h) * Town.HOUR_MS;
};

// How long until the dealer deals at t, or -1 if they can't: a quick first hand, then a pause.
export function dealIn(room, t, now = Date.now()) {
	if (!canDealAt(room, t, now)) return -1;
	if (t.G.dealIn) return t.G.dealIn(t.g, now);
	return t.dealt ? DEAL_PAUSE_MS : FIRST_DEAL_MS;
}

// When a round that ends by itself does (the roulette ball), or 0: the host's page wakes up then.
export const nextStop = (room) => room.tables.reduce((at, t) => (live(t) && t.g.hand && t.g.hand.until && (!at || t.g.hand.until < at) ? t.g.hand.until : at), 0);

// ---------- the end of the night ----------

// The host ends the game: the hands going on finish, then the final standings. A closed casino
// goes straight to them.
export function endNight(room, now = Date.now()) {
	if (room.ended || room.lastCall) return;
	room.lastCall = { at: now };
	room.closing = null;
	room.challenges = [];
	for (const t of room.tables) t.last = live(t) ? 'playing' : 'done';
	say(room, '— The host ends the game: last call —');
	tidy(room, now);
}

function finishNight(room, now = Date.now()) {
	room.ended = true;
	room.lastCall = null;
	Bar.returnBounties(room);
	for (const t of room.tables.slice()) {
		for (const i of seated(t)) if (room.tables.includes(t)) standUp(room, t, i);
		t.watchers = [];
		t.last = null;
	}
	say(room, '— The night is over —');
}

export function resumeNight(room, now = Date.now()) {
	room.ended = false;
	room.lastCall = null;
	room.closing = null;
	room.shot = null;
	for (const s of room.seats) if (s) s.dead = false; // everyone gets up again
	room.town.lastH = Life.hoursNow(room, now); // the hours while it was over don't count
	for (const t of room.tables) t.last = null;
	say(room, '— Back to town —');
}

// ---------- the gun ----------

// One shot ends the game, and whoever fired it wins. Every hand stops and its chips go back.
// You aim it yourself (arms.js): the shooter's page says who it hit; this checks the gun, the distance and the walls.
export function shoot(room, i, j, now = Date.now()) {
	const [s, o] = B.needShot(room, i, j, now);
	Arms.needAim(room, i, j, now);
	for (const t of room.tables) if (live(t) && t.G.abort) t.G.abort(t.g);
	room.bank.potJobs = [];
	settle(room, now);
	s.gun = false;
	s.shell = 0;
	s.holds = 'fists';
	o.dead = true;
	room.shot = { by: i, on: j, byName: s.name, onName: o.name, at: now };
	say(room, `A shot rings out. ${s.name} shoots ${o.name}.`);
	B.noteNews(room, { kind: 'shot', seat: i, on: j });
	finishNight(room, now);
}

// ---------- standings ----------

// A seat's score (whoever fired the shot comes first, whatever it says): banked money plus clean chips (counting what's in play), less what it owes on its
// loan. Dirty chips count for nothing; other debts don't count either way. Everyone starts at the
// start stack, and nobody goes below 0.
export function score(room, i) {
	const s = room.seats[i];
	if (!s) return 0;
	return Math.max(0, B.banked(s) + B.kept(s) + s.stack + (s.pocket || 0) + inPlay(room, i) - (s.dirty || 0) - (s.loan ? s.loan.owed : 0));
}

// The phone's locked apps open once, for good: Gang with your first goon, Court the first time you or
// one of your goons sees a cell, Gamble when you hold a street table's bank in clean money. Home comes
// with a room at Gus's (home.js).
export const APPS = ['gang', 'court', 'gamble'];
export function unlock(room, i, now = Date.now()) {
	const s = room.seats[i];
	if (!s) return;
	const u = s.unlocked || (s.unlocked = {});
	const was = APPS.filter((a) => u[a]);
	if (!u.gang && room.gang && room.gang.goons.some((g) => g.boss === i)) u.gang = true;
	if (!u.court && (B.jailed(s, now) || (room.gang && room.gang.goons.some((g) => g.boss === i && g.state === 'jail')))) u.court = true;
	if (!u.gamble && B.cash(s) + B.banked(s) >= House.MIN_BANK) u.gamble = true;
	const fresh = APPS.filter((a) => u[a] && !was.includes(a));
	if (fresh.length) B.noteNews(room, { kind: 'unlock', seat: i, apps: fresh, only: [i] });
}

export function standings(room) {
	return room.seats
		.map((s, i) => s && !isTownie(s) && { seat: i, name: s.name, stack: s.stack + (s.pocket || 0), dirty: B.dirty(s), banked: B.banked(s), owes: B.owes(room, i), score: score(room, i), connected: s.connected, dead: !!s.dead, won: !!room.shot && room.shot.by === i })
		.filter(Boolean)
		.sort((a, b) => b.won - a.won || b.score - a.score);
}

// Hand to hand: a tip or a loan offered in person needs them within reach.
function near(room, i, j) {
	const a = Life.posOf(room, i);
	const b = Life.posOf(room, j);
	if (!room.seats[j]) throw new Error('Whom?');
	if (a && b && Math.hypot(a.x - b.x, a.z - b.z) > Town.REACH + 0.5) throw new Error(`Get closer to ${room.seats[j].name} first.`);
}

// ---------- requests ----------

export function action(room, i, msg, now = Date.now()) {
	if (!room.seats[i]) throw new Error('No such seat.');
	const t = tableOf(room, i);
	if (!t || (msg.table != null && msg.table !== t.id)) throw new Error("You're not at that table any more.");
	t.G.action(t.g, i, msg, now);
}

// Things done on foot, not from a seat at a table.
function onFloor(room, i) {
	if (tableOf(room, i)) throw new Error('Leave the table first.');
}

// The table seat i plays at, checked against the one the message names.
function mine(room, i, msg) {
	const t = tableOf(room, i);
	if (!t || (msg.table != null && msg.table !== t.id)) throw new Error("You're not at that table any more.");
	return t;
}

// Deposits only at the bank's counter, by day.
function atBank(room, i, now) {
	onFloor(room, i);
	Life.needAt(room, i, 'bank', 'Paying in');
	Life.needOpen(room, 'bank', now);
}
// Cash comes out at any ATM, any hour, or at the bank's counter while it's open.
function atCash(room, i, now) {
	onFloor(room, i);
	const p = Life.posOf(room, i);
	if (!p || Town.nearAtm(p.x, p.z) >= 0) return;
	if (Life.placeOf(room, i) === 'bank') return Life.needOpen(room, 'bank', now);
	throw new Error('Cash comes out at an ATM or the bank. The Map app shows where they are.');
}

// In a fight, or on the ground after one, there's nothing else you can do.
const IN_A_FIGHT = new Set(['fight', 'fight-end', 'shot', 'hold', 'chat', 'answer', 'pull', 'skip', 'end', 'resume', 'garnish', 'townies', 'botcrime']);
const IN_A_JOB = new Set(['job-hit', 'job-miss', 'job-push', 'job-walk', 'shot', 'hold', 'chat', 'answer', 'pull', 'skip', 'end', 'resume', 'garnish', 'townies', 'botcrime']);

// Everything a seat can ask for, from a browser, a bot or the host's own page. False if unknown.
export function request(room, seat, msg, now = Date.now()) {
	const t = msg && msg.t;
	// Doing anything wakes you up.
	if (room.seats[seat] && room.seats[seat].sleep && !['sleep', 'answer', 'pull', 'post'].includes(t)) Life.wake(room, seat, now);
	// In the middle of a job you're held to it: walk, push or play it out (jobs.js).
	if (Jobs.playing(room, seat) && !IN_A_JOB.has(t)) throw new Error("You're on a job: grab the next bag, or leave by the door.");
	if (!IN_A_FIGHT.has(t) && !room.ended) {
		if (Gang.brawling(room, seat)) throw new Error("You're in a fight.");
		if (Gang.isDown(room.seats[seat], now)) throw new Error("You're on the ground.");
	}
	if (t === 'game' && msg.move === 'loaded') {
		const x = mine(room, seat, msg);
		Bar.loaded(x, seat, room.rand, jailer(room, x, now));
	} else if (t === 'game') action(room, seat, msg, now);
	else if (t === 'sit') sit(room, seat, String(msg.table), now);
	else if (t === 'leave') leave(room, seat, { fold: !!msg.fold });
	else if (t === 'topup') topUp(room, seat);
	else if (t === 'stay') stay(room, seat);
	else if (t === 'watch') watch(room, seat, String(msg.table));
	else if (t === 'unwatch') stopWatching(room, seat);
	else if (t === 'challenge') challenge(room, seat, Number(msg.to), msg.stake);
	else if (t === 'answer') answer(room, seat, Number(msg.id), !!msg.yes, now);
	else if (t === 'post') (msg.to != null && near(room, seat, Number(msg.to)), B.postLoan(room, seat, { amount: msg.amount, rate: msg.rate, daily: msg.daily, garnish: msg.garnish, to: msg.to == null ? null : Number(msg.to) }, now));
	else if (t === 'give') (onFloor(room, seat), near(room, seat, Number(msg.to)), B.give(room, seat, Number(msg.to), msg.amount, now));
	else if (t === 'pull') B.pullLoan(room, seat, Number(msg.id));
	else if (t === 'borrow') B.takeLoan(room, seat, Number(msg.id), now);
	else if (t === 'pay') B.payBack(room, seat, msg.amount == null ? 'all' : msg.amount);
	else if (t === 'deposit') (atBank(room, seat, now), B.deposit(room, seat, msg.amount));
	else if (t === 'withdraw-bank') (atCash(room, seat, now), B.withdraw(room, seat, msg.amount));
	else if (t === 'gun') (onFloor(room, seat), Life.needAt(room, seat, 'bar', 'The gun'), Life.needOpen(room, 'bar', now), B.buyGun(room, seat, now));
	else if (t === 'item') {
		const I = Items.ITEMS[String(msg.id)];
		if (!I) throw new Error('They don\'t sell that.');
		onFloor(room, seat);
		Life.needAt(room, seat, 'market', I.title);
		Life.needOpen(room, 'market', now);
		Items.buy(room, seat, String(msg.id), now);
	} else if (t === 'thermos') Items.drinkThermos(room, seat, now);
	else if (t === 'fill') (onFloor(room, seat), Life.needAt(room, seat, 'market', 'Coffee'), Items.fillThermos(room, seat, now));
	else if (t === 'slot') (onFloor(room, seat), Bank.pull(room, seat, { m: msg.m, bet: msg.bet }, now));
	else if (t === 'keep' || t === 'take') {
		Life.needAt(room, seat, 'motel', 'Your lockbox');
		if (Home.bedBlock(room, seat)) throw new Error(Home.homeOf(room.seats[seat]) ? Home.bedBlock(room, seat) : 'You have no room, so no lockbox.');
		if (t === 'keep') Items.keep(room, seat, 'stash', msg.amount, now);
		else Items.take(room, seat, 'stash', msg.amount);
	} else if (t === 'house-open') (onFloor(room, seat), House.open(room, seat, { x: msg.x, z: msg.z, game: String(msg.game), bank: msg.bank, limit: msg.limit, dirty: !!msg.dirty }, now));
	else if (t === 'house-close') House.closeMine(room, seat);
	else if (t === 'house-top') House.topUp(room, seat, msg.amount);
	else if (t === 'house-tear') House.tearDown(room, seat);
	else if (t === 'bet') (onFloor(room, seat), House.bet(room, seat, Number(msg.game), { amount: msg.amount, pick: msg.pick, dirty: !!msg.dirty }, now));
	else if (t === 'mouthoff') (onFloor(room, seat), Gang.mouthOff(room, seat, now));
	else if (t === 'send') (onFloor(room, seat), Gang.send(room, seat, String(msg.kind), msg.target, msg.goon ?? null, now));
	else if (t === 'bail') (onFloor(room, seat), Life.needAt(room, seat, 'police', 'Bail'), Gang.bail(room, seat, Number(msg.goon), now));
	else if (t === 'fire') (onFloor(room, seat), Gang.fire(room, seat, Number(msg.goon), now));
	else if (t === 'guard') (onFloor(room, seat), Gang.setGuard(room, seat, Number(msg.goon), !!msg.on));
	else if (t === 'fight') Gang.fight(room, seat, !!msg.guard, now);
	else if (t === 'fight-end') Gang.endFight(room, seat, String(msg.how), msg.hp, now);
	else if (t === 'tackle') (onFloor(room, seat), Gang.tackle(room, seat, Number(msg.goon), now));
	else if (t === 'collar') (onFloor(room, seat), Court.tackle(room, seat, Number(msg.on), now));
	else if (t === 'bail-me') Court.payBail(room, seat, now);
	else if (t === 'argue') Court.argueStart(room, seat, now);
	else if (t === 'call') Court.argueCall(room, seat, !!msg.higher, now);
	else if (t === 'shoot') (onFloor(room, seat), msg.on == null ? Arms.missed(room, seat, now) : shoot(room, seat, Number(msg.on), now));
	else if (t === 'hold') Arms.hold(room, seat, String(msg.what), now);
	else if (t === 'shot') Arms.shot(room, seat, msg.on == null ? -1 : Number(msg.on), now);
	else if (t === 'pistol' || t === 'bullets') {
		onFloor(room, seat);
		Life.needAt(room, seat, 'market', t === 'pistol' ? 'The pistol' : 'Bullets');
		Life.needOpen(room, 'market', now);
		if (t === 'pistol') Arms.buyPistol(room, seat, now);
		else Arms.buyBullets(room, seat);
	} else if (t === 'shell') (onFloor(room, seat), Life.needAt(room, seat, 'bar', 'Another bullet'), Life.needOpen(room, 'bar', now), Arms.buyShell(room, seat));
	else if (t === 'home' && String(room.seats[seat].id).startsWith('bot:')) (disconnect(room, seat), removeSeat(room, seat));
	else if (t === 'bounty') Bar.placeBounty(room, seat, Number(msg.on), msg.amount, B.cash(room.seats[seat]));
	else if (t === 'food') (onFloor(room, seat), Life.buyFood(room, seat, String(msg.item), now));
	else if (t === 'sleep') {
		onFloor(room, seat);
		if (msg.where === 'motel' && Home.bedBlock(room, seat)) throw new Error(Home.bedBlock(room, seat));
		Life.sleep(room, seat, String(msg.where), now);
	} else if (t === 'depart') Home.depart(room, seat, now);
	else if (t === 'look') setLook(room, seat, String(msg.look), now);
	else if (t === 'room') (onFloor(room, seat), Home.rentRoom(room, seat, now));
	else if (t === 'rent') Home.payRent(room, seat, now);
	else if (t === 'wake') Life.wake(room, seat, now);
	else if (t === 'job-decline') Jobs.decline(room, seat, String(msg.who), now);
	else if (t === 'job-meet') (onFloor(room, seat), Story.greet(room, seat, now));
	else if (t === 'job-start') (onFloor(room, seat), Jobs.start(room, seat, String(msg.who), now));
	else if (t === 'job-hit') Jobs.hit(room, seat, now, Number(msg.hp));
	else if (t === 'job-miss') Jobs.miss(room, seat, now);
	else if (t === 'job-push') Jobs.push(room, seat, now);
	else if (t === 'job-walk') Jobs.walk(room, seat, now);
	else if (t === 'chat') Chat.send(room, seat, Number(msg.to), msg.text, now);
	else if (t === 'skip' && seat === room.host) skipHour(room, now);
	else if (t === 'sleeve') {
		const x = mine(room, seat, msg);
		Bar.sleeve(x, seat, Number(msg.card), room.rand, jailer(room, x, now));
	}
	else if (t === 'peek') Bar.peek(mine(room, seat, msg), seat, Number(msg.seat), room.rand);
	else if (t === 'mulligan') Bar.mulligan(mine(room, seat, msg), seat, Number(msg.card));
	else if (t === 'townies' && seat === room.host) room.townies = Number(msg.value) === 0 ? 0 : TOWNIES;
	else if (t === 'botcrime' && seat === room.host) room.bank.settings.botCrime = ['off', 'victimless', 'everyone'].includes(msg.value) ? msg.value : 'victimless';
	else if (t === 'garnish' && seat === room.host) room.bank.settings.garnish = Math.max(0, Math.min(0.25, Number(msg.value) || 0));
	else if (t === 'end' && seat === room.host) endNight(room, now);
	else if (t === 'resume' && seat === room.host) resumeNight(room, now);
	else return false;
	tidy(room, now);
	return true;
}

// ---------- views ----------

// What the floor shows about a table: stakes, who sits and watches, the pot.
function tableSummary(room, t, now = Date.now()) {
	const v = t.G.viewFor(t.g, -1);
	let pot = 0;
	let allIn = false;
	let toAct = -1; // whose move it is, so the floor can show them thinking
	if (t.G.name === 'dice') {
		const r = v.round;
		if (r && r.phase === 'roll') toAct = r.shooter;
		if (r && r.phase !== 'done') {
			pot = r.line + r.fades.reduce((a, f) => a + f.amount, 0);
			allIn = r.line > 0 && v.seats[r.shooter] && v.seats[r.shooter].stack === 0;
		}
	} else {
		const h = v.hand;
		if (h && h.phase !== 'done') {
			toAct = h.toAct;
			pot = h.pot;
			allIn = v.seats.some((s) => s && s.inHand && !s.folded && s.allIn);
		}
	}
	const stakes = t.G.stakes(t.g);
	return {
		id: t.id,
		game: t.game,
		place: t.place,
		bank: !!t.G.bank,
		title: t.title,
		stakes,
		max: t.max,
		seated: seated(t),
		watchers: t.watchers.slice(),
		live: live(t),
		pot,
		hot: pot >= HOT_POT,
		allIn,
		toAct,
		tier: t.tier,
		tierName: tierOf(t) ? tierOf(t).name : null,
		buyIn: tierOf(t) ? { min: tierOf(t).min, max: tierOf(t).max } : null,
		opensAt: tierOf(t) && tierOf(t).opens != null && !tierOpen(room, t, now) ? tierOf(t).opens : null,
		dealIn: dealIn(room, t, now),
		last: t.last,
	};
}

// What one seat sees: the floor, plus the table it sits at or watches.
export function viewFor(room, viewer, now = Date.now()) {
	const st = standings(room);
	const at = tableOf(room, viewer);
	const watch = at ? null : watching(room, viewer);
	const t = at || watch;
	const view = {
		you: viewer,
		host: room.host,
		at: at ? at.id : null,
		watching: watch ? watch.id : null,
		tables: room.tables.map((x) => tableSummary(room, x, now)),
		players: room.seats.map((s, i) => {
			if (!s) return null;
			const x = tableOf(room, i);
			const w = x ? null : watching(room, i);
			return {
				name: s.name,
				look: s.look,
				stack: s.stack + (s.pocket || 0), // everything in hand: chips at a table and the pocket
				chips: s.stack,
				pocket: s.pocket || 0,
				owes: B.owes(room, i),
				connected: s.connected,
				bot: String(s.id).startsWith('bot:'),
				townie: !!s.townie,
				work: s.townie ? s.work : undefined,
				brought: s.townie ? s.brought || 0 : undefined,
				at: x ? x.id : null,
				watching: w ? w.id : null,
				jailMs: B.jailed(s, now) ? s.jailUntil - now : 0,
				visit: B.jailed(s, now) && !!s.visit,
				bounty: Bar.bountyOn(room, i),
				dirty: B.dirty(s),
				dirtyIn: Math.max(0, (s.dirty || 0) - B.dirty(s)), // dirty chips riding on a hand
				banked: B.banked(s),
				xp: B.xpOf(s),
				level: B.levelOf(B.xpOf(s)),
				dead: !!s.dead,
				asleep: s.sleep ? s.sleep.where : null,
				health: Math.floor(Life.healthOf(s, Life.hoursNow(room, now))),
				down: Gang.isDown(s, now),
				holds: Arms.holding(room, i, now), // a gun in their hand, for anyone to see
				reel: Arms.reelMs(s, now),
				playing: Jobs.playing(room, i), // in the middle of a job
				place: Life.placeOf(room, i),
			};
		}),
		challenges: room.challenges.filter((c) => c.from === viewer || c.to === viewer).map((c) => ({ ...c })),
		flips: room.flips.filter((f) => f.a === viewer || f.b === viewer).slice(-3).map((f) => ({ ...f })),
		leader: st.length > 1 && st[0].score > st[1].score ? st[0].seat : -1,
		items: Items.itemsView(room, viewer, now),
		gang: Gang.gangView(room, viewer, now),
		house: House.houseView(room),
		court: Court.courtView(room, viewer, now),
		shot: room.shot && { ...room.shot },
		slot: room.seats[viewer] && room.seats[viewer].slot ? { ...room.seats[viewer].slot } : null, // your last pull
		standings: st,
		lastCall: !!room.lastCall,
		townies: room.townies,
		town: Life.townView(room, viewer, now),
		jobs: Jobs.jobsView(room, viewer, now),
		chat: Chat.chatView(room, viewer),
		home: Home.homeView(room, viewer, now),
		story: Story.storyView(room, viewer),
		ended: room.ended,
		stats: room.stats,
		startStack: room.startStack,
		bank: B.bankView(room, viewer, now),
		cards: room.seats[viewer] ? { ...Bar.cardsOf(room.seats[viewer]) } : null,
		bountyMin: Bar.bountyMin(),
		news: (room.news || []).filter((n) => !n.only || n.only.includes(viewer)).map((n) => ({ ...n })),
		hustle: at ? Bar.hustleFor(at, viewer) : null,
		seats: [],
		legal: null,
	};
	if (t) {
		Object.assign(view, t.G.viewFor(t.g, viewer), { you: viewer, game: t.game });
		view.table = {
			...tableSummary(room, t, now),
			leaving: t.leaving.includes(viewer),
			leavingAll: t.leaving.slice(),
		};
	}
	return view;
}
