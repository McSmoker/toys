// Jobs (Dirty Start, 12-22): the only work in town is crime, and it comes from people. Every person
// who wants something has a thread on your phone (Messages). No DOM, no network: room.js asks
// (request) and steps it (tick, watch); the page draws the threads from the view.
//
// - Threads: each player has their own, one per townie. Opal writes first, with a practice job that
//   can't go wrong; then Lou, then Walt, and Mabel. When each of them comes
//   in is the story's (story.js). One job is on offer at a time, whoever it's from: the next person
//   writes NEXT.gap town hours after you've done it, turned it down or given it to a goon. It
//   waits, with no timer. Decline it and they write again after NEXT.decline town hours, with
//   something else.
// - The contact: whoever sent the job waits at its spot (only you see them). E there and you're in: a
//   guard comes for you, and you fight it (Fists and guns, 12-24; on your own page: fps-fight.js).
// - Push your luck: they're all down: that's a bag of dirty money, the crime's `hit` (bank.js CRIMES). Walk out
//   of the door with what you have (job-walk), or grab the next bag, and more come than last time (job-push, CROWD).
//   Knocked out: caught, the take is gone, jail. Your health carries over from bag to bag. Your crime
//   level sets how many bags there are (BAGS_BY). A lockbox pays a share of what's in it for each.
// - Who guards what: GUARDS. Every place fights differently.
// - Trust: after BIG.after jobs for someone, their next is the big one: one bag more, a boss (and his crew)
//   who pays double, and every bag worth BIG.mult.
// - Practice: three lessons (a sack of flour, a jab to block, a heavy to step away from), each until it
//   goes right; no energy, no walking away early, and it costs you no health.
// - Bots roll dice for each bag (bot.js) and send the same messages.
// - Talk: Gus and your goons have threads too, with no jobs in them (tell).
// - A goon can do a contact's job for you (gang.js): it rolls the odds instead.
import * as Town from './town.js';
import * as Life from './life.js';
import * as B from './bank.js';
import * as Items from './items.js';
import * as Home from './home.js';
import * as Story from './story.js';

// Who guards each place. jabs: they never throw a heavy punch; gun(k, last): one of the ones who come for bag k
// (from 0) carries a pistol; extra: this many more of them, every time.
export const GUARDS = {
	shoplift: { one: 'a shop boy', many: 'shop boys', jabs: true },
	barburg: { one: 'a bouncer', many: 'bouncers' },
	cage: { one: 'a bouncer', many: 'bouncers', extra: 1 },
	bankburg: { one: 'a bank guard', many: 'bank guards', gun: (k, last) => last },
	evidence: { one: 'an officer', many: 'officers', gun: (k) => k % 2 === 1 },
	crack: { one: 'a neighbour', many: 'neighbours' },
};
// How many come for bag k: 1, 3, 5, 7, 9 (12-24 playtest: one at a time was real easy).
export const CROWD = { first: 1, more: 2 };
export const BAGS_BY = [3, 3, 4, 5]; // bags in a job, by crime level: Crook, Goon, Henchman, Don
export const BOSS_HP = 200;
export const BIG = { after: 3, more: 1, mult: 1.5 };
export const PRACTICE = { bags: 3 };
// Town hours until someone writes again: a minute is an hour.
export const NEXT = { gap: 0.5, done: 1.5, decline: 5, missed: 2, stuck: 0.5, meet: 0.4 };
export const STALL_MS = 30000; // a page that says nothing about its fight for this long has lost it
const KEEP = 30; // messages kept in a thread

