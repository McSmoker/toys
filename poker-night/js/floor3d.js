// The casino floor in metres, for the first-person view: where the tables (the casino's and the card
// room's: town.js TABLES), the standings board and the neon stand, and who sits where. The rest of the town is in town.js. No DOM and no three.js here: the host uses it too, to walk the bots.
// x runs left to right, z from the back wall (negative) to the front (positive), y up.

import * as Town from './town.js';

export const ROOM = { x: 14, z: 9.5, h: 4.2 }; // half width, half depth, height
export const TABLE_Y = 0.8; // the felt's height
export const SEAT_OUT = 0.5; // how far from the rail a seat is

// The casino was first drawn as a 1000×760 stage; this turns its pixels into metres on that layout.
export const fromStage = (px, py) => ({ x: ((px - 500) / 1000) * ROOM.x * 2, z: ((py - 380) / 760) * ROOM.z * 2 });

// Table k of n, called `id`: where town.js TABLES puts it. Tables it doesn't know (the shelved games,
// in tests) stand side by side in one row across the casino; more than four make two rows.
export function tableSpot(k, n, id = null) {
	if (id && Town.TABLES[id]) return { ...Town.TABLES[id] };
	if (n <= 4) {
		const gap = (ROOM.x * 2) / n;
		return { x: -ROOM.x + gap * (k + 0.5), z: 0 };
	}
	const per = Math.ceil(n / 2);
	const back = k < per;
	const j = back ? k : k - per;
	const gap = (ROOM.x * 2) / per;
	return { x: -ROOM.x + gap * (j + 0.5), z: back ? -4 : 2.6 };
}
// Where a goon waits to snatch a table's pot: in front of it.
export const potSpot = (k, n, id = null) => {
	const at = tableSpot(k, n, id);
	return { x: at.x, z: at.z + 2.2 };
};
export const potSpotOf = (id) => potSpot(0, 1, id);

// Card tables are ovals; the dice table is a box with a rail, and so is roulette, longer.
export const shapeOf = (game) => (game === 'dice' ? { rx: 1.6, rz: 0.9, box: true } : game === 'roulette' ? { rx: 2.1, rz: 1.0, box: true } : { rx: 1.5, rz: 1.0, box: false });

// Seat slot k of max round a table: slot 0 at the front (towards the walkway), then round the table.
export function seatSpot(at, shape, k, max) {
	const a = Math.PI / 2 + (k * 2 * Math.PI) / max;
	const c = Math.cos(a);
	const s = Math.sin(a);
	if (shape.box) {
		// Round a box: push the direction out to the rectangle a seat's width outside the rail.
		const ex = shape.rx + SEAT_OUT;
		const ez = shape.rz + SEAT_OUT;
		const k2 = 1 / Math.max(Math.abs(c) / ex, Math.abs(s) / ez);
		return { x: at.x + c * k2, z: at.z + s * k2, a };
	}
	return { x: at.x + c * (shape.rx + SEAT_OUT), z: at.z + s * (shape.rz + SEAT_OUT), a };
}

// Where a watcher stands: on the rail in front of the table.
export function railSpot(at, shape, k, n) {
	return { x: at.x + (k - (n - 1) / 2) * 0.6, z: at.z + shape.rz + 1.6 };
}

// Along the back wall, at the stage's x positions.
export const PLACES = {
	bank: { x: fromStage(79, 0).x, z: -ROOM.z, w: 2.4 }, // the window in the wall
	board: { x: fromStage(243, 0).x, z: -ROOM.z }, // the standings board
	neon: { x: 0, z: -ROOM.z },
	door: { x: 0, z: ROOM.z },
};
// Where you come in: on the street, facing the casino.
export const SPAWN = Town.SPAWN;
// Where people with no position of their own stand: along the street.
export const walkwaySpot = (k) => ({ x: -6 + (k % 14) * 1.2, z: Town.STREET_Z + 2 + (k >= 14 ? 0.8 : 0) });
export const deadSpot = (k) => ({ x: 4 + k * 1.4, z: Town.STREET.z0 + 2.2 });

