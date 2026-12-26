// The small town around the casino, in first person: the street, the buildings and what's inside
// them (made of the pixel art we have: the herdr office props and our casino pieces), the benches
// and lamps, the sky and the light by the hour, the signs that say what's open, and the cop on the
// beat. The layout is town.js's; fps-world.js builds the casino inside and calls buildTown for the rest.
import * as THREE from 'three';
import * as Town from './town.js';
import * as T from './fps-tex.js';
import { POSTER } from './story.js';

// The town's props, loaded with the rest before anything is built.
export const TOWN_IMAGES = ['desk-wood', 'desk-blue', 'desk-wood-xl', 'monitor-white', 'printer', 'coffeemaker', 'counter', 'vending', 'fridge', 'bookshelf', 'couch-mint', 'armchair', 'chair-blue', 'chair-pink', 'snackcart', 'corkboard', 'clock-mint', 'teatable', 'trashbin', 'cooler', 'coatrack', 'shelf-can', 'shelf-books', 'pillows', 'keyrack', 'firstaid', 'umbrellas', 'mailtray', 'fan', 'lemontree', 'bonsai', 'pizza-open', 'piggybank', 't-coffee', 't-boba', 'monstera', 'palm', 'snakeplant', 'floorlamp', 'lantern'].map((p) => `img/props/${p}.png`);

// Sky colours and daylight through the day: [hour, sky, light intensity].
const SKY = [[0, 0x0b0f24, 0.22], [5, 0x1a1838, 0.28], [6, 0xf0a07a, 0.7], [8, 0x8fc8f0, 1.1], [17, 0x8fc8f0, 1.1], [19, 0xf09050, 0.75], [20.5, 0x2a2050, 0.35], [22, 0x0b0f24, 0.22], [24, 0x0b0f24, 0.22]];
const tmpA = new THREE.Color();
const tmpB = new THREE.Color();
export function skyAt(hr) {
	let k = 0;
	while (k < SKY.length - 2 && SKY[k + 1][0] <= hr) k++;
	const [h0, c0, i0] = SKY[k];
	const [h1, c1, i1] = SKY[k + 1];
	const f = h1 > h0 ? (hr - h0) / (h1 - h0) : 0;
	return { colour: tmpA.setHex(c0).lerp(tmpB.setHex(c1), f).clone(), light: i0 + (i1 - i0) * f };
}