// What each person wants, and why. In the order they come to you.
export const PEOPLE = {
	Opal: {
		wants: {
			shoplift: ['"Start small. Lou never watches the back shelf."', '"I need a few things off Lou\'s shelves. No receipt."'],
			barburg: ['"The bar\'s back room. Walt never locks it."', '"Walt keeps the good bottles in the back. I have a buyer."'],
			cage: ['"The casino cage counts slow after a big hand. Be quicker."', '"The cage skims us. Skim it back."'],
			bankburg: ['"I want the bank. The back door, not the front."', '"Mabel locks the front and forgets the back. Go."'],
			evidence: ['"The police have a box with my name on it. Empty it."', '"All that cash in the evidence room, and nobody spending it."'],
			crack: ['"Somebody at Gus\'s has a fat lockbox. Thin it out."'],
		},
		thanks: ['"Quick hands. I like that."', '"Told you it was easy."', '"I\'ll remember this."'],
		caught: ['"You got caught? Keep my name out of it."', '"Next time, walk sooner."'],
		big: '"You\'ve earned this one. It\'s long, and it pays."',
	},
	Lou: {
		wants: {
			barburg: ['"Walt\'s been taking my stock. Get it back."', '"Half of Walt\'s back room is mine. Bring me my half."'],
			cage: ['"The casino took a week of my takings. I want it back."'],
			evidence: ['"The police took my scales as evidence. Evidence of what?"'],
			crack: ['"Someone at Gus\'s owes me for groceries. It\'s in their lockbox."'],
		},
		thanks: ['"That\'s justice, that is."', '"Pleasure doing business."'],
		caught: ['"I never sent you. We never spoke."'],
		big: '"One big one and Walt and I are even. You up for it?"',
		robbed: '"Someone\'s been at my shelves again. If you hear a name, tell me."',
	},
	Walt: {
		wants: {
			shoplift: ['"Lou waters down his gin and I pay full price. Take some back."', '"Lou\'s till, Lou\'s shelves, I don\'t mind which."'],
			cage: ['"Casino folk drink on credit. Collect from the cage."'],
			bankburg: ['"The bank turned down my loan. I\'d like it anyway."'],
			crack: ['"A regular skipped his tab. He sleeps at Gus\'s, and so does his money."'],
		},
		thanks: ['"Next one\'s on the house. Not really."', '"Lou\'s face! Worth every penny."'],
		caught: ['"Caught? In this town? Sit down, have some water."'],
		big: '"I\'ve been planning this behind the bar for a year. You\'re the one."',
		robbed: '"My back room\'s a mess. Lou sent somebody, I know it."',
	},
	Mabel: {
		wants: {
			evidence: ['"There\'s a file on me at the police. I want it gone."', '"The evidence room has my old ledgers. Fetch them, dear."'],
			cage: ['"The casino\'s books don\'t add up. Take the difference."'],
			shoplift: ['"Lou short-changed me. Three times! Even it up, dear."'],
			crack: ['"One of Gus\'s tenants bounced a cheque on me. Find their lockbox."'],
		},
		thanks: ['"Lovely work, dear."', '"I never saw a thing."'],
		caught: ['"Oh dear. I\'ll water your plants."'],
		big: '"I\'ve kept quiet for thirty years. Let\'s do a proper one, dear."',
		robbed: '"Somebody came through the bank\'s back door. I\'ve told no one, dear."',
	},
};
export const NAMES = Object.keys(PEOPLE);
// Whose place each crime hits: they notice, if they know you.
const OWNER = { shoplift: 'Lou', barburg: 'Walt', bankburg: 'Mabel' };

const crew = (s) => !!s && !s.townie; // people and bots: the townies send jobs, they don't do them
const pick = (room, a) => a[room.rand(a.length)];
const strip = (q) => q.replace(/^"|"$/g, '');

// ---------- the threads ----------

