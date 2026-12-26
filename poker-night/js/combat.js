// Fighting: fists and guns, in real time. The rules only: no three.js, no page, no clock of its own,
// so the same code can later run in a room (the host steps it) as it runs in the sandbox now
// (combat.html, drawn by combat-sandbox.js). Run the tests: gjs -m test/combat.test.js
//
// Everyone in a fight is an actor. A person's moves come from outside (move, punch, block, shoot);
// anyone with `ai` moves by themselves. Actors with the same `team` never hurt each other.
// - A jab is quick. A heavy punch is slow, goes through a block, staggers, and knocks a gun away.
// - A block takes most of a jab. Raised just before the hit lands it's a parry: no damage, and
//   the one who threw it staggers.
// - A punch goes where it was aimed when it was wound up, so a step to the side makes it miss.
// - A gun: a head shot takes a fresh goon down, the body takes three.

// Every number worth arguing about. The sandbox has a slider for each of the ones in KNOBS.
export const TUNE = {
	hp: 100,
	jab: 14,
	heavy: 34,
	goonHp: 100,
	goonJab: 9,
	goonHeavy: 24,
	windup: 0.5, // seconds a goon shows a jab before it lands
	heavyWindup: 0.95,
	rest: 1.1, // seconds between a goon's punches
	crowd: 1, // how many may go for the same person at once
	goonSpeed: 3.6,
	size: 1.5, // metres tall; in the town they're 1, too low to punch at
	gunBody: 36,
	gunHead: 100,
	goonGun: 18,
	aim: 0.9, // seconds a goon aims before the shot
	parry: 0.2, // seconds after raising a block that it parries
	dash: 2.2, // metres a dodge covers
};
// [key, label, min, max, step]
export const KNOBS = [
	['hp', 'Your health', 25, 300, 5],
	['jab', 'Your jab', 2, 60, 1],
	['heavy', 'Your heavy punch', 5, 120, 1],
	['parry', 'Parry window (s)', 0, 0.6, 0.02],
	['dash', 'Dodge distance (m)', 0.5, 5, 0.1],
	['gunBody', 'Your gun, body', 5, 200, 1],
	['gunHead', 'Your gun, head', 5, 300, 5],
	['goonHp', 'Their health', 10, 400, 5],
	['size', 'Their size (m)', 0.9, 2, 0.05],
	['goonJab', 'Their jab', 0, 60, 1],
	['goonHeavy', 'Their heavy punch', 0, 100, 1],
	['windup', 'Jab warning (s)', 0.15, 1.5, 0.05],
	['heavyWindup', 'Heavy warning (s)', 0.3, 2, 0.05],
	['rest', 'Rest between punches (s)', 0.1, 4, 0.1],
	['crowd', 'Go for you at once', 1, 5, 1],
	['goonSpeed', 'Their speed (m/s)', 1, 7, 0.1],
	['goonGun', 'Their bullet', 0, 100, 1],
	['aim', 'Aiming warning (s)', 0.2, 2.5, 0.05],
];

// Every goon's animal fights in its own way (the town, not the sandbox). hp; heavy: its heavy punch; rest: seconds
// between punches; again: it gets up once, with this much health; disarms: a hit knocks your pistol away for this
// long; speed: metres a second; blurs: a hit blurs your eyes for this long; quick: its warnings are this much of
// the usual length (night: only from 20:00 to 06:00).
export const ANIMALS = {
	gorilla: { hp: 140 },
	croc: { heavy: 36 },
	wolf: { rest: 0.7 },
	badger: { again: 30 },
	raccoon: { disarms: 3 },
	crow: { speed: 5, hp: 80 },
	skunk: { blurs: 2 },
	bat: { quick: 2 / 3, night: true },
};
// What addActor needs to make it one. hour: of the day, for the bat.
export function animal(kind, hour = 12) {
	const { night, ...a } = ANIMALS[kind] || {};
	if (night && hour >= 6 && hour < 20) delete a.quick;
	return { hp: TUNE.goonHp, ...a };
}

