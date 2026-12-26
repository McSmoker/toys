// The gang (The family business, 12-23): family can't rob family, but goons can. Pickpocketing,
// robbing a player and robbing the pot are their jobs. No DOM, no network: room.js asks, the host's
// loop steps it (step), and every page draws the goons from the routes in the view, like the cop.
//
// - Signing on: a goon writes to you (story.js tells the first), one for every level you climb: none
//   as a Crook, one as a Goon, two as a Henchman, three as a Don. It's free, and it walks up and
//   stays. Fire one and another writes JOIN.again town hours later. Each has a trait (ANIMALS).
// - Pets: a free goon follows its boss around town (the page draws it), and goes out from there.
// - Send: turn to your goon and press E (fps-hud.js): it offers what it could do now (offersOf): your
//   open jobs, the fattest pockets, a pot. Pickpocket from Goon, rob and the pot from Henchman.
// - Walk: the goon walks the street route to the mark, in your gang's colour, for everyone to see. It
//   follows a mark who moves, and gives up after GANG.giveUpS.
// - The job: held GANG.holdS seconds next to the mark (walk off and it fails), then the odds
//   (odds.js) at the goon's spot: only the cop counts against it. A chained wallet catches it. The
//   pot: it waits at the table for the showdown (bank.js snatch).
// - Dice decide for bots, townies and sleepers. (The PUNCH micro is on the shelf: micros.js, test/micros.html.)
// - Fists (Fists and guns, 12-24): a mugging of an awake person is a real fight. A pickpocket sneaks up, and they
//   feel a tug. A robbery is a crew, every free goon its boss has (crewOf), and they see it coming (sneakUp).
//   Standing still for FISTS.holdMs: they take it, no roll. Walking off: they're after them (tug). Reaching the
//   station (safeAt): they go home. The cop sees it: he runs over and jails them all (stepCop). A punch: the fight
//   is on (fight). From then on it runs on the mark's own page (fps-fight.js, combat.js), which tells the host how
//   it stands (beat) and how it ended (endFight): whoever was knocked out goes to jail, whatever came of the rest
//   (settle). Won: FISTS.xp. Lost: they take what they came for, and the mark lies there FISTS.downMs. Ran: they
//   give up. A page that goes quiet: the odds decide.
// - Cards are safe: at a table or in the casino, the bar or the card room nobody is grabbed. Goons wait outside
//   the door for FISTS.waitH town hours (indoors, waitSpot).
// - Bodyguard: a goon told to guard its boss (setGuard) takes no jobs. When its boss is grabbed it steps in by
//   itself, on the boss's page, and the boss can join in. Knocked out: no jail, but FISTS.guardRest town hours
//   before it can again. For a sleeper or a bot, dice: GUARD_ODDS. Everyone sees the bodyguard.
// - Any player who walks up to a goon carrying loot and presses E tackles it: the loot goes back and
//   the goon goes to jail.
// - Home: the goon keeps GANG.cut of the take; the rest is your dirty money, and the crime's XP.
// - Caught: bail at the police desk or its cell (clean cash, gone for good), wait 10–20 town hours, or land in
//   the yard yourself: it walks out with you. Fire a goon to free its slot.
// - The yard: jail is a walled yard with the jailed goons in it. Mouthing off to the walrus at the
//   police desk gets you VISIT_S seconds inside, any time.
import * as Town from './town.js';
import * as Life from './life.js';
import * as Odds from './odds.js';
import * as B from './bank.js';
import * as Items from './items.js';
import { table, tableOf } from './room.js';
import { potSpotOf } from './floor3d.js';
import * as Jobs from './jobs.js';
import * as Combat from './combat.js';
import * as Arms from './arms.js';

export const GANG = {
	cut: 0.3, // the goon keeps this much of a take
	speed: 1.6, // metres a real second (the cop walks 1.5)
	holdS: 4, // seconds next to the mark
	giveUpS: 90, // a mark it can't catch up with in this long: it goes home
	jailHours: [10, 20], // town hours
	bail: { pick: 60, rob: 150, robpot: 200, shoplift: 60, barburg: 100, cage: 150, bankburg: 150, evidence: 200, crack: 150 }, // clean cash
};
export const GUARD_ODDS = 0.5; // dice (a sleeper, a bot): a bodyguard beats whoever grabs its boss
export const FISTS = {
	holdMs: 6000, // you stand still this long with its hand in your pocket: it takes it
	stillM: 0.8, // metres: moved less than this and you're standing still
	chase: 5, // metres a real second when you walk off (you walk 3.2 and hurry 5.5)
	near: 1.7, // metres: close enough to have its hand in your pocket
	sneak: 1.2, // metres a real second for the last sneakM metres, to a spot behind you
	sneakM: 6,
	chaseMs: 90000, // after you this long: it gives up
	seenM: 12, // metres: a crew coming for you, this close, shows itself
	guardRest: 2, // town hours before a bodyguard that was knocked out guards again
	waitH: 3, // town hours outside the door of wherever you play
	copSees: 15, // metres: the cop sees a mugging and comes running
	copRun: 5.5, // metres a real second
	copM: 2.5, // metres: he has them
	graceMs: 500, // a punch thrown in time but still on its way to the host counts
	quietMs: 6000, // no word from the fighter's page in this long: the odds decide
	maxMs: 90000, // a fight that goes on this long: the goon gives up
	xp: 3, // for beating one
	downMs: 5000, // on the ground after a knockout
	safeHours: 1, // town hours after a knockout in which no goon comes for you
};
export const JOIN = { first: 0.1, again: 5 }; // town hours until a goon writes: a new level, a fired goon
// The eight animals and their traits. odds: points added to the getaway at these crimes; night:
// points after 20:00; cut: what it keeps; jail: × its time inside; cop: × what the cop takes off its
// odds; sticky: its loot can't be tackled off it.
export const ANIMALS = {
	gorilla: { trait: "Loot can't be tackled off it", sticky: true },
	croc: { trait: 'Takes a 20% cut, not 30%', cut: 0.2 },
	wolf: { trait: '+10 on robberies', odds: { rob: 0.1, robpot: 0.1 } },
	badger: { trait: 'Half the jail time', jail: 0.5 },
	raccoon: { trait: '+10 on burglaries', odds: { barburg: 0.1, cage: 0.1, bankburg: 0.1, evidence: 0.1, crack: 0.1 } },
	crow: { trait: '+10 on pickpockets', odds: { pick: 0.1 } },
	skunk: { trait: 'The cop costs it only half: nobody gets close', cop: 0.5 },
	bat: { trait: '+10 after 20:00', night: 0.1 },
};
export const ANIMAL_IDS = Object.keys(ANIMALS);
export const VISIT_S = 30; // mouthing off to the walrus: always 30 seconds in the yard, always free
const animalOf = (g) => ANIMALS[g.animal] || {};
const cutOf = (g) => animalOf(g).cut ?? GANG.cut;
const copShareOf = (g) => (g && animalOf(g).cop) ?? 1;
// What goon g's trait adds to the getaway at crime `kind` at town hour h.
function traitOdds(g, kind, h) {
	const A = animalOf(g);
	const hod = ((h % 24) + 24) % 24;
	return ((A.odds && A.odds[kind]) || 0) + (A.night && (hod >= 20 || hod < 6) ? A.night : 0);
}
function withTrait(g, R, kind, h) {
	const bonus = traitOdds(g, kind, h);
	if (!bonus) return R;
	return { ...R, odds: Math.min(Odds.CEIL, R.odds + bonus), reasons: [...R.reasons, `${g.animal} +${Math.round(bonus * 100)}`] };
}
// 'post': one of the boss's own jobs (jobs.js): the goon walks to its spot and rolls its odds.
export const JOBS = ['pick', 'rob', 'robpot', 'post'];
// The crime a goon is on: its posting's crime, or the job itself.
const crimeOf = (g) => (g.kind === 'post' ? g.crime : g.kind);
// The job it's on, while its sender still wants it done.
const jobOf = (room, g) => Jobs.jobById(room.seats[g.boss], g.target);
// Gang colours, by the boss's seat.
export const COLOURS = [['#e0462e', 'red'], ['#3a8ee8', 'blue'], ['#5cc46a', 'green'], ['#eab64e', 'yellow'], ['#b06ae0', 'purple'], ['#e07ab0', 'pink'], ['#40c8c8', 'teal'], ['#f0f0f0', 'white'], ['#a06a3a', 'brown'], ['#9a9a9a', 'grey']];
export const colourOf = (boss) => COLOURS[boss % COLOURS.length];
export const capOf = (level) => level; // one goon for every level climbed