export const bookOf = (s) => s.work || (s.work = { threads: {}, done: 0, play: null });
const nextId = (room) => (room.jobNo = (room.jobNo || 0) + 1);
export const threadOf = (s, who) => bookOf(s).threads[who] || null;
export function meet(s, who, h) {
	const W = bookOf(s);
	if (!W.threads[who]) W.threads[who] = { who, job: null, next: h, trust: 0, done: 0, last: null, msgs: [] };
	return W.threads[who];
}
// A line in a thread. from: 'them', 'me', or 'note' (what happened). quiet: small talk, so the phone
// doesn't ring or count it as new.
function write(room, t, from, text, h, extra = {}) {
	t.msgs.push({ id: nextId(room), from, text, h, ...extra });
	if (t.msgs.length > KEEP) t.msgs.splice(0, t.msgs.length - KEEP);
}
export const jobById = (s, id) => (s && s.work ? Object.values(s.work.threads).map((t) => t.job).find((j) => j && j.id === Number(id)) || null : null);
// Where the crime is; waitsAt: where whoever wants it done waits for you (Opal first meets you at the
// station: job.meet is 'station', then 'walk' on the way to the job).
export const waitsAt = (job) => (job.meet === 'station' ? 'station' : placeOf(job));
export const placeOf = (job) => Town.CRIME_PLACE[job.kind];
export const playing = (room, i) => !!(room.seats[i] && room.seats[i].work && room.seats[i].work.play);
const levelOf = (s) => B.levelOf(B.xpOf(s));
export const bagsFor = (s, job) => (job.practice ? PRACTICE.bags : BAGS_BY[levelOf(s)] + (job.big ? BIG.more : 0));
// Who comes for bag k of `play`: [{ jabs, gun, boss, hp }]. The big job's last bag has the boss among them.
export function guardsAt(play, k) {
	const G = GUARDS[play.kind];
	const boss = play.big && k === play.max - 1;
	const last = k === play.max - 1 - (play.big ? 1 : 0);
	const gun = !boss && !!G.gun && G.gun(k, last);
	return Array.from({ length: CROWD.first + CROWD.more * k + (G.extra || 0) }, (_, n) => (n === 0 && boss ? { boss: true, hp: BOSS_HP } : { hp: 100, jabs: !!G.jabs, gun: n === 0 && gun }));
}
// How many come for each bag of a job.
const crowds = (play) => Array.from({ length: play.max }, (_, k) => guardsAt(play, k).length);
// What `n` bags won are worth: the boss pays double.
export const bags = (play, n) => n + (play.big && n >= play.max ? 1 : 0);
// "a bouncer", "5 bank guards, one with a gun", "the boss and 6 bouncers": who comes for bag k.
export function whoComes(play, k) {
	const list = guardsAt(play, k);
	const G = GUARDS[play.kind];
	const some = (n) => (n === 1 ? G.one : `${n} ${G.many}`);
	if (list[0].boss) return list.length > 1 ? `the boss and ${some(list.length - 1)}` : 'the boss';
	return some(list.length) + (list[0].gun ? (list.length > 1 ? ', one with a gun' : ' with a gun') : '');
}
// What one bag pays at a job (null: a share of a lockbox).
export function hitOf(room, job) {
	const C = B.crimeSpec(room, job.kind);
	if (!C || C.hit == null) return null;
	return Math.round(C.hit * (job.big ? BIG.mult : 1));
}

// Somebody writes to seat i without wanting anything: Opal's advice, Gus, a goon. `extra` goes on the
// thread (a goon's animal). `talk` threads never have a job in them.
export function tell(room, i, who, lines, now = Date.now(), extra = null) {
	const s = room.seats[i];
	const h = Life.hoursNow(room, now);
	const t = meet(s, who, h);
	if (!PEOPLE[who]) t.talk = true;
	if (extra) Object.assign(t, extra);
	for (const line of [].concat(lines)) write(room, t, 'them', line, h);
	return t;
}
// `who` hands seat i this very job (the story's), with their own words for it.
export function give(room, i, who, kind, lines, now = Date.now(), extra = {}) {
	const t = tell(room, i, who, lines, now);
	t.job = { id: nextId(room), who, kind, line: t.msgs[t.msgs.length - 1].text, big: false, goon: null, ...extra };
	t.last = kind;
	t.msgs[t.msgs.length - 1].job = t.job.id;
	return t.job;
}

