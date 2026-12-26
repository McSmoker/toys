// Computer players for testing. A bot sees only what a player in its seat would see (the same
// view the host sends to a browser) and answers with the same messages a player sends.
// Bots wander: they pick a table, move on when it gets too small, and leave when they're broke
// or after a big win. One the host placed stays put until it's broke. No DOM, no network.
//
// Bots are townspeople with a schedule (life()): by day they do the jobs they're messaged (played like
// a person's, at a fair hit rate), they eat at the market when energy
// runs low, sleep on a bench (or in a room at Gus's, once they can spare the rent), and play the
// casino's bank games at night. In the card room they only sit down where a person does. They walk to wherever they act: a bot that isn't there yet answers { t: 'goto', place }
// or { t: 'goto', at: { x, z } } (the host walks it there; the simulator has no places and skips
// the walking).
//
// Bots never take a choice away from a person: at dice they bet or pass only after every person
// who still may has done so. They follow people: they prefer a table where a person sits, filling
// it up to FILL players. A broke bot asks the people in the room (never another bot) and waits up to
// a minute. Its goons only ever go after other bots, never a person, unless the host says so, and it
// never buys the gun. Bots are family too, so they can be shot. They never bank.
import { bestHand, compareScore } from './poker.js';
import * as Town from './town.js';
import { total } from './blackjack.js';

// Each bot is played by the intern it's named after (see art/herdr-bases/interns).
export const BOT_NAMES = ['Bot Fox', 'Bot Panda', 'Bot Shiba', 'Bot Otter', 'Bot Koala', 'Bot Penguin', 'Bot Owl', 'Bot Capybara', 'Bot Frog', 'Bot Tiger'];
export const isBot = (seat) => !!seat && String(seat.id).startsWith('bot:');
export const FILL = 4; // bots fill a person's table up to this many players
export const BOT_ASK_MS = 60000; // how long a broke bot waits for a person to lend before crime

// People (not bots, still connected) in the room other than seat `but`.
const people = (v, but = -1) => v.players.map((p, i) => (p && !p.bot && p.connected && i !== but ? i : -1)).filter((i) => i >= 0);

// How likely `mine` is to beat every live opponent, from random deals of the unseen cards.
// Hold'em: two hole cards each and a five-card board. Stud: seven cards each, some already showing.
// Draw: five cards each, as they are (the draw itself isn't counted).
export function equity(v, trials = 150, rnd = Math.random) {
	const me = v.seats[v.you];
	const stud = v.variant === 'stud';
	const five = v.variant === 'draw';
	const board = (v.hand && v.hand.board) || [];
	const opps = v.seats.filter((s, i) => s && i !== v.you && s.inHand && !s.folded).slice(0, 4);
	if (!opps.length) return 1;
	const known = new Set([...me.hole, ...board, ...opps.flatMap((o) => o.hole.filter((c) => c != null))]);
	const deck = [];
	for (let c = 0; c < 52; c++) if (!known.has(c)) deck.push(c);
	let score = 0;
	let n = 0;
	for (let t = 0; t < trials; t++) {
		let k = deck.length;
		const draw = () => {
			const j = Math.floor(rnd() * k);
			const c = deck[j];
			deck[j] = deck[--k];
			deck[k] = c;
			return c;
		};
		const need = five ? 5 * opps.length : stud ? 7 - me.hole.length + opps.reduce((t2, o) => t2 + 7 - o.hole.filter((c) => c != null).length, 0) : 5 - board.length + 2 * opps.length;
		if (need > k) break;
		let mine, theirs;
		if (five) {
			mine = me.hole;
			theirs = opps.map(() => [draw(), draw(), draw(), draw(), draw()]);
		} else if (stud) {
			mine = [...me.hole];
			while (mine.length < 7) mine.push(draw());
			theirs = opps.map((o) => {
				const cs = o.hole.filter((c) => c != null);
				while (cs.length < 7) cs.push(draw());
				return cs;
			});
		} else {
			const b = [...board];
			while (b.length < 5) b.push(draw());
			mine = [...me.hole, ...b];
			theirs = opps.map(() => [draw(), draw(), ...b]);
		}
		const my = bestHand(mine).score;
		let result = 1;
		for (const cs of theirs) {
			const c = compareScore(my, bestHand(cs).score);
			if (c < 0) {
				result = 0;
				break;
			}
			if (c === 0) result = Math.min(result, 0.5);
		}
		score += result;
		n++;
	}
	return n ? score / n : 0.5;
}