const gangOf = (room) => room.gang || (room.gang = { goons: [], next: 1 });
export const goonsOf = (room, boss) => gangOf(room).goons.filter((g) => g.boss === boss);
export const goonById = (room, id) => gangOf(room).goons.find((g) => g.id === Number(id)) || null;
// Where a goon goes home to: its boss, wherever they are now (the pawn shop if we can't tell).
const home = (room, g) => Life.posOf(room, g.boss) || { x: Town.SPOTS.market.pawn.x, z: Town.SPOTS.market.pawn.z };
const ON_STREET = new Set(['out', 'job', 'back']);
export const onStreet = (g) => ON_STREET.has(g.state);

// ---------- where a goon is ----------

// A walk from `from` through `pts`, started at `at` (ms). Without positions (tests, the simulator)
// the walk is empty: it's there at once.
const walk = (from, to, at, speed = GANG.speed) => ({ from, pts: from && to ? Town.route(from, to) : [], at, speed });
export const walkLength = (r) => (r ? Town.pathLength(r.from || { x: 0, z: 0 }, r.pts) : 0);
// Where goon g stands at `now`: along its walk, or where it waits. { x, z, ry, moving } or null.
export function posAt(g, now) {
	const r = g.route;
	if (!r || !r.from) return g.spot ? { ...g.spot, ry: g.ry || 0, moving: false } : null;
	let d = Math.max(0, ((now - r.at) / 1000) * (r.speed || GANG.speed));
	let p = r.from;
	for (const q of r.pts) {
		const seg = Math.hypot(q.x - p.x, q.z - p.z);
		if (d <= seg) {
			const f = seg ? d / seg : 0;
			return { x: p.x + (q.x - p.x) * f, z: p.z + (q.z - p.z) * f, ry: Math.atan2(-(q.x - p.x), -(q.z - p.z)), moving: true };
		}
		d -= seg;
		p = q;
	}
	return { x: p.x, z: p.z, ry: 0, moving: false };
}
const arrived = (g, now) => !g.route || !g.route.from || ((now - g.route.at) / 1000) * (g.route.speed || GANG.speed) >= walkLength(g.route);
// Where the job is: the mark's spot, or the front of the table.
function targetPos(room, g) {
	if (g.kind === 'post') {
		const P = jobOf(room, g);
		return P ? Town.contactAt(Jobs.placeOf(P)) : null;
	}
	if (g.kind === 'robpot') {
		return table(room, g.target) ? potSpotOf(g.target) : null;
	}
	return Life.posOf(room, g.target);
}
function goTo(g, to, now, speed) {
	const from = g.route && g.route.from ? posAt(g, now) : g.spot || null;
	g.route = walk(from && to ? from : null, to, now, speed);
	if (to) g.spot = to;
}
// Positions known (the page's world, not the tests): the goon has somewhere it stands.
const placed = (g) => !!((g.route && g.route.from) || g.spot);
// A mark a goon can still go after: alive, free, awake (or on a bench), with cash in reach.
const markOk = (room, j, now) => B.pickable(room, -1, now).includes(j) && !safe(room, j, now);
// Knocked out not long ago: left alone for a while.
const safe = (room, j, now) => room.seats[j].safeTo != null && room.seats[j].safeTo > Life.hoursNow(room, now);
export const isDown = (s, now = Date.now()) => !!s && (s.koTo || 0) > now;
// Somebody who can fight a pickpocket with their own hands: a real person, here, awake and on their feet.
const isPerson = (s) => !!s && !s.townie && !String(s.id).startsWith('bot:');
const canFight = (room, j) => isPerson(room.seats[j]) && room.seats[j].connected && !room.seats[j].sleep && !indoors(room, j);
const isMugging = (g) => g.kind === 'pick' || g.kind === 'rob';
const byFists = (room, g) => isMugging(g) && canFight(room, g.target);
// Cards are safe: nobody is grabbed at a table, or inside the casino, the bar or the card room.
const HOUSES = new Set(['casino', 'bar', 'cardroom']);
function indoors(room, j) {
	const q = Life.posOf(room, j);
	return !!tableOf(room, j) || (!!q && HOUSES.has(Town.areaAt(q.x, q.z)));
}
// Where the k-th of a crew waits for them: outside that door (or a few steps from a table out of doors).
function waitSpot(room, j, k) {
	const q = Life.posOf(room, j);
	if (!q) return null;
	const b = Town.BUILDINGS[Town.areaAt(q.x, q.z)];
	if (!b) return { x: q.x + 2.5 + 0.9 * k, z: q.z + 1 };
	const d = Town.doorOf(Town.areaAt(q.x, q.z));
	return { x: d.x + 1.3 + 0.9 * k, z: d.z + (b.front === 'south' ? 0.5 : -0.5) };
}
// Where a goon won't follow: inside the police station.
export const safeAt = (q) => Town.areaAt(q.x, q.z) === 'police';
// Where the cop is: on his beat, or running to a mugging. G: the gang, or its view.
const fresh = (g) => Combat.animal(g.animal).hp; // its health when nothing has happened to it
export const copNow = (G, now, h) => (G && G.cop && posAt(G.cop, now)) || Town.copAt(h);
// The nearest help from q, with the cop at c: { x, z, d, cop: him, not the station }.
export function refuge(q, c) {
	const far = (p, cop) => ({ x: p.x, z: p.z, cop, d: Math.hypot(p.x - q.x, p.z - q.z) });
	return [far(c, true), far(Town.doorOf('police'), false)].sort((a, b) => a.d - b.d)[0];
}

// ---------- signing on ----------