// The next thing `who` wants from seat i, or null if there's nothing right now.
function fresh(room, i, t) {
	const s = room.seats[i];
	const W = bookOf(s);
	// The story's own words, for someone's first job (story.js).
	if (t.first) {
		const { kind, line } = t.first;
		t.first = null;
		return { id: nextId(room), who: t.who, kind, line, big: false, goon: null };
	}
	const level = levelOf(s);
	const wants = PEOPLE[t.who].wants;
	let kinds = Object.keys(wants).filter((k) => B.crimeSpec(room, k).level <= level && (k !== 'crack' || Items.crackable(room, i).length));
	// Something else than last time, and not what someone else is asking for already, if there is any.
	const open = new Set(Object.values(W.threads).map((x) => x.job && x.job.kind));
	for (const not of [(k) => k === t.last, (k) => open.has(k)]) {
		const rest = kinds.filter((k) => !not(k));
		if (rest.length) kinds = rest;
	}
	if (!kinds.length) return null;
	const kind = pick(room, kinds);
	const big = t.trust >= BIG.after;
	return { id: nextId(room), who: t.who, kind, line: pick(room, wants[kind]), big, goon: null };
}

// Is there a job waiting for you to do it? (One a goon is on doesn't count.)
const offered = (W) => Object.values(W.threads).some((t) => t.job && t.job.goon == null);
// Every tick: whoever is due writes. Until Lou and Walt have written, only the story writes (story.js).
export function step(room, now = Date.now()) {
	if (!room.town || room.ended) return;
	const h = Life.hoursNow(room, now);
	room.seats.forEach((s, i) => {
		if (!crew(s) || s.dead || Home.aboard(s, now)) return;
		const W = bookOf(s);
		if (W.play && B.jailed(s, now)) W.play = null; // someone brought them in: the job is still open
		if (Story.on(room) && !Story.heard(s, 'work')) return;
		if (!W.threads[NAMES[0]]) meet(s, NAMES[0], h);
		const all = Object.values(W.threads).filter((t) => !t.talk);
		for (const t of all) {
			// A lockbox job whose lockboxes were emptied meanwhile: they want something else.
			if (t.job && t.job.kind === 'crack' && t.job.goon == null && !(W.play && W.play.id === t.job.id) && !Items.crackable(room, i).length) {
				t.job = null;
				t.next = h;
			}
		}
		// One at a time: whoever has waited longest writes, once nothing else is on offer.
		if (offered(W) || h < (W.quiet || 0)) return;
		for (const t of all.filter((x) => !x.job && h >= x.next).sort((a, b) => !!b.first - !!a.first || a.next - b.next)) {
			const job = fresh(room, i, t);
			if (!job) {
				t.next = h + NEXT.stuck;
				continue;
			}
			t.job = job;
			t.last = job.kind;
			if (job.big) write(room, t, 'them', strip(PEOPLE[t.who].big), h);
			write(room, t, 'them', strip(job.line), h, { job: job.id });
			break;
		}
	});
}

// Turns down the open job in a thread: that person writes again later, with something else.
export function decline(room, i, who, now = Date.now()) {
	const s = room.seats[i];
	const t = s && threadOf(s, who);
	if (!t || !t.job) throw new Error('There is nothing to turn down.');
	if (t.job.practice) throw new Error("You don't turn Opal down on your first day.");
	if (t.job.goon != null) throw new Error('Your goon is on it already.');
	if (bookOf(s).play) throw new Error("You're in the middle of a job.");
	const h = Life.hoursNow(room, now);
	t.job = null;
	t.next = h + NEXT.decline;
	bookOf(s).quiet = h + NEXT.gap;
	write(room, t, 'me', 'Not this one.', h);
}

// When someone next writes to a person in town, in real ms, or 0: the host looks again then.
export function nextWake(room, now = Date.now()) {
	if (room.ended || room.town.clock.frozen) return 0;
	const h = Life.hoursNow(room, now);
	let at = 0;
	for (const s of room.seats) {
		if (!crew(s) || Life.isBotSeat(s) || s.dead || !s.work || (Story.on(room) && !Story.heard(s, 'work'))) continue;
		if (offered(s.work)) continue;
		for (const t of Object.values(s.work.threads)) {
			if (t.job || t.talk) continue;
			const ms = now + Math.max(0, Math.max(t.next, s.work.quiet || 0) - h) * Town.HOUR_MS;
			if (!at || ms < at) at = ms;
		}
	}
	return at;
}

