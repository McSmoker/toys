// The small town: its clock, its places and their hours, where everything stands (in metres), the
// cop's beat and what it can see, energy, food and sleep. No DOM, no three.js:
// the host's rules (room.js, bank.js), the bots and the 3D world all read it.
//
// One real minute is one town hour, and days run on without a reset. At dawn (06:00) Gus wants his
// rent. The casino opens at 20:00 and rings last call at 04:00; the card room never shuts.
//
// The map (see "the map" below): Main Street along x, Uptown and the Alley west of the railway
// tracks, the Strip east of them. x runs left to right, z from north (negative) to south (positive),
// y up. The casino is the old floor, at the origin.

export const HOUR_MS = 60000; // one town hour, in real ms
export const START_HOUR = 14; // a new room opens at 14:00 on day 1: six hours of jobs before the casino

// ---------- the clock ----------

// The town clock of a room, made when the room opens. `skipped`: hours the host moved it on.
export const newClock = (now, start = START_HOUR) => ({ at: now, skipped: 0, start });
// Hours since midnight before day 1 (06:00 on day 1 is 6). `start`: the hour the room opened at.
// A frozen clock (All Aboard: the train waits for the host's cord) stands at its start.
export const hoursAt = (clock, now) => (clock.start ?? START_HOUR) + clock.skipped + (clock.frozen ? 0 : (now - clock.at) / HOUR_MS);
// Day 1, 2, … and the hour of the day (fractional), from hours.
export const dayOf = (h) => Math.floor(h / 24) + 1;
export const hourOf = (h) => ((h % 24) + 24) % 24;
export const hhmm = (h) => {
	const m = Math.floor(hourOf(h) * 60 + 1e-6);
	return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
export const clockText = (h) => `Day ${dayOf(h)} · ${hhmm(h)}`;
// Night 1 is the casino's first night (20:00 on day 1 to 04:00 on day 2); null while it's shut.
export function nightOf(h) {
	const hr = hourOf(h);
	if (hr >= 20) return dayOf(h);
	if (hr < 4) return dayOf(h) - 1 || null;
	return null;
}
// Night (for the sky): 20:00 to 06:00.
export const isNight = (h) => hourOf(h) >= 20 || hourOf(h) < 6;
// ---------- places ----------

// open: [from, to] in hours (to past 24 runs into the next day); null: always open.
// `district`: Uptown (the bank, the market, the rooms), the Alley (crime) or the Strip (gamble), for the map and the signs.
// The square and the park are open ground, not buildings.
export const PLACES = {
	police: { name: 'Police station', open: null, district: 'uptown', what: 'the front desk · the yard' },
	bank: { name: 'Bank', open: [9, 17], district: 'uptown', what: 'deposits · the vault' },
	motel: { name: 'The rooms', open: null, district: 'uptown', what: "Gus the slumlord: a room of your own, by the day" },
	market: { name: 'Market', open: [7, 26], district: 'uptown', what: 'the grocer · the pawn counter: tools' },
	square: { name: 'The square', open: null, district: 'uptown', what: 'the clock tower and its board · benches' },
	casino: { name: 'Casino', open: [20, 28], district: 'strip', what: 'Roulette · Blackjack · Stud · Draw · the slots' },
	bar: { name: 'Bar', open: [16, 28], district: 'strip', what: 'booze · something under the counter' },
	cardroom: { name: 'Card room', open: null, district: 'alley', what: "Pot-limit Hold'em: your own family, no house" },
	park: { name: 'The park', open: null, district: 'strip', what: 'benches: free sleep, slower than a bed' },
	station: { name: 'The station', open: null, district: 'strip', what: 'the platform: trains in · a bench' },
};
export const PLACE_IDS = Object.keys(PLACES);
export const DISTRICTS = { uptown: 'Uptown', alley: 'The Alley', strip: 'The Strip' };

export function isOpen(place, h) {
	const P = PLACES[place];
	if (!P || !P.open) return true;
	const hr = hourOf(h);
	const [a, b] = P.open;
	return b <= 24 ? hr >= a && hr < b : hr >= a || hr < b - 24;
}
export const hoursText = (place) => {
	const P = PLACES[place];
	if (!P.open) return 'always open';
	return `${hhmm(P.open[0])}–${hhmm(P.open[1])}`;
};
// When a closed place opens next (as an hour of the day), for messages.
export const opensAt = (place) => (PLACES[place].open ? hhmm(PLACES[place].open[0]) : '');

// ---------- the map ----------
//
// The compact town (Alt C, 12-19). Main Street runs along x. On its north side, west of the railway
// tracks (TRACKS): the bank, the motel and the market, backing onto the Alley (dark, off the cop's
// beat, reached from Main Street by one cross alley); the card room's door is on the Alley's north
// side. East of the tracks: the casino (the old floor,
// at the origin) and the bar next door, with a door between them. On the south side: the police
// station, the square with the clock tower, and the park across from the casino. Player tables
// stand on Main Street itself. The street crosses the tracks at the level crossing.

export const STREET = { z0: 9.5, z1: 21.5, x0: -66, x1: 30 };
export const STREET_Z = (STREET.z0 + STREET.z1) / 2;
export const TRACKS = { x0: -20, x1: -17 };
export const ALLEY = { x0: -66, x1: -22, z0: -4.5, z1: -0.5 };
// The cross alley from the Alley to Main Street, between the bank and the motel.
export const CROSS = [{ x0: -52, x1: -49.5 }];
// The square: open to the street, the clock tower in it, the board in front of the tower.
export const SQUARE = { x0: -48, x1: -22, z0: STREET.z1, z1: STREET.z1 + 9.5 };
export const TOWER = { x: -42.5, z: 27.5, r: 1.3 };
// The park: open to the street, across from the casino. Trees and benches; you can sleep there.
export const PARK = { x0: -13, x1: 21, z0: STREET.z1, z1: STREET.z1 + 9.5 };
export const TREES = [{ x: -9.5, z: 28.5 }, { x: -1, z: 29.5 }, { x: 6.5, z: 25 }, { x: 13.5, z: 29 }, { x: 18.5, z: 24.5 }];
// The station (All Aboard, 12-22): a platform on the east side of the tracks, north of Main Street,
// between the tracks and the casino's west wall, open to the street at its south end. A shelter with
// a bench and a clock stands on it. Trains stop alongside (x = TRACKS middle).
export const STATION = { x0: -16.9, x1: -14.15, z0: -8.5, z1: STREET.z0 };
export const STATION_X = (STATION.x0 + STATION.x1) / 2;
export const TRACK_X = (TRACKS.x0 + TRACKS.x1) / 2;
// Where you step off the train, facing down the platform to Main Street.
export const PLATFORM = { x: STATION_X, z: -2, look: { x: STATION_X, z: STREET_Z } };
// The carriage: a room of its own, far out west of the town (you see only its inside; the windows
// show the country going by). Seats in two rows, facing the aisle; the cord at the east end.
export const CARRIAGE = { x0: -168, x1: -150, z0: 10.5, z1: 13.7, h: 2.7 };
export const CARRIAGE_SEATS = [-165.5, -162.5, -159.5, -156.5, -153.5].flatMap((x) => [{ x, z: 11.05, ry: Math.PI }, { x, z: 13.15, ry: 0 }]);
export const CORD = { x: -150.4, z: 12.1 };
export const inCarriage = (x, z) => x >= CARRIAGE.x0 - 0.5 && x <= CARRIAGE.x1 + 0.5 && z >= CARRIAGE.z0 - 0.5 && z <= CARRIAGE.z1 + 0.5;
// Each building: its inside (x0..x1, z0..z1), the side its front faces, the door's x, wall colour;
// `back`: the x of a back door onto the Alley (`backLocked`: a door you can't use yet);
// `side`: a door in its east wall at that z (the casino's into the bar); `open`: a wall it leaves
// to its neighbour.
const N0 = -0.5; // the north row's back wall, on the Alley
const S1 = STREET.z1 + 9.5; // the south row's back wall
export const BUILDINGS = {
	bank: { x0: -64, x1: -52, z0: N0, z1: STREET.z0, door: -58, back: -62.5, backLocked: true, front: 'south', wall: 0x6a8a70, h: 3.6 },
	motel: { x0: -49.5, x1: -37, z0: N0, z1: STREET.z0, door: -44, front: 'south', wall: 0x9a7a50, h: 3.4 },
	market: { x0: -37, x1: -22, z0: N0, z1: STREET.z0, door: -29.5, back: -23.5, front: 'south', wall: 0x7a6a40, h: 3.4 },
	casino: { x0: -14, x1: 14, z0: -9.5, z1: STREET.z0, door: 0, side: 4, front: 'south', wall: 0x7a3a50, h: 4.2 },
	bar: { x0: 14, x1: 26, z0: -3, z1: STREET.z0, door: 20, open: 'west', front: 'south', wall: 0x8a5a2a, h: 3.6 },
	cardroom: { x0: -50, x1: -26, z0: -14.5, z1: -4.5, door: -38, front: 'south', wall: 0x3f5a48, h: 3.4 },
	police: { x0: -64, x1: -50, z0: STREET.z1, z1: S1, door: -57, front: 'north', wall: 0x5a6a90, h: 3.6 },
};
export const DOOR_W = 1.8;
// A point inside building id, `u` metres along it from its west wall and `d` metres in from its front.
export function inB(id, u, d) {
	const B = BUILDINGS[id];
	return { x: B.x0 + u, z: B.front === 'south' ? B.z1 - d : B.z0 + d };
}
// How deep a building is, front to back.
export const depthOf = (id) => BUILDINGS[id].z1 - BUILDINGS[id].z0;
// Where you step through a building's door (just outside it, on the street).
export function doorOf(id) {
	const b = BUILDINGS[id];
	return { x: b.door, z: b.front === 'south' ? b.z1 + 0.8 : b.z0 - 0.8 };
}
// The way into the Alley from a place: out of the market's back door if you're in there, or up the cross alley.
export const alleyWay = (area) => (area === 'market' ? { x: BUILDINGS.market.back, z: ALLEY.z1 - 0.8 } : { x: (CROSS[0].x0 + CROSS[0].x1) / 2, z: STREET.z0 });
const inside = (r, x, z, pad = 0) => x >= r.x0 - pad && x <= r.x1 + pad && z >= r.z0 - pad && z <= r.z1 + pad;
const inCross = (x, z) => z > ALLEY.z1 - 0.01 && z < STREET.z0 && CROSS.some((c) => x >= c.x0 && x <= c.x1);
// The place a point is in: a building's id, 'alley', 'square', 'park' or 'street'.
export function areaAt(x, z) {
	if (inCarriage(x, z)) return 'train';
	if (inside(BUILDINGS.bar, x, z) && x > BUILDINGS.bar.x0) return 'bar';
	for (const [id, b] of Object.entries(BUILDINGS)) if (inside(b, x, z)) return id;
	if (inside(ALLEY, x, z) || inCross(x, z)) return 'alley';
	if (inside(SQUARE, x, z)) return 'square';
	if (inside(PARK, x, z)) return 'park';
	if (inside(STATION, x, z) && z < STREET.z0) return 'station';
	return 'street';
}
// Out of doors: the street, the square, the park and the alley.
export const OUTDOORS = new Set(['street', 'square', 'park', 'alley', 'station']);
// The building a place is in; outdoors is all 'street'.
export const buildingOf = (place) => (OUTDOORS.has(place) ? 'street' : place);
export const districtOf = (x, z) => {
	const a = areaAt(x, z);
	if (a === 'alley') return 'alley';
	if (PLACES[a]) return PLACES[a].district;
	return x > TRACKS.x0 ? 'strip' : 'uptown';
};

// A flat picture that always faces you (a prop, a person) swings round its middle as you walk past:
// closer to a wall than half its width, it cuts into the wall. Where to stand it instead: inside a
// building, at least r from every wall; out on the street, at least r from every building.
export function clearOfWalls(x, z, r) {
	const id = buildingOf(areaAt(x, z));
	const B = BUILDINGS[id];
	const clamp = (v, a, b) => (b - a < 2 * r ? (a + b) / 2 : Math.max(a + r, Math.min(b - r, v)));
	// In a doorway (someone walking in or out) the wall has a hole: leave them be there.
	const inDoor = (b) => Math.abs(x - b.door) < DOOR_W / 2;
	const inBack = (b) => b.back != null && !b.backLocked && Math.abs(x - b.back) < DOOR_W / 2;
	const inSide = (b, wall) => wall && Math.abs(z - wall) < DOOR_W / 2;
	if (B) {
		const front = inDoor(B) ? (B.front === 'south' ? 'z1' : 'z0') : '';
		const z0 = front === 'z0' || inBack(B) ? B.z0 - r : B.z0;
		const z1 = front === 'z1' ? B.z1 + r : B.z1;
		// The door between the casino and the bar: either side of the shared wall.
		if (inSide(B, B.side) || (id === 'bar' && inSide(B, BUILDINGS.casino.side))) return { x, z: clamp(z, z0, z1) };
		return { x: clamp(x, B.x0, B.x1), z: clamp(z, z0, z1) };
	}
	for (const b of Object.values(BUILDINGS)) {
		if (x <= b.x0 - r || x >= b.x1 + r || z <= b.z0 - r || z >= b.z1 + r) continue;
		if (inDoor(b) && (b.front === 'south' ? z > b.z1 - r : z < b.z0 + r)) continue;
		if (inBack(b) && z < b.z0 + r) continue;
		// Out the shortest way.
		const outs = [[b.x0 - r - x, 0], [b.x1 + r - x, 0], [0, b.z0 - r - z], [0, b.z1 + r - z]];
		const [dx, dz] = outs.reduce((a, o) => (Math.abs(o[0] + o[1]) < Math.abs(a[0] + a[1]) ? o : a));
		x += dx;
		z += dz;
	}
	return { x, z };
}

// The spots inside each place where things happen (and where the cop and the bots stand).
const row = (id, us, d) => us.map((u) => inB(id, u, d));
const box = (id, u0, d0, u1, d1) => {
	const a = inB(id, u0, d0);
	const b = inB(id, u1, d1);
	return { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z) };
};
export const SPOTS = {
	police: { desk: inB('police', 4, 4), board: inB('police', 7, 9.2), cell: box('police', 9.5, 4.5, 14, 9.5), cellDoor: inB('police', 8.5, 3.5) },
	// The bank: the counter in the back wall (deposits, the vault), the clerks' desks by the east wall.
	bank: { window: inB('bank', 5.5, 8.6), desks: row('bank', [9.2, 10.8], 4.2).concat(row('bank', [9.2, 10.8], 6.8)) },
	casino: { floor: { x: 0, z: 3.2 }, board: { x: -7.2, z: -9.5 } },
	cardroom: { floor: { x: -38, z: -7.4 } },
	bar: { counter: { x: 20.5, z: 0.4 } },
	// The rooms (All Aboard): Gus's desk by the door, the beds in the rooms (ROOM_PLAN, below).
	motel: { desk: inB('motel', 2.4, 2.4), beds: [] },
	// The market: the grocer's counter on the west side, the shelves in the middle, the pawn counter east.
	market: { grocer: inB('market', 3.5, 4.5), shelves: inB('market', 7.5, 6.5), pawn: inB('market', 11.5, 4.5) },
	square: { board: { x: TOWER.x, z: TOWER.z - 2.4 } },
	park: { middle: { x: 4, z: 26.5 } },
	station: { shelter: { x: STATION_X, z: -6.2 }, clock: { x: STATION.x1 - 0.1, z: -4.5 } },
};
// Gus's rooms (All Aboard): eight of them, numbered. Six along the back wall, their doors onto the
// corridor; two in the front east corner, their doors facing the corridor too. Each: its box, its
// door (x, z, on the corridor side), its bed (x, z; the head toward `head`), and where its door faces.
export const ROOM_PLAN = (() => {
	const B = BUILDINGS.motel;
	const out = [];
	const back = { z0: B.z0, z1: B.z0 + 3.5 }; // the back row
	const w = (B.x1 - B.x0) / 6;
	for (let k = 0; k < 6; k++) {
		const x0 = B.x0 + k * w;
		const x1 = x0 + w;
		out.push({ n: k + 1, x0, x1, z0: back.z0, z1: back.z1, door: { x: x1 - 0.55, z: back.z1 }, bed: { x: x0 + 0.6, z: back.z0 + 1.15 }, out: 1 });
	}
	const front = { z0: B.z1 - 4, z1: B.z1 };
	const fx0 = B.door + 1.6; // east of the front door
	const fw = (B.x1 - fx0) / 2;
	for (let k = 0; k < 2; k++) {
		const x0 = fx0 + k * fw;
		const x1 = x0 + fw;
		out.push({ n: 7 + k, x0, x1, z0: front.z0, z1: front.z1, door: { x: x0 + 0.55, z: front.z0 }, bed: { x: x1 - 0.65, z: front.z1 - 1.15 }, out: -1 });
	}
	return out;
})();
SPOTS.motel.beds = ROOM_PLAN.map((r) => r.bed);
// The room (number) a point is in, or 0 for the corridor.
export function roomAt(x, z) {
	const r = ROOM_PLAN.find((q) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1);
	return r ? r.n : 0;
}
// Where the tables stand (room.js FLOOR), by table id: the casino's four in a row across the middle, the
// card room's one straight in from its door. The slot machines: along the casino's west wall, facing in.
export const TABLES = { roulette: { x: -8.6, z: 0 }, blackjack: { x: -2.4, z: 0 }, stud: { x: 3.6, z: 0 }, draw: { x: 9.6, z: 0 }, holdem: { x: -38, z: -10 } };
export const SLOTS = [-6.4, -4.8, -3.2, -1.6, 0, 1.6].map((z) => ({ x: BUILDINGS.casino.x0 + 0.45, z, ry: -Math.PI / 2 }));
export const REEL_MS = 1100; // how long the reels run after a pull
// Benches in the square and the park: sleep there for free, open to pickpockets.