// A new goon for seat i: free at once, at its boss's heel.
export function addGoon(room, i, animal = null) {
	const G = gangOf(room);
	const g = { id: G.next++, boss: i, animal, state: 'idle', route: null, spot: null };
	G.goons.push(g);
	return g;
}
// Every tick: a boss with room in the gang hears from a goon, and it's there. Returns the ones that
// joined: [[seat, goon]] (story.js writes their first message).
export function recruit(room, now = Date.now()) {
	const h = Life.hoursNow(room, now);
	const out = [];
	room.seats.forEach((s, i) => {
		if (!s || s.townie || s.dead) return;
		const have = goonsOf(room, i);
		if (have.length >= capOf(B.levelOf(B.xpOf(s)))) return void (s.goonAt = null);
		if (s.goonAt == null) s.goonAt = h + JOIN.first;
		if (h < s.goonAt || B.jailed(s, now)) return;
		s.goonAt = null;
		// Never two of the same animal in one gang.
		const pool = ANIMAL_IDS.filter((a) => !have.some((g) => g.animal === a));
		out.push([i, addGoon(room, i, pool[room.rand(pool.length)])]);
	});
	return out;
}
// The walrus at the front desk: mouth off and he books you, always 30 seconds and always free. A goon
// of yours doing time walks out with you.
export function mouthOff(room, i, now = Date.now()) {
	const s = room.seats[i];
	if (!s || s.dead) throw new Error("You can't right now.");
	if (B.jailed(s, now)) throw new Error("You're already inside.");
	if (B.busy(room, i) || room.tables.some((t) => t.g.seats[i])) throw new Error('Get up from the table first.');
	Life.needAt(room, i, 'police', 'Mouthing off');
	if (Jobs.playing(room, i)) throw new Error("You're in the middle of a job.");
	if (s.sleep) Life.wake(room, i, now);
	s.jailUntil = now + VISIT_S * 1000;
	s.visit = true;
	return s.jailUntil;
}

// Knocked out as a bodyguard not long ago.
const resting = (room, g, now) => g.restTo != null && g.restTo > Life.hoursNow(room, now);
// Seat i's bodyguard, or null.
export const guardOf = (room, i, now = Date.now()) => goonsOf(room, i).find((g) => g.guard && g.state === 'idle' && !resting(room, g, now)) || null;
const isFree = (g) => g.state === 'idle' && !g.guard;
// Goon `id` guards its boss from now on (one at a time), or goes back to being free for jobs.
export function setGuard(room, i, id, on) {
	const g = goonById(room, id);
	if (!g || g.boss !== i) throw new Error('Not one of yours.');
	if (g.state !== 'idle') throw new Error('That goon is busy.');
	for (const x of goonsOf(room, i)) x.guard = false;
	g.guard = on;
}
// A robbery is a crew: every free goon goes, and `crew` is the id of the one that leads (it does the
// robbing, and everything below is kept on it). A pickpocket is a crew of one.
const leads = (g) => g.crew == null || g.crew === g.id;
const crewOf = (room, g) => (g.crew == null ? [g] : gangOf(room).goons.filter((x) => x.crew === g.crew && (x.state === 'out' || x.state === 'job')));
// The goon that has seat i by the collar right now (the crew's leader), or null.
// (With two crews at once it's the one they're fighting, or else whoever came first; the other waits its turn.)
function grabOf(room, i) {
	const all = gangOf(room).goons.filter((g) => g.state === 'job' && isMugging(g) && leads(g) && g.target === i);
	return all.find((g) => g.brawl) || all[0] || null;
}
// A pickpocket sneaking up on seat i, close enough to hear, or a crew coming for them; or null.
const sneakOf = (room, i) => gangOf(room).goons.find((g) => g.state === 'out' && g.sneak && leads(g) && g.target === i && byFists(room, g)) || null;
// The goon seat i is in a real fight with (the crew's leader), or null.
const brawlOf = (room, i) => gangOf(room).goons.find((g) => g.state === 'job' && g.brawl && g.target === i) || null;
export const brawling = (room, i) => !!brawlOf(room, i);
// A fight starts: seat i hits one of them, or (alone) their bodyguard steps in and they keep their hands down.
export function fight(room, i, alone = false, now = Date.now()) {
	const s = room.seats[i];
	const g = grabOf(room, i) || sneakOf(room, i);
	if (!s || !g) throw new Error('Too late: nobody has hold of you now.');
	if (g.brawl) return;
	if (s.dead || B.jailed(s, now) || !byFists(room, g)) throw new Error("You can't right now.");
	const guard = guardOf(room, i, now);
	if (alone && !guard) throw new Error('You have no bodyguard.');
	for (const x of crewOf(room, g)) {
		stand(x, now);
		Object.assign(x, { state: 'job', jobAt: now, sneak: null, ko: false });
	}
	g.brawl = { at: now, heard: now, goons: {}, me: alone ? 'out' : 'idle', joined: !alone, guard: guard ? guard.id : null, ally: null };
}
// How seat i's fight stands, from their page about 10 times a second:
// { goons: [[id, x, z, facing, state, heavy, health]], ally: the same or null, me: state or 'out', hp }.
// Their health can only go down, and a goon that's down stays down.
const STATES = new Set(['idle', 'jab', 'heavy', 'windup', 'strike', 'aim', 'reload', 'stagger', 'floor', 'down', 'block', 'out']);
export function beat(room, i, m, now = Date.now()) {
	if (m && Jobs.playing(room, i)) return Jobs.beat(room, i, m, now);
	const g = brawlOf(room, i);
	if (!g || !m) return;
	const B2 = g.brawl;
	B2.heard = now;
	hurtTo(room, i, m.hp, now);
	B2.me = STATES.has(m.me) ? m.me : 'idle';
	if (B2.me !== 'out') B2.joined = true;
	const n = (x, lo, hi) => (Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : null);
	const clean = (a) => {
		const [id, x, z, ry, st, big, hp] = Array.isArray(a) ? a : [];
		const at = [n(x, -180, 80), n(z, -40, 60), n(ry, -10, 10)];
		return at.includes(null) || !STATES.has(st) ? null : [Number(id), ...at, st, big ? 1 : 0, n(hp, 0, 200) ?? 100];
	};
	const L = crewOf(room, g);
	for (const a of Array.isArray(m.goons) ? m.goons.slice(0, 8) : []) {
		const c = clean(a);
		const x = c && L.find((y) => y.id === c[0]);
		if (!x) continue;
		B2.goons[x.id] = c;
		if (c[6] <= 0) x.ko = true;
		x.spot = { x: c[1], z: c[2] };
	}
	const c = clean(m.ally);
	if (c && c[0] === B2.guard) B2.ally = c;
}
function hurtTo(room, i, hp, now) {
	if (!Number.isFinite(hp)) return;
	const h = Life.hoursNow(room, now);
	const s = room.seats[i];
	Life.setHealth(s, Math.min(hp, Life.healthOf(s, h)), h);
}
// Every fight going on, for the other pages to draw: [seat, how each goon stands, the fighter's state, their bodyguard].
export const brawls = (room) => gangOf(room).goons.filter((g) => g.state === 'job' && g.brawl && Object.keys(g.brawl.goons).length).map((g) => [g.target, Object.values(g.brawl.goons), g.brawl.me, g.brawl.ally]).concat(Jobs.brawls(room));