export function buildTown(ctx) {
	const { scene, solid, interactive, prop, paintSign, canvasTex, woodMat, trimMat } = ctx;
	const mat = (color) => new THREE.MeshLambertMaterial({ color });
	const box = (w, h, d, material, x, y, z) => {
		const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
		m.position.set(x, y, z);
		scene.add(m);
		return m;
	};
	// Something to aim at that you can't see: what E works on.
	const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
	const hitbox = (w, h, d, x, y, z, data) => {
		const m = box(w, h, d, hitMat, x, y, z);
		Object.assign(m.userData, data);
		interactive.push(m);
		return m;
	};
	// A prop standing on something (y up from the floor).
	const propAt = (name, height, x, z, y = 0) => {
		const s = prop(`img/props/${name}.png`, height, x, z);
		s.position.y = y;
		return s;
	};
	// A person who works there and never moves: an intern behind a counter, on a step so they show
	// over it (an intern is about as tall as a counter).
	const STEP = 0.45;
	const staff = [];
	const clerk = (look, x, z, y = 0) => {
		const f = new T.Figure();
		f.set({ bot: true, look, name: look }, 'still');
		const c = Town.clearOfWalls(x, z, f.h * 0.34);
		f.base.set(c.x, y, c.z);
		scene.add(f.sprite);
		staff.push(f);
		return f;
	};

	// ---- the ground: grass, the road, the pavements, a dashed line ----
	const S = Town.STREET;
	// The grass lies a little lower and is pushed back in the depth test: everything flat on the ground
	// (the road, the pavements, the floors) must win over it however far off it is.
	const grassMat = mat(0x2f4a2a);
	grassMat.polygonOffset = true;
	grassMat.polygonOffsetFactor = 4;
	grassMat.polygonOffsetUnits = 8;
	const grass = new THREE.Mesh(new THREE.PlaneGeometry(200, 110), grassMat);
	grass.rotation.x = -Math.PI / 2;
	grass.position.set(-18, -0.04, 12);
	scene.add(grass);
	const flat = (w, d, color, x, z, y = 0) => {
		const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(color));
		m.rotation.x = -Math.PI / 2;
		m.position.set(x, y, z);
		scene.add(m);
		return m;
	};
	const sw = S.x1 - S.x0;
	const sx = (S.x0 + S.x1) / 2;
	flat(sw, S.z1 - S.z0 - 3, 0x2a2a30, sx, Town.STREET_Z, 0.002); // the road
	flat(sw, 1.5, 0x6a6460, sx, S.z0 + 0.75, 0.004); // the pavements
	flat(sw, 1.5, 0x6a6460, sx, S.z1 - 0.75, 0.004);
	for (let x = S.x0 + 1; x < S.x1 - 1; x += 3) if (x + 1.4 < Town.TRACKS.x0 || x > Town.TRACKS.x1) flat(1.4, 0.15, 0xd8c890, x + 0.7, Town.STREET_Z, 0.006);
	// The Alley and the cross alley: cracked tarmac.
	const A = Town.ALLEY;
	flat(A.x1 - A.x0, A.z1 - A.z0, 0x262022, (A.x0 + A.x1) / 2, (A.z0 + A.z1) / 2, 0.003);
	for (const c of Town.CROSS) flat(c.x1 - c.x0, S.z0 - A.z1, 0x262022, (c.x0 + c.x1) / 2, (A.z1 + S.z0) / 2, 0.003);
	// The square: paving stones. The park: a lawn with a gravel path through it.
	const SQ = Town.SQUARE;
	flat(SQ.x1 - SQ.x0, SQ.z1 - SQ.z0, 0x7a6e66, (SQ.x0 + SQ.x1) / 2, (SQ.z0 + SQ.z1) / 2, 0.003);
	const PK = Town.PARK;
	flat(PK.x1 - PK.x0, PK.z1 - PK.z0, 0x3f6a34, (PK.x0 + PK.x1) / 2, (PK.z0 + PK.z1) / 2, 0.003);
	flat(PK.x1 - PK.x0 - 2, 1.6, 0x8a7a5a, (PK.x0 + PK.x1) / 2, 26.6, 0.005);
	flat(1.6, 5, 0x8a7a5a, 4, PK.z0 + 2.5, 0.005);

	// ---- buildings ----
	const lights = []; // { light, place, on }
	const signs = []; // { tex, place, title, back }
	const DOOR = Town.DOOR_W;
	function building(id, B, { floor = 0x6a5a48, skipFloor = false, lamp = 0xffe0b0 } = {}) {
		const { x0, x1, z0, z1, door, front, h } = B;
		const wallMat = new THREE.MeshLambertMaterial({ color: B.wall });
		const T2 = 0.15; // wall thickness
		const cx = (x0 + x1) / 2;
		const cz = (z0 + z1) / 2;
		if (!skipFloor) {
			flat(x1 - x0, z1 - z0, floor, cx, cz, 0.008);
			// The ceiling: the walls' colour in shade (near-black read as a hole in the picture).
			const c = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), mat(new THREE.Color(B.wall).multiplyScalar(0.55).getHex()));
			c.rotation.x = Math.PI / 2;
			c.position.set(cx, h, cz);
			scene.add(c);
		}
		// The roof, seen from the street.
		box(x1 - x0 + 0.4, 0.25, z1 - z0 + 0.4, mat(0x231c1a), cx, h + 0.12, cz);
		const wallX = (z, xa, xb) => {
			if (xb - xa < 0.01) return;
			box(xb - xa, h, T2, wallMat, (xa + xb) / 2, h / 2, z);
			solid(xa, xb, z - T2 / 2, z + T2 / 2);
		};
		const wallZ = (x, za, zb) => {
			if (zb - za < 0.01) return;
			box(T2, h, zb - za, wallMat, x, h / 2, (za + zb) / 2);
			solid(x - T2 / 2, x + T2 / 2, za, zb);
		};
		const fz = front === 'south' ? z1 : z0;
		const bz = front === 'south' ? z0 : z1;
		const out = front === 'south' ? 1 : -1;
		// A doorway in the wall at z: the wall either side, a lintel, a gold frame, a sign outside.
		const doorway = (z, dx, dir, back) => {
			box(DOOR, h - 2.5, T2, wallMat, dx, 2.5 + (h - 2.5) / 2, z);
			box(0.12, 2.5, 0.25, trimMat, dx - DOOR / 2, 1.25, z);
			box(0.12, 2.5, 0.25, trimMat, dx + DOOR / 2, 1.25, z);
			const w = back ? 1.8 : h < 3.5 ? 2.3 : 2.6;
			const tex = canvasTex(384, 144, () => {}, { sharp: true });
			const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.375), new THREE.MeshBasicMaterial({ map: tex }));
			sign.position.set(dx, Math.min(h - w * 0.1875 - 0.02, back ? 2.9 : 3.1), z + dir * 0.12);
			sign.rotation.y = dir > 0 ? 0 : Math.PI;
			scene.add(sign);
			signs.push({ tex, place: id, title: Town.PLACES[id].name, back });
		};
		if (B.back != null && !B.backLocked) {
			wallX(bz, x0, B.back - DOOR / 2);
			wallX(bz, B.back + DOOR / 2, x1);
			doorway(bz, B.back, -out, true);
		} else wallX(bz, x0, x1);
		// A locked back door (the bank's, for a heist one day): a door you can see but not open.
		if (B.back != null && B.backLocked) {
			for (const dir of [-1, 1]) {
				box(DOOR - 0.2, 2.3, 0.05, mat(0x3a3a40), B.back, 1.15, bz + dir * 0.1);
				box(0.12, 0.12, 0.08, trimMat, B.back + 0.55, 1.1, bz + dir * 0.13);
			}
		}
		if (B.open !== 'west') wallZ(x0, z0, z1);
		// The east wall, with the door into the next building if there is one.
		if (B.side != null) {
			wallZ(x1, z0, B.side - DOOR / 2);
			wallZ(x1, B.side + DOOR / 2, z1);
			box(T2, h - 2.5, DOOR, wallMat, x1, 2.5 + (h - 2.5) / 2, B.side);
			box(0.25, 2.5, 0.12, trimMat, x1, 1.25, B.side - DOOR / 2);
			box(0.25, 2.5, 0.12, trimMat, x1, 1.25, B.side + DOOR / 2);
		} else if (B.open !== 'east') wallZ(x1, z0, z1);
		wallX(fz, x0, door - DOOR / 2);
		wallX(fz, door + DOOR / 2, x1);
		doorway(fz, door, out, false);
		// The light inside: on while it's open.
		const light = new THREE.PointLight(lamp, 0, Math.max(x1 - x0, z1 - z0) * 1.4, 0.6);
		light.position.set(cx, h - 0.4, cz);
		scene.add(light);
		lights.push({ light, place: id, on: id === 'casino' ? 4 : 16 });
		return { cx, cz, fz, bz, out };
	}

	const LOOK = {
		casino: { skipFloor: true },
		police: { floor: 0x4a5060, lamp: 0xe0e8ff },
		bank: { floor: 0x5a6a5a },
		motel: { floor: 0x5a4030, lamp: 0xffd8a0 },
		market: { floor: 0x7a7262, lamp: 0xf0fff0 },
		cardroom: { floor: 0x2f3a30, lamp: 0xffc080 },
		bar: { floor: 0x4a3020, lamp: 0xffb870 },
	};
	for (const [id, B] of Object.entries(Town.BUILDINGS)) building(id, B, LOOK[id]);

	// Hedges close the gaps between the buildings and the ends of the street; where a row crosses
	// the tracks, a fence. The cross alley, the square and the park stay open to the street.
	const hedgeMat = mat(0x24502a);
	const fenceMat = mat(0x5a4a3a);
	const hedge = (xa, xb, za, zb) => {
		if (xb - xa < 0.05 || zb - za < 0.05) return;
		const TR = Town.TRACKS;
		if (xa < TR.x0 && xb > TR.x1) {
			hedge(xa, TR.x0, za, zb);
			box(TR.x1 - TR.x0, 1.1, 0.12, fenceMat, (TR.x0 + TR.x1) / 2, 0.55, (za + zb) / 2);
			solid(TR.x0, TR.x1, za, zb);
			hedge(TR.x1, xb, za, zb);
			return;
		}
		box(xb - xa, 1.3, zb - za, hedgeMat, (xa + xb) / 2, 0.65, (za + zb) / 2);
		solid(xa, xb, za, zb);
	};
	const ST = Town.STATION;
	const CR = Town.BUILDINGS.cardroom; // behind the Alley, not on the street
	const openGaps = { south: [...Town.CROSS, { x0: ST.x0, x1: ST.x1 }], north: [{ x0: SQ.x0, x1: SQ.x1 }, { x0: PK.x0, x1: PK.x1 }] };
	for (const side of ['south', 'north']) {
		const row = Object.values(Town.BUILDINGS).filter((b) => b.front === side && b !== CR).concat(openGaps[side]).sort((a, b) => a.x0 - b.x0);
		let x = S.x0 - 1;
		for (const b of row) {
			// West of the tracks the north row's gaps run back to the Alley (or the grass would be open).
			const deep = side === 'south' && x < Town.TRACKS.x0 && b.x0 <= A.x1 + 0.01;
			const [za, zb] = side === 'south' ? [deep ? A.z1 : S.z0 - 0.5, S.z0] : [S.z1, S.z1 + 0.5];
			hedge(x, b.x0, za, zb);
			x = Math.max(x, b.x1);
		}
		const [za, zb] = side === 'south' ? [S.z0 - 0.5, S.z0] : [S.z1, S.z1 + 0.5];
		hedge(x, S.x1 + 1, za, zb);
	}
	hedge(S.x0 - 1, S.x0, A.z0, S.z1 + 0.5);
	hedge(S.x1, S.x1 + 1, S.z0 - 0.5, S.z1 + 0.5);
	// The square's and the park's sides and backs.
	for (const R of [SQ, PK]) {
		hedge(R.x0 - 1, R.x0, R.z0 + 0.5, R.z1);
		hedge(R.x1, R.x1 + 1, R.z0 + 0.5, R.z1);
		hedge(R.x0 - 1, R.x1 + 1, R.z1, R.z1 + 0.5);
	}
	// The Alley: a brick wall along the back and at its east end.
	const brick = mat(0x4a2a26);
	for (const [xa, xb] of [[A.x0 - 0.5, CR.x0], [CR.x1, A.x1 + 0.5]]) {
		box(xb - xa, 2.8, 0.3, brick, (xa + xb) / 2, 1.4, A.z0 - 0.15); // the card room's own front fills the gap
		solid(xa, xb, A.z0 - 0.3, A.z0);
	}
	box(0.3, 2.8, A.z1 - A.z0, brick, A.x1 + 0.15, 1.4, (A.z0 + A.z1) / 2);
	solid(A.x1, A.x1 + 0.3, A.z0, A.z1);

	// ---- the tracks and the level crossing ----
	const TR = Town.TRACKS;
	const tx = (TR.x0 + TR.x1) / 2;
	flat(TR.x1 - TR.x0, 70, 0x3a3230, tx, 12, 0.001);
	for (let z = -22; z < 46; z += 1.2) if (z < S.z0 || z > S.z1) box(TR.x1 - TR.x0 + 0.4, 0.06, 0.25, mat(0x4a3a2a), tx, 0.03, z);
	for (const dx of [-0.72, 0.72]) box(0.08, 0.1, 70, mat(0x8a8a90), tx + dx, 0.07, 12);
	flat(TR.x1 - TR.x0, S.z1 - S.z0, 0x3a3436, tx, Town.STREET_Z, 0.008); // the crossing's boards over the road
	for (const [x, z] of [[TR.x0 - 0.6, S.z0 + 0.4], [TR.x1 + 0.6, S.z1 - 0.4]]) {
		box(0.1, 2.6, 0.1, mat(0xe8e8e8), x, 1.3, z);
		for (const r of [Math.PI / 4, -Math.PI / 4]) {
			const m = box(1.2, 0.18, 0.05, mat(0xe8e0d0), x, 2.3, z);
			m.rotation.z = r;
		}
		box(0.3, 0.3, 0.12, mat(0xc03020), x, 1.7, z);
		solid(x - 0.1, x + 0.1, z - 0.1, z + 0.1);
	}

	// ---- the station (All Aboard): the platform, its shelter with a bench and a clock ----
	flat(ST.x1 - ST.x0, ST.z1 - ST.z0, 0x7a7068, (ST.x0 + ST.x1) / 2, (ST.z0 + ST.z1) / 2, 0.006);
	flat(0.18, ST.z1 - ST.z0, 0xe8c840, ST.x0 + 0.2, (ST.z0 + ST.z1) / 2, 0.009); // mind the gap
	solid(ST.x0 - 0.3, ST.x0, ST.z0, S.z0); // the edge: nobody walks onto the tracks
	box(ST.x1 - ST.x0, 1.1, 0.12, fenceMat, (ST.x0 + ST.x1) / 2, 0.55, ST.z0);
	solid(ST.x0, ST.x1, ST.z0 - 0.1, ST.z0 + 0.06);
	const SH = Town.SPOTS.station.shelter;
	const roofMat = mat(0x3a2a30);
	for (const [dx, dz] of [[-1.2, -1.8], [-1.2, 1.8]]) {
		box(0.1, 2.6, 0.1, mat(0x2a2a2a), SH.x + dx, 1.3, SH.z + dz);
		solid(SH.x + dx - 0.05, SH.x + dx + 0.05, SH.z + dz - 0.05, SH.z + dz + 0.05);
	}
	box(ST.x1 - ST.x0 + 0.3, 0.12, 4.2, roofMat, (ST.x0 + ST.x1) / 2 - 0.12, 2.65, SH.z);
	const stationClock = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: null, transparent: true }));
	stationClock.position.set(ST.x1 - 0.05, 2.0, Town.SPOTS.station.clock.z);
	stationClock.rotation.y = -Math.PI / 2;
	scene.add(stationClock);
	// Two faces, back to back, so it reads the right way round from the street and from the platform.
	for (const [ry, line2, line3] of [[0, 'trains in from the city', ''], [Math.PI, 'trains in from the city', 'Main Street ↑']]) {
		const tex = canvasTex(384, 144, (g, w, hh) => (g.save(), g.scale(3, 3), paintSign(g, w / 3, hh / 3, { title: 'Station', line2, line3 }), g.restore()), { sharp: true });
		const face = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.83), new THREE.MeshBasicMaterial({ map: tex }));
		face.position.set((ST.x0 + ST.x1) / 2, 3.1, ST.z1 - 0.4 + (ry ? -0.02 : 0.02));
		face.rotation.y = ry;
		scene.add(face);
	}
	box(0.08, 3.2, 0.08, mat(0x2a2a2a), ST.x1 - 0.2, 1.6, ST.z1 - 0.4);

	// ---- the train at the platform: it pulls in, stands a while, and goes on across Main Street ----
	const train = new THREE.Group();
	const carMat = mat(0x7a2a3a);
	const TL = 15;
	const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.9, TL), carMat);
	body.position.y = 1.65;
	train.add(body);
	const roofT = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.2, TL + 0.1), mat(0x2a1a20));
	roofT.position.y = 3.2;
	train.add(roofT);
	const winTex = canvasTex(64, 16, (g, w, hh) => {
		g.fillStyle = '#7a2a3a';
		g.fillRect(0, 0, w, hh);
		for (let k = 0; k < 4; k++) {
			g.fillStyle = '#ffd98a';
			g.fillRect(3 + k * 16, 3, 11, 8);
		}
	});
	winTex.wrapS = THREE.RepeatWrapping;
	winTex.repeat.set(3, 1);
	for (const sx of [-1.31, 1.31]) {
		const wnd = new THREE.Mesh(new THREE.PlaneGeometry(TL - 1, 1.0), new THREE.MeshBasicMaterial({ map: winTex }));
		wnd.position.set(sx, 2.1, 0);
		wnd.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
		train.add(wnd);
	}
	for (const z of [-TL / 2 + 2, TL / 2 - 2]) for (const sx of [-0.72, 0.72]) {
		const wheel = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.5, 0.8), mat(0x202020));
		wheel.position.set(sx, 0.25, z);
		train.add(wheel);
	}
	train.position.set(Town.TRACK_X, 0, -200);
	train.visible = false;
	scene.add(train);
	// Where the train is, `t` ms from its arrival (negative: still coming): in from the north,
	// standing at the platform STAND_MS, then away south across the level crossing.
	const IN_MS = 4500;
	const STAND_MS = 9000;
	const OUT_MS = 8000;
	const PLAT_Z = (ST.z0 + ST.z1) / 2 - 1;
	function trainZ(t) {
		if (t < -IN_MS || t > STAND_MS + OUT_MS) return null;
		if (t < 0) return PLAT_Z - 70 * (t / -IN_MS) ** 2;
		if (t < STAND_MS) return PLAT_Z;
		return PLAT_Z + 110 * ((t - STAND_MS) / OUT_MS) ** 2;
	}
	let trains = []; // { arriveAt (performance.now ms) }
	function setTrains(list) {
		const now = performance.now();
		trains = (list || []).map((x) => ({ arriveAt: now + x.inMs }));
	}

	// ---- the carriage: a room of its own out west, its windows on the country going by ----
	const CA = Town.CARRIAGE;
	const cx = (CA.x0 + CA.x1) / 2;
	const cz = (CA.z0 + CA.z1) / 2;
	const cMat = mat(0x5a2a36);
	flat(CA.x1 - CA.x0, CA.z1 - CA.z0, 0x3a2028, cx, cz, 0.01);
	for (let x = CA.x0 + 1; x < CA.x1; x += 2) flat(0.06, CA.z1 - CA.z0, 0x2a1520, x, cz, 0.012);
	const ceil = new THREE.Mesh(new THREE.PlaneGeometry(CA.x1 - CA.x0, CA.z1 - CA.z0), mat(0x4a2a30));
	ceil.rotation.x = Math.PI / 2;
	ceil.position.set(cx, CA.h, cz);
	scene.add(ceil);
	// The country going by: a dusk sky, far hills, near fields, telegraph poles (it scrolls by offset).
	const country = canvasTex(256, 64, (g, w, hh) => {
		const sky = g.createLinearGradient(0, 0, 0, hh);
		sky.addColorStop(0, '#f2a35e');
		sky.addColorStop(0.55, '#b5466a');
		sky.addColorStop(1, '#4a1a3c');
		g.fillStyle = sky;
		g.fillRect(0, 0, w, hh);
		g.fillStyle = '#3a1830';
		for (let x = 0; x < w; x++) g.fillRect(x, 36 + Math.round(5 * Math.sin(x / 19) + 3 * Math.sin(x / 7)), 1, hh);
		g.fillStyle = '#24101c';
		for (let x = 0; x < w; x++) g.fillRect(x, 48 + Math.round(2 * Math.sin(x / 11)), 1, hh);
		g.fillStyle = '#1a0a14';
		for (let x = 10; x < w; x += 64) {
			g.fillRect(x, 18, 2, 40);
			g.fillRect(x - 4, 20, 10, 2);
		}
	});
	country.wrapS = THREE.RepeatWrapping;
	const winH = 0.95;
	const winY = 1.6;
	const panes = [];
	for (const side of [-1, 1]) {
		const z = side < 0 ? CA.z0 : CA.z1;
		box(CA.x1 - CA.x0, winY - winH / 2, 0.12, cMat, cx, (winY - winH / 2) / 2, z);
		box(CA.x1 - CA.x0, CA.h - winY - winH / 2, 0.12, cMat, cx, CA.h - (CA.h - winY - winH / 2) / 2, z);
		solid(CA.x0, CA.x1, z - 0.06, z + 0.06);
		for (let x = CA.x0; x < CA.x1 - 0.1; x += 3) {
			box(0.4, winH, 0.12, cMat, x + 0.2, winY, z); // the posts between the windows
			const tex = country.clone();
			tex.needsUpdate = true;
			tex.repeat.set(0.25, 1);
			tex.offset.x = (x - CA.x0) / 12 + (side > 0 ? 0.37 : 0);
			const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.6, winH), new THREE.MeshBasicMaterial({ map: tex }));
			pane.position.set(x + 1.7, winY, z - side * 0.07);
			pane.rotation.y = side < 0 ? 0 : Math.PI;
			if (side > 0) tex.repeat.x = -0.25; // seen from the other side: the same way
			scene.add(pane);
			panes.push({ tex, side, base: tex.offset.x });
		}
	}
	for (const x of [CA.x0, CA.x1]) {
		box(0.12, CA.h, CA.z1 - CA.z0, cMat, x, CA.h / 2, cz);
		solid(x - 0.06, x + 0.06, CA.z0, CA.z1);
	}
	// The seats: benches under the windows, facing the aisle.
	const seatMat = mat(0x8a3a48);
	for (const s of Town.CARRIAGE_SEATS) {
		const back = s.z < cz ? -1 : 1; // toward the wall
		box(2.4, 0.12, 0.6, seatMat, s.x, 0.5, s.z + back * 0.05);
		box(2.4, 0.5, 0.1, seatMat, s.x, 0.8, s.z + back * 0.33);
		box(2.4, 0.44, 0.5, mat(0x3a1a24), s.x, 0.22, s.z + back * 0.05);
		solid(s.x - 1.2, s.x + 1.2, Math.min(s.z + back * 0.4, s.z - back * 0.25), Math.max(s.z + back * 0.4, s.z - back * 0.25));
		hitbox(2.4, 0.8, 0.7, s.x, 0.5, s.z, { place: 'trainseat', spot: Town.CARRIAGE_SEATS.indexOf(s) });
	}
	// The cord along the east end; the poster, the one thing to read on the way in, hangs at the west end.
	const CD = Town.CORD;
	box(0.04, 0.05, CA.z1 - CA.z0 - 0.4, mat(0xc03020), CA.x1 - 0.3, 2.2, cz);
	const handle = box(0.12, 0.6, 0.12, mat(0xef5a48), CD.x, 1.75, CD.z);
	hitbox(0.8, 1.4, 1.6, CD.x - 0.2, 1.7, CD.z, { place: 'cord' });

	const posterT = canvasTex(260, 196, (g, w, hh) => {
		g.fillStyle = '#f5ead8';
		g.fillRect(0, 0, w, hh);
		g.strokeStyle = '#8a3a48';
		g.lineWidth = 4;
		g.strokeRect(5, 5, w - 10, hh - 10);
		g.textAlign = 'center';
		g.fillStyle = '#8a2432';
		g.font = 'bold 24px serif';
		g.fillText(POSTER.title, w / 2, 38);
		g.fillStyle = '#22111b';
		g.font = '14px serif';
		let y = 64;
		for (const text of POSTER.lines) {
			let row = '';
			for (const word of text.split(' ')) {
				if (row && g.measureText(`${row} ${word}`).width > w - 40) {
					g.fillText(row, w / 2, y);
					y += 17;
					row = word;
				} else row = row ? `${row} ${word}` : word;
			}
			g.fillText(row, w / 2, y);
			y += 25;
		}
	}, { sharp: true });
	const poster = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.055), new THREE.MeshBasicMaterial({ map: posterT }));
	poster.position.set(CA.x0 + 0.08, 1.55, cz);
	poster.rotation.y = Math.PI / 2;
	scene.add(poster);
	const carLight = new THREE.PointLight(0xffd8a0, 10, 14, 1);
	carLight.position.set(cx - 4, CA.h - 0.3, cz);
	const carLight2 = carLight.clone();
	carLight2.position.set(cx + 4, CA.h - 0.3, cz);
	scene.add(carLight, carLight2);
	// How fast the country goes by (windows a second), eased by the page: 0 standing, 1 full speed.
	let rolling = 0;
	let rollTo = 0;
	let rollX = 0;
	const setRolling = (x) => (rollTo = x);

	// ---- the street: benches, lamps, trees, the cash machines ----
	const benchMat = mat(0x7a4a28);
	for (const b of Town.BENCHES) {
		if (b.station) {
			// The station's bench, under the shelter against the casino wall, facing the tracks.
			box(0.55, 0.08, 1.8, benchMat, b.x, 0.48, b.z);
			box(0.08, 0.5, 1.8, benchMat, b.x + 0.26, 0.78, b.z);
			solid(b.x - 0.3, b.x + 0.3, b.z - 0.9, b.z + 0.9);
			hitbox(0.8, 1.1, 1.9, b.x, 0.55, b.z, { place: 'bench' });
			continue;
		}

		const face = -1; // they all face the street, to the north
		box(1.8, 0.08, 0.55, benchMat, b.x, 0.48, b.z);
		box(1.8, 0.5, 0.08, benchMat, b.x, 0.78, b.z - face * 0.26);
		for (const dx of [-0.8, 0.8]) box(0.08, 0.48, 0.5, mat(0x303030), b.x + dx, 0.24, b.z);
		solid(b.x - 0.9, b.x + 0.9, b.z - 0.3, b.z + 0.3);
		hitbox(1.9, 1.1, 0.8, b.x, 0.55, b.z, { place: 'bench' });
	}
	const lamps = [];
	const lampAt = (x, z, lz, range = 14, k = 8) => {
		box(0.1, 3.2, 0.1, mat(0x202020), x, 1.6, z);
		propAt('lantern', 0.6, x, z, 3.1);
		const l = new THREE.PointLight(0xffd890, 0, range, 1.3);
		l.position.set(x, 3.2, lz);
		scene.add(l);
		lamps.push({ l, k });
		solid(x - 0.1, x + 0.1, z - 0.1, z + 0.1);
	};
	for (const L of Town.LAMPS) lampAt(L.x, L.z, Town.STREET_Z + (L.z < Town.STREET_Z ? -2 : 2));
	// The park and the square get a lamp each; the Alley one weak one.
	lampAt(4, 27.8, 27, 12, 5);
	lampAt(-36.5, 29.5, 27, 12, 5);
	lampAt(CR.door + 1.6, A.z0 + 0.35, A.z0 + 1.5, 7, 3); // by the card room's door
	for (const [k, t] of Town.TREES.entries()) {
		const [n, h] = k % 2 ? ['palm', 3] : ['lemontree', 2.6];
		propAt(n, h, t.x, t.z);
		solid(t.x - 0.35, t.x + 0.35, t.z - 0.35, t.z + 0.35);
	}
	for (const [n, h, x, z] of [['palm', 2.6, -16, 10.4], ['monstera', 1.6, -15, 20.6], ['trashbin', 0.6, -33, 10.2], ['umbrellas', 1.4, -23, 20.8], ['lemontree', 2, -46, 29.5], ['lemontree', 2, -24, 29.5], ['snakeplant', 1.2, -49, 20.8]]) {
		propAt(n, h, x, z);
		solid(x - 0.3, x + 0.3, z - 0.3, z + 0.3);
	}
	// The Alley's junk: bins and crates.
	const crate = mat(0x6a4a2a);
	for (const [x, w, d, hh, m] of [[-58, 1.6, 0.9, 1.2, mat(0x2a4a3a)], [-47, 0.9, 0.9, 0.9, crate], [-46, 0.7, 0.7, 0.6, crate], [-31, 1.6, 0.9, 1.2, mat(0x2a3a4a)], [-27, 0.9, 0.9, 0.9, crate]]) {
		box(w, hh, d, m, x, hh / 2, A.z0 + d / 2 + 0.05);
		solid(x - w / 2, x + w / 2, A.z0, A.z0 + d + 0.05);
	}
	propAt('trashbin', 0.6, -41, A.z0 + 0.5);
	// The cash machines: a grey box with a lit screen, against the wall or the hedge behind.
	const atmTex = canvasTex(96, 48, (g, w, hh) => {
		g.fillStyle = '#16130f';
		g.fillRect(0, 0, w, hh);
		g.fillStyle = '#e8b64c';
		g.font = 'bold 22px monospace';
		g.textAlign = 'center';
		g.fillText('ATM', w / 2, 30);
		g.fillStyle = '#8fd4ad';
		g.fillRect(10, 38, w - 20, 3);
	}, { sharp: true });
	for (const a of Town.ATMS) {
		const back = a.z < Town.STREET_Z ? -1 : 1; // which way its back faces
		const z = a.z + back * 0.15;
		box(0.8, 1.7, 0.5, mat(0x5a5e66), a.x, 0.85, z);
		const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.31), new THREE.MeshBasicMaterial({ map: atmTex }));
		screen.position.set(a.x, 1.35, z - back * 0.26);
		screen.rotation.y = back < 0 ? 0 : Math.PI;
		scene.add(screen);
		solid(a.x - 0.4, a.x + 0.4, z - 0.25, z + 0.25);
		hitbox(1, 1.9, 0.9, a.x, 0.95, z, { place: 'atm', spot: a.id });
	}

	// ---- the square: the clock tower and the board ----
	const TW = Town.TOWER;
	const stone = mat(0x8a7a70);
	box(2.6, 6.5, 2.6, stone, TW.x, 3.25, TW.z);
	box(3, 0.3, 3, mat(0x5a4a44), TW.x, 6.6, TW.z);
	const roof = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2, 4), mat(0x3a2a30));
	roof.position.set(TW.x, 7.75, TW.z);
	roof.rotation.y = Math.PI / 4;
	scene.add(roof);
	solid(TW.x - 1.3, TW.x + 1.3, TW.z - 1.3, TW.z + 1.3);
	const clockTex = canvasTex(64, 64, () => {}, { sharp: true });
	for (let k = 0; k < 4; k++) {
		const face = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), new THREE.MeshBasicMaterial({ map: clockTex, transparent: true }));
		const a = (k * Math.PI) / 2;
		face.position.set(TW.x + Math.sin(a) * 1.31, 5.2, TW.z + Math.cos(a) * 1.31);
		face.rotation.y = a;
		scene.add(face);
	}
	// The square's board: what's open, the tables out on the street, the cop's beat.
	const SB = Town.SPOTS.square.board;
	for (const dx of [-1.3, 1.3]) box(0.12, 2.6, 0.12, woodMat, SB.x + dx, 1.3, SB.z);
	const squareTex = canvasTex(192, 128, () => {}, { sharp: true });
	const squareBoard = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.8), new THREE.MeshBasicMaterial({ map: squareTex, side: THREE.DoubleSide }));
	squareBoard.position.set(SB.x, 1.65, SB.z - 0.07);
	squareBoard.rotation.y = Math.PI;
	scene.add(squareBoard);
	solid(SB.x - 1.4, SB.x + 1.4, SB.z - 0.1, SB.z + 0.1);
	hitbox(2.8, 2, 0.5, SB.x, 1.6, SB.z - 0.2, { place: 'square' });

	// ---- inside ----
	// Helpers for a building's inside: `at(id, u, d)` is u metres along from its west wall and d in
	// from its front; `back(id)` the z of its back wall and which way is in from it.
	const at = Town.inB;
	const backZ = (id, inset = 0.09) => {
		const B = Town.BUILDINGS[id];
		return B.front === 'south' ? B.z0 + inset : B.z1 - inset;
	};
	const facing = (id) => (Town.BUILDINGS[id].front === 'south' ? 0 : Math.PI); // a picture on the back wall faces the front
	// A counter you walk up to: the box `d` in from the visitor's spot, the clerk behind it.
	const counter = (id, spot, w, look, place = id) => {
		const deeper = Town.BUILDINGS[id].front === 'south' ? -1 : 1;
		const z = spot.z + deeper * 1.3;
		box(w, 1.05, 0.7, woodMat, spot.x, 0.525, z);
		solid(spot.x - w / 2, spot.x + w / 2, z - 0.35, z + 0.35);
		hitbox(w + 0.1, 1.3, 1, spot.x, 0.65, z, { place });
		if (look) clerk(look, spot.x, spot.z + deeper * 2.1, STEP);
		return { z, deeper };
	};
	const onWall = (n, w, x, y, z, ry) => ctx.picture(`img/props/${n}.png`, w, x, y, z, ry);

	// Police station: the front desk (the walrus has a chair now), the beat board,
	// the cell.
	const P = Town.SPOTS.police;
	const PB = Town.BUILDINGS.police;
	counter('police', P.desk, 3, 'walrus');
	propAt('chair-blue', 0.9, P.desk.x + 0.15, P.desk.z + 2.55);
	for (const [n, h, u, d] of [['coatrack', 1.6, 0.5, 8.8], ['chair-blue', 0.9, 6.5, 1.4], ['chair-blue', 0.9, 7.9, 1.4], ['snakeplant', 1.2, 0.6, 1]]) {
		const q = at('police', u, d);
		propAt(n, h, q.x, q.z);
	}
	onWall('keyrack', 0.6, at('police', 2.5, 0).x, 1.6, backZ('police'), facing('police'));
	onWall('firstaid', 0.5, PB.x0 + 0.09, 1.5, at('police', 0, 5).z, Math.PI / 2);
	const boardTex = canvasTex(160, 96, () => {}, { sharp: true });
	const board = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.92), new THREE.MeshBasicMaterial({ map: boardTex }));
	board.position.set(P.board.x, 1.9, backZ('police'));
	board.rotation.y = facing('police');
	scene.add(board);
	hitbox(3.2, 2, 0.4, P.board.x, 1.9, backZ('police', 0.3), { place: 'beat' });
	// The cell, in the back corner: the open sides (west and front) are bars.
	const C = P.cell;
	const jb = ctx.picture('img/jail-back.png', C.z1 - C.z0, C.x1 - 0.09, 1.65, (C.z0 + C.z1) / 2, -Math.PI / 2);
	jb.renderOrder = 0;
	const barsTex = T.image('img/jail-bars.png').clone();
	barsTex.wrapS = THREE.RepeatWrapping;
	barsTex.repeat.set(2, 1);
	barsTex.needsUpdate = true;
	const barsMat = new THREE.MeshLambertMaterial({ map: barsTex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
	const barsSide = new THREE.Mesh(new THREE.PlaneGeometry(C.z1 - C.z0, 3.3), barsMat);
	barsSide.position.set(C.x0, 1.65, (C.z0 + C.z1) / 2);
	barsSide.rotation.y = Math.PI / 2;
	const barsFront = new THREE.Mesh(new THREE.PlaneGeometry(C.x1 - C.x0, 3.3), barsMat);
	barsFront.position.set((C.x0 + C.x1) / 2, 1.65, C.z0);
	scene.add(barsSide, barsFront);
	solid(C.x0 - 0.05, C.x0 + 0.05, C.z0, C.z1);
	solid(C.x0, C.x1, C.z0 - 0.05, C.z0 + 0.05);
	const jailSign = T.textSprite({ w: 160, h: 64, px: 0.012, border: '#e8b64c' });
	jailSign.position.set((C.x0 + C.x1) / 2, 3.0, C.z0 - 0.3);
	scene.add(jailSign);

	// Bank: the counter in the back wall with the owl (deposits, the vault), the clerks' desks.
	const W = Town.SPOTS.bank.window;
	const bz = backZ('bank');
	const bin = Town.BUILDINGS.bank.front === 'south' ? 1 : -1; // which way is in from the back wall
	ctx.picture('img/bank-window.png', 2.4, W.x, 1.35, bz, facing('bank'));
	box(2.4, 0.9, 0.5, woodMat, W.x, 0.45, bz + bin * 0.26);
	solid(W.x - 1.2, W.x + 1.2, Math.min(bz, bz + bin * 0.6), Math.max(bz, bz + bin * 0.6));
	hitbox(2.5, 2.4, 0.8, W.x, 1.2, bz + bin * 0.31, { place: 'bank' });
	clerk('owl', W.x, bz + bin * 0.36, 0.9);
	for (const d of Town.SPOTS.bank.desks) {
		propAt('desk-blue', 0.95, d.x, d.z - 0.5);
		propAt('monitor-white', 0.42, d.x, d.z - 0.55, 0.55);
		solid(d.x - 0.55, d.x + 0.55, d.z - 0.8, d.z - 0.2);
	}
	for (const [n, h, u, d] of [['piggybank', 0.5, 11.3, 9.2], ['bonsai', 0.9, 0.7, 8.6], ['armchair', 0.9, 1.2, 2], ['printer', 0.9, 11.3, 1.2]]) {
		const q = at('bank', u, d);
		propAt(n, h, q.x, q.z);
	}
	onWall('clock-mint', 0.5, at('bank', 9, 0).x, 2.4, bz, facing('bank'));

	// The market: the grocer's counter (coffee, sandwiches, the thermos), the shelves, and the pawn
	// counter in the east corner (tools).
	const MK = Town.SPOTS.market;
	const gc = counter('market', MK.grocer, 2.8, 'meerkat', 'grocer');
	box(2.9, 0.06, 0.8, trimMat, MK.grocer.x, 1.08, gc.z);
	propAt('coffeemaker', 0.45, MK.grocer.x - 0.8, gc.z, 1.1);
	propAt('t-coffee', 0.22, MK.grocer.x + 0.2, gc.z, 1.1);
	propAt('pizza-open', 0.4, MK.grocer.x + 0.9, gc.z, 1.1);
	counter('market', MK.pawn, 3, 'badger', 'pawn');
	const shelfMat = mat(0x8a6a48);
	for (const du of [-1, 1]) {
		const q = { x: MK.shelves.x + du, z: MK.shelves.z };
		box(0.6, 1.8, 2, shelfMat, q.x, 0.9, q.z);
		solid(q.x - 0.3, q.x + 0.3, q.z - 1, q.z + 1);
		for (const dz of [-0.5, 0.5]) for (const y of [0.55, 1.25]) onWall('shelf-can', 0.5, q.x + du * 0.31, y, q.z + dz, du * Math.PI / 2);
		hitbox(0.9, 1.9, 2.1, q.x, 0.95, q.z, { place: 'shelves' });
	}
	for (const [n, h, u, d, y] of [['fridge', 1.9, 0.6, 9.2], ['cooler', 1.1, 0.6, 1.2], ['coatrack', 1.6, 14.3, 1.2], ['umbrellas', 1.2, 14.3, 9.3], ['snackcart', 1, 5.5, 1.3]]) {
		const q = at('market', u, d);
		propAt(n, h, q.x, q.z, y || 0);
	}
	// On the back wall beside the back door (which is at 13.5), not in it.
	onWall('keyrack', 0.6, at('market', 11.9, 0).x, 1.8, backZ('market'), facing('market'));
	onWall('lantern', 0.4, at('market', 10.9, 0).x, 1.9, backZ('market'), facing('market'));

	// Gus's rooms (All Aboard): his desk by the front door, and eight rooms off the corridor, each with a numbered door, a bed and a lockbox.
	const M = Town.SPOTS.motel;
	counter('motel', M.desk, 2.2, 'sloth');
	const MB = Town.BUILDINGS.motel;
	const sheet = mat(0xe8e0d0);
	const blankets = [0x5a6ab0, 0xb05a6a, 0x5ab07a, 0xb0905a];
	const partMat = mat(0x8a6a48);
	const PH = 2.6; // the partitions stop short of the ceiling
	const part = (x0, x1, z0, z1) => {
		box(x1 - x0, PH, z1 - z0, partMat, (x0 + x1) / 2, PH / 2, (z0 + z1) / 2);
		solid(x0, x1, z0, z1);
	};
	const DW = 0.85; // a room's door
	const roomDoors = []; // { n, panel, plate: tex, key }
	for (const r of Town.ROOM_PLAN) {
		const k = r.n - 1;
		// The wall on the corridor side, with the door in it, and the side walls.
		const wz = r.door.z;
		part(r.x0, r.door.x - DW / 2, wz - 0.05, wz + 0.05);
		part(r.door.x + DW / 2, r.x1, wz - 0.05, wz + 0.05);
		box(DW, PH - 2.1, 0.1, partMat, r.door.x, 2.1 + (PH - 2.1) / 2, wz);
		if (r.x0 > MB.x0 + 0.1) part(r.x0 - 0.05, r.x0 + 0.05, r.z0, r.z1);
		// The bed against the far wall, head to the wall.
		const head = -r.out; // which way the head of the bed lies (z)
		const b = r.bed;
		box(1.0, 0.4, 1.9, mat(0x5a3a22), b.x, 0.2, b.z);
		box(0.96, 0.12, 1.2, mat(blankets[k % 4]), b.x, 0.46, b.z - head * 0.3);
		box(0.96, 0.08, 0.6, sheet, b.x, 0.44, b.z + head * 0.6);
		propAt('pillows', 0.35, b.x, b.z + head * 0.7, 0.4);
		solid(b.x - 0.5, b.x + 0.5, b.z - 0.95, b.z + 0.95);
		hitbox(1.1, 0.9, 2, b.x, 0.45, b.z, { place: 'bed', room: r.n });
		// The lockbox at the foot of the bed.
		const lb = { x: b.x + 0.75, z: b.z + head * 0.75 };
		box(0.45, 0.35, 0.35, mat(0x4a4a52), lb.x, 0.175, lb.z);
		box(0.12, 0.08, 0.02, trimMat, lb.x, 0.25, lb.z - r.out * 0.18);
		hitbox(0.6, 0.6, 0.6, lb.x, 0.3, lb.z, { place: 'stash', room: r.n });
		// The door: a panel in the doorway when it's shut (a room locked out, or nobody's), with a plate.
		const panel = box(DW - 0.04, 2.08, 0.05, mat(0x6a4020), r.door.x, 1.04, wz);
		const plate = canvasTex(96, 40, () => {}, { sharp: true });
		const pm = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.33), new THREE.MeshBasicMaterial({ map: plate }));
		pm.position.set(r.door.x, 2.35, wz + r.out * 0.06);
		pm.rotation.y = r.out > 0 ? 0 : Math.PI;
		scene.add(pm);
		roomDoors.push({ n: r.n, panel, plate, key: '' });
	}
	// His front door is shut until he turns up, at 06:00 on day 2.
	const gusDoor = box(Town.DOOR_W - 0.1, 2.5, 0.08, mat(0x6a4020), MB.door, 1.25, MB.z1);
	const gusSolid = solid(MB.door - Town.DOOR_W / 2, MB.door + Town.DOOR_W / 2, MB.z1 - 0.1, MB.z1 + 0.1);
	let gusOpen = false;
	for (const [n, h, x, z] of [['floorlamp', 1.6, MB.x0 + 0.6, MB.z1 - 0.6], ['snakeplant', 1.1, MB.door - 1.4, MB.z1 - 0.6], ['coatrack', 1.5, MB.x0 + 0.5, M.desk.z - 0.2]]) propAt(n, h, x, z);
	// A room's door and plate, from who has it and their rent.
	function drawRooms(v) {
		const H = v && v.home;
		const isIn = !H || !!H.open;
		if (isIn !== gusOpen) {
			gusOpen = isIn;
			gusDoor.visible = !isIn;
			Object.assign(gusSolid, isIn ? { x0: 999, x1: 999 } : { x0: MB.door - Town.DOOR_W / 2, x1: MB.door + Town.DOOR_W / 2 });
			signKey = '';
		}
		const by = new Map(((H && H.rooms) || []).map((r) => [r.n, r]));
		for (const d of roomDoors) {
			const r = by.get(d.n);
			const mine = !!(H && H.me && H.me.n === d.n);
			const state = r ? r.state : 'free';
			const key = JSON.stringify([state, r && r.name, mine]);
			if (key === d.key) continue;
			d.key = key;
			// Open while someone lives there with the key; shut (red) when they're locked out or it's free.
			d.panel.visible = state === 'out' || state === 'free';
			d.panel.material.color.setHex(state === 'out' ? 0x9a2a24 : 0x6a4020);
			d.panel.material.needsUpdate = true;
			d.plate.redraw((g, w, hh) => {
				g.fillStyle = state === 'out' ? '#7a1e1a' : mine ? '#2a4a30' : '#2a1e18';
				g.fillRect(0, 0, w, hh);
				g.strokeStyle = '#c8a060';
				g.lineWidth = 2;
				g.strokeRect(1, 1, w - 2, hh - 2);
				g.fillStyle = '#f5ead8';
				g.textAlign = 'center';
				g.font = 'bold 16px monospace';
				g.fillText(String(d.n), 14, 26);
				g.font = '10px monospace';
				g.textAlign = 'left';
				g.fillText(r ? r.name.replace(/^Bot /, '').slice(0, 9) : 'to let', 26, 18);
				g.fillText(state === 'out' ? 'LOCKED' : state === 'free' ? '' : 'rent ok', 26, 32);
			});
		}
	}


	// The bar, next to the casino: the counter along the back wall with the barman, a few tables.
	const BA = Town.SPOTS.bar;
	ctx.picture('img/bar.png', 3.4, BA.counter.x, 1.6, backZ('bar', 0.1), facing('bar'));
	const bc = counter('bar', BA.counter, 5, 'fox');
	box(5.1, 0.06, 0.8, trimMat, BA.counter.x, 1.08, bc.z);
	for (const [u, d] of [[2.5, 3], [9.5, 3], [9.5, 6]]) {
		const q = at('bar', u, d);
		propAt('teatable', 0.8, q.x, q.z);
		propAt('chair-pink', 0.8, q.x - 0.8, q.z);
		propAt('chair-pink', 0.8, q.x + 0.8, q.z);
		solid(q.x - 0.5, q.x + 0.5, q.z - 0.4, q.z + 0.4);
	}
	for (const [n, h, u, d] of [['floorlamp', 1.6, 11.4, 11.8], ['monstera', 1.5, 11.3, 1]]) {
		const q = at('bar', u, d);
		propAt(n, h, q.x, q.z);
	}

	// The casino's slot machines, along its west wall. After a pull the reels run a moment, then stop.
	const SYMS = { cherry: ['🍒', '#fff'], lemon: ['🍋', '#fff'], bell: ['🔔', '#fff'], bar: ['BAR', '#22111b'], seven: ['7', '#c03020'] };
	const symIds = Object.keys(SYMS);
	const machines = Town.SLOTS.map((m, k) => {
		box(0.7, 1.75, 0.95, mat(k % 2 ? 0x7a2440 : 0x2a4a6a), m.x, 0.875, m.z);
		box(0.74, 0.12, 1.0, trimMat, m.x, 1.78, m.z);
		box(0.3, 0.1, 0.8, trimMat, m.x + 0.45, 0.8, m.z);
		box(0.06, 0.5, 0.06, mat(0xb0b0b8), m.x + 0.1, 1.25, m.z + 0.55);
		box(0.12, 0.12, 0.12, mat(0xc03020), m.x + 0.1, 1.52, m.z + 0.55);
		const tex = canvasTex(180, 100, () => {}, { sharp: true });
		const face = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.445), new THREE.MeshBasicMaterial({ map: tex }));
		face.position.set(m.x + 0.36, 1.32, m.z);
		face.rotation.y = Math.PI / 2;
		scene.add(face);
		solid(m.x - 0.4, m.x + 0.5, m.z - 0.5, m.z + 0.5);
		hitbox(1.0, 1.9, 1.1, m.x + 0.1, 0.95, m.z, { place: 'slots', spot: k });
		const M = { tex, reels: ['seven', 'bell', 'cherry'].map((_, j) => symIds[(k + j * 2) % symIds.length]), until: 0, key: '' };
		return M;
	});
	function paintReels(M, reels, win) {
		const key = reels.join() + win;
		if (key === M.key) return;
		M.key = key;
		M.tex.redraw((g, w, hh) => {
			g.fillStyle = win ? '#ffd84a' : '#1a0d15';
			g.fillRect(0, 0, w, hh);
			g.textAlign = 'center';
			g.textBaseline = 'middle';
			reels.forEach((id, j) => {
				g.fillStyle = '#f5ead8';
				g.fillRect(8 + j * 57, 12, 50, hh - 24);
				g.fillStyle = SYMS[id][1];
				g.font = id === 'seven' ? 'bold 44px serif' : id === 'bar' ? 'bold 20px sans-serif' : '32px sans-serif';
				g.fillText(SYMS[id][0], 33 + j * 57, hh / 2 + 2);
			});
		});
	}
	for (const M of machines) paintReels(M, M.reels, false);
	let pulls = -1; // your last pull, as drawn
	function drawSlots(slot) {
		const no = slot ? slot.no : 0;
		if (no === pulls) return;
		const first = pulls < 0;
		pulls = no;
		const M = slot && machines[slot.m];
		if (!M || first) return;
		Object.assign(M, { reels: slot.reels, pays: slot.pays, until: performance.now() + Town.REEL_MS });
	}
	function turnReels() {
		const now = performance.now();
		for (const M of machines) {
			if (!M.until) continue;
			const left = M.until - now;
			// They stop one after the other.
			if (left > 0) paintReels(M, M.reels.map((id, j) => (left < (2 - j) * Town.REEL_MS * 0.25 ? id : symIds[Math.floor(now / 70 + j * 2) % symIds.length])), false);
			else {
				paintReels(M, M.reels, M.pays > 0);
				M.until = 0;
			}
		}
	}

	// The card room behind the Alley: the Hold'em table (fps-world.js), a couch, and nobody but family.
	for (const [n, h, u, d] of [['couch-mint', 1, 12, 9], ['floorlamp', 1.6, 8.6, 9.2], ['bookshelf', 1.9, 15.6, 9.4], ['armchair', 0.9, 2.2, 8.9], ['cooler', 1.1, 23.2, 8.9], ['coatrack', 1.6, 9.6, 1], ['snakeplant', 1.2, 0.8, 1], ['lemontree', 2, 23.2, 1]]) {
		const q = at('cardroom', u, d);
		propAt(n, h, q.x, q.z);
		solid(q.x - 0.35, q.x + 0.35, q.z - 0.35, q.z + 0.35);
	}

	// ---- the cop ----
	const cop = new T.Figure();
	cop.set({ bot: true, look: 'husky', name: 'Officer' }, 'still');
	scene.add(cop.sprite);
	const copTag = T.textSprite({ w: 120, h: 30, px: 0.008 });
	copTag.userData.set([{ text: 'Officer', bold: true, colour: '#a6c8ff' }, { text: 'police', colour: '#c8d8f0' }]);
	scene.add(copTag);
	cop.sprite.material.color.setRGB(0.75, 0.85, 1);

	// Daylight on the outside: a sun from the south-east and a soft fill, both by the hour.
	const sun = new THREE.DirectionalLight(0xfff0d8, 0);
	sun.position.set(25, 40, 60);
	scene.add(sun);
	const fill = new THREE.AmbientLight(0xffffff, 0);
	scene.add(fill);

	// ---- each frame / each view ----
	let signKey = '';
	let clockKey = -1;
	function frame(now, h, copIs = null) {
		const hr = Town.hourOf(h);
		const sky = skyAt(hr);
		scene.background.copy(sky.colour);
		scene.fog.color.copy(sky.colour);
		ctx.hemi.intensity = sky.light;
		sun.intensity = Math.max(0, sky.light - 0.3) * 1.6;
		fill.intensity = 0.25 + sky.light * 0.6;
		const dark = sky.light < 0.6;
		for (const L of lamps) L.l.intensity = dark ? L.k : 0;
		for (const L of lights) L.light.intensity = Town.isOpen(L.place, h) || L.place === 'police' || L.place === 'motel' ? L.on : 4;
		const key = signs.map((s) => Town.isOpen(s.place, h)).join() + Math.floor(hr);
		if (key !== signKey) {
			signKey = key;
			for (const s of signs) {
				const open = Town.isOpen(s.place, h);
				const shut = s.place === 'motel' && !gusOpen;
				const line2 = shut ? 'sixty a day' : s.back ? 'back door' : s.place === 'casino' ? `${Town.hoursText('casino')}` : Town.hoursText(s.place);
				const line3 = shut ? 'CLOSED · back at 06:00' : open ? 'OPEN' : `CLOSED · opens ${Town.opensAt(s.place)}`;
				s.tex.redraw((g, w, hh) => (g.save(), g.scale(3, 3), paintSign(g, w / 3, hh / 3, { title: s.title, line2, line3, raised: shut || !open }), g.restore()));
			}
		}
		const minute = Math.floor(hr * 4);
		if (minute !== clockKey) {
			clockKey = minute;
			clockTex.redraw((g, w) => {
				const r = w / 2;
				g.clearRect(0, 0, w, w);
				g.fillStyle = '#f0e6d0';
				g.strokeStyle = '#3a2a30';
				g.lineWidth = 4;
				g.beginPath();
				g.arc(r, r, r - 3, 0, Math.PI * 2);
				g.fill();
				g.stroke();
				g.fillStyle = '#3a2a30';
				for (let k = 0; k < 12; k++) g.fillRect(r + Math.sin((k * Math.PI) / 6) * (r - 10) - 2, r - Math.cos((k * Math.PI) / 6) * (r - 10) - 2, 4, 4);
				const hand = (a, len, wd) => {
					g.lineWidth = wd;
					g.beginPath();
					g.moveTo(r, r);
					g.lineTo(r + Math.sin(a) * len, r - Math.cos(a) * len);
					g.stroke();
				};
				hand(((hr % 12) / 12) * Math.PI * 2, r * 0.5, 6);
				hand((hr % 1) * Math.PI * 2, r * 0.78, 4);
			});
		}
		turnReels();
		// The trains at the platform, and the country past the carriage's windows.
		const pnow = performance.now();
		let tz = null;
		for (const T of trains) {
			const z = trainZ(pnow - T.arriveAt);
			if (z != null) tz = z;
		}
		train.visible = tz != null;
		if (tz != null) train.position.z = tz;
		const dt = Math.min(0.1, (pnow - (frame.last || pnow)) / 1000);
		frame.last = pnow;
		rolling += (rollTo - rolling) * Math.min(1, dt * 0.8);
		rollX += rolling * dt * 0.35;
		for (const p of panes) p.tex.offset.x = p.base + rollX * (p.side > 0 ? -1 : 1);
		if (stationClock.material.map !== clockTex) {
			stationClock.material.map = clockTex;
			stationClock.material.needsUpdate = true;
		}
		handle.position.y = 1.75 + (pulled ? -0.25 : 0);
		const c = copIs || Town.copAt(h); // (off his beat, running to a mugging: gang.js)
		cop.base.set(c.x, 0, c.z);
		cop.set({ bot: true, look: 'husky', name: 'Officer' }, c.moving ? 'walk' : 'still');
		cop.update(now);
		copTag.position.set(c.x, 1.45, c.z);
		for (const f of staff) f.update(now);
	}

	// The beat board at the police station: where the cop stands next.
	let boardKey = '';
	function drawBeat(h) {
		const times = Town.beatTimes(h);
		const key = JSON.stringify(times.map((t) => [t.place, t.here, Math.round(t.inHours * 4)]));
		if (key === boardKey) return;
		boardKey = key;
		boardTex.redraw((g, w, hh) => {
			g.fillStyle = '#1c2430';
			g.fillRect(0, 0, w, hh);
			g.strokeStyle = '#8aa0c8';
			g.lineWidth = 3;
			g.strokeRect(1.5, 1.5, w - 3, hh - 3);
			g.textAlign = 'center';
			g.fillStyle = '#a6c8ff';
			g.font = 'bold 11px monospace';
			g.fillText('THE BEAT', w / 2, 14);
			g.font = '9px monospace';
			g.textAlign = 'left';
			times.forEach((t, k) => {
				g.fillStyle = t.here ? '#ffd84a' : '#e0e8f0';
				const name = Town.PLACES[t.place].name.replace('Police station', 'Station').replace('The ', '');
				g.fillText(name[0].toUpperCase() + name.slice(1), 10, 27 + k * 9.5);
				g.textAlign = 'right';
				g.fillText(t.here ? 'NOW' : `in ${Math.floor(t.inHours)}h${String(Math.round((t.inHours % 1) * 60)).padStart(2, '0')}`, w - 10, 27 + k * 9.5);
				g.textAlign = 'left';
			});
			g.fillStyle = '#8a9ab0';
			g.font = '8px monospace';
			g.fillText(`one loop: ${(Town.BEAT_SECS / 60).toFixed(1)} hours`, 10, hh - 6);
		});
	}

	// A board of lines: a title, then [text, colour] lines (or blank), drawn only when they change.
	const boardKeys = new Map();
	function drawBoard(tex, title, lines, { bg = '#2a1e18', edge = '#c8a060', ink = '#f0e6d0', head = '#ffd98a' } = {}) {
		const key = JSON.stringify([title, lines]);
		if (boardKeys.get(tex) === key) return;
		boardKeys.set(tex, key);
		tex.redraw((g, w, hh) => {
			g.fillStyle = bg;
			g.fillRect(0, 0, w, hh);
			g.strokeStyle = edge;
			g.lineWidth = 3;
			g.strokeRect(1.5, 1.5, w - 3, hh - 3);
			g.textAlign = 'center';
			g.fillStyle = head;
			g.font = 'bold 11px monospace';
			g.fillText(title, w / 2, 14);
			g.textAlign = 'left';
			g.font = '9px monospace';
			// Wrap each line to the board by measuring it (the font's real width, not a guess), keeping its
			// colour and indent on the next row; a word too long for a row is cut.
			const room = w - 14;
			const rows = [];
			for (const l of lines) {
				const [text, colour] = Array.isArray(l) ? l : [l, ink];
				const str = String(text);
				const indent = str.match(/^ */)[0];
				let row = '';
				for (const word of str.trim().split(/\s+/)) {
					const next = row ? row + ' ' + word : indent + word;
					if (row && g.measureText(next).width > room) {
						rows.push([row, colour]);
						row = indent + '  ' + word;
					} else row = next;
				}
				while (row.length > 1 && g.measureText(row).width > room) row = row.slice(0, -1);
				rows.push([row, colour]);
			}
			rows.slice(0, Math.floor((hh - 22) / 10)).forEach(([text, colour], k) => {
				g.fillStyle = colour || ink;
				g.fillText(text, 7, 28 + k * 10);
			});
		});
	}
	const drawSquare = (lines) => drawBoard(squareTex, 'THE TOWN · TODAY', lines);

	let pulled = false;
	return { frame, drawBeat, drawSquare, drawRooms, drawSlots, setTrains, setRolling, pull: (on) => (pulled = !!on), jailSign, cop };

}