export const BENCHES = [{ x: -33, z: 25 }, { x: -27, z: 28.5 }, { x: -6, z: 25.2 }, { x: 2.5, z: 27.5 }, { x: 10, z: 25.2 }, { x: 16, z: 27.8 }, { x: -14.75, z: -6.2, station: true }];
export const nearBench = (x, z, r = 2.2) => BENCHES.findIndex((b) => Math.hypot(b.x - x, b.z - z) <= r);
// The cash machines: take money out at any of them. Only the bank's counter takes deposits.
export const ATMS = [
	{ id: 'bank', x: -56, z: 11.2, title: 'the ATM at the bank' },
	{ id: 'square', x: -39.5, z: 20.2, title: 'the ATM by the square' },
	{ id: 'casino', x: -4, z: 11.2, title: 'the ATM at the casino' },
	{ id: 'bar', x: 25, z: 11.2, title: 'the ATM at the bar' },
];
export const ATM_REACH = 2.2;
export const nearAtm = (x, z, r = ATM_REACH) => ATMS.findIndex((a) => Math.hypot(a.x - x, a.z - z) <= r);
export const SPAWN = { x: 0, z: STREET_Z + 1, look: { x: 0, z: 0 } }; // in front of the casino, facing it

// ---------- player tables on Main Street ----------
// A table someone builds from the phone stands on the street itself (pavement or road), never in a
// lot, a doorway, the level crossing or in front of a cash machine, and not on top of another one.
// TABLE_SPOTS: where there's room, for the bots and as a hint.
export const TABLE_R = 1.1; // how far a table reaches from its middle
export const TABLE_SPOTS = [-46, -30, -25, -8, 5, 17].map((x) => ({ x, z: 18.5 }));
export const LAMPS = [-62, -37, -26, -8, 10, 26].map((x, k) => ({ x, z: k % 2 ? STREET.z0 + 0.4 : STREET.z1 - 0.4 }));
// Why a table can't stand at (x, z), or '' if it can. `others`: the tables already out, as { x, z }.
export function tableSpotWhy(x, z, others = []) {
	const S = STREET;
	if (!(x >= S.x0 + TABLE_R + 0.3 && x <= S.x1 - TABLE_R - 0.3 && z >= S.z0 + TABLE_R && z <= S.z1 - TABLE_R)) return 'Tables go on Main Street: the pavement or the road.';
	if (x > TRACKS.x0 - TABLE_R - 1 && x < TRACKS.x1 + TABLE_R + 1) return 'Not on the level crossing.';
	if (ATMS.some((a) => Math.hypot(a.x - x, a.z - z) < 3)) return 'Not in front of a cash machine.';
	for (const b of Object.values(BUILDINGS)) {
		const fz = b.front === 'south' ? b.z1 : b.z0;
		if (Math.abs(x - b.door) < DOOR_W / 2 + TABLE_R + 0.6 && Math.abs(z - fz) < 3.2) return 'Not in a doorway.';
	}
	if (LAMPS.some((l) => Math.hypot(l.x - x, l.z - z) < TABLE_R + 0.5)) return 'A lamp post is in the way.';
	if (others.some((o) => Math.hypot(o.x - x, o.z - z) < TABLE_R * 2 + 1.2)) return 'Too close to another table.';
	return '';
}