function poker(v, rnd) {
	const L = v.legal;
	if (!L) return null;
	const e = equity(v, 150, rnd);
	const pot = v.hand.pot;
	const toCall = L.call || 0;
	const price = toCall / (pot + toCall || 1);
	const raiseTo = (share) => {
		if (!L.raise) return null;
		const want = v.hand.currentBet + Math.max(v.bb, Math.round(pot * share));
		return Math.max(L.raise.min, Math.min(L.raise.max, want));
	};
	const raise = (share) => ({ move: 'raise', amount: raiseTo(share) });
	if (L.raise && e > 0.75) return raise(0.5 + rnd() * 0.5);
	if (L.raise && e > 0.55 && rnd() < 0.35) return raise(0.5);
	if (L.raise && rnd() < 0.05) return raise(0.6); // the odd bluff
	if (L.check) return { move: 'check' };
	if (e >= price * 1.1 || (toCall <= v.bb && e > 0.25)) return { move: 'call' };
	return { move: 'fold' };
}

function dice(v, rnd, mem, now) {
	const L = v.legal;
	if (!L) return null;
	if (L.roll) return { move: 'roll' };
	// A person still deciding: wait for them, whether we bet against the shooter or are shooting.
	const r = v.round;
	const humanWaiting = r && r.waiting.some((j) => j !== v.you && v.players[j] && !v.players[j].bot);
	if ((L.close || L.pass) && humanWaiting) return null;
	// Shooting with some of the bet covered: give the others a while, then roll.
	if (L.close) {
		const key = v.roundNo;
		if (mem.closeRound !== key) {
			mem.closeRound = key;
			mem.closeAt = now + 12000;
		}
		return now >= mem.closeAt ? { move: 'close' } : null;
	}
	if (L.stake) return { move: 'stake', amount: Math.min(L.stake.max, L.stake.min * (1 + Math.floor(rnd() * 4))) };
	if (L.fade && rnd() < 0.7) return { move: 'fade', amount: Math.max(1, Math.min(L.fade.max, Math.round(L.fade.max * (0.3 + rnd() * 0.7)))) };
	if (L.pass) return { move: 'pass' };
	return null;
}

// Five Card Draw, at the draw: keep what makes a hand (a straight, flush or full house stands pat;
// pairs and trips keep their cards), otherwise four to a flush, otherwise the two highest cards.
export function drawPick(hole) {
	const made = bestHand(hole).score[0];
	if (made >= 4 && made !== 7) return [];
	const rank = (c) => c >> 2;
	const counts = new Map();
	for (const c of hole) counts.set(rank(c), (counts.get(rank(c)) || 0) + 1);
	const swapAll = (keep) => hole.map((c, k) => (keep(c, k) ? -1 : k)).filter((k) => k >= 0);
	if (made >= 1) return swapAll((c) => counts.get(rank(c)) > 1).slice(0, 3);
	for (let suit = 0; suit < 4; suit++) if (hole.filter((c) => (c & 3) === suit).length === 4) return swapAll((c) => (c & 3) === suit);
	const top = hole.map((c, k) => [rank(c), k]).sort((x, y) => y[0] - x[0]).slice(0, 2).map((x) => x[1]);
	return swapAll((c, k) => top.includes(k));
}