export const REACH = 1.9; // metres, middle to middle
const ARC = 0.62; // half the angle a punch covers, in radians
const BODY = 0.35; // half a body's width
const JAB = { hit: 0.09, all: 0.3 }; // a person's own punches: when they land, when you can do more
const HEAVY = { hit: 0.32, all: 0.75 };
const STRIKE = 0.16; // a goon's punch on its way after the warning; it lands at the end
const FLINCH = 0.18;
const STAGGER = 0.9;
const FLOOR = 1.6; // seconds a badger lies there before it gets up
export const GUN = { rounds: 6, gap: 0.32, reload: 1.5, range: 60 };
const DASH = { secs: 0.2, rest: 0.7 };
const BLOCK_TAKES = 0.8; // the share of a jab a block stops
const KEEP = { min: 5, max: 10 }; // how far off a goon with a gun likes to be

export function newFight({ tune = {}, blocked = () => false, sees = () => true, rand = Math.random } = {}) {
	return { tune: { ...TUNE, ...tune }, blocked, sees, rand, t: 0, actors: [], events: [], shots: 0 };
}

// o: { id, name, look, bot, team, x, z, yaw, ai: '' | 'fists' | 'gun' | 'dummy' }
export function addActor(f, o) {
	const hp = o.hp ?? (o.ai ? f.tune.goonHp : f.tune.hp);
	const a = {
		team: 'them', yaw: 0, ai: '', x: 0, z: 0, ...o,
		hp, max: hp,
		h: o.h ?? 1, // metres tall
		headAt: o.headAt ?? 0.5, // above this share of their height is the head (they're mostly head)
		armed: o.ai === 'gun', ammo: GUN.rounds,
		state: 'idle', since: 0, until: 0, // idle, jab, heavy, windup, strike, aim, reload, stagger, down
		big: false, // the punch being wound up is a heavy one
		landed: false, aimYaw: 0, target: null,
		block: false, blockAt: -9,
		kx: 0, kz: 0, // being knocked back, metres a second
		dash: null, dashAt: -9, shotAt: -9,
		restUntil: 0.6 + f.rand() * 0.8, side: f.rand() < 0.5 ? -1 : 1, sideUntil: 0,
		moving: false, dealt: 0, took: 0,
	};
	f.actors.push(a);
	return a;
}