// A mugging is over. Whoever was knocked out goes to jail (rest 'jail': all of them). The others:
// 'home' with nothing, 'take' what they came for, 'dice' for it, or 'stay' on the mark.
function settle(room, g, now, rest, why = 'beaten') {
	const L = crewOf(room, g);
	const b = g.brawl;
	const { target, boss, kind } = g;
	const mark = room.seats[target];
	const guard = b && b.guard != null ? goonById(room, b.guard) : null;
	if (guard && b.ally && b.ally[6] <= 0) guard.restTo = Life.hoursNow(room, now) + FISTS.guardRest;
	const down = L.filter((x) => x.ko || rest === 'jail');
	const up = L.filter((x) => !down.includes(x));
	for (const x of L) Object.assign(x, { crew: up.length > 1 && up.includes(x) ? up[0].id : null, ko: false, brawl: null, tug: null, sneak: null, wait: null });
	for (const x of down) {
		jailGoon(room, x, now, why);
		B.noteCrime(room, boss, { kind, goon: true, ok: false, beaten: true, victim: mark ? mark.name : undefined });
	}
	if (rest === 'stay') for (const x of up) x.jobAt = now;
	else {
		if (up.length && (rest === 'take' || rest === 'dice')) doJob(room, up[0], now, rest === 'take');
		for (const x of up) {
			x.crew = null;
			if (x.state === 'job' || x.state === 'out') goHome(room, x, now);
		}
	}
	return { down, up };
}
// What everyone involved hears of it. n: how many.
function tell(room, kind, L, on, more = {}) {
	const { boss, animal } = L[0];
	B.noteNews(room, { kind, boss, animal, n: L.length, colour: colourOf(boss)[1], on, only: [on, boss], ...more });
}
// how: 'won', 'lost', 'ran', or 'guard' (their bodyguard is down, and they never joined in), as seat i's page saw it.
export function endFight(room, i, how, hp, now = Date.now()) {
	const g = brawlOf(room, i);
	if (!g || !['won', 'lost', 'ran', 'guard'].includes(how)) return; // over already
	const s = room.seats[i];
	const { joined, guard, ally } = g.brawl;
	const { boss } = g;
	hurtTo(room, i, hp, now);
	if (how === 'guard' && ally) ally[6] = 0;
	if (how === 'won') {
		for (const x of crewOf(room, g)) x.ko = true;
		const xp = joined ? FISTS.xp : 0;
		const levelUp = xp ? B.earnXp(room, i, xp) : null;
		const { down } = settle(room, g, now, 'home');
		tell(room, 'goonBeaten', down, i, { guard: joined ? null : (goonById(room, guard) || {}).animal || 'goon', xp, levelUp });
		return;
	}
	if (how === 'lost') {
		const h = Life.hoursNow(room, now);
		Life.setHealth(s, Town.HEALTH_UP, h);
		s.koTo = now + FISTS.downMs;
		s.safeTo = h + FISTS.safeHours;
	}
	const { down, up } = settle(room, g, now, { lost: 'take', ran: 'home', guard: 'stay' }[how]);
	if (down.length) tell(room, 'goonBeaten', down, i, { only: [boss] });
	if (up.length && how === 'ran') tell(room, 'goonLost', up, i);
}
// They give up on their mark, who reached the station or got away: home with nothing.
function shaken(room, g, now, more = {}) {
	const { target, boss } = g;
	const { down, up } = settle(room, g, now, 'home');
	if (down.length) tell(room, 'goonBeaten', down, target, { only: [boss] });
	if (up.length) tell(room, 'goonLost', up, target, more);
}
// It stops where it is.
function stand(g, now) {
	const p = posAt(g, now);
	if (p) g.spot = { x: p.x, z: p.z };
	g.route = null;
}
// Where the k-th of a crew stands round its mark at q.
const RING = [[0, 0], [1.4, 0.6], [-1.4, 0.6], [0, -1.6], [1.6, -0.9], [-1.6, -0.9]];
function around(q, k) {
	const [dx, dz] = RING[k % RING.length];
	const p = { x: q.x + dx, z: q.z + dz };
	return Town.areaAt(p.x, p.z) === Town.areaAt(q.x, q.z) ? p : { x: q.x, z: q.z };
}
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// Keeps goon x on its way to `to`. (Every new way goes out to all the pages, so not on every step.)
function chase(x, to, now) {
	if (x.route && (now - x.route.at < 400 || gap(x.spot, to) < 1)) return false;
	goTo(x, to, now, FISTS.chase);
	return true;
}
// Goons with hold of somebody awake, before any punch: they take the money only if the mark stands still
// for FISTS.holdMs. Walk off and they're after you, until you reach the law or they have had enough.
// True if anything changed.
function tug(room, g, now) {
	const q = Life.posOf(room, g.target);
	const p = posAt(g, now);
	const T = g.tug || (g.tug = { at: now, since: g.jobAt, x: q ? q.x : 0, z: q ? q.z : 0 });
	if (q && safeAt(q)) return (shaken(room, g, now, { law: true }), true);
	if (now - T.at > FISTS.chaseMs) return (shaken(room, g, now), true);
	let changed = false;
	if (p && q) crewOf(room, g).forEach((x, k) => {
		const at = k && posAt(x, now);
		if (at && gap(at, around(q, k)) > 1 && chase(x, around(q, k), now)) changed = true;
	});
	const away = p && q ? gap(p, q) : 0;
	if (q && gap(q, T) > FISTS.stillM) Object.assign(T, { x: q.x, z: q.z, since: now });
	if (away > FISTS.near) {
		T.since = now;
		return chase(g, { x: q.x, z: q.z }, now) || changed;
	}
	if (g.route && away < 1.3) (stand(g, now), (changed = true));
	if (now - T.since < FISTS.holdMs + FISTS.graceMs) return changed;
	settle(room, g, now, 'take');
	return true;
}
// The last metres to somebody awake. A pickpocket: slowly, to a spot behind their back. A crew doesn't hide.
// True if anything changed.
function sneakUp(room, g, now) {
	const p = posAt(g, now);
	const q = Life.posOf(room, g.target);
	const rob = g.kind === 'rob';
	const close = !!p && !!q && byFists(room, g) && gap(p, q) < (rob ? FISTS.seenM : FISTS.sneakM);
	if (rob) {
		if (close === !!g.sneak) return false;
		g.sneak = close ? { x: q.x, z: q.z } : null;
		return true;
	}
	if (!close) {
		if (!g.sneak) return false;
		g.sneak = null;
		if (q) goTo(g, q, now);
		return true;
	}
	if (g.sneak && (now - g.route.at < 500 || gap(g.sneak, q) < 1)) return false;
	const b = { x: q.x + Math.sin(q.ry || 0), z: q.z + Math.cos(q.ry || 0) };
	g.sneak = { x: q.x, z: q.z };
	goTo(g, Town.areaAt(b.x, b.z) === Town.areaAt(q.x, q.z) ? b : { x: q.x, z: q.z }, now, FISTS.sneak);
	return true;
}
// One step of a mugging, from the walk over to the end; g leads it. True if anything changed.
function mug(room, g, now) {
	const L = crewOf(room, g);
	const q = Life.posOf(room, g.target);
	const o = room.seats[g.target];
	if (g.brawl) {
		const b = g.brawl;
		if (!o || !o.connected || now - b.heard > FISTS.quietMs) settle(room, g, now, 'dice'); // their page went quiet
		else if (room.ended || o.dead || B.jailed(o, now)) settle(room, g, now, 'home');
		else if (q && safeAt(q)) shaken(room, g, now, { law: true });
		else if (now - b.at > FISTS.maxMs) shaken(room, g, now);
		else if (indoors(room, g.target)) settle(room, g, now, 'stay'); // in at the door: they wait outside
		else return false;
		return true;
	}
	if (!markOk(room, g.target, now) || (g.state === 'out' && g.wait == null && now - g.sentAt > GANG.giveUpS * 1000)) {
		settle(room, g, now, 'home');
		return true;
	}
	if (indoors(room, g.target)) {
		if (g.wait == null) {
			const hurry = g.state === 'job' ? FISTS.chase : undefined;
			L.forEach((x, k) => {
				if (placed(x)) goTo(x, waitSpot(room, g.target, k), now, hurry);
				Object.assign(x, { state: 'out', wait: now, tug: null, sneak: null });
			});
			return true;
		}
		if (now - g.wait <= FISTS.waitH * Town.HOUR_MS) return false;
		const { target, boss } = g;
		tell(room, 'goonLost', settle(room, g, now, 'home').up, target, { waited: true, only: [boss] });
		return true;
	}
	const go = () => L.forEach((x, k) => goTo(x, q && placed(x) ? around(q, k) : q, now));
	if (g.wait != null) {
		for (const x of L) Object.assign(x, { wait: null, sentAt: now }); // there they are
		go();
		return true;
	}
	if (g.state === 'out') {
		const changed = sneakUp(room, g, now);
		if (!arrived(g, now)) return changed;
		const p = posAt(g, now);
		if (p && q && gap(p, q) > Town.REACH + 0.5) {
			g.sneak = null; // the mark moved on: after them
			go();
			return true;
		}
		stand(g, now);
		for (const x of L) Object.assign(x, { state: 'job', jobAt: now, tug: null, sneak: null });
		// Dice: a bodyguard steps in, once a visit. (Awake, it really fights: fps-fight.js.)
		const guard = g.guarded || byFists(room, g) ? null : guardOf(room, g.target, now);
		g.guarded = true;
		if (guard && room.rand(1000) < GUARD_ODDS * 1000) {
			const { target } = g;
			g.ko = true;
			tell(room, 'goonBeaten', settle(room, g, now, 'home').down, target, { guard: guard.animal || 'goon', xp: 0, levelUp: null });
		}
		return true;
	}
	if (Jobs.playing(room, g.target) || (isPerson(o) && grabOf(room, g.target) !== g)) {
		g.jobAt = now; // their hands are full with a job of their own: it waits, so they get their chance
		g.tug = null;
		return false;
	}
	if (byFists(room, g)) {
		if (g.dozed) (g.dozed = false), (g.jobAt = now); // they woke up: their six seconds start now
		return tug(room, g, now);
	}
	g.dozed = true;
	if (g.spot && q && gap(g.spot, q) > Town.REACH + 1) {
		for (const x of L) x.state = 'out'; // they walked off in the middle of it: after them again
		go();
		return true;
	}
	if (now - g.jobAt < GANG.holdS * 1000) return false;
	settle(room, g, now, 'dice');
	return true;
}