// The point inside a place that the cop and the bots walk to.
export function spotOf(place) {
	const S = SPOTS[place];
	const front = (p, d = 1.4) => (BUILDINGS[place].front === 'south' ? { x: p.x, z: p.z + d } : { x: p.x, z: p.z - d });
	if (place === 'police') return S.desk;
	if (place === 'bank') return front(S.window);
	if (place === 'casino' || place === 'cardroom') return S.floor;
	if (place === 'bar') return { x: S.counter.x, z: S.counter.z + 1.3 };
	if (place === 'motel') return S.desk;
	if (place === 'market') return S.grocer;
	if (place === 'square') return { x: S.board.x, z: S.board.z - 1.2 };
	if (place === 'park') return S.middle;
	if (place === 'station') return { x: STATION_X, z: -3 };
	return { x: 0, z: STREET_Z };
}

// ---------- walking from place to place ----------

// Inside the casino, the four tables stand in one row across the middle (z = 0): you walk round them
// through the gaps. CASINO_GAPS: the x of each gap, CASINO_FRONT/BACK the aisles in front and behind.
export const CASINO_FRONT = 3.2;
export const CASINO_BACK = -3.4;
export const CASINO_GAPS = [-5.2, 0.6, 6.6];
const CARD_FRONT = -6.6; // the card room's aisle, between its door and its table
const nearestGap = (x) => CASINO_GAPS.reduce((a, g) => (Math.abs(g - x) < Math.abs(a - x) ? g : a), CASINO_GAPS[0]);
const ALLEY_Z = (ALLEY.z0 + ALLEY.z1) / 2;

