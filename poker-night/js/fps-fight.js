// Fights in the town (Fists and guns, 12-24). Yours runs here, on your own page, by the rules in combat.js:
// your screen says whether you blocked in time and whether your punch landed, so a slow connection can't
// spoil it. The host (gang.js) hears that it began, how it stands about 10 times a second, and how it ended.
// Other people's fights are drawn from what their pages told the host. The look is fight-view.js.
//
// - tug: a goon has its hand in your pocket, or sneaks up on you. Nothing is taken from your hands: you hear and
//   feel it, and arrows point at the goon and at the cop. Click on it and the fight is on; walk off and it's
//   after you (the host moves it, gang.js), until you reach the cop.
// - a robbery is a crew of up to three; you fight them all at once, though only one punches at a time.
// - your bodyguard steps in by itself. Your hands stay down (me.out: nobody goes for you) until you click on a goon.
// - fight: until they're all down, or you are, or you're RUN metres away from the nearest.
// - a break-in (jobs.js): E at the contact and a guard comes for you, by the same rules. Knock them all down for a bag.
//   Between bags your hands are down: walk out of the door with what you have, or take the next bag (E) and
//   meet more of them than last time (jobs.js CROWD). You can't leave in the middle of a fight. Opal's practice is three lessons.
// - your hands: 1 fists, 2 the pistol, 3 the barman's gun (the bar at the bottom; arms.js is the host's side). A gun
//   can be in your hand outside a fight too: a click fires it. A shot at a goon that's after you starts the fight.
//   At family the pistol only staggers. The barman's gun needs two seconds to come up, and has one bullet.
// - won: it lies there a moment. down: you do, for as long as the host says.
import * as THREE from 'three';
import * as C from './combat.js';
import { makeFightView, art, texOf, sprite } from './fight-view.js';
import * as T from './fps-tex.js';
import * as Town from './town.js';
import { LOOKS } from './art-data.js';
import * as Gang from './gang.js';
import { SHELL } from './arms.js';
import { el, fmt } from './ui.js';

export const GOON_H = C.TUNE.size; // metres: the goons are this tall all the time
const RUN = 25;
const WON_MS = 900;
const BEAT_MS = 100;
const EYE = 1.6;

// send: a message to the host. beat(m): how the fight stands. solids: the town's walls and furniture.
// blocked(x, z): nobody can stand there. walk(dt, slow): the world's own walking. wanted(): the way the keys
// point. personAt(seat): { x, z, ry } of somebody else. lookOf(goon). putAway(): the phone and menus go.
const SACK = art(26, 30, (p) => {
	p.disc('#d8c8a0', 13, 19, 11, 10);
	p.disc('#f0e4c4', 12, 17, 10, 9);
	p.box('#d8c8a0', 8, 4, 10, 6);
	p.box('#a86a3a', 8, 9, 10, 2);
	p.box('#8a7a58', 8, 17, 10, 1);
	p.box('#8a7a58', 8, 20, 7, 1);
});
const BAG = art(24, 24, (p) => {
	p.disc('#5a4a34', 12, 14, 10, 8);
	p.disc('#7a6444', 11, 13, 9, 7);
	p.box('#5a4a34', 8, 3, 8, 5);
	p.box('#f0b840', 8, 7, 8, 2);
	p.box('#8fd4ad', 11, 10, 2, 9);
	p.box('#8fd4ad', 9, 11, 6, 2);
	p.box('#8fd4ad', 9, 16, 6, 2);
});
const UNIFORM = { shoplift: 0x86e08a, barburg: 0x7a7a90, cage: 0x7a7a90, bankburg: 0x7a8ae8, evidence: 0x80b8ff, crack: 0xf0c0d8 };
// A guard's name is 'j|<crime>|<number>', and it looks the same on everybody's page.
const CIVIL = LOOKS.filter((x) => !['anne', 'ribbitneo'].includes(x)); // (those two are players)
let sackTex = null;
function guardLook(id) {
	const [, kind, n] = id.split('|');
	if (kind === 'sack') return { prop: (sackTex ||= texOf(SACK)), h: 1.2, headAt: 1 };
	return { person: true, look: CIVIL[(Number(n) * 7) % CIVIL.length], h: 1.7, headAt: 0.75, tint: new THREE.Color(UNIFORM[kind] || 0xffffff).lerp(new THREE.Color(1, 1, 1), 0.3) };
}