// ---------- the cop and a mugging ----------
// He walks his beat by the clock alone (town.js). When he sees goons with hold of somebody awake he runs over
// and jails the lot, then goes back to where the beat has got to. G.cop: { seat (who he's helping), route, spot,
// until, back }, or null on the beat. True if anything changed.
// A pistol went off at p, in seat i's hand: he comes running if he's near enough.
export function heardShot(room, i, p, near, now) {
	const G = gangOf(room);
	const at = copNow(G, now, Life.hoursNow(room, now));
	if (gap(at, p) > near) return;
	if (!G.cop) G.cop = { seat: null, spot: { x: at.x, z: at.z }, route: null, until: 0 };
	if (G.cop.seat == null) (stand(G.cop, now), (G.cop.until = 0));
	G.cop.after = { seat: i, x: p.x, z: p.z, until: now + 25000 };
}
function stepCop(room, now) {
	const G = gangOf(room);
	const h = Life.hoursNow(room, now);
	const at = copNow(G, now, h);
	if (!G.cop || G.cop.seat == null) {
		const after = G.cop ? G.cop.after : null;
		const seen = G.goons.find((x) => {
			const q = x.state === 'job' && isMugging(x) && leads(x) && byFists(room, x) && Life.posOf(room, x.target);
			return q && gap(at, q) <= FISTS.copSees && Town.canSee({ x: at.x, z: at.z }, q, h);
		});
		if (seen) {
			G.cop = { seat: seen.target, spot: { x: at.x, z: at.z }, route: null, after };
			return true;
		}
	}
	const c = G.cop;
	if (!c) return false;
	if (c.seat != null) {
		const g = grabOf(room, c.seat);
		const q = Life.posOf(room, c.seat);
		const done = (ms) => {
			stand(c, now);
			Object.assign(c, { seat: null, until: now + ms });
			return true;
		};
		if (!g || !q || !byFists(room, g)) return done(1500);
		if (gap(at, q) > FISTS.copM) {
			if (c.route && (now - c.route.at < 400 || gap(c.spot, q) < 1)) return false;
			goTo(c, { x: q.x, z: q.z }, now, FISTS.copRun);
			return true;
		}
		const on = c.seat;
		tell(room, 'goonCop', settle(room, g, now, 'jail', 'cop').down, on);
		return done(4000);
	}
	if (now < c.until) return false;
	if (c.after) {
		// A shot he heard: to whoever has a pistol in their hand, or to where it came from.
		const { seat, x, z, until } = c.after;
		const q = Life.posOf(room, seat);
		const armed = q && Arms.holding(room, seat, now) === 'pistol' && Town.OUTDOORS.has(Town.areaAt(q.x, q.z)) && !brawling(room, seat);
		if (armed && gap(at, q) <= FISTS.copM) {
			stand(c, now);
			Object.assign(c, { after: null, until: now + 3000 });
			Arms.caught(room, seat, now);
			return true;
		}
		const to = armed ? { x: q.x, z: q.z } : { x, z };
		if (now > until || (!armed && gap(at, to) <= FISTS.copM)) {
			stand(c, now);
			Object.assign(c, { after: null, until: now + 2500 });
			return true;
		}
		if (c.route && (now - c.route.at < 400 || gap(c.spot, to) < 1)) return false;
		goTo(c, to, now, FISTS.copRun);
		return true;
	}
	if (c.route && !arrived(c, now)) return false;
	const beat = Town.copAt(h);
	if (c.route && gap(at, beat) < 1.5) G.cop = null;
	else goTo(c, { x: beat.x, z: beat.z }, now, 3);
	return true;
}

// Who seat i could send a goon after: { players, tables }.
export function marks(room, i, now = Date.now()) {
	const busy = new Set(gangOf(room).goons.filter((g) => onStreet(g)).map((g) => `${g.kind}:${g.target}`));
	return {
		players: B.pickable(room, i, now).filter((j) => !safe(room, j, now) && !busy.has(`pick:${j}`) && !busy.has(`rob:${j}`)),
		tables: B.robbable(room, i).filter((id) => !busy.has(`robpot:${id}`)),
	};
}

// What the boss's phone shows before sending: the true odds at the mark's spot, with the reasons,
// and how much the job would take. Same sum doJob makes when the goon gets there.
// `goon`: which one would go (the first one free if left out): its trait counts.
export function preview(room, i, kind, target, now = Date.now(), goon = null) {
	const C = B.crimeSpec(room, kind);
	if (!C) return null;
	let at;
	let take = 0;
	if (kind === 'robpot') {
		at = table(room, target) && Life.posOf(room, i) ? potSpotOf(target) : null;
		take = null; // the pot isn't known until the showdown
	} else {
		at = Life.posOf(room, target);
		const o = room.seats[target];
		take = o ? Math.min(B.reachOf(room, target), Math.max(C.min, Math.floor(B.inHandOf(o) * C.share))) : 0;
	}
	const g = goon || goonsOf(room, i).find(isFree);
	const R = B.riskOf(room, i, C, now, { at: at || undefined, copShare: copShareOf(g) });
	const T = g ? withTrait(g, R, kind, Life.hoursNow(room, now)) : R;
	if (kind !== 'robpot' && guardOf(room, target, now)) return { odds: T.odds * (1 - GUARD_ODDS), reasons: [...T.reasons, `a bodyguard: stops ${Math.round(GUARD_ODDS * 100)}%`], take };
	return { odds: T.odds, reasons: T.reasons, take };
}