export const alive = (a) => a.hp > 0;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// Yaw 0 looks down -z, like a three.js camera.
export const yawTo = (a, b) => Math.atan2(a.x - b.x, a.z - b.z);
const ahead = (yaw) => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });
export const angleOff = (a, b) => Math.abs(((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
// out: there, but not in the fight (your bodyguard's doing it for you): nobody goes for them.
const foes = (f, a) => f.actors.filter((b) => b.team !== a.team && alive(b) && !b.out);
const say = (f, kind, o) => f.events.push({ kind, ...o });
// Who's left standing: the one team, or null while it goes on.
export function winner(f) {
	const teams = new Set(f.actors.filter(alive).map((a) => a.team));
	return teams.size === 1 ? [...teams][0] : null;
}

function set(f, a, state, secs = Infinity) {
	a.state = state;
	a.since = f.t;
	a.until = f.t + secs;
	a.landed = false;
}
const free = (a) => alive(a) && a.state === 'idle';

// ---------- being hit ----------
// how: 'jab', 'heavy', 'body' or 'head' (the last two are bullets). Returns what came of it.
export function hurt(f, by, a, n, how) {
	if (!alive(a)) return null;
	const punch = how === 'jab' || how === 'heavy';
	const yaw = yawTo(a, by);
	const guarded = a.block && punch && angleOff(a.yaw, yaw) < 1.2;
	if (guarded && f.t - a.blockAt <= f.tune.parry) {
		set(f, by, 'stagger', STAGGER);
		say(f, 'parry', { by: by.id, on: a.id });
		return 'parry';
	}
	const blocked = guarded && how === 'jab';
	const dmg = Math.min(a.hp, Math.round(blocked ? n * (1 - BLOCK_TAKES) : n));
	a.hp -= dmg;
	a.took += dmg;
	by.dealt += dmg;
	const push = blocked ? 1.2 : how === 'heavy' ? 7 : how === 'jab' ? 2.6 : 3.5;
	const d = ahead(yaw);
	a.kx -= d.x * push;
	a.kz -= d.z * push;
	const disarmed = how === 'heavy' && a.armed && !!a.ai && alive(a);
	if (disarmed) {
		a.armed = false;
		a.ai = 'fists';
	}
	if (!alive(a) && a.again) {
		// Down, and up again: once.
		a.hp = a.again;
		a.again = 0;
		set(f, a, 'floor', FLOOR);
		say(f, 'again', { on: a.id });
	} else if (!alive(a)) {
		a.block = false;
		set(f, a, 'down');
	} else if (how === 'heavy' && a.state !== 'floor') {
		a.block = false;
		set(f, a, 'stagger', STAGGER);
	} else if (a.ai && ['idle', 'stagger'].includes(a.state) && !blocked) {
		// A jab or a bullet makes a goon flinch, but doesn't stop a punch already on its way.
		if (a.state === 'idle' || a.until < f.t + FLINCH) set(f, a, 'stagger', FLINCH);
	}
	say(f, blocked ? 'blocked' : 'hit', { by: by.id, on: a.id, n: dmg, how, down: !alive(a), disarmed });
	return blocked ? 'blocked' : 'hit';
}

// The nearest foe in front of `a`, in reach: the one a punch lands on.
export function inReach(f, a, yaw = a.yaw, reach = REACH) {
	let best = null;
	for (const b of foes(f, a)) {
		const d = dist(a, b);
		if (d > reach || (d > 0.5 && angleOff(yaw, yawTo(a, b)) > ARC) || !f.sees(a, b)) continue;
		if (!best || d < dist(a, best)) best = b;
	}
	return best;
}

// ---------- a person's moves ----------
export function punch(f, a, heavy = false) {
	if (!free(a)) return false;
	a.block = false;
	set(f, a, heavy ? 'heavy' : 'jab', (heavy ? HEAVY : JAB).all);
	// You step into it, so the jab that pushed them back doesn't put them out of reach of the next.
	const on = inReach(f, a, a.yaw, REACH + 0.7);
	const gap = on ? dist(a, on) - 1.3 : 0;
	if (gap > 0) {
		const v = ahead(yawTo(a, on));
		a.kx += v.x * gap * 8;
		a.kz += v.z * gap * 8;
	}
	say(f, 'swing', { by: a.id, heavy });
	return true;
}

export function block(f, a, on) {
	if (!on) return void (a.block = false);
	if (a.block || !free(a)) return;
	// Letting go and raising again at once is no parry: hammering the button isn't timing.
	a.blockAt = f.t - (a.blockAt ?? -9) < f.tune.parry + 0.35 ? -9 : f.t;
	a.block = true;
}

export function dash(f, a, dx, dz) {
	const d = Math.hypot(dx, dz);
	if (!alive(a) || a.state === 'stagger' || !d || f.t - a.dashAt < DASH.rest) return false;
	a.dashAt = f.t;
	a.dash = { x: dx / d, z: dz / d, until: f.t + DASH.secs };
	say(f, 'dash', { by: a.id });
	return true;
}

export function reload(f, a) {
	if (!free(a) || a.ammo === GUN.rounds || a.spare === 0) return false;
	a.block = false;
	set(f, a, 'reload', GUN.reload);
	say(f, 'reload', { by: a.id });
	return true;
}

// Fires from (a.x, eye, a.z) along dir (a unit vector). wall(from, dir, range) says how far the
// first wall is. Returns { from, dir, far, on, how }, or null if it can't fire.
export function shoot(f, a, dir, { eye = 1.6, wall = () => GUN.range } = {}) {
	if (!free(a) || f.t - a.shotAt < GUN.gap) return null;
	if (a.ammo <= 0) {
		if (f.t - a.shotAt > GUN.gap) say(f, 'click', { by: a.id });
		reload(f, a);
		return null;
	}
	return fire(f, a, dir, eye, wall);
}
function fire(f, a, dir, eye, wall) {
	a.shotAt = f.t;
	a.ammo--;
	f.shots++;
	const from = { x: a.x, y: eye, z: a.z };
	let far = wall(from, dir, GUN.range);
	let on = null;
	let how = '';
	for (const b of foes(f, a)) {
		const hit = rayBody(from, dir, b);
		if (hit && hit.far < far) ((far = hit.far), (on = b), (how = hit.how));
	}
	say(f, 'shot', { by: a.id, from, to: { x: from.x + dir.x * far, y: from.y + dir.y * far, z: from.z + dir.z * far }, on: on && on.id });
	if (on) hurt(f, a, on, a.ai ? f.tune.goonGun : how === 'head' ? f.tune.gunHead : f.tune.gunBody, how);
	return { from, dir, far, on, how };
}
// Where a line meets a body: an upright post, BODY wide and h tall.
export function rayBody(from, dir, b) {
	const flat = Math.hypot(dir.x, dir.z);
	if (flat < 1e-6) return null;
	const ux = dir.x / flat;
	const uz = dir.z / flat;
	const along = (b.x - from.x) * ux + (b.z - from.z) * uz;
	const off = Math.abs((b.x - from.x) * uz - (b.z - from.z) * ux);
	if (along <= 0 || off > BODY) return null;
	const y = from.y + (dir.y / flat) * along;
	if (y < 0 || y > b.h) return null;
	return { far: along / flat, how: y > b.h * b.headAt ? 'head' : 'body' };
}

// ---------- the clock ----------
// Moves `a` by (dx, dz), one axis at a time so they slide along walls. True if it got anywhere.
function shift(f, a, dx, dz) {
	const x = a.x;
	const z = a.z;
	if (!f.blocked(a.x + dx, a.z)) a.x += dx;
	if (!f.blocked(a.x, a.z + dz)) a.z += dz;
	return Math.hypot(a.x - x, a.z - z) > Math.hypot(dx, dz) * 0.3;
}

export function step(f, dt, wall) {
	f.t += dt;
	for (const a of f.actors) {
		a.moving = false;
		// Knocked back, dodging.
		if (Math.abs(a.kx) + Math.abs(a.kz) > 0.05) {
			shift(f, a, a.kx * dt, a.kz * dt);
			const k = Math.exp(-9 * dt);
			a.kx *= k;
			a.kz *= k;
		}
		if (a.dash) {
			// Only the part of this step before the dodge ends counts, so a slow frame doesn't carry you further.
			const part = Math.max(0, Math.min(dt, a.dash.until - (f.t - dt)));
			if (alive(a)) shift(f, a, ((a.dash.x * f.tune.dash) / DASH.secs) * part, ((a.dash.z * f.tune.dash) / DASH.secs) * part);
			if (f.t >= a.dash.until) a.dash = null;
		}
		if (!alive(a)) continue;
		if ((a.state === 'jab' || a.state === 'heavy') && !a.landed && f.t >= a.since + (a.state === 'heavy' ? HEAVY : JAB).hit) {
			a.landed = true;
			const on = inReach(f, a);
			if (on) hurt(f, a, on, f.tune[a.state], a.state);
			else say(f, 'whiff', { by: a.id });
		}
		if (f.t >= a.until && ['jab', 'heavy', 'stagger', 'floor', 'reload'].includes(a.state)) {
			if (a.state === 'reload') {
				// (spare: the bullets they carry besides; without it they never run out)
				const n = Math.min(GUN.rounds - a.ammo, a.spare ?? GUN.rounds);
				a.ammo += n;
				if (a.spare != null) a.spare -= n;
			}
			set(f, a, 'idle');
		}
		if (a.ai && a.ai !== 'dummy') think(f, a, dt, wall);
	}
	apart(f);
}

// Nobody stands inside anybody else. A person is never shoved: whoever is in their way gives.
function apart(f) {
	const up = f.actors.filter(alive);
	for (let i = 0; i < up.length; i++) for (let j = i + 1; j < up.length; j++) {
		const a = up[i];
		const b = up[j];
		const d = dist(a, b) || 0.01;
		const min = 0.8;
		if (d >= min) continue;
		const px = ((a.x - b.x) / d || 1) * (min - d);
		const pz = ((a.z - b.z) / d) * (min - d);
		const wa = a.ai ? (b.ai ? 0.5 : 1) : b.ai ? 0 : 0.5;
		shift(f, a, px * wa, pz * wa);
		shift(f, b, -px * (1 - wa), -pz * (1 - wa));
	}
}

// ---------- goons ----------
const ATTACKING = ['windup', 'strike'];
function think(f, a, dt, wall) {
	const T = f.tune;
	const speed = a.speed ?? T.goonSpeed;
	// The one they were on, unless somebody else is a good deal closer.
	const near = foes(f, a).sort((p, q) => dist(a, p) - dist(a, q))[0];
	if (!near) return a.state !== 'idle' && a.state !== 'stagger' ? set(f, a, 'idle') : undefined;
	let on = f.actors.find((b) => b.id === a.target && alive(b) && !b.out);
	if (!on || dist(a, near) < dist(a, on) - 1.5) on = near;
	a.target = on.id;
	const d = dist(a, on);
	const yaw = yawTo(a, on);

	if (a.state === 'windup') {
		// They turn with you until the last moment, then the punch is committed.
		if (f.t < a.until - 0.14) a.yaw = a.aimYaw = yaw;
		if (f.t >= a.until) {
			set(f, a, 'strike', STRIKE);
			say(f, 'swing', { by: a.id, heavy: a.big });
		}
		return;
	}
	if (a.state === 'strike') {
		const v = ahead(a.aimYaw);
		if (d > 1) shift(f, a, v.x * 4.5 * dt, v.z * 4.5 * dt);
		if (f.t >= a.until) {
			set(f, a, 'idle');
			a.restUntil = f.t + (a.rest ?? T.rest) * (0.7 + f.rand() * 0.6);
			const hit = inReach(f, a, a.aimYaw);
			if (hit) hurt(f, a, hit, a.big ? a.heavy ?? T.goonHeavy : T.goonJab, a.big ? 'heavy' : 'jab');
			else say(f, 'whiff', { by: a.id });
		}
		return;
	}
	if (a.state === 'aim') {
		if (!f.sees(a, on)) return set(f, a, 'idle');
		// The aim follows you, and locks just before the shot: that's when to dodge.
		if (f.t < a.until - 0.22) a.yaw = a.aimYaw = yaw;
		if (f.t >= a.until) {
			const v = ahead(a.aimYaw + (f.rand() - 0.5) * 0.06);
			const eye = a.h * 0.55;
			const dy = (on.h * 0.45 - eye) / Math.max(1, d);
			const n = Math.hypot(1, dy);
			set(f, a, 'idle');
			fire(f, a, { x: v.x / n, y: dy / n, z: v.z / n }, eye, wall || (() => GUN.range));
			a.restUntil = f.t + 0.7 + f.rand() * 0.8;
			if (a.ammo <= 0) set(f, a, 'reload', GUN.reload * 1.4);
		}
		return;
	}
	if (a.state !== 'idle') return;

	a.yaw = yaw;
	const seen = f.sees(a, on);
	if (a.armed && d > REACH) {
		if (seen && d < 18 && f.t >= a.restUntil) {
			a.aimYaw = yaw;
			return set(f, a, 'aim', T.aim);
		}
		if (!seen || d > KEEP.max) return void go(f, a, yaw, speed, dt);
		if (d < KEEP.min) return void go(f, a, yaw + Math.PI, speed * 0.6, dt);
		return void circle(f, a, yaw, dt);
	}
	// Fists: only so many go in at once; the rest wait their turn a few steps off.
	const busy = f.actors.filter((b) => b !== a && b.team === a.team && b.target === on.id && ATTACKING.includes(b.state)).length;
	const mine = busy < T.crowd && f.t >= a.restUntil;
	const want = mine ? 1.45 : 2.7;
	if (mine && d < REACH - 0.2 && seen) {
		a.big = f.rand() < (a.bigs ?? 0.28); // (bigs: how often this one throws a heavy)
		a.aimYaw = yaw;
		set(f, a, 'windup', (a.big ? T.heavyWindup : T.windup) * (a.quick ?? 1));
		return void say(f, 'windup', { by: a.id, heavy: a.big });
	}
	if (d > want + (mine ? 0 : 0.3)) go(f, a, yaw, speed * (d > 5 ? 1 : 0.8), dt);
	else if (!mine && d < want - 0.5) go(f, a, yaw + Math.PI, speed * 0.5, dt);
	else circle(f, a, yaw, dt);
}

// Walks toward `yaw`; stuck on a corner, they slide off to one side for a moment.
function go(f, a, yaw, speed, dt) {
	const turn = f.t < a.sideUntil ? a.side * 1.35 : 0;
	const v = ahead(yaw + turn);
	a.moving = true;
	if (shift(f, a, v.x * speed * dt, v.z * speed * dt)) return;
	a.side = -a.side;
	a.sideUntil = f.t + 0.5 + f.rand() * 0.7;
}
function circle(f, a, yaw, dt) {
	if (f.t >= a.sideUntil) {
		if (f.rand() < 0.4) a.side = -a.side;
		a.sideUntil = f.t + 0.8 + f.rand();
	}
	const v = ahead(yaw + (a.side * Math.PI) / 2);
	a.moving = true;
	if (!shift(f, a, v.x * 1.1 * dt, v.z * 1.1 * dt)) a.side = -a.side;
}

// The events since the last call, for whoever draws the fight.
export const drain = (f) => f.events.splice(0);