// The way from a point inside building b (or the Alley) out onto the street (the last point is just outside).
function wayOut(b, p) {
	if (b === 'station') return [{ x: STATION_X, z: p.z }, { x: STATION_X, z: STREET.z0 + 0.8 }];
	if (b === 'alley') {
		const c = CROSS.reduce((a, x) => (Math.abs((x.x0 + x.x1) / 2 - p.x) < Math.abs((a.x0 + a.x1) / 2 - p.x) ? x : a));
		const cx = (c.x0 + c.x1) / 2;
		return [{ x: p.x, z: Math.min(ALLEY_Z, p.z) }, { x: cx, z: ALLEY_Z }, { x: cx, z: STREET.z0 + 0.8 }];
	}
	const B = BUILDINGS[b];
	const d = doorOf(b);
	if (b === 'cardroom') return [{ x: p.x, z: CARD_FRONT }, { x: B.door, z: CARD_FRONT }, d, ...wayOut('alley', d)];
	const inDoor = { x: B.door, z: B.front === 'south' ? B.z1 - 1.2 : B.z0 + 1.2 };
	const out = [];
	if (b === 'casino' && p.z < -1.2) {
		const g = nearestGap(p.x);
		out.push({ x: p.x, z: CASINO_BACK }, { x: g, z: CASINO_BACK }, { x: g, z: CASINO_FRONT });
	} else if (b === 'casino') out.push({ x: p.x, z: Math.max(p.z, CASINO_FRONT) });
	// Out of one of Gus's rooms: through its door into the corridor first.
	const rm = b === 'motel' ? ROOM_PLAN.find((r) => r.n === roomAt(p.x, p.z)) : null;
	if (rm) out.push({ x: rm.door.x, z: rm.door.z - rm.out * 0.6 }, { x: rm.door.x, z: rm.door.z + rm.out * 0.9 }, { x: inDoor.x, z: rm.door.z + rm.out * 0.9 });
	out.push(inDoor, d);

	return out;
}
// Where a walk starts or ends: a building's id, 'alley', or 'street' (the street and the square).
const legOf = (p) => {
	const a = areaAt(p.x, p.z);
	return a === 'alley' || a === 'station' ? a : buildingOf(a);
};