// What goon g could go and do right now, for the menu it opens when its boss presses E: their open
// jobs, the OFFERS fattest pockets, and a pot. Each with this goon's own true odds.
export const OFFERS = 3;
function offersOf(room, i, g, M, level, now) {
	const can = (k) => {
		const C = B.crimeSpec(room, k);
		return C && C.level <= level;
	};
	const out = [];
	for (const t of Object.values(Jobs.bookOf(room.seats[i]).threads)) {
		const P = t.job;
		if (!P || P.practice || P.goon != null || !can(P.kind)) continue;
		if (P.kind === 'crack' && !Items.crackable(room, i).length) continue;
		const C = B.crimeSpec(room, P.kind);
		const R = withTrait(g, B.riskOf(room, i, C, now, { at: Town.contactAt(Jobs.placeOf(P)), copShare: copShareOf(g), broken: B.brokenAt(room, P.kind, now) }), P.kind, Life.hoursNow(room, now));
		out.push({ kind: 'post', target: P.id, who: P.who, title: C.title, big: !!P.big, odds: R.odds, reasons: R.reasons, take: C.take ? C.take.map((n) => Math.round(n * (P.big ? Jobs.BIG.mult : 1))) : null });
	}
	const marks = M.players.slice().sort((a, b) => B.inHandOf(room.seats[b]) - B.inHandOf(room.seats[a])).slice(0, OFFERS);
	for (const j of marks) for (const k of ['pick', 'rob']) if (can(k)) out.push({ kind: k, target: j, ...preview(room, i, k, j, now, g), awake: isPerson(room.seats[j]) && room.seats[j].connected && !room.seats[j].sleep, waits: indoors(room, j), crew: k === 'rob' ? goonsOf(room, i).filter(isFree).length : 1 });
	if (can('robpot')) for (const id of M.tables) out.push({ kind: 'robpot', target: id, title: (table(room, id) || {}).title, ...preview(room, i, 'robpot', id, now, g) });
	return out;
}

// Send goon `id` (or the first one free) on job `kind` at `target` (a seat, or a table id).
export function send(room, i, kind, target, id = null, now = Date.now()) {
	const P = kind === 'post' ? Jobs.jobById(room.seats[i], target) : null;
	if (kind === 'post' && !P) throw new Error('That job is gone.');
	if (P && P.practice) throw new Error('This one you do yourself.');
	const C = B.crimeSpec(room, P ? P.kind : kind);
	if (!C || !JOBS.includes(kind)) throw new Error('Goons take crime jobs, pick pockets, rob people and rob the pot.');
	const why = B.crimeBlock(room, i, now);
	if (why) throw new Error(why);
	const s = room.seats[i];
	if (B.levelOf(B.xpOf(s)) < C.level) throw new Error(`${C.title} opens up at ${B.LEVELS[C.level][0]} (${B.LEVELS[C.level][1]} XP).`);
	const g = id != null ? goonById(room, id) : goonsOf(room, i).find(isFree);
	if (!g || g.boss !== i) throw new Error(goonsOf(room, i).length ? 'No goon of yours is free.' : 'You have no goons yet. One writes to you at every level.');
	if (g.state !== 'idle') throw new Error('That goon is busy.');
	if (g.guard) throw new Error('That goon is your bodyguard: let it off first.');
	const M = marks(room, i, now);
	if (P) {
		if (P.goon != null) throw new Error('A goon of yours is on it already.');
		if (Jobs.playing(room, i)) throw new Error("You're in the middle of a job.");
		if (P.kind === 'crack' && !Items.crackable(room, i).length) throw new Error('No lockbox at the motel has anything in it.');
		P.goon = g.id;
		target = P.id;
	} else if (kind === 'robpot') {
		target = String(target);
		if (!M.tables.includes(target)) throw new Error('There is no hand going there to rob.');
	} else {
		target = Number(target);
		if (target === s.lastMark && room.seats[target]) throw new Error(`You just went after ${room.seats[target].name}: pick someone else this time.`);
		if (!M.players.includes(target)) throw new Error("Your goon can't get near them right now.");
		s.lastMark = target;
	}
	s.jobs = (s.jobs || 0) + 1;
	// It peels off from its boss's heel.
	// (A robbery: every other free goon comes along, one behind the other.)
	const L = kind === 'rob' ? [g, ...goonsOf(room, i).filter((x) => x !== g && isFree(x))] : [g];
	const to = targetPos(room, Object.assign(g, { kind, target }));
	L.forEach((x, k) => {
		const from = Life.posOf(room, i) ? home(room, x) : null;
		Object.assign(x, { state: 'out', kind, crime: P ? P.kind : null, title: P ? `${P.who}'s job: ${C.title.toLowerCase()}` : null, target, sentAt: now, loot: null, brawl: null, guarded: false, dozed: false, ko: false, tug: null, sneak: null, wait: null, crew: L.length > 1 ? g.id : null, route: null, spot: from && { x: from.x, z: from.z } });
		goTo(x, x.spot && to ? (isMugging(x) ? around(to, k) : to) : null, now + k * 500); // (no positions: the tests, the simulator)
	});
	return g;
}

export const bailOf = (g) => GANG.bail[crimeOf(g)] || GANG.bail.pick;
export function bail(room, i, id, now = Date.now()) {
	const g = goonById(room, id);
	if (!g || g.boss !== i) throw new Error('Not one of yours.');
	if (g.state !== 'jail') throw new Error("That goon isn't in jail.");
	const price = bailOf(g);
	if (B.cash(room.seats[i]) < price) throw new Error(`Bail is ${price} in clean cash.`);
	B.spendCash(room, i, price, -1);
	free(g);
	return price;
}
export function fire(room, i, id, now = Date.now()) {
	const g = goonById(room, id);
	if (!g || g.boss !== i) throw new Error('Not one of yours.');
	if (onStreet(g)) throw new Error('Wait until it is back.');
	gangOf(room).goons = gangOf(room).goons.filter((x) => x !== g);
	room.seats[i].goonAt = Life.hoursNow(room, now) + JOIN.again;
}

// ---------- the street ----------

function free(g) {
	Object.assign(g, { state: 'idle', route: null, spot: null, loot: null, brawl: null, crew: null, ko: false, wait: null, jailUntil: 0, kind: g.kind });
}
function goHome(room, g, now) {
	const P = g.kind === 'post' ? jobOf(room, g) : null;
	if (P && P.goon === g.id) P.goon = null; // gave up: the job is still open
	g.state = 'back';
	g.tug = g.sneak = g.wait = null;
	goTo(g, placed(g) ? home(room, g) : null, now);
}
// Caught at a job or tackled: the jail.
function jailGoon(room, g, now, why) {
	g.state = 'jail';
	g.tug = g.sneak = null;
	g.route = null;
	g.spot = null;
	g.loot = null;
	g.why = why;
	const [a, b] = GANG.jailHours;
	g.jailUntil = now + Math.round((a + room.rand(b - a + 1)) * Town.HOUR_MS * (animalOf(g).jail ?? 1));
}
const words = (boss) => `a goon in ${colourOf(boss)[1]}`;