// Blackjack: hit below 17. Once someone still in stands, keep hitting while what they likely
// have (their face-up cards plus a ten underneath) beats you.
// Betting: raise a strong hand (and now and then a weak one, to bluff); fold a weak one to a raise.
export function blackjack(v, rnd) {
	const L = v.legal;
	const me = v.seats[v.you];
	if (!L || !me || me.total == null) return null;
	// The others still in; the most dangerous of them counts.
	const opps = v.seats.filter((s, i) => s && i !== v.you && s.inHand && !s.folded && !s.busted);
	const o = opps.length ? opps.reduce((a, b) => (b.showing > a.showing ? b : a)) : null;
	const stood = opps.filter((s) => s.stood).map((s) => s.showing + 10).filter((t) => t <= 21);
	const theirs = stood.length ? Math.max(...stood) : 0;
	if (!L.stand) {
		const t = me.total;
		// Before the hits a low total can still grow; once both stand it is what it is.
		const last = v.hand && v.hand.phase === 'last bet';
		const guess = o ? Math.min(21, o.showing + 7) : 17;
		const strong = last ? t >= 20 || (t >= 18 && t > guess) : t >= 19 || t === 11 || t === 10;
		const weak = last ? t < guess - 1 : t >= 13 && t <= 16 && o && o.showing >= 9;
		if (L.fold) return { move: weak && rnd() < 0.6 ? 'fold' : 'call' };
		if (L.raise && (strong ? rnd() < 0.75 : rnd() < 0.1)) return { move: 'raise' };
		return { move: 'check' };
	}
	if (me.total < 12) return { move: 'hit' };
	if (theirs && me.total < theirs && me.total < 20) return { move: 'hit' };
	if (me.total < 17 - (rnd() < 0.2 ? 1 : 0)) return { move: 'hit' };
	return { move: 'stand' };
}

// The casino. How much a bot puts down: about a twelfth of what it has here, in the table's limits.
const stake = (v, L, rnd) => Math.min(L.max, Math.max(L.min, Math.round((v.seats[v.you].stack * (0.05 + rnd() * 0.07)) / 5) * 5));
// Roulette: one bet, mostly red or black, now and then a dozen or a number; then it's ready.
export function roulette(v, rnd) {
	const L = v.legal;
	if (!L || L.max < L.min) return null;
	if (L.on) return L.ready ? null : { move: 'spin' };
	const x = rnd();
	const spot = x < 0.35 ? 'red' : x < 0.7 ? 'black' : x < 0.9 ? 'd' + (1 + Math.floor(rnd() * 3)) : 'n' + Math.floor(rnd() * 37);
	return { move: 'bet', spot, amount: x < 0.9 ? stake(v, L, rnd) : L.min };
}
// Blackjack against the dealer: the usual play, by your total and the dealer's card.
export function twentyone(v, rnd) {
	const L = v.legal;
	if (!L) return null;
	if (!L.stand) return L.on || L.max < L.min ? null : { move: 'bet', amount: stake(v, L, rnd) };
	const me = v.seats[v.you];
	const up = v.hand.dealer;
	const hard = me.hole.reduce((t, c) => t + (c >> 2 === 12 ? 1 : Math.min(10, (c >> 2) + 2)), 0);
	const t = total(me.hole);
	if (L.double && (t === 11 || (t === 10 && up < 10))) return { move: 'double' };
	if (t !== hard) return { move: t <= 17 || (t === 18 && up >= 9) ? 'hit' : 'stand' };
	if (t <= 11 || (t === 12 && (up < 4 || up > 6)) || (t < 17 && up >= 7)) return { move: 'hit' };
	return { move: 'stand' };
}
// The move at whatever table it sits at.
function move(v, rnd, mem, now) {
	if (v.game === 'roulette') return roulette(v, rnd);
	if (v.game === 'twentyone') return twentyone(v, rnd);
	if (v.game === 'dice') return dice(v, rnd, mem, now);
	if (v.game === 'bj') return blackjack(v, rnd);
	return v.legal && v.legal.draw ? { move: 'draw', cards: drawPick(v.seats[v.you].hole) } : poker(v, rnd);
}

