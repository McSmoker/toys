// Street tables: games where a player is the house. Build one from the phone (Gamble), place it on
// Main Street (Town.tableSpotWhy says where it may stand), put up a bank and a table limit, and
// everyone else walks up and bets against you. Still player against player: the house's edge is
// the banker's. No DOM, no network.
//
// - Crown and Anchor: bet on one of six symbols, three dice roll. One match pays 1 to 1, two pay 2,
//   three pay 3; no match and the bank keeps the stake. The banker's edge is about 8%.
// - Baccarat banque: bet on Punto, the players' hand, against the banker's. Two cards each, a third
//   by the usual tableau; nearest 9 wins, 1 to 1, a tie is a push. The edge is about 1%.
//
// A table stands where it was placed until it's torn down; it takes bets while it's open, any hour.
// Close it for now and the bank comes back to you; open it again with a new bank (and game, if you
// like). Top it up while it runs. A bet the bank can't cover in full is paid with what's there, and
// the rest becomes the banker's debt to the winner at the worst loan terms: half as much again, +5%
// a day, half of every win (bank.js debts). A banker with such a debt can't open a table until it's
// paid. A table can take dirty money (a dirty bet that loses comes out clean in the bank:
// laundering), and then, when the cop on the beat can see it, it can be raided: the bank is
// gone and the banker goes to jail.
import * as Town from './town.js';
import * as B from './bank.js';
import * as Life from './life.js';
import * as Items from './items.js';

export const GAMES = {
	crown: { title: 'Crown and Anchor', edge: 0.08, what: 'Pick a symbol; three dice roll. Each one that matches pays 1 to 1.' },
	banque: { title: 'Baccarat banque', edge: 0.01, what: 'Bet on Punto against the bank. Nearest 9 wins, 1 to 1; a tie is a push.' },
};
export const SYMBOLS = ['Crown', 'Anchor', 'Heart', 'Diamond', 'Club', 'Spade'];
export const MIN_BANK = 250;
export const MIN_BET = 5;
export const MAX_TABLES = 6; // about as many as Main Street has room for
export const REACH = 3; // how near you stand to place a table or bet at one
export const STIFF = { mult: 1.5, daily: 0.05, garnish: 0.5 }; // a dry bank's debt: the worst loan terms
export const RAID = 0.4; // the chance the cop raids a table taking dirty money, once a visit
export const RAID_JAIL = [120, 240]; // seconds

export function initHouse(room) {
	room.house = room.house || { games: [], nextId: 1 };
	return room.house;
}
const H = (room) => initHouse(room);
export const gameOf = (room, id) => H(room).games.find((g) => g.id === Number(id)) || null;
// Seat i's table (open or not), and the one it runs if it's open.
export const tableOfBanker = (room, i) => H(room).games.find((g) => g.banker === i) || null;
export const bankerOf = (room, i) => H(room).games.find((g) => g.open && g.banker === i) || null;
// A debt from a stiffed bet: the banker can't open until it's paid.
const stiffed = (s) => (s.debts || []).some((d) => d.stiff && d.amount > 0);
// The bank of an open table counts as the banker's money (bank.js kept).
const sync = (room, g) => {
	const s = room.seats[g.banker];
	if (s) s.house = g.open ? g.bank : 0;
};
const near = (room, i, g) => {
	const p = Life.posOf(room, i);
	return !p || Math.hypot(p.x - g.x, p.z - g.z) <= REACH + Town.TABLE_R;
};

// Why a table can't stand at (x, z) for seat i ('' if it can).
export function placeWhy(room, i, x, z) {
	const others = H(room).games.filter((g) => g.banker !== i);
	return Town.tableSpotWhy(x, z, others);
}

// Seat i builds a table at (x, z), or opens the one it has again (x and z left out).
export function open(room, i, { x, z, game, bank, limit, dirty = false }, now = Date.now()) {
	const s = room.seats[i];
	const G = GAMES[game];
	if (!s || !G) throw new Error('Run what?');
	if (B.jailed(s, now) || s.dead) throw new Error("You can't right now.");
	if (B.busy(room, i)) throw new Error('Wait until this hand is over.');
	if (bankerOf(room, i)) throw new Error('Your table is open already.');
	if (stiffed(s)) throw new Error('You still owe a winner your bank stiffed. Pay it off first.');
	bank = Math.floor(Number(bank));
	limit = Math.floor(Number(limit));
	if (!(bank >= MIN_BANK)) throw new Error(`A bank of at least ${MIN_BANK}.`);
	if (!(limit >= MIN_BET) || limit > bank) throw new Error(`A table limit between ${MIN_BET} and the bank.`);
	if (B.cash(s) < bank) throw new Error(`The bank is ${bank}: you have ${B.cash(s)} in clean cash.`);
	let g = tableOfBanker(room, i);
	if (x != null && z != null) {
		x = Number(x);
		z = Number(z);
		const why = placeWhy(room, i, x, z);
		if (why) throw new Error(why);
		const p = Life.posOf(room, i);
		if (p && Math.hypot(p.x - x, p.z - z) > REACH + 2) throw new Error('Stand where you want it.');
		if (!g && H(room).games.length >= MAX_TABLES) throw new Error('Main Street is full of tables.');
		if (g) [g.x, g.z] = [x, z];
	} else if (!g) throw new Error('Place the table first.');
	if (g) Object.assign(g, { game, title: G.title, bank, start: bank, limit, dirty: !!dirty, open: true, last: [] });
	else {
		g = { id: H(room).nextId++, x, z, banker: i, game, title: G.title, bank, start: bank, limit, dirty: !!dirty, open: true, bets: 0, earned: 0, last: [], raidedBeat: -1 };
		H(room).games.push(g);
	}
	B.payOut(room, i, -bank);
	sync(room, g);
	say(room, `${s.name} opens a ${G.title} table on Main Street: bank ${bank}, bets up to ${limit}${dirty ? ', no questions asked' : ''}.`);
	return g;
}