// The job, after the hold: the chain, then the odds at the goon's spot.
// `sure`: the mark fought it and lost, so there's no roll.
function doJob(room, g, now, sure = false) {
	const C = B.crimeSpec(room, g.kind);
	const o = room.seats[g.target];
	if (!o || o.dead || B.jailed(o, now)) return goHome(room, g, now);
	const want = Math.min(B.reachOf(room, g.target), Math.max(C.min, Math.floor(B.inHandOf(o) * C.share)));
	if (want <= 0) return goHome(room, g, now);
	if (g.kind === 'pick' && Items.use(o, 'chain')) {
		jailGoon(room, g, now, 'chain');
		B.noteNews(room, { kind: 'goonChained', boss: g.boss, colour: colourOf(g.boss)[1], on: g.target, only: [g.target, g.boss] });
		B.noteCrime(room, g.boss, { kind: g.kind, goon: true, ok: false, chained: true, victim: o.name });
		return;
	}
	const R = withTrait(g, B.riskOf(room, g.boss, C, now, { at: posAt(g, now) || undefined, copShare: copShareOf(g) }), g.kind, Life.hoursNow(room, now));
	g.odds = R.odds;
	if (sure || room.rand(1000) < R.odds * 1000) {
		B.stealFrom(room, g.target, want);
		g.loot = { amount: want, from: [[g.target, want]] };
		if (g.kind === 'pick') B.noteNews(room, { kind: 'picked', amount: want, seat: -1, goon: g.id, colour: colourOf(g.boss)[1], only: [g.target] });
		else B.noteNews(room, { kind: 'robbed', seat: -1, goon: g.id, colour: colourOf(g.boss)[1], on: g.target, amount: want });
		B.noteNews(room, { kind: 'goonGot', boss: g.boss, crime: C.title, on: g.target, amount: want, only: [g.boss] });
		goHome(room, g, now);
		return;
	}
	jailGoon(room, g, now, 'caught');
	B.noteNews(room, { kind: 'goonCaught', boss: g.boss, colour: colourOf(g.boss)[1], crime: C.title, on: g.target, only: [g.target, g.boss] });
	B.noteCrime(room, g.boss, { kind: g.kind, goon: true, ok: false, victim: o.name, odds: R.odds, reasons: R.reasons });
}

// One of the boss's jobs, after the hold: the odds at the goon's spot. Done:
// the take (a lockbox's cash, or the crime's range) as loot. Either way the job is over (jobs.js).
function doPost(room, g, now) {
	const P = jobOf(room, g);
	const C = B.crimeSpec(room, g.crime);
	const s = room.seats[g.boss];
	const over = (ok, amount = 0) => Jobs.settle(room, g.boss, P.who, { ok, kind: P.kind, big: P.big, amount, goon: g.animal || 'goon' }, now);
	if (!P || !C || !s) return goHome(room, g, now);
	let victim = -1;
	if (g.crime === 'crack') {
		victim = Items.crackable(room, g.boss).sort((a, b) => room.seats[b].stash - room.seats[a].stash)[0] ?? -1;
		if (victim < 0) return goHome(room, g, now);
	}
	const at = posAt(g, now) || undefined;
	const R = withTrait(g, B.riskOf(room, g.boss, C, now, { at, copShare: copShareOf(g), broken: B.brokenAt(room, g.crime, now) }), g.crime, Life.hoursNow(room, now));
	g.odds = R.odds;
	if (room.rand(1000) < R.odds * 1000) {
		let amount;
		if (victim >= 0) {
			amount = room.seats[victim].stash;
			room.seats[victim].stash = 0;
			B.noteNews(room, { kind: 'cracked', amount, only: [victim] });
		} else amount = Math.round((C.take[0] + room.rand(Math.floor((C.take[1] - C.take[0]) / 10) + 1) * 10) * (P.big ? Jobs.BIG.mult : 1));
		over(true, amount);
		g.loot = { amount, from: victim >= 0 ? [[victim, amount]] : [] };
		B.noteNews(room, { kind: 'goonGot', boss: g.boss, crime: C.title, on: -1, amount, only: [g.boss] });
		return goHome(room, g, now);
	}
	over(false);
	jailGoon(room, g, now, 'caught');
	B.noteNews(room, { kind: 'goonCaught', boss: g.boss, colour: colourOf(g.boss)[1], crime: C.title, job: g.title, only: [g.boss] });
	B.noteCrime(room, g.boss, { kind: g.crime, goon: true, ok: false, odds: R.odds, reasons: R.reasons, job: g.title });
}

// The pot: bank.js snatch calls this when the showdown comes.
export function potDone(room, id, { ok, pot, put, title }, now = Date.now()) {
	const g = goonById(room, id);
	if (!g) return;
	if (!pot) return goHome(room, g, now);
	if (ok) {
		g.loot = { amount: pot, from: put };
		B.noteNews(room, { kind: 'potRobbed', table: title, amount: pot, goon: g.id, colour: colourOf(g.boss)[1] });
		return goHome(room, g, now);
	}
	jailGoon(room, g, now, 'caught');
	B.noteNews(room, { kind: 'goonCaught', boss: g.boss, colour: colourOf(g.boss)[1], crime: 'Rob the pot', table: title, only: [g.boss] });
	B.noteCrime(room, g.boss, { kind: 'robpot', goon: true, ok: false, table: title });
}

// Home with the loot: the goon's cut, the rest dirty for the boss, and the XP.
function payOff(room, g, now) {
	const C = B.crimeSpec(room, crimeOf(g));
	const s = room.seats[g.boss];
	const L = g.loot;
	const kind = crimeOf(g);
	free(g);
	if (!L || !s) return;
	const cut = Math.round(L.amount * cutOf(g));
	const net = L.amount - cut;
	B.gainDirtyFor(room, g.boss, net);
	const up = B.earnXp(room, g.boss, C.xp);
	const victim = L.from.length === 1 && room.seats[L.from[0][0]] ? room.seats[L.from[0][0]].name : undefined;
	B.noteCrime(room, g.boss, { kind, goon: true, ok: true, amount: net, cut, xp: C.xp, levelUp: up, victim });
}

// A player tackles goon `id`: the loot goes back, the goon to jail.
export function tackle(room, i, id, now = Date.now()) {
	const s = room.seats[i];
	const g = goonById(room, id);
	if (!s || !g) throw new Error('Tackle whom?');
	if (g.boss === i) throw new Error("That's your own goon.");
	if (g.state !== 'back' || !g.loot) throw new Error('That goon carries nothing: only a goon with loot can be stopped.');
	if (animalOf(g).sticky) throw new Error("It's a gorilla: nobody takes loot off a gorilla.");
	if (B.jailed(s, now) || s.dead) throw new Error("You can't right now.");
	const a = Life.posOf(room, i);
	const b = posAt(g, now);
	if (a && b && Math.hypot(a.x - b.x, a.z - b.z) > Town.REACH + 0.5) throw new Error('Get closer first.');
	for (const [j, n] of g.loot.from) if (room.seats[j]) B.payOut(room, j, n);
	const back = g.loot.amount;
	const boss = g.boss;
	const victims = g.loot.from.map(([j]) => j);
	jailGoon(room, g, now, 'tackled');
	B.noteNews(room, { kind: 'tackle', seat: i, boss, colour: colourOf(boss)[1], amount: back, victims });
	B.noteCrime(room, boss, { kind: g.kind, goon: true, ok: false, tackled: s.name });
	return { back };
}