// A walk from `from` to `to` (points), as a list of points to walk through, ending at `to`.
export function route(from, to) {
	const a = legOf(from);
	const b = legOf(to);
	if (a === 'train' || b === 'train') return [to]; // the carriage is a room of its own

	// Between the card room and the Alley: just the door.
	if (a === 'cardroom' && b === 'alley') return [...wayOut(a, from).slice(0, 3), { x: BUILDINGS.cardroom.door, z: ALLEY_Z }, { x: to.x, z: ALLEY_Z }, to];
	if (a === 'alley' && b === 'cardroom') return [{ x: from.x, z: ALLEY_Z }, { x: BUILDINGS.cardroom.door, z: ALLEY_Z }, ...wayOut(b, to).slice(0, 3).reverse(), to];
	if (a === 'cardroom' && b === 'cardroom') return [{ x: from.x, z: CARD_FRONT }, { x: to.x, z: CARD_FRONT }, to];
	// Between the casino and the bar: through the door in the wall between them.
	if ((a === 'casino' && b === 'bar') || (a === 'bar' && b === 'casino')) {
		const sz = BUILDINGS.casino.side;
		const x = BUILDINGS.casino.x1;
		const inCasino = (p) => (p.z < -1.2 ? [{ x: p.x, z: CASINO_BACK }, { x: nearestGap(p.x), z: CASINO_BACK }, { x: nearestGap(p.x), z: CASINO_FRONT }] : [{ x: p.x, z: Math.max(p.z, CASINO_FRONT) }]);
		const through = [{ x: x - 1.2, z: sz }, { x: x + 1.2, z: sz }];
		return a === 'casino' ? [...inCasino(from), { x: x - 1.2, z: Math.max(CASINO_FRONT, sz) }, ...through, to] : [...through.reverse(), ...inCasino(to).reverse(), to];
	}
	if (a === b && a !== 'casino') return a === 'alley' ? [{ x: from.x, z: ALLEY_Z }, { x: to.x, z: ALLEY_Z }, to] : a === 'station' ? [{ x: STATION_X, z: from.z }, { x: STATION_X, z: to.z }, to] : [to];
	if (a === b) {
		// Across the casino: round the row of tables if you have to cross it.
		const side = (p) => (p.z < -1.2 ? 'back' : 'front');
		if (side(from) === side(to)) {
			const lane = side(from) === 'back' ? CASINO_BACK : CASINO_FRONT;
			return [{ x: from.x, z: lane }, { x: to.x, z: lane }, to];
		}
		const g = nearestGap((from.x + to.x) / 2);
		const [la, lb] = side(from) === 'back' ? [CASINO_BACK, CASINO_FRONT] : [CASINO_FRONT, CASINO_BACK];
		return [{ x: from.x, z: la }, { x: g, z: la }, { x: g, z: lb }, { x: to.x, z: lb }, to];
	}
	const path = [];
	let at = from;
	if (a !== 'street') {
		path.push(...wayOut(a, from));
		at = path[path.length - 1];
	}
	// Along the middle of the street to the other door (or the spot on the street).
	const lane = STREET_Z + (at.x < to.x ? -1.2 : 1.2); // keep right
	path.push({ x: at.x, z: lane });
	if (b !== 'street') {
		const back = wayOut(b, to).reverse(); // from just outside b's door to inside
		path.push({ x: back[0].x, z: lane }, ...back, to);
	} else path.push({ x: to.x, z: lane }, to);
	return path;
}
export const pathLength = (from, pts) => {
	let d = 0;
	let p = from;
	for (const q of pts) {
		d += Math.hypot(q.x - p.x, q.z - p.z);
		p = q;
	}
	return d;
};