// ---------- on the job ----------

// Why seat i can't start `who`'s job right now ('' if it can). `place`: false leaves out where you
// stand (the page knows that better, as you walk).
export function block(room, i, who, now = Date.now(), { place = true } = {}) {
	const s = room.seats[i];
	const t = s && threadOf(s, who);
	if (!t || !t.job) return `${who} has nothing for you right now.`;
	const job = t.job;
	if (bookOf(s).play) return "You're in the middle of a job.";
	if (job.goon != null) return 'Your goon is on it.';
	if (job.meet === 'station') return `Say hello to ${who} on the platform first.`;
	const why = B.crimeBlock(room, i, now);
	if (why) return why;
	if (room.tables.some((x) => x.g.seats[i])) return 'Get up from the table first.';
	const at = placeOf(job);
	const here = place ? Life.placeOf(room, i) : null;
	if (here != null && here !== at) return `${who} is waiting at the ${Town.shortName(at)}.`;
	if (job.practice) return '';
	const cost = Town.COST[job.kind];
	if (Life.energyOf(s, Life.hoursNow(room, now)) < cost) return `It takes ${cost} energy. Get some sleep or something to eat first.`;
	if (job.kind === 'crack' && !Items.crackable(room, i).length) return 'No lockbox here has anything in it.';
	return '';
}

// E at the contact: you're in. The host keeps the count; the page fights the guards.
export function start(room, i, who, now = Date.now()) {
	const why = block(room, i, who, now);
	if (why) throw new Error(why);
	const s = room.seats[i];
	const job = threadOf(s, who).job;
	if (s.sleep) Life.wake(room, i, now);
	if (!job.practice) Life.spend(room, i, Town.COST[job.kind], now);
	const max = bagsFor(s, job);
	// The fattest lockbox at the rooms that isn't yours.
	const victim = job.kind === 'crack' ? Items.crackable(room, i).sort((a, b) => room.seats[b].stash - room.seats[a].stash)[0] : -1;
	const play = { id: job.id, who, kind: job.kind, big: !!job.big, max, hits: 0, phase: 'guard', at: now, victim, hit: 0, practice: !!job.practice, tries: 0, fight: null };
	play.hit = victim >= 0 ? Math.floor(room.seats[victim].stash / bags(play, max)) : hitOf(room, job);
	bookOf(s).play = play;
	return play;
}
function inPlay(room, i, phase, now) {
	const s = room.seats[i];
	if (s && s.work && s.work.play && B.jailed(s, now)) s.work.play = null; // brought in meanwhile
	const play = s && s.work ? s.work.play : null;
	if (!play) throw new Error("You're not on a job.");
	if (phase && play.phase !== phase) throw new Error(phase === 'guard' ? 'Grab the next bag first, or walk.' : 'Deal with the guard first.');
	return play;
}
// How a fight on the job left you. Practice costs nothing.
function hurt(room, i, play, hp, now) {
	if (play.practice || !Number.isFinite(hp)) return;
	const s = room.seats[i];
	const h = Life.hoursNow(room, now);
	Life.setHealth(s, Math.max(1, Math.min(hp, Life.healthOf(s, h))), h);
}
const STATES = new Set(['idle', 'jab', 'heavy', 'windup', 'strike', 'aim', 'reload', 'stagger', 'floor', 'down', 'block']);
// The page of whoever is on a job says how the fight stands, about 10 times a second (gang.js beat): for the
// others to see, and so the host knows they're still there. goons: [n, x, z, ry, state, big, hp, gun].
export function beat(room, i, m, now = Date.now()) {
	const play = room.seats[i].work.play;
	if (play.phase !== 'guard') return;
	play.at = now;
	hurt(room, i, play, m.hp, now);
	const n = (x, lo, hi) => (Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : null);
	const rows = [];
	for (const a of Array.isArray(m.goons) ? m.goons.slice(0, 16) : []) {
		if (!Array.isArray(a)) continue;
		const k = Number(String(a[0]).split('|')[2]);
		const at = [n(a[1], -180, 80), n(a[2], -40, 60), n(a[3], -10, 10)];
		if (!Number.isInteger(k) || at.includes(null) || !STATES.has(a[4])) continue;
		rows.push([`j|${String(a[0]).startsWith('j|sack|') ? 'sack' : play.kind}|${k}`, ...at, a[4], a[5] ? 1 : 0, n(a[6], 0, 400) ?? 100, a[7] ? 1 : 0]);
	}
	play.fight = rows.length ? { goons: rows, me: STATES.has(m.me) ? m.me : 'idle' } : null;
}
// The fights on the job, for everyone to see (gang.js brawls): [seat, goons, me, null].
export const brawls = (room) => room.seats.flatMap((s, i) => (s && s.work && s.work.play && s.work.play.fight && s.work.play.phase === 'guard' ? [[i, s.work.play.fight.goons, s.work.play.fight.me, null]] : []));