// More money in a running bank.
export function topUp(room, i, amount) {
	const g = bankerOf(room, i);
	const s = room.seats[i];
	if (!g) throw new Error('Your table is closed.');
	const n = Math.floor(Number(amount));
	if (!(n > 0)) throw new Error('How much?');
	if (B.busy(room, i)) throw new Error('Wait until this hand is over.');
	if (B.cash(s) < n) throw new Error(`You have ${B.cash(s)} in clean cash.`);
	B.payOut(room, i, -n);
	g.bank += n;
	g.start += n;
	sync(room, g);
}

// The banker closes for now: the bank comes back as clean cash; the table stays where it stands.
export function close(room, g, why = '') {
	if (!g.open) return;
	g.open = false;
	const s = room.seats[g.banker];
	if (s && g.bank > 0) B.payOut(room, g.banker, g.bank);
	if (s) {
		const net = g.bank - g.start;
		if (net > 0) Items.noteWin(room, g.banker, net, `as the house at ${g.title}`);
		say(room, `${s.name}'s ${g.title} closes${why ? ` (${why})` : ''}: ${net >= 0 ? `up ${net}` : `down ${-net}`}.`);
	}
	g.bank = 0;
	sync(room, g);
}
export function closeMine(room, i) {
	const g = bankerOf(room, i);
	if (!g) throw new Error('Your table is closed already.');
	close(room, g);
}
// Tear it down: closed, and gone from the street.
export function tearDown(room, i) {
	const g = tableOfBanker(room, i);
	if (!g) throw new Error("You haven't built a table.");
	close(room, g);
	H(room).games = H(room).games.filter((x) => x !== g);
	say(room, `${room.seats[i].name} tears down their table.`);
}

// ---------- the games ----------

const die = (room) => room.rand(6);
function crown(room, pick) {
	const dice = [die(room), die(room), die(room)];
	const hits = dice.filter((d) => d === pick).length;
	return { dice, mult: hits }; // 0: the stake is lost; n: wins n × the stake
}
// A baccarat card's value: ace 1, 2–9, tens and faces 0.
const card = (room) => {
	const r = room.rand(13); // 0 ace … 12 king
	return { r, v: r >= 9 ? 0 : r + 1 };
};
const total = (cs) => cs.reduce((a, c) => a + c.v, 0) % 10;
function banque(room) {
	const p = [card(room), card(room)];
	const b = [card(room), card(room)];
	if (total(p) < 8 && total(b) < 8) {
		let third = null;
		if (total(p) <= 5) p.push((third = card(room)));
		const bt = total(b);
		const t = third ? third.v : -1;
		const draws = !third ? bt <= 5 : bt <= 2 || (bt === 3 && t !== 8) || (bt === 4 && t >= 2 && t <= 7) || (bt === 5 && t >= 4 && t <= 7) || (bt === 6 && (t === 6 || t === 7));
		if (draws) b.push(card(room));
	}
	const pt = total(p);
	const bt = total(b);
	return { punto: p.map((c) => c.r), banco: b.map((c) => c.r), pt, bt, mult: pt > bt ? 1 : pt < bt ? 0 : -1 }; // -1: a push
}