// ---------- the cop ----------

// One NPC cop, day and night, walks this beat in a loop and stands a while at each stop. Town
// staff, not a player: no money, no seat, no standings. Where it is follows from the clock alone,
// so every browser draws it in the same place without being told.
export const BEAT = ['police', 'bank', 'market', 'square', 'park', 'bar', 'casino'];
export const COP_SPEED = 1.5; // metres a real second
export const COP_DWELL = 40; // real seconds at each stop
const LEGS = BEAT.map((p, k) => {
	const from = spotOf(p);
	const pts = route(from, spotOf(BEAT[(k + 1) % BEAT.length]));
	return { place: p, from, pts, secs: pathLength(from, pts) / COP_SPEED };
});
export const BEAT_SECS = LEGS.reduce((t, l) => t + COP_DWELL + l.secs, 0); // one loop, in real seconds

// Where the cop is at town time h: { x, z, ry, moving, stop (the stop it's at or just left), walking }.
export function copAt(h) {
	let t = (((h * HOUR_MS) / 1000) % BEAT_SECS + BEAT_SECS) % BEAT_SECS;
	for (let k = 0; k < LEGS.length; k++) {
		const L = LEGS[k];
		if (t < COP_DWELL) return { ...L.from, ry: 0, moving: false, stop: k, walking: false };
		t -= COP_DWELL;
		if (t < L.secs) {
			let d = t * COP_SPEED;
			let p = L.from;
			for (const q of L.pts) {
				const seg = Math.hypot(q.x - p.x, q.z - p.z);
				if (d <= seg) {
					const f = seg ? d / seg : 0;
					return { x: p.x + (q.x - p.x) * f, z: p.z + (q.z - p.z) * f, ry: Math.atan2(-(q.x - p.x), -(q.z - p.z)), moving: true, stop: k, walking: true };
				}
				d -= seg;
				p = q;
			}
			return { ...p, ry: 0, moving: true, stop: k, walking: true };
		}
		t -= L.secs;
	}
	return { ...LEGS[0].from, ry: 0, moving: false, stop: 0, walking: false };
}