// ---------- bots walking (host only) ----------
// A bot on its feet walks the town: to the place it means to act at (goTo), or, with nothing to do,
// between a few spots open at this hour. Along the street and through the doors (town.js route).
const SPEED = 1.4;
const jitter = (p, r = 0.8) => ({ x: p.x + (Math.random() - 0.5) * r, z: p.z + (Math.random() - 0.5) * r });

// Where a bot goes to do things at a place: near its spot, or the nearest bench, a free bed, a
// clerk's desk, one of the market's counters, or the nearest ATM.
export function spotFor(place, from, taken = []) {
	if (place === 'bench') {
		const b = Town.BENCHES.slice().sort((a, c) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(c.x - from.x, c.z - from.z));
		const free = b.find((x) => !taken.some((t) => Math.hypot(t.x - x.x, t.z - x.z) < 0.5)) || b[0];
		return { x: free.x, z: free.z };
	}
	if (place === 'motel-bed') {
		const beds = Town.SPOTS.motel.beds;
		if (from.room && beds[from.room - 1]) return { ...beds[from.room - 1] }; // its own room at Gus's
		const free = beds.find((x) => !taken.some((t) => Math.hypot(t.x - x.x, t.z - x.z) < 0.5)) || beds[0];
		return { x: free.x, z: free.z };
	}
	if (place === 'clerkdesk') {
		const d = Town.SPOTS.bank.desks;
		return { ...d[Math.floor(Math.random() * d.length)] };
	}
	if (place === 'pawn' || place === 'grocer') return jitter(Town.SPOTS.market[place], 0.6);
	if (place === 'atm') {
		const a = Town.ATMS.slice().sort((p, q) => Math.hypot(p.x - from.x, p.z - from.z) - Math.hypot(q.x - from.x, q.z - from.z))[0];
		return { x: a.x, z: a.z + (a.z < Town.STREET_Z ? 1 : -1) };
	}
	return jitter(Town.spotOf(place), place === 'casino' ? 3 : 1);
}

// One bot's walk. `w` is its state ({ x, z, ry, path, wait, goal }), made fresh with `from`.
export function newWalker(from) {
	return { x: from.x, z: from.z, ry: 0, path: [], wait: 1 + Math.random() * 3, moving: false, goal: null };
}

// Send it to a place ('bench' and 'motel-bed' too). It's there when goal is set and path is empty.
export function goTo(w, place, taken = [], room = 0) {
	if (w.goal === place) return;
	w.goal = place;
	const to = spotFor(place, room ? { x: w.x, z: w.z, room } : w, taken);

	w.path = Town.route(w, to);
}
export const arrived = (w) => !!w.goal && !w.path.length;

// Somewhere to wander at hour h: the casino and bar at night, the street, the square and the park by day.
function wanderSpot(h) {
	const hr = Town.hourOf(h);
	const S = Town.STREET;
	const options = [{ x: S.x0 + 4 + Math.random() * (S.x1 - S.x0 - 8), z: Town.STREET_Z + (Math.random() - 0.5) * 6 }, spotFor('square', {})];
	if (Town.isOpen('casino', h) || Town.isOpen('bar', h)) options.push(spotFor('casino', {}), spotFor('bar', {}), spotFor('casino', {}));
	if (hr >= 7 && hr < 20) options.push(spotFor('park', {}), spotFor('market', {}));
	return options[Math.floor(Math.random() * options.length)];
}

export function stepWalker(w, dt, h) {
	if (!w.path.length) {
		w.moving = false;
		if (w.goal) return w; // waiting where it meant to go
		w.wait -= dt;
		if (w.wait > 0) return w;
		w.path = Town.route(w, wanderSpot(h));
		w.wait = 4 + Math.random() * 8;
	}
	const p = w.path[0];
	const dx = p.x - w.x;
	const dz = p.z - w.z;
	const d = Math.hypot(dx, dz);
	const step = SPEED * dt;
	if (d <= step) {
		w.x = p.x;
		w.z = p.z;
		w.path.shift();
	} else {
		w.x += (dx / d) * step;
		w.z += (dz / d) * step;
		w.ry = Math.atan2(-dx, -dz);
	}
	w.moving = true;
	return w;
}