// What to do at 0, with a loan, or with money to spare. `mem` is the bot's own notes.
// Bots don't borrow from bots: a broke bot takes the cheapest loan a person has posted, or does the
// jobs it's asked to (jobs, below). A bot with money to spare posts a loan now and then, for people to take; it pays its own loan back early
// when it's flush.
function money(v, rnd, mem, now) {
	const b = v.bank;
	if (!b || !b.me) return null;
	const me = b.me;
	if (me.broke && v.at) return null; // get up from the table first
	if (me.broke) {
		const posts = me.loan ? [] : (b.board || []).filter((p) => !p.mine && v.players[p.from] && !v.players[p.from].bot);
		return posts.length ? { t: 'borrow', id: posts.sort((x, y) => cost(x) - cost(y))[0].id } : null;
	}
	if (me.loan && !me.busy && me.cash >= me.loan.owed * 1.5) return { t: 'pay' };
	// Lend: one post at a time, when there's a person to take it and plenty to spare.
	const mine = (b.board || []).some((p) => p.mine);
	if (!mine && !me.busy && !v.at && people(v, v.you).length && me.cash >= 3 * v.startStack && rnd() < 0.2) {
		const amount = Math.round(me.cash / 4 / 10) * 10;
		return { t: 'post', amount, rate: (10 + 5 * Math.floor(rnd() * 5)) / 100, daily: Math.floor(rnd() * 4) / 100, garnish: (10 + 5 * Math.floor(rnd() * 4)) / 100 };
	}
	return null;
}
// What a post costs over three days, as a share of what it lends.
const cost = (p) => (p.owed * (1 + p.daily) ** 3) / p.amount;

// Its jobs (jobs.js), a bot's only income: when the casino's shut, or it hasn't the chips for a seat.
// It walks to whoever is waiting and rolls for each bag, its guards down with chance
// BOT_RIGHT; it walks after two or three. One job a town hour at most (JOB_EVERY_MS).
export const BOT_RIGHT = 0.85;
export const JOB_EVERY_MS = 60000;
function burst(v, rnd) {
	const P = v.jobs && v.jobs.play;
	if (!P) return null;
	if (P.phase === 'guard') return { t: rnd() < BOT_RIGHT ? 'job-hit' : 'job-miss' };
	if (P.practice) return { t: 'job-push' };
	return { t: P.hits >= 3 || (P.hits === 2 && rnd() < 0.4) ? 'job-walk' : 'job-push' };
}
function jobs(v, rnd, mem, now) {
	const J = v.jobs;
	const T = v.town;
	const me = v.players[v.you];
	if (!J || v.at || v.lastCall || (T && T.me && T.me.sleep)) return null;
	const casino = T && (T.open.casino && !T.closing);
	if (casino && v.tables.some((t) => t.place === 'casino' && canPlay(t, me))) return null;
	const everyone = v.bank && v.bank.botCrime === 'everyone';
	const open = J.threads.map((t) => t.job).filter((j) => j && j.goon == null);
	// Lockboxes belong to someone: not unless the host lets bots go after people.
	const no = open.find((j) => j.kind === 'crack' && !everyone);
	if (no) return { t: 'job-decline', who: no.who };
	const can = open.filter((j) => !j.block);
	if (!can.length || (T && T.me && T.me.energy <= 25)) return null;
	const j = can.find((x) => x.id === mem.jobId) || (mem.jobAt && now - mem.jobAt < JOB_EVERY_MS ? null : can[Math.floor(rnd() * can.length)]);
	if (!j) return null;
	mem.jobId = j.id;
	const msg = go(v, j.place, { t: 'job-start', who: j.who });
	if (msg.t === 'job-start') mem.jobAt = now;
	return msg;
}

// The gang: a free goon goes after a mark every few town hours, capped by the host's setting
// (bank.botCrime): 'off' (none), 'victimless' (its goons only ever go after bots) or 'everyone'
// (people too).
export const GANG_EVERY_MS = 3 * 60000;
function gang(v, rnd, mem, now) {
	const b = v.bank;
	const G = v.gang;
	const T = v.town;
	const mode = (b && b.botCrime) || 'victimless';
	if (!G || !b || !b.me || mode === 'off' || b.me.crimeBlock || v.at || (T && T.me && T.me.sleep)) return null;
	const can = (kind) => b.crimeMenu[kind] && b.crimeMenu[kind].level <= b.me.level;
	if (!G.mine.some((g) => g.state === 'idle')) return null;
	if (mem.gangAt && now - mem.gangAt < GANG_EVERY_MS) return null;
	const ok = (j) => v.players[j] && (mode === 'everyone' || v.players[j].bot);
	const marks = G.marks.players.filter(ok);
	const pots = G.marks.tables.filter((id) => {
		const t = v.tables.find((x) => x.id === id);
		return t && t.seated.length && t.seated.every(ok);
	});
	const mark = () => marks[Math.floor(rnd() * marks.length)];
	const options = [];
	if (marks.length && can('pick')) options.push({ t: 'send', kind: 'pick', target: mark() });
	if (marks.length && can('rob')) options.push({ t: 'send', kind: 'rob', target: mark() });
	if (pots.length && can('robpot')) options.push({ t: 'send', kind: 'robpot', target: pots[Math.floor(rnd() * pots.length)] });
	if (!options.length) return null;
	mem.gangAt = now;
	return options[Math.floor(rnd() * options.length)];
}