// Seat i bets `amount` at table id. pick: the symbol at Crown and Anchor. dirty: bet dirty chips.
export function bet(room, i, id, { amount, pick = 0, dirty = false }, now = Date.now()) {
	const s = room.seats[i];
	const g = gameOf(room, id);
	if (!s || !g || !g.open) throw new Error('That table is closed.');
	if (g.banker === i) throw new Error("You're the house here.");
	if (!near(room, i, g)) throw new Error('Walk up to the table to bet.');
	if (B.jailed(s, now) || s.dead) throw new Error("You can't right now.");
	if (B.busy(room, i)) throw new Error('Wait until your hand at the casino is over.');
	Life.needEnergy(room, i, now);
	const n = Math.floor(Number(amount));
	if (!(n >= MIN_BET) || n > g.limit) throw new Error(`Bets from ${MIN_BET} to ${g.limit} here.`);
	if (dirty && !g.dirty) throw new Error('This table takes clean money only.');
	if (dirty ? B.dirty(s) < n : B.cash(s) < n) throw new Error(`You have ${dirty ? B.dirty(s) : B.cash(s)} in ${dirty ? 'dirty money' : 'clean cash'}.`);
	if (s.sleep) Life.wake(room, i, now);
	Life.spend(room, i, Town.COST.hand, now);
	const out = g.game === 'crown' ? crown(room, Math.max(0, Math.min(5, Math.floor(Number(pick) || 0)))) : banque(room);
	const banker = room.seats[g.banker];
	let paid = 0;
	let short = 0;
	if (out.mult === 0) {
		// Lost: the stake goes into the bank, clean (a dirty stake is washed).
		if (dirty) B.payDirty(room, i, n);
		else B.payOut(room, i, -n);
		if (room.flow && dirty) room.flow.spent -= n; // it isn't leaving town
		g.bank += n;
		g.earned += n;
		B.book(room, i, 'gamble', -n);
		B.book(room, g.banker, 'gamble', n);
	} else if (out.mult > 0) {
		const win = n * out.mult;
		paid = Math.min(win, g.bank);
		short = win - paid;
		g.bank -= paid;
		g.earned -= paid;
		B.payOut(room, i, paid);
		B.book(room, i, 'gamble', paid);
		B.book(room, g.banker, 'gamble', -paid);
		Items.noteWin(room, i, paid, `at ${banker ? banker.name + "'s " : ''}${g.title}`, now);
		if (short > 0 && banker) {
			// Stiffed: what the bank couldn't pay becomes a debt at the worst terms.
			const owe = Math.ceil(short * STIFF.mult);
			(banker.debts || (banker.debts = [])).push({ to: s.name, amount: owe, stiff: true, daily: STIFF.daily, garnish: STIFF.garnish, day: Town.dayOf(Life.hoursNow(room, now)) });
			say(room, `${banker.name}'s bank runs dry: ${s.name} is stiffed ${short}, and ${banker.name} owes them ${owe} (+${STIFF.daily * 100}% a day, half of every win).`);
			B.noteNews(room, { kind: 'stiffed', seat: g.banker, on: i, amount: owe });
		}
	}
	g.bets++;
	const result = { seat: i, name: s.name, amount: n, pick: g.game === 'crown' ? Number(pick) || 0 : null, ...out, paid, short, dirty: !!dirty };
	g.last = [result, ...g.last].slice(0, 6);
	B.noteNews(room, { kind: 'house', game: g.id, title: g.title, result, only: [i, g.banker] });
	if (g.bank <= 0) close(room, g, 'the bank is empty');
	sync(room, g);
	return result;
}

// On the town's clock: raids when the cop can see a table that takes dirty money. (The stiffed
// debts grow by the day in bank.js grow.)
export function tick(room, now = Date.now()) {
	const h = Life.hoursNow(room, now);
	for (const g of H(room).games) {
		if (!g.open) continue;
		const s = room.seats[g.banker];
		if (!s || s.dead) {
			close(room, g, 'the banker is gone');
			continue;
		}
		if (g.dirty) {
			const cop = Town.copAt(h);
			const beat = Math.floor((h * Town.HOUR_MS) / 1000 / Town.BEAT_SECS) * 10 + cop.stop; // one roll per visit
			if (g.raidedBeat !== beat && Town.canSee(cop.walking ? cop : { x: cop.x, z: cop.z }, g, h)) {
				g.raidedBeat = beat;
				if (room.rand(1000) < RAID * 1000) raid(room, g, now);
			}
		}
		sync(room, g);
	}
}
function raid(room, g, now) {
	const s = room.seats[g.banker];
	const took = g.bank;
	if (room.flow) room.flow.spent += took;
	g.bank = 0;
	g.open = false;
	sync(room, g);
	const ms = (RAID_JAIL[0] + room.rand(RAID_JAIL[1] - RAID_JAIL[0] + 1)) * 1000;
	s.jailUntil = now + ms;
	say(room, `The cop raids ${s.name}'s ${g.title}: ${took} is gone, and ${s.name} goes to jail for ${B.duration(ms)}.`);
	B.noteNews(room, { kind: 'raid', seat: g.banker, amount: took, title: g.title });
}

const say = (room, text) => {
	room.log.push(text);
	if (room.log.length > 60) room.log.splice(0, room.log.length - 60);
};

// What everyone sees: every table on the street, open or not.
export function houseView(room) {
	return H(room).games.map((g) => ({
		id: g.id,
		x: g.x,
		z: g.z,
		banker: room.seats[g.banker] ? room.seats[g.banker].name : '?',
		bankerSeat: g.banker,
		game: g.game,
		title: g.title,
		bank: g.bank,
		start: g.start,
		limit: g.limit,
		dirty: g.dirty,
		open: g.open,
		bets: g.bets,
		earned: g.earned,
		last: g.last.slice(0, 4),
	}));
}