// The host's loop: hired goons get ready, jailed ones come out, walkers arrive, jobs play out.
// True if anything changed (the host then sends everyone a new view).
export function step(room, now = Date.now()) {
	let changed = false;
	for (const s of room.seats) if (s && s.koTo && now >= s.koTo) (s.koTo = 0, changed = true); // back on their feet
	for (const g of gangOf(room).goons.slice()) {
		const boss = room.seats[g.boss];
		if (!boss) {
			gangOf(room).goons = gangOf(room).goons.filter((x) => x !== g);
			changed = true;
			continue;
		}
		// The boss lands in the yard too: the goon walks out with them.
		if (g.state === 'jail' && B.jailed(boss, now) && boss.jailUntil < g.jailUntil) g.jailUntil = boss.jailUntil;
		if (g.state === 'jail' && now >= g.jailUntil) (free(g), (changed = true));
		else if (isMugging(g) && (g.state === 'out' || g.state === 'job')) {
			if (leads(g) && mug(room, g, now)) changed = true;
		} else if (g.state === 'out') {
			if (now - g.sentAt > GANG.giveUpS * 1000) {
				goHome(room, g, now);
				changed = true;
				continue;
			}
			if (g.kind === 'post') {
				if (!jobOf(room, g)) {
					goHome(room, g, now);
					changed = true;
				} else if (arrived(g, now)) {
					g.state = 'job';
					g.jobAt = now;
					const p = posAt(g, now);
					if (p) g.spot = { x: p.x, z: p.z };
					g.route = null;
					changed = true;
				}
				continue;
			}
			if (g.kind === 'robpot') {
				const t = table(room, g.target);
				if (!t || !t.G.live(t.g)) {
					goHome(room, g, now);
					changed = true;
				} else if (arrived(g, now)) {
					g.state = 'job';
					const p = posAt(g, now);
					if (p) g.spot = { x: p.x, z: p.z };
					g.route = null;
					B.potJob(room, g.boss, g.target, now, g.id, p, copShareOf(g));
					changed = true;
				}
			}
		} else if (g.state === 'job' && g.kind === 'robpot') {
			// The hand got away (the table started over, or closed): nothing to snatch.
			if (!room.bank.potJobs.some((j) => j.goon === g.id)) {
				goHome(room, g, now);
				changed = true;
			}
		} else if (g.state === 'job' && g.kind === 'post') {
			if (now - g.jobAt >= GANG.holdS * 1000) {
				doPost(room, g, now);
				changed = true;
			}
		} else if (g.state === 'back' && arrived(g, now)) {
			payOff(room, g, now);
			changed = true;
		}
	}
	return stepCop(room, now) || changed;
}

// ---------- the view ----------

// Everyone sees the goons out on the street; the boss sees their own in full.
export function gangView(room, viewer, now = Date.now()) {
	const s = room.seats[viewer];
	const level = s ? B.levelOf(B.xpOf(s)) : 0;
	const name = (g) => (g.kind === 'post' ? g.title : g.kind === 'robpot' ? (table(room, g.target) || {}).title : room.seats[g.target] && room.seats[g.target].name);
	const M = s ? marks(room, viewer, now) : { players: [], tables: [] };
	const grab = s ? grabOf(room, viewer) || sneakOf(room, viewer) : null;
	const guard = grab && (grab.brawl ? goonById(room, grab.brawl.guard) : guardOf(room, viewer, now));
	const card = (g, hp) => ({ id: g.id, animal: g.animal, colour: colourOf(g.boss), hp });
	return {
		now,
		// A goon has you: fight back (E) before the time is up.
		// crew: all of them, the leader first; guard: your bodyguard, who steps in. sneak: still on their way.
		grab: grab && !Jobs.playing(room, viewer) ? { id: grab.id, animal: grab.animal, colour: colourOf(grab.boss), kind: grab.kind, asleep: !!s.sleep, sneak: grab.state === 'out', fighting: !!grab.brawl, fists: !!grab.brawl || byFists(room, grab), out: !!grab.brawl && !grab.brawl.joined, crew: crewOf(room, grab).map((x) => card(x, x.ko ? 0 : grab.brawl && grab.brawl.goons[x.id] ? grab.brawl.goons[x.id][6] : fresh(x))), guard: guard ? card(guard, grab.brawl && grab.brawl.ally ? grab.brawl.ally[6] : fresh(guard)) : null } : null,
		cop: gangOf(room).cop && posAt(gangOf(room).cop, now) ? { route: gangOf(room).cop.route, spot: gangOf(room).cop.spot, run: gangOf(room).cop.seat != null || !!gangOf(room).cop.after, gun: !!gangOf(room).cop.after && gangOf(room).cop.after.seat === viewer } : null,
		speed: GANG.speed,
		// Free goons walk at their boss's heel (the page draws them following); jailed ones are in the
		// yard with whoever's doing time there.
		pets: gangOf(room).goons.filter((g) => g.state === 'idle' && room.seats[g.boss]).map((g) => ({ id: g.id, boss: g.boss, animal: g.animal, guard: !!g.guard, hurt: resting(room, g, now), mine: g.boss === viewer, colour: colourOf(g.boss) })),
		inside: gangOf(room).goons.filter((g) => g.state === 'jail').map((g) => ({ id: g.id, boss: g.boss, animal: g.animal, mine: g.boss === viewer, colour: colourOf(g.boss) })),
		visit: VISIT_S,
		street: gangOf(room).goons.filter(onStreet).map((g) => ({
			id: g.id,
			animal: g.animal,
			mine: g.boss === viewer,
			colour: colourOf(g.boss),
			state: g.state,
			loot: !!g.loot,
			wait: g.wait != null,
			route: g.route && g.route.from ? { from: g.route.from, pts: g.route.pts, at: g.route.at, speed: g.route.speed } : null,
			spot: g.spot || null,
		})),
		mine: goonsOf(room, viewer).map((g) => ({
			id: g.id,
			animal: g.animal,
			trait: (ANIMALS[g.animal] || {}).trait || '',
			cut: cutOf(g),
			state: g.state,
			guard: !!g.guard,
			restMs: g.restTo != null ? Math.max(0, (g.restTo - Life.hoursNow(room, now)) * Town.HOUR_MS) : 0,
			wait: g.wait != null,
			crew: g.crew == null ? 1 : crewOf(room, g).length,
			kind: g.kind || null,
			target: g.target ?? null,
			targetName: g.state === 'idle' ? null : name(g),
			jailMs: g.state === 'jail' ? g.jailUntil - now : 0,
			bail: g.state === 'jail' ? bailOf(g) : 0,
			loot: g.loot ? g.loot.amount : 0,
			offers: isFree(g) ? offersOf(room, viewer, g, M, level, now) : [],
		})),
		colour: colourOf(viewer),
		cap: capOf(level),
		cut: GANG.cut,
		marks: M,
		bails: Object.fromEntries(JOBS.map((k) => [k, GANG.bail[k]])),
	};
}