// By day, a bot with cash to spare and nothing to do bets at a street table now and then.
export const BET_EVERY_MS = 25000;
function houseBet(v, rnd, mem, now) {
	const games = (v.house || []).filter((g) => g.open && g.bankerSeat !== v.you);
	const me = v.bank && v.bank.me;
	const T = v.town;
	if (!games.length || !me || !T || !T.me || v.at || T.me.sleep || T.me.energy <= 20) return null;
	if (mem.betAt && now - mem.betAt < BET_EVERY_MS) return null;
	// Dirty money goes first, at a table that takes it: that's the wash.
	const dirty = me.dirty >= 30 && games.some((g) => g.dirty);
	const have = dirty ? me.dirty : me.cash;
	const amount = Math.max(5, Math.min(40, Math.round((have * 0.08) / 5) * 5));
	if (have < amount * 3) return null;
	if (dirty && mem.betGame && !(games.find((x) => x.id === mem.betGame) || {}).dirty) mem.betGame = null;
	if (dirty) games.splice(0, games.length, ...games.filter((g) => g.dirty));
	const g = mem.betGame && games.find((x) => x.id === mem.betGame) ? games.find((x) => x.id === mem.betGame) : games[Math.floor(rnd() * games.length)];
	mem.betGame = g.id;
	const p = T.me.pos;
	if (p && Math.hypot(p.x - g.x, p.z - g.z) > 3) return { t: 'goto', place: 'table:' + g.id, at: { x: g.x, z: g.z + (g.z < Town.STREET_Z ? 1.6 : -1.6) } };
	mem.betAt = now;
	if (rnd() < 0.3) mem.betGame = null; // now and then, try another table
	return { t: 'bet', game: g.id, amount: Math.min(amount, g.limit), pick: Math.floor(rnd() * 6), dirty };
}

// Where a bot stands to do a thing: a counter or desk is inside its building.
const AREA = { pawn: 'market', grocer: 'market' };
// `msg` if the bot stands where it's done, else a walk there first. Without places (the
// simulator), always `msg`.
function go(v, place, msg) {
	const me = v.town && v.town.me;
	if (!me || me.place == null) return msg;
	if (place === 'bench' ? me.bench : me.place === (AREA[place] || place)) return msg;
	return { t: 'goto', place };
}

// ---------- town life ----------

// A bot takes a room at Gus's once it can spare ROOM_SPARE days of rent, and pays before it gambles;
// it sleeps there while the key is good, otherwise on a bench.
const RENT_SPARE = 10; // pays the rent once it has this much more than it
const ROOM_SPARE = 4;
const roomOf = (v) => (v.home && v.home.me) || null;
const canBed = (v) => !!roomOf(v) && roomOf(v).state !== 'out';
const bed = (v) => (canBed(v) ? go(v, 'motel', { t: 'sleep', where: 'motel' }) : go(v, 'bench', { t: 'sleep', where: 'bench' }));
function rent(v, cash) {
	const H = roomOf(v);
	const have = cash + (v.bank && v.bank.me ? v.bank.me.banked || 0 : 0);
	if (!H) return v.home && v.home.open && !v.home.full && have >= v.home.rent * ROOM_SPARE ? go(v, 'motel', { t: 'room' }) : null;
	return (H.state === 'due' || H.state === 'out') && have >= v.home.rent + RENT_SPARE ? { t: 'rent' } : null;
}