// When the cop next stands at each stop, as hours from h (for the board at the police station).
export function beatTimes(h) {
	const t = (((h * HOUR_MS) / 1000) % BEAT_SECS + BEAT_SECS) % BEAT_SECS;
	let at = 0;
	return LEGS.map((L) => {
		const arrive = at;
		at += COP_DWELL + L.secs;
		let wait = arrive - t;
		if (wait < -COP_DWELL) wait += BEAT_SECS;
		return { place: L.place, inHours: Math.max(0, wait) / 60, here: wait <= 0 };
	});
}

// The beat stop that stands for a place: itself if it's on the beat, else the beat stop nearest to
// it (the motel's is the bank or the market, the Alley's whatever is closest).
export function beatIndex(place, x, z) {
	const k = BEAT.indexOf(place);
	if (k >= 0) return k;
	const p = place && BUILDINGS[place] ? doorOf(place) : { x, z };
	let best = 0;
	BEAT.forEach((q, j) => {
		const d = spotOf(q);
		const bd = spotOf(BEAT[best]);
		if (Math.hypot(d.x - p.x, d.z - p.z) < Math.hypot(bd.x - p.x, bd.z - p.z)) best = j;
	});
	return best;
}

// ---------- sight ----------
// Who can see whom. Inside a building everyone in it can; out of doors, as far as the light lets
// you (the street and the square are lit by lamps at night, the Alley has one weak lamp), and never
// between the Alley and the street. Someone facing away doesn't see you, unless you're right behind
// them. `ry` is which way someone faces (0: towards -z), as the 3D world and the walkers count it.
export const SIGHT = 15; // metres, by day on the street (kept for old callers)
export const darkAt = (h) => hourOf(h) >= 20.5 || hourOf(h) < 6;
export function sightRange(area, h) {
	if (area === 'alley') return darkAt(h) ? 5 : 9;
	return darkAt(h) ? 12 : 20;
}
// Is there no wall of the town between a and b? From one building (or one of Gus's rooms) to another the line has to
// go through a door.
export function clearLine(a, b) {
	const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1));
	const where = (p) => {
		const id = buildingOf(areaAt(p.x, p.z));
		return id === 'motel' ? `motel ${roomAt(p.x, p.z)}` : id;
	};
	const door = (p) => Object.values(BUILDINGS).some((d) => {
		const at = (x, z) => Math.hypot(p.x - x, p.z - z) < DOOR_W / 2;
		return at(d.door, d.front === 'south' ? d.z1 : d.z0) || (d.back != null && !d.backLocked && at(d.back, d.z0)) || (d.side && at(d.x1, d.side));
	}) || ROOM_PLAN.some((r) => Math.hypot(p.x - r.door.x, p.z - r.door.z) < 0.5);
	let was = where(a);
	for (let k = 1; k <= n; k++) {
		const p = { x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n };
		const is = where(p);
		if (is !== was && !door(p)) return false;
		was = is;
	}
	return true;
}
export const CONE = Math.PI / 3; // half the angle someone sees in front of them
export const NAPE = 1.5; // metres: this close, they notice you whichever way they face
export function canSee(a, b, h) {
	const A = areaAt(a.x, a.z);
	const Bz = areaAt(b.x, b.z);
	if (buildingOf(A) !== buildingOf(Bz)) return false;
	const d = Math.hypot(b.x - a.x, b.z - a.z);
	if (buildingOf(A) === 'street') {
		if ((A === 'alley') !== (Bz === 'alley')) return false;
		if (d > sightRange(Bz, h)) return false;
	}
	if (a.ry == null || d < NAPE) return true;
	return facing(a, b) <= CONE;
}
// The angle between where a faces and the way to b.
export function facing(a, b) {
	const fx = -Math.sin(a.ry);
	const fz = -Math.cos(a.ry);
	const dx = b.x - a.x;
	const dz = b.z - a.z;
	const d = Math.hypot(dx, dz) || 1;
	return Math.acos(Math.max(-1, Math.min(1, (fx * dx + fz * dz) / d)));
}
// Seen by the cop at c: the cop looks all round while standing at a stop, ahead while walking.
function sees(c, x, z, h) {
	return canSee(c.walking ? c : { x: c.x, z: c.z }, { x, z }, h);
}
// Where the cop is for a crime at (x, z) at time h: 'here' (in the same place, or in sight
// within SIGHT metres), 'near' (one stop along the beat) or 'clear'.
export function copHeat(x, z, h) {
	const cop = copAt(h);
	if (sees(cop, x, z, h)) return 'here';
	const n = BEAT.length;
	const k = beatIndex(areaAt(x, z), x, z);
	const near = cop.walking ? [cop.stop, (cop.stop + 1) % n] : [(cop.stop + n - 1) % n, (cop.stop + 1) % n];
	return near.includes(k) ? 'near' : 'clear';
}
// What the law means for the odds is in odds.js (risk): the cop in sight −30, a stop away −10.