export function makeFights({ scene, camera, solids, blocked, walk, wanted, speed, bob, copAt, send, beat, personAt, goonAt, lookOf, putAway, flash, interactive, targets, nameOf }) {
	const root = el('div', 'ff');
	const hands = document.createElement('canvas');
	const pain = el('div', 'ff-pain');
	const blur = el('div', 'ff-blur'); // a skunk's punch
	blur.hidden = true;
	const floats = el('div', 'ff-floats');
	const dirs = el('div', 'ff-dirs');
	const law = el('div', 'ff-dirs');
	law.style.setProperty('--c', '#62a8e8');
	const life = el('div', 'ff-life');
	const lifeFill = el('i');
	const lifeN = el('span');
	life.append(lifeFill, lifeN);
	const banner = el('div', 'ff-banner');
	banner.setAttribute('role', 'status');
	const jobBox = el('div', 'ff-job');
	jobBox.hidden = true;
	const items = el('div', 'ff-items');
	root.append(blur, hands, pain, floats, dirs, law, life, banner, jobBox, items);
	document.body.append(root);
	const resize = () => {
		hands.width = Math.ceil(innerWidth / 3);
		hands.height = Math.ceil(innerHeight / 3);
	};
	resize();
	addEventListener('resize', resize);

	// Can a and b reach each other, or is there a wall or a table between them?
	function sees(a, b) {
		const dx = b.x - a.x;
		const dz = b.z - a.z;
		return !solids.some((s) => {
			let t0 = 0;
			let t1 = 1;
			for (const [p, d, lo, hi] of [[a.x, dx, s.x0, s.x1], [a.z, dz, s.z0, s.z1]]) {
				if (Math.abs(d) < 1e-9) {
					if (p < lo || p > hi) return false;
					continue;
				}
				const u = (lo - p) / d;
				const w = (hi - p) / d;
				t0 = Math.max(t0, Math.min(u, w));
				t1 = Math.min(t1, Math.max(u, w));
				if (t0 > t1) return false;
			}
			return true;
		});
	}

	// How far a line gets before a wall stops it: by the town's boxes (quick, for the line a gun is aimed along),
	// or by everything you can see (for the shot itself, so a bullet goes over a counter and what looks like cover is).
	function boxWall(from, dir, range) {
		let far = range;
		for (const s of solids) {
			let t0 = 0;
			let t1 = far;
			for (const [p, d, lo, hi] of [[from.x, dir.x, s.x0, s.x1], [from.z, dir.z, s.z0, s.z1]]) {
				if (Math.abs(d) < 1e-9) {
					if (p < lo || p > hi) t0 = Infinity;
					continue;
				}
				t0 = Math.max(t0, Math.min((lo - p) / d, (hi - p) / d));
				t1 = Math.min(t1, Math.max((lo - p) / d, (hi - p) / d));
			}
			if (t0 <= t1) far = t0;
		}
		return far;
	}
	const ray = new THREE.Raycaster();
	function shotWall(from, dir, range) {
		const walls = [];
		scene.traverseVisible((o) => {
			if (o.isMesh && !o.userData.fx && !(o.material.transparent && o.material.opacity === 0)) walls.push(o);
		});
		ray.set(new THREE.Vector3(from.x, from.y, from.z), new THREE.Vector3(dir.x, dir.y, dir.z).normalize());
		ray.far = range;
		const hit = ray.intersectObjects(walls, false)[0];
		return hit ? hit.distance : range;
	}
	const V = makeFightView({ scene, camera, hands, floats, wall: boxWall });

	// ---------- yours ----------
	let G0 = null; // the goon at your pocket or sneaking up on it (view.gang.grab), before a fight
	let felt = null; // the id of the one whose tug you've felt
	let nudge = 0;
	let lastOff = 0;
	let stepAt = 0;
	let mode = 'walk';
	let lastView = null;
	let S = null; // { id (the leader), ids, phase: 'fight' | 'won' | 'down' | 'done', fight, me, goons: [actor], ally, until, colour }
	let calling = 0; // the bodyguard was called on, for the crew with this leader
	let queued = null; // a punch asked for a moment too soon
	let beatAt = 0;
	const tmp = new THREE.Vector3();
	const facing = () => {
		camera.getWorldDirection(tmp);
		return Math.atan2(-tmp.x, -tmp.z);
	};

	// Right behind you, or whichever side has room.
	function besideMe(at) {
		const p = camera.position;
		const d = at ? Math.hypot(at.x - p.x, at.z - p.z) : 0;
		const back = d > 0.8 ? Math.atan2(at.x - p.x, at.z - p.z) : facing();
		for (const off of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.4, -2.4, Math.PI]) {
			const q = { x: p.x + Math.sin(back + off) * 1.25, z: p.z + Math.cos(back + off) * 1.25 };
			if (!blocked(q.x, q.z) && sees({ x: p.x, z: p.z }, q)) return q;
		}
		return { x: p.x, z: p.z };
	}
	// ---------- what's in your hand ----------
	// The kit: your hands and your gun while there's no fight. In one, S.me carries the bullets instead.
	const kit = { fight: C.newFight(), me: null };
	kit.me = C.addActor(kit.fight, { id: 'me', name: 'You', team: 'us', h: 1.7, headAt: 0.75 });
	Object.assign(kit.me, { ammo: 0, spare: 0 });
	let holds = 'fists';
	let own = { pistol: false, gun: false, shell: 0, bullets: 0 };
	let drawnAt = 0;
	let firedAt = -1e9;
	const FOV = camera.fov;
	Object.assign(V, { fight: kit.fight, me: kit.me });
	const mine = () => (S && S.me) || kit.me;
	const carry = (from, to) => from !== to && Object.assign(to, { ammo: from.ammo, spare: from.spare });
	const onFoot = () => mode === 'walk' && !(S && S.phase === 'down');
	const armed = () => holds !== 'fists' && onFoot();
	function arm(what, tell2 = true) {
		if (lostTo && what === 'pistol') return;
		if (what === holds || (what !== 'fists' && !own[what]) || !onFoot() || mine().state !== 'idle') return;
		if (what === 'gun' && on()) return flash('Not in a fight: it has one bullet.');
		holds = what;
		drawnAt = performance.now();
		V.weapon = what === 'fists' ? 'fists' : 'gun';
		V.guard = false;
		C.block(V.fight || kit.fight, mine(), false);
		if (what !== 'fists') V.sound.reload();
		if (tell2) send({ t: 'hold', what });
	}
	const drawn = () => (holds === 'gun' ? Math.min(1, (performance.now() - drawnAt) / SHELL.draw) : 1);
	// Into a fight, or out of one: the same gun, and the barman's goes away.
	function takeArms(fight, me) {
		carry(kit.me, me);
		if (holds === 'gun') {
			holds = 'fists';
			setTimeout(() => send({ t: 'hold', what: 'fists' }), 0);
		}
		V.weapon = holds === 'fists' ? 'fists' : 'gun';
	}
	// What some animals do to you besides.
	let blurTo = 0;
	let lostTo = 0; // a raccoon knocked the pistol away: it's back in your hand at this time
	function felled(events, now) {
		for (const e of events) {
			if (e.kind !== 'hit' || e.on !== 'me' || !S) continue;
			const by = S.fight.actors.find((a) => a.id === e.by);
			if (by && by.blurs) blurTo = now + by.blurs * 1000;
			if (by && by.disarms && holds === 'pistol') {
				lostTo = now + by.disarms * 1000;
				V.weapon = 'fists';
				V.float('PISTOL GONE', 'crit', { x: by.x, y: by.h * 1.1, z: by.z });
			}
		}
		if (lostTo && now >= lostTo) {
			lostTo = 0;
			if (holds === 'pistol') V.weapon = 'gun';
		}
		blur.hidden = now >= blurTo;
	}
	// The host's count of your bullets, once your last shot has reached it.
	function count(v) {
		const b = v.bank && v.bank.me;
		if (!b) return;
		own = { pistol: b.pistol, gun: b.gun, shell: b.shell, bullets: b.bullets };
		if ((holds === 'pistol' && !own.pistol) || (holds === 'gun' && !own.gun) || (mode !== 'walk' && holds !== 'fists')) {
			const was = mode;
			holds = 'fists';
			V.weapon = 'fists';
			if (was !== 'walk') setTimeout(() => send({ t: 'hold', what: 'fists' }), 0);
		}
		const m = mine();
		if (performance.now() - firedAt < 1500 || m.state === 'reload' || m.ammo + m.spare === b.bullets) return;
		if (!m.ammo && !m.spare) m.ammo = Math.min(C.GUN.rounds, b.bullets);
		m.ammo = Math.min(m.ammo, b.bullets);
		m.spare = b.bullets - m.ammo;
	}
	// The nearest of `list` ({ x, z, h, headAt }) on the line, before any wall; or null.
	function onLine(list, dir, range) {
		const from = { x: camera.position.x, y: camera.position.y, z: camera.position.z };
		let best = null;
		for (const b of list) {
			const hit = C.rayBody(from, dir, { headAt: 0.6, ...b });
			if (hit && hit.far <= range && (!best || hit.far < best.far)) best = { b, far: hit.far };
		}
		return best && best.far < shotWall(from, dir, range) ? best.b : null;
	}
	// A click with a gun in your hand. True if there was one.
	function trigger() {
		if (!armed() || lostTo) return false;
		const d = camera.getWorldDirection(new THREE.Vector3());
		if (holds === 'gun') {
			if (drawn() < 1) return true;
			if (!own.shell) return flash('Empty. Walt sells another bullet, 200 clean.'), true;
			const on = onLine(targets(), d, SHELL.reach);
			own.shell = 0;
			kit.me.shotAt = -9;
			const was = kit.me.ammo;
			kit.me.ammo = 1;
			C.shoot(kit.fight, kit.me, d, { eye: camera.position.y, wall: shotWall });
			kit.me.ammo = was;
			send({ t: 'shoot', on: on ? on.seat : null });
			return true;
		}
		const loose = (V.guard ? 0.003 : 0.012) + speed() * 0.004;
		for (const k of ['x', 'y', 'z']) d[k] += (Math.random() * 2 - 1) * loose;
		d.normalize();
		// At a goon that's after you: that's a fight.
		if (!S && G0 && kit.me.ammo > 0 && kit.me.state === 'idle') {
			const g = onLine(G0.crew.map((x) => goonAt(x.id)).filter(Boolean).map((p) => ({ ...p, h: GOON_H })), d, 30);
			if (g) {
				begin(G0, lastView);
				G0 = null;
				send({ t: 'fight' });
			}
		}
		if (S && S.me.out && onLine(S.goons.filter(C.alive), d, 30)) S.me.out = false; // joining your bodyguard
		const f = S ? S.fight : kit.fight;
		const m = mine();
		const r = C.shoot(f, m, d, { eye: camera.position.y, wall: shotWall });
		if (r) {
			firedAt = performance.now();
			const on = S ? null : onLine(targets(), d, Math.min(40, r.far + 0.5));
			send({ t: 'shot', on: on ? on.seat : null });
		} else if (!m.ammo && !m.spare) flash('No bullets left. The pawn counter sells six for 30.');
		return true;
	}
	function reload() {
		if (armed() && holds === 'pistol') C.reload(S ? S.fight : kit.fight, mine());
	}
	let itemKey = '';
	function drawItems() {
		const m = mine();
		const list = [['1', 'Fists', '', 'fists']];
		if (own.pistol) list.push(['2', 'Pistol', lostTo ? 'knocked away' : m.state === 'reload' ? 'loading' : `${m.ammo} / ${m.spare}`, 'pistol']);
		if (own.gun) list.push(['3', "Barman's gun", own.shell ? 'loaded' : 'empty', 'gun']);
		const show = mode === 'walk' && (list.length > 1 || on());
		const key = show ? JSON.stringify([list, holds]) : '';
		if (key === itemKey) return;
		itemKey = key;
		items.hidden = !show;
		items.replaceChildren(...list.map(([k, name, sub, id]) => {
			const e = el('div', id === holds ? 'on' : '');
			e.append(el('kbd', '', k), el('b', '', name), el('small', '', sub));
			return e;
		}));
	}

	// ---------- a break-in ----------
	const bag = sprite(texOf(BAG), 0.6);
	bag.center.set(0.5, 0);
	bag.userData.bag = true;
	bag.visible = false;
	const bagTag = T.textSprite({ w: 200, h: 44, px: 0.008 });
	bagTag.visible = false;
	scene.add(bag, bagTag);
	interactive.push(bag);
	const within = (x, z) => !blocked(x, z) && Town.areaAt(x, z) === S.place;
	function startJob(v, P) {
		drop();
		const fight = C.newFight({ blocked: (x, z) => !within(x, z), sees });
		const hp = P.practice ? 100 : Math.max(1, Math.floor(v.town.me.health));
		const me = C.addActor(fight, { id: 'me', name: 'You', team: 'us', x: camera.position.x, z: camera.position.z, h: 1.7, headAt: 0.75, yaw: facing(), hp });
		me.max = 100;
		takeArms(fight, me);
		S = { id: 'job', ids: new Set(), phase: 'choice', job: P, place: P.place, wave: '', fight, me, goons: [], ally: null };
		Object.assign(V, { fight, me, guard: false });
		putAway();
	}
	// Where the next ones come from: the nearest way in that isn't on top of you. A crowd stands around it.
	const AROUND = [[0, 0], ...[0.9, 1.8].flatMap((r) => [0, 1, 2, 3, 4, 5, 6, 7].map((n) => [Math.sin((n * Math.PI) / 4) * r, Math.cos((n * Math.PI) / 4) * r]))];
	function wayIn(taken) {
		const p = camera.position;
		const spots = Town.BREAK_IN[S.place].from;
		const open = (q) => within(q.x, q.z) && !taken.some((t) => C.dist(t, q) < 0.8);
		const off = (q) => C.dist(p, q) > 2.5;
		let free = spots.filter(open);
		if (!free.some(off)) free = [...free, ...spots.flatMap((o) => AROUND.map(([x, z]) => ({ x: o.x + x, z: o.z + z })).filter((q) => open(q) && sees(o, q)))];
		const far = free.filter(off).sort((a, b) => sees(p, b) - sees(p, a) || C.dist(p, a) - C.dist(p, b));
		return far[0] || free[0] || besideMe();
	}
	// The guards for this bag, once.
	function wave(P) {
		const key = `${P.hits} ${P.tries}`;
		if (S.wave === key) return;
		S.wave = key;
		const { fight, me } = S;
		for (const a of S.goons) if (C.alive(a) && V.bodies.has(a.id)) {
			// (Practice: whoever taught you the last lesson makes way.)
			V.dropBody(V.bodies.get(a.id));
			V.bodies.delete(a.id);
			a.hp = 0;
		}
		Object.assign(me, { x: camera.position.x, z: camera.position.z, state: 'idle', until: 0 });
		if (P.practice) me.hp = 100;
		const list = P.practice ? [P.hits === 0 ? { sack: true, hp: 44 } : { hp: 100, bigs: P.hits === 1 ? 0 : 1 }] : P.guards;
		const taken = [];
		S.goons = list.map((g, k) => {
			const id = `j|${g.sack ? 'sack' : P.kind}|${P.id * 100 + P.hits * 10 + k}`;
			const { tint, ...look } = guardLook(id);
			const p = camera.position;
			const at = g.sack ? besideMe({ x: p.x + Math.sin(facing()), z: p.z + Math.cos(facing()) }) : wayIn(taken);
			taken.push(at);
			const a = C.addActor(fight, { id, name: 'guard', team: 'them', ai: g.sack ? 'dummy' : g.gun ? 'gun' : 'fists', ...look, x: at.x, z: at.z, hp: g.hp, bigs: g.jabs ? 0 : g.boss ? 0.4 : g.bigs });
			if (g.boss) a.h = 2;
			a.yaw = C.yawTo(a, me);
			a.restUntil = fight.t + 0.9 + 0.5 * k;
			V.bodies.set(id, V.makeBody(a, { tint }));
			return a;
		});
		S.lesson = P.practice ? P.hits : -1;
		S.learnt = false;
		S.phase = 'fight';
		queued = null;
		putAway();
		tell();
	}
	// What you just did, in the practice job: a block, or a heavy that hit nothing.
	function learn(events) {
		for (const e of events) {
			if (S.lesson === 1 && ((e.kind === 'blocked' && e.on === 'me') || (e.kind === 'parry' && e.by !== 'me'))) S.learnt = true;
			if (S.lesson === 2 && e.kind === 'whiff' && e.by !== 'me') S.learnt = true;
		}
	}
	function guardsDown() {
		S.phase = 'choice';
		V.guard = false;
		if (S.lesson > 0) for (const a of S.goons) Object.assign(a, { ai: 'dummy', state: 'idle' }); // he's done teaching
		S.last = S.job.hits + 1 >= S.job.max;
		send({ t: 'job-hit', hp: S.me.hp });
	}
	// Between guards you walk about; out of the door is Walk.
	function jobStep(dt) {
		const { me, fight } = S;
		C.step(fight, dt);
		Object.assign(me, { x: camera.position.x, z: camera.position.z, yaw: facing() });
		if (Town.areaAt(me.x, me.z) === S.place) S.was = { x: me.x, z: me.z };
		else if (S.was && !S.last && !S.left) {
			if (S.job.practice) {
				camera.position.x = S.was.x;
				camera.position.z = S.was.z;
				flash('Not today: E at the next bag.');
			} else {
				S.left = true;
				send({ t: 'job-walk' });
			}
		}
	}
	function drawJob(v) {
		const P = S && S.job;
		jobBox.hidden = !P;
		const open = !!P && P.phase === 'choice' && P.hits < P.max;
		bag.visible = bagTag.visible = open;
		if (!P) return;
		const at = Town.BREAK_IN[S.place].bag;
		bag.position.set(at.x, 0.35, at.z);
		bagTag.position.set(at.x, 1.25, at.z);
		if (open) bagTag.userData.set([{ text: `+${fmt(P.bags[P.hits] - P.take)} dirty`, bold: true, colour: '#8fd4ad' }, { text: P.practice ? 'the next lesson' : `and ${P.next}`, colour: '#ffb0a6' }]);
		const C2 = v.bank && v.bank.crimeMenu[P.kind];
		const head = el('header');
		head.append(el('b', '', `${P.who}'s ${P.big ? 'big ' : ''}job`), el('span', '', C2 ? C2.title : ''));
		const l = el('ol', 'burst-ladder');
		P.bags.forEach((n, k) => {
			const r = el('li', k < P.hits ? 'h' : k === P.hits ? 'n' : '');
			r.append(el('small', '', P.practice ? ['jab', 'block', 'dodge'][k] : P.big && k === P.max - 1 ? `boss + ${P.crowds[k] - 1}` : `${P.crowds[k]} guard${P.crowds[k] > 1 ? 's' : ''}`), el('b', '', fmt(n)));
			l.append(r);
		});
		const kids = [head, l];
		if (P.say) kids.push(el('p', 'burst-say', `${P.who}: “${P.say}”`));
		jobBox.replaceChildren(...kids);
	}

	const tintOf = (g) => (g.colour ? new THREE.Color(g.colour[0]).lerp(new THREE.Color(1, 1, 1), 0.45) : null);
	// out: your bodyguard is in it and you aren't.
	function begin(G, v, out = false) {
		drop();
		const fight = C.newFight({ blocked, sees });
		const hp = Math.max(1, Math.floor(v.town.me.health));
		const me = C.addActor(fight, { id: 'me', name: 'You', team: 'us', x: camera.position.x, z: camera.position.z, h: 1.7, headAt: 0.75, yaw: facing(), hp });
		me.max = 100;
		me.out = out;
		const join = (g, team) => {
			const st = v.gang.street.find((x) => x.id === g.id);
			const look = lookOf(g);
			const a = C.addActor(fight, { id: g.id, name: look, look, team, ai: 'fists', ...C.animal(g.animal || look, Town.hourOf(v.town.h)), ...(goonAt(g.id) || besideMe(st && st.spot)), h: GOON_H, headAt: 0.45 });
			if (g.hp < a.hp) a.again = 0;
			a.hp = Math.max(0, g.hp); // (the page was reloaded in the middle of it)
			if (!a.hp) a.state = 'down';
			a.yaw = C.yawTo(a, me);
			V.bodies.set(g.id, V.makeBody(a, { tint: tintOf(g) }));
			return a;
		};
		takeArms(fight, me);
		const goons = G.crew.map((g) => join(g, 'them'));
		goons.forEach((a, k) => (a.restUntil = 0.8 + 0.5 * k));
		const ally = G.guard ? join(G.guard, 'us') : null;
		if (ally) ally.restUntil = 0.3;
		S = { id: G.id, ids: new Set([...goons.map((a) => a.id), ...(ally ? [ally.id] : [])]), phase: 'fight', fight, me, goons, ally, colour: G.colour };
		V.fight = fight;
		V.me = me;
		V.guard = false;
		queued = null;
		if (!out) putAway();
	}
	const fighting = () => !!S && S.phase === 'fight';
	const standing = () => S.goons.filter(C.alive);
	const nearest = (list) => list.reduce((a, b) => (!a || C.dist(camera.position, b) < C.dist(camera.position, a) ? b : a), null);
	// The goon in front of your fists, of the ones after you; or null.
	function atHand() {
		if (mode !== 'walk' || (S && !(fighting() && S.me.out))) return null;
		const c = camera.position;
		const list = S ? standing() : G0 ? G0.crew.map((g) => goonAt(g.id)).filter(Boolean) : [];
		return nearest(list.filter((p) => {
			const d = Math.hypot(p.x - c.x, p.z - c.z);
			return d < 3 && (d < 0.5 || Math.abs(me2(p)) < 0.6) && sees({ x: c.x, z: c.z }, p);
		}));
	}
	// A click (or F) on it: the fight is on, and that was your first punch. False if there's nothing to hit.
	function engage(heavy) {
		if (!atHand()) return false;
		if (S) {
			S.me.out = false; // joining your bodyguard
			putAway();
			strike(heavy);
			tell();
			return true;
		}
		begin(G0, lastView);
		G0 = null;
		strike(heavy);
		send({ t: 'fight' });
		if (S) tell(); // (the host may have said no, at once)
		return true;
	}
	// Your bodyguard steps in by itself. (Not from inside render: the host's answer is another view.)
	function callGuard(id) {
		if (calling === id) return;
		calling = id;
		setTimeout(() => {
			calling = 0;
			if (S || !G0 || G0.sneak || !G0.guard || G0.id !== id) return;
			begin(G0, lastView, true);
			G0 = null;
			send({ t: 'fight', guard: true });
			if (S) tell();
		}, 350);
	}
	const clearBodies = () => {
		for (const b of V.bodies.values()) V.dropBody(b);
		V.bodies.clear();
	};
	function drop() {
		for (const b of V.bodies.values()) V.dropBody(b);
		V.bodies.clear();
		V.clearFx();
		if (S) carry(S.me, kit.me);
		V.stop = V.shake = 0;
		V.guard = false;
		S = null;
		Object.assign(V, { fight: kit.fight, me: kit.me });
		banner.textContent = '';
	}
	function goDown(ms) {
		S.phase = 'down';
		S.until = performance.now() + ms;
	}
	// Say how it ended, after S is in its next phase: if you are the host, the answer comes back
	// (render) before send returns, and render drops a fight that is still going.
	function end(how) {
		const hp = S.me.hp;
		tell();
		send({ t: 'fight-end', how, hp });
	}
	function tell() {
		const { me, goons, ally } = S;
		beatAt = performance.now();
		const row = (a) => [a.id, a.x, a.z, a.yaw, a.state, a.big ? 1 : 0, a.hp, a.armed ? 1 : 0].map((x) => (typeof x === 'number' ? Math.round(x * 100) / 100 : x));
		beat({ hp: me.hp, me: me.out ? 'out' : me.block && me.state === 'idle' ? 'block' : me.state, goons: goons.map(row), ally: ally ? row(ally) : null });
	}

	// Each view: what the host says about it.
	let reelUntil = 0; // somebody's bullet staggered you
	function render(v, m) {
		mode = m;
		lastView = v;
		count(v);
		const you = v.players[v.you];
		if (you && you.reel > 0 && performance.now() > reelUntil) {
			reelUntil = performance.now() + you.reel;
			V.shake = 0.12;
			V.painAt = performance.now();
			V.sound.heavy();
		}
		G0 = null;
		const P = !v.ended && mode === 'walk' && v.jobs && v.jobs.play;
		if (P) {
			felt = null;
			if (!S || !S.job || S.job.id !== P.id) startJob(v, P);
			S.job = P;
			if (P.phase === 'guard' && S.phase !== 'down') wave(P);
			drawJob(v);
			return;
		}
		if (S && S.job) {
			// Done: whoever is on the floor lies there a moment.
			if (mode === 'walk' && S.phase === 'choice') Object.assign(S, { job: null, gone: true, phase: 'won', until: performance.now() + 2500 });
			else drop();
		}
		drawJob(v);
		const G = v.gang && v.gang.grab;
		const mine = !v.ended && mode === 'walk' && G && G.fists ? G : null;
		if (v.ended || mode !== 'walk') return void (S && drop());
		if (S && S.phase === 'done' && G && G.id === S.id && !G.fighting) drop(); // your bodyguard is down, and they still have you
		if (S && (!G || G.id !== S.id) && !S.gone) {
			// The host has done with that goon.
			if (S.phase === 'done' || S.phase === 'fight') drop();
			else S.gone = true;
		}
		if (!S && mine && mine.fighting) begin(mine, v, mine.out); // the page was reloaded in the middle of it
		if (!S && mine && !mine.fighting) G0 = mine;
		if (!G0 || G0.sneak) felt = null;
		else if (felt !== G0.id) {
			felt = G0.id;
			nudge = 1;
			V.sound.tug();
		}
		if (G0 && !G0.sneak && G0.guard) callGuard(G0.id);
		const down = v.town && v.town.me ? v.town.me.downMs : 0;
		if (!S && down > 300) {
			// The page was reloaded while you lay there.
			const fight = C.newFight();
			const me = C.addActor(fight, { id: 'me', team: 'us', x: camera.position.x, z: camera.position.z, hp: 1 });
			me.hp = 0;
			S = { id: -1, phase: 'down', gone: true, fight, me, goons: [], ids: new Set(), ally: null, until: performance.now() + down };
			Object.assign(V, { fight, me });
		}
	}

	// Your punches, blocks and dodges. True while the keys and the mouse are for fighting.
	const on = () => fighting() && !S.me.out;
	const held = () => on() || (!!S && S.phase === 'down');
	function strike(heavy) {
		if (V.weapon === 'gun') {
			if (!heavy) return void trigger();
			arm('fists'); // F with a gun in your hand: put it away and swing
		}
		if (on()) queued = C.punch(S.fight, S.me, heavy) ? null : { heavy, at: S.fight.t };
	}
	function dodge() {
		if (!on()) return;
		const w = wanted();
		if (!w.lengthSq()) {
			camera.getWorldDirection(w).negate(); // standing still, you hop back
			w.y = 0;
		}
		C.dash(S.fight, S.me, w.x, w.z);
	}

	// One step. steer: the mouse and the keys are yours (not in the pause menu: the goon doesn't wait).
	// Returns true while it moves you, so the world leaves the walking to it.
	function step(dt, now, steer) {
		V.raise = drawn();
		if (!S) {
			if (now < reelUntil) V.shake = Math.max(V.shake, 0.02);
			Object.assign(kit.me, { x: camera.position.x, z: camera.position.z, yaw: facing() });
			C.step(kit.fight, dt);
			return false;
		}
		const { fight, me, goons, ally } = S;
		if (S.phase === 'won' || S.phase === 'done') {
			if (S.phase === 'won') fight.t += dt;
			if (S.phase === 'won' && now >= S.until) {
				if (S.gone) drop();
				else S.phase = 'done';
			}
			return false;
		}
		if (S.phase === 'down') {
			fight.t += dt;
			const left = S.until - now;
			const low = Math.min(1, (fight.t - me.since) / 0.4, Math.max(0, left / 500));
			camera.position.y = EYE - low * 1.2;
			banner.textContent = left > 0 ? `You're down · up in ${Math.ceil(left / 1000)}` : '';
			if (left <= 0) {
				camera.position.y = EYE;
				if (S.job) {
					S.phase = 'choice';
					S.last = true;
					send({ t: 'job-miss', hp: 0 });
					if (S && S.job && S.job.practice) S.last = false;
				} else if (S.gone) drop();
				else S.phase = 'done';
			}
			return true;
		}
		if (S.phase === 'choice') {
			jobStep(dt);
			return false;
		}
		if (V.stop > 0 && !me.out) {
			V.stop -= dt;
			return true;
		}
		if (me.out) {
			// You're free to walk; the two sides go on without you.
			Object.assign(me, { x: camera.position.x, z: camera.position.z, yaw: facing() });
			C.step(fight, dt);
			if (!standing().length) win(now);
			else if (!C.alive(ally)) {
				S.phase = 'done'; // it's up to you now: the others are the host's again
				clearBodies();
				end('guard');
			} else away(now);
			return false;
		}
		camera.position.x = me.x;
		camera.position.z = me.z;
		me.yaw = facing();
		if (steer) walk(dt, me.state === 'stagger' ? 0.35 : V.guard || me.state === 'heavy' ? 0.55 : 1);
		if (S.job) {
			// Nobody lets you out in the middle of it.
			if (Town.areaAt(camera.position.x, camera.position.z) !== S.place && Town.areaAt(me.x, me.z) === S.place) {
				camera.position.x = me.x;
				camera.position.z = me.z;
			}
			if (S.lesson > 0) for (const a of goons) a.hp = a.max; // he's only teaching
		}
		me.x = camera.position.x;
		me.z = camera.position.z;
		C.block(fight, me, steer && V.guard && V.weapon === 'fists');
		if (queued && (fight.t - queued.at > 0.25 || C.punch(fight, me, queued.heavy))) queued = null;
		C.step(fight, dt, shotWall);
		camera.position.x = me.x;
		camera.position.z = me.z;
		if (S.job) {
			if (now - beatAt > BEAT_MS) tell();
			if (S.lesson > 0 ? S.learnt : !standing().length) guardsDown();
			else if (!C.alive(me)) goDown(S.job.practice ? 1600 : 1300);
			return true;
		}
		if (!standing().length) win(now);
		else if (!C.alive(me)) {
			clearBodies(); // the host's goons walk off with your money
			goDown(5000);
			end('lost');
		} else if (away(now)) return false;
		return true;
	}
	function win(now) {
		S.phase = 'won';
		S.until = now + WON_MS;
		end('won');
	}
	// Far enough off for them to give up? If not, the host hears how it stands.
	function away(now) {
		if (C.dist(S.me, nearest(standing())) > RUN) {
			clearBodies();
			S.phase = 'done'; // until the host says so too (a view on its way may still call it a fight)
			end('ran');
			return true;
		}
		if (now - beatAt > BEAT_MS) tell();
		return false;
	}

	// ---------- everybody else's ----------
	const theirs = new Map(); // seat -> { them: Map(goon -> { a, body, to }), b, gloves, goneAt }
	function brawls(list, you) {
		const now = performance.now() / 1000;
		const seen = new Set();
		for (const [seat, goons, st, ally] of list) {
			if (seat === you) continue;
			seen.add(seat);
			let o = theirs.get(seat);
			if (!o) {
				const b = actor({ id: 'them', team: 'us', ai: '', h: 1.7 }, now);
				theirs.set(seat, (o = { them: new Map(), b, gloves: V.makeBody(b, { fig: false }) }));
			}
			o.goneAt = 0;
			o.out = st === 'out';
			const ids = new Set();
			for (const row of ally ? [...goons, ally] : goons) {
				const [id, x, z, yaw, state, big, hp, gun] = row;
				ids.add(id);
				let w = o.them.get(id);
				if (!w) {
					const g = typeof id === 'string' ? guardLook(id) : goonOf(id) || { id };
					const look = typeof id === 'string' ? g : { look: lookOf(g), h: GOON_H };
					const a = actor({ id, x, z, name: look.look, team: row === ally ? 'us' : 'them', ai: look.prop ? 'dummy' : 'fists', target: row === ally ? goons[0][0] : 'them', max: Math.max(100, hp), hp, ...look }, now);
					o.them.set(id, (w = { a, body: V.makeBody(a, { tint: g.tint || tintOf(g) }) }));
				}
				w.to = { x, z };
				w.a.yaw = w.a.aimYaw = yaw;
				w.a.armed = !!gun;
				pose(w.a, state, !!big, now);
				if (hp < w.a.hp) {
					w.body.flash = now * 1000;
					V.burst(V.TEX.puff, 0.35, { x, y: GOON_H * 0.65, z });
				}
				w.a.hp = hp;
			}
			for (const [id, w] of o.them) if (!ids.has(id)) (V.dropBody(w.body), o.them.delete(id));
			o.b.target = goons[0][0];
			// Your own punches go by other names than a goon's (combat.js), but look the same from outside.
			pose(o.b, { jab: 'strike', heavy: 'strike', out: 'idle' }[st] || st, st === 'heavy', now);
		}
		for (const [seat, o] of theirs) if (!seen.has(seat) && !o.goneAt) o.goneAt = now;
	}
	const actor = (more, now) => ({ x: 0, z: 0, yaw: 0, state: 'idle', since: now, until: now, big: false, side: 1, moving: false, armed: false, max: 100, hp: 100, ...more });
	const LAST = { windup: C.TUNE.windup, aim: C.TUNE.aim, reload: 2, floor: 1.6, strike: 0.16, stagger: 0.9 };
	function pose(a, state, big, now) {
		if (a.state === state && a.big === big) return;
		Object.assign(a, { state, big, since: now, until: now + (state === 'windup' && big ? C.TUNE.heavyWindup : LAST[state] || 1) });
	}
	function forget(seat) {
		const o = theirs.get(seat);
		for (const w of o.them.values()) V.dropBody(w.body);
		V.dropBody(o.gloves);
		theirs.delete(seat);
	}
	let goonOf = () => null;

	// ---------- each frame ----------
	function draw(dt, now) {
		if (V.fight) {
			const events = V.happened(now);
			if (S && S.lesson > 0) learn(events);
			felled(events, now);
		} else felled([], now); // the blur and the lost pistol wear off after a fight too
		for (const b of V.bodies.values()) V.drawBody(b, now);
		const t = now / 1000;
		for (const [seat, o] of theirs) {
			// Over: goons that went down lie there a moment, the others are the host's again at once.
			if (o.goneAt) for (const [id, w] of o.them) if (w.a.hp > 0 || t - o.goneAt > WON_MS / 1000) (V.dropBody(w.body), o.them.delete(id));
			if (o.goneAt && !o.them.size) {
				forget(seat);
				continue;
			}
			const k = 1 - Math.exp(-12 * dt);
			const F = { t, actors: [o.b, ...[...o.them.values()].map((w) => w.a)] };
			const p = personAt(seat);
			o.gloves.group.visible = !!p && !o.goneAt && !o.out;
			if (p) Object.assign(o.b, { x: p.x, z: p.z, yaw: p.ry });
			for (const w of o.them.values()) {
				const dx = w.to.x - w.a.x;
				const dz = w.to.z - w.a.z;
				w.a.moving = Math.hypot(dx, dz) > 0.08;
				if (Math.hypot(dx, dz) > 4) Object.assign(w.a, w.to);
				else ((w.a.x += dx * k), (w.a.z += dz * k));
				V.drawBody(w.body, now, F);
			}
			if (o.gloves.group.visible) V.drawBody(o.gloves, now, F);
		}
		V.drawFx(now);
		// The tug: a small jolt, no more. (The world sets your height itself while you walk.)
		nudge *= Math.exp(-9 * dt);
		const jolt = nudge > 0.02 ? -0.05 * nudge : 0;
		camera.position.y += jolt - lastOff;
		lastOff = jolt;
		// Their footsteps behind you.
		const g = G0 && nearest(G0.crew.map((x) => goonAt(x.id)).filter((x) => x && x.moving));
		if (g && now > stepAt) {
			const d = Math.hypot(g.x - camera.position.x, g.z - camera.position.z);
			const near = G0.kind === 'rob' ? 13 : 9;
			stepAt = now + (G0.sneak ? 480 : 230) / G0.crew.length;
			if (d < near) V.sound.step(1 - d / near);
		}
		if ((on() || now < reelUntil) && V.shake > 0.002) {
			// (step puts you back where you really are.)
			camera.position.x += (Math.random() - 0.5) * V.shake;
			camera.position.z += (Math.random() - 0.5) * V.shake;
		}
		V.shake *= Math.exp(-9 * dt);
		const aiming = armed() && V.guard;
		if (Math.abs(camera.fov - (aiming ? 48 : FOV)) > 0.1) {
			camera.fov += ((aiming ? 48 : FOV) - camera.fov) * (1 - Math.exp(-14 * dt));
			camera.updateProjectionMatrix();
		}
		V.kick = Math.max(0, V.kick - dt * 6);
		drawItems();
		V.drawHands(dt, { on: on() || armed(), speed: speed(), bob: bob() });
		drawHud(now);
	}
	function drawHud(now) {
		const up = held();
		document.body.classList.toggle('on-job', !!(S && S.job));
		document.body.classList.toggle('in-fight', up);
		document.body.classList.toggle('armed', armed()); // the top line makes way for the warnings (css/fps.css)
		life.hidden = !up && !(S && S.job);
		if (!life.hidden) {
			lifeFill.style.width = `${S.me.hp}%`;
			lifeN.textContent = S.me.hp;
		}
		pain.style.opacity = Math.max(0, 1 - (now - V.painAt) / 450) + (up && S.me.hp < 30 ? 0.25 : 0);
		// An arrow round the crosshair when a punch comes from out of sight; before the fight, at whoever's nearest.
		const after = G0 && (!G0.sneak || G0.kind === 'rob') ? nearest(G0.crew.map((g) => goonAt(g.id)).filter(Boolean)) : null;
		const a = on() ? S.goons.find((x) => C.alive(x) && ['windup', 'aim'].includes(x.state) && Math.abs(me2(x)) > 0.75) : bag.visible ? bag.position : after;
		const off = a ? me2(a) : 0;
		const warn = on() && !!a;
		const show = warn || (!!a && Math.abs(off) > 0.5);
		dirs.hidden = !show;
		if (show) {
			dirs.style.setProperty('--c', !warn ? (bag.visible ? '#8fd4ad' : '#fff') : a.state === 'aim' ? '#fff' : a.big ? '#ff4a3a' : '#ffd84a');
			dirs.style.transform = `rotate(${off}rad) translateY(-90px)`;
		}
		// And a blue one at the nearest law.
		law.hidden = !after;
		if (after) law.style.transform = `rotate(${me2(Gang.refuge(camera.position, copAt()))}rad) translateY(-120px)`;
	}
	// How far round to the right of where you look `a` is, in radians.
	function me2(a) {
		let d = facing() - C.yawTo(camera.position, a);
		while (d > Math.PI) d -= Math.PI * 2;
		while (d < -Math.PI) d += Math.PI * 2;
		return d;
	}

	const COUNT = ['', 'A goon', 'Two goons', 'Three goons', 'Four goons', 'Five goons'];
	function warning() {
		const cop = lastView && lastView.gang && lastView.gang.cop;
		if (cop && cop.gun) return holds === 'pistol' ? 'The cop heard that! Put it away (1), or keep running' : 'The cop is coming to look. Your hands are empty.';
		if (armed() && holds === 'gun') return drawn() < 1 ? 'Drawing. Everyone can see it.' : own.shell ? 'Click: fire. One bullet. Hit family within 12 m and the game is over, and yours.' : 'Empty · 1: put it away';
		const them = holds !== 'gun' && targets().find((t) => t.holds === 'gun' && C.dist(t, camera.position) < 16);
		if (them) return `${nameOf(them.seat)} has the barman's gun out! Get behind a wall, or more than 12 m away`;
		if (S && S.job && S.phase === 'choice' && bag.visible) {
			const P = S.job;
			if (P.practice) return 'E at the bag: the next lesson';
			return `Walk out of the door with ${fmt(P.take)} dirty · or E at the next bag, and ${P.next} come${P.guards.length > 1 ? '' : 's'}`;
		}
		if (fighting() && S.me.out) return `Your ${S.ally.look} is fighting them off · ${atHand() ? 'click: hit it too' : 'join in, or walk away'}`;
		if (S || !G0 || (G0.sneak && G0.kind !== 'rob')) return '';
		const r = Gang.refuge(camera.position, copAt());
		const run = `run to ${r.cop ? 'the cop' : 'the police station'}: ${Math.round(r.d)} m`;
		if (atHand()) return `Click: hit it · or ${run}`;
		if (G0.kind !== 'rob') return `A tug at your pocket! Turn round and hit it · or ${run}`;
		const who = `${COUNT[G0.crew.length] || G0.crew.length} in ${G0.colour[1]}`;
		return G0.sneak ? `${who} ${G0.crew.length > 1 ? 'are' : 'is'} coming for your money · fight, or ${run}` : `${who} want${G0.crew.length > 1 ? '' : 's'} half your cash! Fight, or ${run}`;
	}

	return {
		render,
		step,
		draw,
		brawls,
		strike,
		engage,
		dodge,
		guard: (x) => (V.guard = x),
		on,
		held,
		// The goons this file draws, so the world doesn't: yours, and the ones in other people's fights.
		draws: (id) => (!!S && S.ids.has(id) && V.bodies.size > 0) || [...theirs.values()].some((o) => o.them.has(id)),
		goons: (fn) => (goonOf = fn),
		lifeBar: V.lifeBar,
		bag,
		fire: trigger,
		arm: (n) => arm(['fists', 'pistol', 'gun'][n - 1]),
		reload,
		armed,
		reeling: () => performance.now() < reelUntil,
		gunSprite: () => sprite(V.TEX.pistol, 0.3),
		get holds() { return holds; },
		get kit() { return kit.me; },
		hint: () => (!on() ? warning() : S.phase === 'fight' ? (V.weapon === 'gun' ? 'Click: shoot · Right click: aim · R: reload · Space: dodge · 1: fists' : `Click: jab · F: heavy · Right click: block · Space: dodge${own.pistol ? ' · 2: pistol' : ''}`) : ''),
		near: () => on() && !!C.inReach(S.fight, S.me),
		get state() { return S; },
		get theirs() { return theirs; },
	};
}