// Eat, sleep, pay the rent. Null: nothing to do for life right now (a job, play, or wander).
function life(v, rnd, mem) {
	const T = v.town;
	if (!T || !T.me || T.allHours || v.at || v.watching) return null;
	const me = T.me;
	const p = v.players[v.you];
	if (!p || p.jailMs || p.dead) return null;
	const cash = v.bank && v.bank.me ? v.bank.me.cash : 0;
	const hr = Town.hourOf(T.h);
	// Asleep: up when rested (or rested enough and the casino is open).
	if (me.sleep) return me.energy >= 95 || (T.open.casino && me.energy >= 70 && cash > 0) ? { t: 'wake' } : null;
	if (v.home && v.home.aboard) return null; // still on the train
	const r = rent(v, cash);
	if (r) return r;
	// Running low: eat if the market's open and there's cash, else sleep.
	if (me.energy <= 15) {
		if (T.open.market && cash >= Town.FOOD.coffee.price * 2 && me.energy > 0) return go(v, 'grocer', { t: 'food', item: cash >= Town.FOOD.sandwich.price * 3 ? 'sandwich' : 'coffee' });
		return bed(v);
	}
	// The small hours after the casino shuts: bed.
	if (hr >= 4 && hr < 7 && me.energy < 85) return bed(v);

	// Breakfast, when it's affordable.
	if (hr >= 7 && hr < 9 && me.energy < 70 && T.open.market && cash >= Town.FOOD.sandwich.price * 3 && !mem.ate) {
		mem.ate = true;
		return go(v, 'grocer', { t: 'food', item: 'sandwich' });
	}
	if (hr >= 12) mem.ate = false;
	return null;
}

// Between hands at a tier, under half the max and money in the pocket.
function topUp(v) {
	const t = v.table;
	const me = v.players[v.you];
	const seat = v.seats && v.seats[v.you];
	if (!t || !t.buyIn || !me.pocket || !seat || seat.inHand || t.live) return false;
	return me.chips < t.buyIn.max / 2;
}

// Whether to get up from the table. mem.placed: the host sat it there.
function getUp(v, rnd, mem, now) {
	const t = v.table;
	if (!v.at || !t || t.leaving) return null;
	const me = v.players[v.you];
	// Out of chips (broke, or with money left only in the bank): get up.
	if (me.stack === 0 && v.bank && v.bank.me && !v.bank.me.busy) return { t: 'leave' };
	// Low at a tier, between hands, with money in the pocket: top up.
	if (topUp(v)) return { t: 'topup' };
	const hasPerson = (x) => x.seated.some((i) => v.players[i] && !v.players[i].bot);
	if (t.place === 'cardroom' && !hasPerson(t)) return { t: 'leave' }; // nobody real here any more
	if (mem.placed) return null;
	// A person sits at another table with room in their game: go and join them.
	if (!hasPerson(t) && v.tables.some((x) => x.id !== t.id && hasPerson(x) && x.seated.length < FILL && canPlay(x, me))) return { t: 'leave' };
	if (mem.sitWith != null && me.stack - mem.sitWith >= v.startStack) {
		mem.restUntil = now + 30000; // a big win: take it for a walk
		return { t: 'leave' };
	}
	if (t.seated.length < 2 && !t.bank) {
		if (mem.aloneSince == null) mem.aloneSince = now;
		if (now - mem.aloneSince > 15000) return { t: 'leave' };
	} else mem.aloneSince = null;
	return null;
}

// Enough for a table: its tier's buy-in (and open: High waits for midnight). Untiered tables: the
// dice minimum or the blackjack bet; a poker table takes any stack.
function canPlay(t, me) {
	if (t.opensAt != null) return false;
	if (t.buyIn) return me.stack >= t.buyIn.min;
	if (t.bank) return me.stack >= (t.game === 'twentyone' ? 10 : 5);
	const min = t.game === 'dice' || t.game === 'bj' ? Number(t.stakes.replace(/\D/g, '')) || 20 : 1;
	return me.stack >= min;
}