// ---------- energy ----------

export const ENERGY_MAX = 100;
// What an action costs. Walking and sprinting are free; nothing drains by itself. A crime by hand
// costs it once, however many guards you stay for; a goon's costs you nothing.
export const COST = { hand: 1, shoplift: 10, barburg: 15, cage: 20, bankburg: 20, evidence: 25, crack: 20 };
// What brings it back, for clean cash (the money leaves the town).
// Booze blurs your view for `blur` town hours (it adds up, to BLUR_MAX).
export const FOOD = {
	coffee: { title: 'Coffee', price: 20, energy: 20, place: 'market' },
	sandwich: { title: 'A sandwich', price: 40, energy: 40, health: 40, place: 'market' },
	booze: { title: 'Booze', price: 30, energy: 25, place: 'bar', blur: 1 },
};
export const BLUR_MAX = 3;
// Sleep: energy back per town hour. The motel costs a night's rent and is safe; a bench (in the
// square or the park) is free, slower, and anyone's goon can pick your pocket while you're out.
// All Aboard: the motel's paid bed became your own room (the rent pays for it: home.js).
export const SLEEP = { motel: { title: 'your room', price: 0, perHour: 35, heal: 35 }, bench: { title: 'a bench', price: 0, perHour: 15, heal: 15 } };

// ---------- health ----------
// Fists and guns (12-24): only a fight takes it, and it carries over to the next. It comes back by itself
// a little every town hour, faster asleep (SLEEP heal), and with a sandwich (FOOD health).
export const HEALTH_MAX = 100;
export const HEAL_HOUR = 10; // awake, a town hour
export const HEALTH_UP = 30; // what you get up with after a knockout, and at least what a cell leaves you

// Where each crime is done, and where whoever wants it done waits for you: a spot of its own, clear
// of the counters (contactAt).
export const CRIME_PLACE = { shoplift: 'market', barburg: 'bar', cage: 'casino', bankburg: 'bank', evidence: 'police', crack: 'motel' };
export const CONTACT = {
	market: inB('market', 9.2, 3.2),
	bar: inB('bar', 10.4, 3.4),
	casino: inB('casino', 24.5, 3),
	bank: inB('bank', 2, 4.4),
	police: inB('police', 7.4, 5.4),
	motel: inB('motel', 4.1, 4.5),
	station: { x: STATION_X, z: 2.5 }, // Opal, when you step off the train (story.js)
};
// The break-ins (jobs.js, fps-fight.js): where the next bag lies, well inside, and where its guards come
// from, the nearest free one that isn't on top of you.
export const BREAK_IN = {
	market: { bag: inB('market', 7.5, 8.8), from: [inB('market', 7.5, 2), inB('market', 4.5, 3.2), inB('market', 12.5, 2.8)] },
	bar: { bag: inB('bar', 1.4, 8.6), from: [inB('bar', 6, 2), inB('bar', 6, 5.4), inB('bar', 3.2, 6)] },
	casino: { bag: inB('casino', 24.4, 15.6), from: [inB('casino', 26, 8.5), inB('casino', 20.6, 13), inB('casino', 21, 4)] },
	bank: { bag: inB('bank', 2.2, 8.2), from: [inB('bank', 6, 2), inB('bank', 5.6, 5.4), inB('bank', 7.6, 3)] },
	police: { bag: inB('police', 1.4, 8.2), from: [inB('police', 7, 2), inB('police', 4, 2.2), inB('police', 7, 7.4)] },
	motel: { bag: inB('motel', 11.8, 4.4), from: [inB('motel', 6.8, 4.4), inB('motel', 8.8, 4.4), inB('motel', 5, 3)] },
};
export const contactAt = (place) => CONTACT[place] || spotOf(place);
export const CONTACT_REACH = 2.6; // metres: this close, E starts the job
export const REACH = 2.5; // metres: how close to someone you have to be to bring them in, tip or tackle

// ---------- the townies ----------
// The cast (A Day's Work, 12-20; cut to four after the 12-21 playtest): four people who live in town. Each works at `work` by day for a
// day's pay, and at 20:00 walks to the casino with what it earned that day: the clean money the
// tables wash yours with. What each of them wants from you, and why, is in jobs.js. They're players at the tables, never the
// house, and aren't in the standings.
export const CAST = [
	{ name: 'Mabel', work: 'bank', look: 'giraffe' },
	{ name: 'Lou', work: 'market', look: 'pug' },
	{ name: 'Walt', work: 'bar', look: 'hedgehog' },
	{ name: 'Opal', work: 'market', look: 'unicorn' },
];
// Their faces are theirs alone: no bot is ever given one (sprites.js internFor, app.js addBot).
export const CAST_LOOKS = CAST.map((c) => c.look);

// A place's name in the middle of a sentence: "market", "bank", "rooms".
export const shortName = (place) => (PLACES[place] ? PLACES[place].name.toLowerCase().replace(/^the /, '') : place);
