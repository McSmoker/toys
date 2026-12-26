// Things to buy, all at the market (12-19: the store, the pawn shop and the cage became one). Each
// one does one clear thing (The Gang, 12-19). No DOM, no network: room.js calls these from
// `request`, bank.js and life.js ask `has` and `use` while a crime or a hand plays out.
//
// - The grocer's counter: a lockbox at the motel (crackable, safe from goons), a chained wallet (the
//   next goon who picks your pocket comes away empty and goes to jail), a thermos (one coffee
//   anywhere, refilled at the grocer).
// - The pawn counter: the VIP
//   pass (one night: a bot gives up its seat at a full table for you, and booze at the bar is free),
//   and lockpicks (no broken door; three uses). The gun is under the bar's counter (bank.js).
//
// Everything is clean cash only (Dirty Start, 12-22: nothing takes dirty money), and what's spent
// on items leaves the town.
import * as Town from './town.js';
import * as B from './bank.js';
import * as Life from './life.js';

export const ITEMS = {
	chain: { title: 'Chained wallet', shop: 'market', counter: 'grocer', price: 40, uses: 1, what: 'The next goon who picks your pocket comes away empty and goes to jail. Single use.' },
	thermos: { title: 'Thermos', shop: 'market', counter: 'grocer', price: 30, keep: true, what: 'Carries one coffee: +20 energy anywhere, once (phone, You). Fill it again at the grocer.' },
	vip: { title: 'VIP pass', shop: 'market', counter: 'pawn', price: 500, what: 'Until dawn: at a full table a bot gives up its seat for you, and booze at the bar is free.' },
	picks: { title: 'Lockpicks', shop: 'market', counter: 'pawn', price: 120, uses: 3, what: 'Silent burglaries: no broken door for the next crook to find. Wears out after 3 uses.' },
};
export const ITEM_IDS = Object.keys(ITEMS);
export const COUNTERS = { grocer: 'the grocer', pawn: 'the pawn counter' };
export const THERMOS_FILL = 20; // filling the thermos at the grocer (a coffee's price)

// A town "day" runs dawn to dawn: the VIP pass lasts until the next 06:00.
const dayKey = (h) => Town.dayOf(h - 6);

export const itemsOf = (s) => s.items || (s.items = {});
export const has = (s, id) => !!(s && s.items && s.items[id] > 0);
// Uses up one of a single-use item (or one use of the lockpicks).
export function use(s, id) {
	if (!has(s, id)) return false;
	s.items[id]--;
	if (!s.items[id]) delete s.items[id];
	return true;
}
export const vipTonight = (room, s, now = Date.now()) => !!s && s.vip === dayKey(Life.hoursNow(room, now));
// Clean cash kept out of your hands: the lockbox in your room (home.js). It counts in the standings.
export const kept = (s) => (s ? s.stash || 0 : 0);

// The price of item id for seat i in clean cash (null: not for sale to them right now).
export function priceOf(room, i, id, now = Date.now()) {
	const I = ITEMS[id];
	return I ? I.price : null;
}

// Seat i buys item id (at its counter: room.js checks where).
export function buy(room, i, id, now = Date.now()) {
	const s = room.seats[i];
	const I = ITEMS[id];
	if (!s || !I) throw new Error('They don\'t sell that.');
	if (s.dead) throw new Error("You're dead.");
	if (B.jailed(s, now)) throw new Error("You're in jail.");
	const h = Life.hoursNow(room, now);
	if (I.keep && has(s, id)) throw new Error(`You already have a ${I.title.toLowerCase()}.`);
	if (id === 'vip' && vipTonight(room, s, now)) throw new Error('Your VIP pass is good until dawn already.');
	const price = priceOf(room, i, id, now);
	if (B.cash(s) < price) throw new Error(`${I.title} costs ${price} in clean cash.`);
	B.spendCash(room, i, price, -1);
	const it = itemsOf(s);
	if (id === 'vip') s.vip = dayKey(h);
	else if (id === 'thermos') {
		it.thermos = 1;
		s.thermos = 1;
	} else if (id === 'lockbox') {
		it.lockbox = 1;
		s.stash = s.stash || 0;
	} else it[id] = (it[id] || 0) + (I.uses || 1);
	return { id };
}

// Notes the day's biggest win (a back-room bet), for the square's board.
export function noteWin(room, i, amount, what, now = Date.now()) {
	const s = room.seats[i];
	if (!s || amount <= 0) return;
	const day = Town.dayOf(Life.hoursNow(room, now));
	const b = room.town.bestWin;
	if (!b || b.day !== day || amount > b.amount) room.town.bestWin = { day, name: s.name, amount, what };
}

// The thermos: drink its coffee anywhere, fill it at the grocer.
export function drinkThermos(room, i, now = Date.now()) {
	const s = room.seats[i];
	if (!has(s, 'thermos')) throw new Error('You have no thermos.');
	if (!s.thermos) throw new Error('The thermos is empty. Fill it at the grocer.');
	s.thermos = 0;
	Life.refresh(room, i, Town.FOOD.coffee.energy, now);
}
export function fillThermos(room, i, now = Date.now()) {
	const s = room.seats[i];
	if (!has(s, 'thermos')) throw new Error('You have no thermos.');
	if (s.thermos) throw new Error('Your thermos is full.');
	Life.needOpen(room, 'market', now);
	if (B.cash(s) < THERMOS_FILL) throw new Error(`Filling it costs ${THERMOS_FILL}.`);
	B.spendCash(room, i, THERMOS_FILL, -1);
	s.thermos = 1;
}

// The motel lockbox: yours, any hour, at the motel. Clean cash only.
export function keep(room, i, where, amount, now = Date.now()) {
	const s = room.seats[i];
	const n = Math.floor(Number(amount));
	if (!(n > 0)) throw new Error('How much?');
	if (B.busy(room, i)) throw new Error('Wait until this hand is over.');
	if (!has(s, 'lockbox')) throw new Error('You have no room, so no lockbox.');
	if (B.cash(s) < n) throw new Error(`You have ${B.cash(s)} in clean cash.`);
	B.payOut(room, i, -n);
	s.stash = (s.stash || 0) + n;
}
export function take(room, i, where, amount) {
	const s = room.seats[i];
	const n = Math.min(s.stash || 0, Math.floor(Number(amount)) || 0);
	if (!(n > 0)) throw new Error('There\'s nothing in there.');
	s.stash -= n;
	B.payOut(room, i, n);
}

// The lockboxes a burglar at the motel could crack: everyone else's with cash in it.
export const crackable = (room, i) => room.seats.map((o, j) => (o && j !== i && has(o, 'lockbox') && (o.stash || 0) > 0 ? j : -1)).filter((j) => j >= 0);

// What the page shows about items: the shop lists, what you carry.
export function itemsView(room, viewer, now = Date.now()) {
	const s = room.seats[viewer];
	if (!s) return null;
	return {
		shop: Object.fromEntries(ITEM_IDS.map((id) => [id, { ...ITEMS[id], price: priceOf(room, viewer, id, now) }])),
		have: { ...(s.items || {}) },
		thermos: s.thermos || 0,
		vip: vipTonight(room, s, now),
		stash: s.stash || 0,
		crackable: crackable(room, viewer).length,
		fill: THERMOS_FILL,
	};
}