// All of them down: the take grows. The last bag there is ends the job; otherwise, walk or push.
export function hit(room, i, now = Date.now(), hp = NaN) {
	const play = inPlay(room, i, 'guard', now);
	hurt(room, i, play, hp, now);
	play.fight = null;
	play.tries = 0;
	play.hits++;
	play.at = now;
	play.phase = 'choice';
	return play.hits >= play.max ? finish(room, i, true, now) : play;
}
export function push(room, i, now = Date.now()) {
	const play = inPlay(room, i, 'choice', now);
	play.phase = 'guard';
	play.at = now;
	return play;
}
export function walk(room, i, now = Date.now()) {
	if (inPlay(room, i, 'choice', now).practice) throw new Error('Not today. Grab the next bag.');
	return finish(room, i, true, now);
}
export function miss(room, i, now = Date.now()) {
	const play = inPlay(room, i, 'guard', now);
	if (!play.practice) {
		// You come round in the cell.
		hurt(room, i, play, Town.HEALTH_UP, now);
		return finish(room, i, false, now);
	}
	// Practice: the same lesson again.
	play.fight = null;
	play.tries++;
	play.at = now;
	return play;
}

function finish(room, i, ok, now) {
	const s = room.seats[i];
	const W = bookOf(s);
	const play = W.play;
	W.play = null;
	const C = B.crimeSpec(room, play.kind);
	const n = bags(play, play.hits);
	const r = B.crime(room, i, play.kind, null, now, {
		win: ok,
		burst: { victim: play.victim, share: n / bags(play, play.max), amount: play.victim >= 0 ? null : n * play.hit, xp: Math.round(n * C.hitXp * (play.big ? BIG.mult : 1)) },
		extra: { job: play.id, who: play.who, hits: play.hits, max: play.max, big: play.big, practice: play.practice },
	});
	settle(room, i, play.who, { ok, kind: play.kind, big: play.big, amount: r.amount, practice: play.practice }, now);
	return r;
}
// A job is over, done by you or by a goon: what the thread says, who hears of it, who writes next.
export function settle(room, i, who, { ok, kind, big, amount = 0, goon = '', practice = false }, now = Date.now()) {
	const s = room.seats[i];
	const t = s && threadOf(s, who);
	if (!t) return;
	const W = bookOf(s);
	const P = PEOPLE[who];
	const h = Life.hoursNow(room, now);
	t.job = null;
	W.quiet = h + NEXT.gap;
	if (!ok) {
		if (big) t.trust = 0;
		t.next = h + NEXT.missed;
		write(room, t, 'note', `${goon ? `Your ${goon} got caught` : 'Caught'}: ${B.crimeSpec(room, kind).title.toLowerCase()}.`, h, { ok: false });
		write(room, t, 'them', strip(pick(room, P.caught)), h, { quiet: true });
		return;
	}
	W.done++;
	t.done++;
	t.trust = big ? 0 : t.trust + 1;
	t.next = h + NEXT.done;
	write(room, t, 'note', `${goon ? `Your ${goon} did it` : 'Done'}: ${B.crimeSpec(room, kind).title.toLowerCase()}, ${amount} dirty${goon ? ' on its way' : ''}.`, h, { ok: true });
	if (practice) return void Story.practised(room, i, now);
	write(room, t, 'them', strip(pick(room, P.thanks)), h, { quiet: true });
	// One more person hears of you.
	const next = NAMES.find((n) => !W.threads[n]);
	if (next) meet(s, next, h + NEXT.meet);
	const owner = OWNER[kind];
	const o = owner && owner !== who ? W.threads[owner] : null;
	if (o && o.msgs.length && !(o.heard && h - o.heard < 6)) {
		o.heard = h;
		write(room, o, 'them', strip(PEOPLE[owner].robbed), h, { quiet: true });
	}
}