// On the floor with chips: a table where a person sits, up to FILL players; otherwise the busiest one.
function findTable(v, rnd, mem, now) {
	const me = v.players[v.you];
	if (v.at || v.lastCall || me.jailMs || me.stack <= 0) return null;
	if (v.town && v.town.me && (v.town.me.energy <= 0 || v.town.me.sleep)) return null;
	const casino = !v.town || (v.town.open.casino && !v.town.closing);
	if (mem.restUntil && now < mem.restUntil) return null;
	if (mem.floorSince == null) mem.floorSince = now;
	if (now - mem.floorSince < 2000) return null; // walking over
	const folks = (t) => t.seated.filter((i) => v.players[i] && !v.players[i].bot).length;
	// A person's table with FILL players is left to them.
	const open = v.tables.filter((t) => (t.place === 'cardroom' ? folks(t) : casino) && t.seated.length < t.max && canPlay(t, me) && !(folks(t) && t.seated.length >= FILL));
	if (!open.length) return null;
	// People draw bots; a game of three or four is best; a crowded table less so.
	// At tiers: the highest one it can buy into twice over (a bot moves up as it wins).
	const tierFit = (t) => (t.buyIn ? (me.stack >= 2 * t.buyIn.max ? 2 : me.stack >= t.buyIn.max ? 1 : 0) * (t.buyIn.max / 100) : 0);
	const score = (t) => folks(t) * 10 + Math.min(t.seated.length, 3) - 2 * Math.max(0, t.seated.length - 3) + tierFit(t) + rnd() * 2;
	const pick = open.sort((a, b) => score(b) - score(a))[0];
	const sit = go(v, pick.place, { t: 'sit', table: pick.id });
	if (sit.t === 'goto') return sit;
	mem.floorSince = null;
	mem.aloneSince = null;
	mem.sitWith = me.stack;
	return sit;
}

// A townie's day (A Day's Work; room.js pays it and sends it home): at its building by day; from
// 20:00 with today's pay, to the emptiest table it can buy into (a seat always left for a person);
// at a table, it plays; otherwise home to the motel at night, or about town.
function townie(v, rnd) {
	const me = v.players[v.you];
	if (v.at) {
		const m = move(v, rnd, {}, Date.now());
		return m && { t: 'game', table: v.at, ...m };
	}
	if (me.jailMs || me.dead) return null;
	const T = v.town;
	const hr = T ? Town.hourOf(T.h) : 12;
	const casino = !T || T.allHours || (T.open.casino && !T.closing);
	if (casino && v.townies !== 0 && me.stack > 0 && me.brought > 0 && !v.lastCall) {
		const open = v.tables.filter((t) => t.place === 'casino' && t.seated.length < t.max - 1 && canPlay(t, me));
		if (open.length) {
			const least = Math.min(...open.map((t) => t.seated.length));
			const pick = open.filter((t) => t.seated.length === least);
			return go(v, 'casino', { t: 'sit', table: pick[Math.floor(rnd() * pick.length)].id });
		}
	}
	if (!T || T.me == null) return null;
	const [a, b] = me.work === 'bar' ? [11, 19] : [8, 17];
	const place = hr >= a && hr < b ? me.work : hr >= 22 || hr < 7 ? 'motel' : null;
	// Always the walk there: the host's walker keeps it put once it's arrived (app.js walkBotTo).
	return place ? { t: 'goto', place } : null;
}

// The bot's next message, or null to wait.
export function decide(v, { rnd = Math.random, mem = {}, now = Date.now() } = {}) {
	if (v.ended) return null;
	// A coin flip: take it if it's no more than half the stack.
	const c = (v.challenges || []).find((x) => x.to === v.you);
	if (c) return { t: 'answer', id: c.id, yes: v.players[v.you].stack >= 2 * c.stake && rnd() < 0.7 };
	if (v.players[v.you] && v.players[v.you].townie) return townie(v, rnd);
	const on = burst(v, rnd);
	if (on) return on;
	const up = getUp(v, rnd, mem, now);
	if (up) return up;
	const l = life(v, rnd, mem);
	if (l) return l;
	const m = money(v, rnd, mem, now);
	if (m) return m;
	// Somebody real sits in the card room, short of players: they come before the next job.
	if (!v.at && v.tables.some((t) => t.place === 'cardroom' && t.seated.length < FILL && t.seated.some((i) => v.players[i] && !v.players[i].bot) && canPlay(t, v.players[v.you]))) {
		const c = findTable(v, rnd, mem, now);
		if (c) return c;
	}
	const j = jobs(v, rnd, mem, now) || gang(v, rnd, mem, now);
	if (j) return j;
	const hb = houseBet(v, rnd, mem, now);
	if (hb) return hb;
	if (v.at) {
		const x = move(v, rnd, mem, now);
		return x && { t: 'game', table: v.at, ...x };
	}
	return findTable(v, rnd, mem, now);
}
