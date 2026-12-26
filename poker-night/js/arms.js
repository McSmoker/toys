// The two guns, as the host sees them (Fists and guns, 12-24). No DOM, no network: room.js asks. The aiming and the
// shooting happen on the shooter's own page (fps-fight.js).
//
// - The pistol: at the pawn counter from Henchman, with its bullets, clean money. For goons and guards. It never
//   harms family: a hit only staggers them (REEL). The cop runs to a shot on the street within PISTOL.hears metres;
//   if he finds it in your hand (put it away!) it's a minute in jail and he keeps the bullets. Shots inside a job
//   don't reach him.
// - The barman's gun (bank.js sells it): one bullet. Drawing it takes SHELL.draw ms and everyone near sees it. A hit
//   ends the game (room.js shoot); a miss is heard all over town, and Walt sells another bullet.
import * as Town from './town.js';
import * as B from './bank.js';
import * as Life from './life.js';
import * as Jobs from './jobs.js';
import * as Gang from './gang.js';

export const PISTOL = { level: 2, price: 250, box: 6, boxPrice: 30, hears: 25 };
export const SHELL = { price: 200, draw: 2000, reach: 12 };
export const REEL = { ms: 900, rest: 3000 };
const LAG_MS = 500; // a slow connection's grace on the draw
const CAUGHT = { jail: [60, 60] };

// What seat i has in its hand: 'fists', 'pistol' or 'gun'. Only on its feet.
export function holding(room, i, now = Date.now()) {
	const s = room.seats[i];
	if (!s || !s.holds || s.dead || s.sleep || B.jailed(s, now) || room.tables.some((t) => t.g.seats[i])) return 'fists';
	return (s.holds === 'pistol' && s.pistol) || (s.holds === 'gun' && s.gun) ? s.holds : 'fists';
}
export function hold(room, i, what, now = Date.now()) {
	const s = room.seats[i];
	if (what === 'pistol' && !s.pistol) throw new Error('You have no pistol. The pawn counter sells them.');
	if (what === 'gun' && !s.gun) throw new Error('You have no such thing.');
	s.holds = ['pistol', 'gun'].includes(what) ? what : 'fists';
	s.heldAt = now;
}

export function buyPistol(room, i, now = Date.now()) {
	const s = room.seats[i];
	if (B.levelOf(B.xpOf(s)) < PISTOL.level) throw new Error(`The badger only sells that to a ${B.LEVELS[PISTOL.level][0]}.`);
	if (s.pistol) throw new Error('You already have one.');
	B.payClean(room, i, PISTOL.price, 'The pistol');
	s.pistol = true;
	s.bullets = (s.bullets || 0) + PISTOL.box; // the first box comes with it
}
export function buyBullets(room, i) {
	const s = room.seats[i];
	if (!s.pistol) throw new Error('Bullets for what?');
	B.payClean(room, i, PISTOL.boxPrice, 'A box of bullets');
	s.bullets = (s.bullets || 0) + PISTOL.box;
}
export function buyShell(room, i) {
	const s = room.seats[i];
	if (!s.gun) throw new Error('A bullet for what?');
	if (s.shell) throw new Error("It's loaded.");
	B.payClean(room, i, SHELL.price, 'Another bullet');
	s.shell = 1;
}

// The pistol goes off in seat i's hand. on: the seat it hit, if it was family.
export function shot(room, i, on, now = Date.now()) {
	const s = room.seats[i];
	if (holding(room, i, now) !== 'pistol' || !(s.bullets > 0)) throw new Error('Click.');
	s.bullets--;
	const p = Life.posOf(room, i);
	const inside = Jobs.playing(room, i);
	// The ones near enough hear it.
	const near = room.seats.map((o, j) => (o && j !== i && !Life.isBotSeat(o) && !o.townie && p && Life.posOf(room, j) && dist(p, Life.posOf(room, j)) < 40 ? j : -1)).filter((j) => j >= 0);
	if (near.length) B.noteNews(room, { kind: 'pistol', seat: i, only: near });
	const o = room.seats[on];
	const q = o && on !== i ? Life.posOf(room, on) : null;
	if (q && p && !o.dead && !o.sleep && !B.jailed(o, now) && !room.tables.some((t) => t.g.seats[on]) && !Jobs.playing(room, on) && !Gang.brawling(room, on) && !(now < (o.reelAt || 0) + REEL.rest) && Town.clearLine(p, q)) o.reelAt = now;
	if (p && !inside && Town.OUTDOORS.has(Town.areaAt(p.x, p.z))) Gang.heardShot(room, i, p, PISTOL.hears, now);
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const reelMs = (s, now) => (s && s.reelAt ? Math.max(0, s.reelAt + REEL.ms - now) : 0);

// The cop has seat i with the pistol in its hand (gang.js stepCop).
export function caught(room, i, now = Date.now()) {
	const s = room.seats[i];
	const bullets = s.bullets || 0;
	s.bullets = 0;
	s.holds = 'fists';
	const ms = B.jail(room, i, CAUGHT, now);
	B.noteNews(room, { kind: 'pistolCaught', seat: i, ms, bullets });
}

// The barman's gun, fired. Throws unless it's drawn and loaded, and (at somebody) they're in reach, with no wall
// in between.
export function needAim(room, i, j, now = Date.now()) {
	const s = room.seats[i];
	if (!s.gun) throw new Error('You need a gun. The bar sells one to a Don.');
	if (!s.shell) throw new Error('Empty. Walt sells another bullet.');
	if (holding(room, i, now) !== 'gun' || now - s.heldAt < SHELL.draw - LAG_MS) throw new Error('It has to be in your hand first.');
	if (j == null) return;
	const a = Life.posOf(room, i);
	const b = Life.posOf(room, j);
	if (!a || !b) return;
	if (dist(a, b) > SHELL.reach + 0.5) throw new Error(`${room.seats[j].name} is too far away.`);
	if (!Town.clearLine(a, b)) throw new Error('There is a wall in the way.');
}
export function missed(room, i, now = Date.now()) {
	needAim(room, i, null, now);
	const s = room.seats[i];
	s.shell = 0;
	B.noteNews(room, { kind: 'gunMiss', seat: i, place: Life.placeOf(room, i) });
}