// Seat i's connection dropped in the middle of a job: between guards that's a walk, in a fight a miss.
export function dropped(room, i, now = Date.now()) {
	const s = room.seats[i];
	const play = s && s.work ? s.work.play : null;
	if (play && play.practice) s.work.play = null; // the lesson is still there when they're back
	else if (play) finish(room, i, play.phase === 'choice', now);
}
// The host's loop: a fight nobody hears about any more is lost. True if anything changed.
export function watch(room, now = Date.now()) {
	let changed = false;
	room.seats.forEach((s, i) => {
		const play = s && s.work ? s.work.play : null;
		if (!play || play.phase !== 'guard' || now - play.at < STALL_MS) return;
		miss(room, i, now);
		changed = true;
	});
	return changed;
}

// ---------- the view ----------

// What the page needs for the fight and the choice after it.
const playView = (P) => ({
	...P,
	fight: null,
	place: placeOf(P),
	guards: guardsAt(P, Math.min(P.hits, P.max - 1)),
	crowds: crowds(P),
	take: bags(P, P.hits) * P.hit,
	bags: Array.from({ length: P.max }, (_, k) => bags(P, k + 1) * P.hit),
	next: P.hits < P.max ? whoComes(P, P.hits) : '',
	say: Story.lesson(P),
});

export function jobsView(room, viewer, now = Date.now()) {
	const s = room.seats[viewer];
	if (!crew(s)) return null;
	const W = bookOf(s);
	const h = Life.hoursNow(room, now);
	const level = levelOf(s);
	const job = (j) => {
		if (!j) return null;
		const C = B.crimeSpec(room, j.kind);
		const R = B.riskOf(room, viewer, C, now, { at: Town.contactAt(placeOf(j)), broken: B.brokenAt(room, j.kind, now) });
		const plan = { kind: j.kind, big: j.big, max: bagsFor(s, j) };
		return { id: j.id, who: j.who, kind: j.kind, title: C.title, line: j.line, place: waitsAt(j), meet: j.meet || null, hit: hitOf(room, j), crowds: crowds(plan), first: whoComes(plan, 0), big: j.big, energy: j.practice ? 0 : Town.COST[j.kind], practice: !!j.practice, goon: j.goon, odds: R.odds, reasons: R.reasons, block: j.meet === 'station' ? '' : block(room, viewer, j.who, now, { place: false }) };
	};
	return {
		threads: Object.values(W.threads).filter((t) => t.msgs.length).map((t) => ({ who: t.who, job: job(t.job), talk: !!t.talk, goon: t.goon || null, nextH: t.job || t.talk ? null : Math.max(0, t.next - h), trust: t.trust, done: t.done, msgs: t.msgs.map((m) => ({ ...m })) })),
		done: W.done,
		play: W.play && playView(W.play),
		level,
		big: BIG,
	};
}
