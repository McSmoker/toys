// The floors. Half of the office is written down; the other half is the same turned around, so neither side has the better one.
// walls and gaps: [x, y, w, h] in cells. props: [kind, x, y]. points: [name, x, y]. Points and homes are in cells, half cells allowed.
import { PROPS } from './rules.js';

const SIGN = { c: 'chair', p: 'plant', b: 'boxes', k: 'copier', K: 'cabinet', s: 'screen', P: 'panel', S: 'shelf', G: 'glass', T: 'board', '=': 'counter', t: 'cafe' };
const OFFICE = {
	w: 84, h: 52, turned: true,
	walls: [
		[13, 1, 1, 50], [1, 22, 12, 1], [1, 29, 12, 1], // the two offices on the west side and the reception between them
		[14, 17, 56, 1], // north rooms from the middle
		[31, 1, 1, 50], // west rooms from the centre
		// corridor: stubs of wall make a long lane in the middle, a side way north and south of it, and alcoves to cross by
		[16, 22, 3, 1], [21, 22, 3, 1], [26, 22, 3, 1], [16, 29, 3, 1], [21, 29, 3, 1], [26, 29, 3, 1],
	],
	gaps: [
		[13, 9, 1, 3], [13, 24, 1, 4], [13, 40, 1, 3], [10, 22, 3, 1], [10, 29, 3, 1],
		[17, 17, 3, 1], [26, 17, 2, 1], [33, 17, 3, 1], [48, 17, 3, 1], [56, 17, 2, 1], [64, 17, 3, 1],
		[31, 3, 1, 2], [31, 8, 1, 4], [31, 19, 1, 2], [31, 24, 1, 4], [31, 31, 1, 2], [31, 40, 1, 4], [31, 47, 1, 2],
		[37, 17, 10, 1], [31, 13, 1, 2], // glass goes here
	],
	// Rooms as pictures: [x, y, rows]. One letter is one cell, see SIGN; DD and a V above a V are desks, OO is the gong.
	plans: [
		[37, 17, ['GGGGGGGGGG']], [31, 13, ['G', 'G']],
		// north-west, the sales floor: a maze of cubicles
		[14, 1, [
			'.................',
			'.PssP..PssP..Pss.',
			'.sDDs..sDDs..s...',
			'.s.....s.....s.V.',
			'.P..P..P..P.OO.V.',
			'...............c.',
			'..........c......',
			'.sss..P..........',
			'......s..........',
			'......s..c...c...',
			'..DD..P..........',
			'.............s...',
			'.P..s......PssP..',
			'.sDDs..PssP......',
			'.PssP..sDDs..p.k.',
			'.................',
		]],
		// north middle, the boardroom: one long table, one long view, glass to the canteen
		[32, 1, [
			'....................',
			'.p...KK......KK...p.',
			'....................',
			'....................',
			'.....c..c..c..c.....',
			'...p.TTTTTTTTTT.p...',
			'......c..c..c.c.....',
			'....................',
			'....................',
			'...K............K...',
			'...K....c.......K...',
			'...K......cc....K...',
			'....................',
			'.p................p.',
			'.....DD......DD.....',
			'....................',
		]],
		// south-west, the archive: shelves nobody sees over, so a gun holds one aisle
		[14, 35, [
			'.................',
			'..p............k.',
			'..SSSSS..SSSSSS..',
			'.................',
			'....b.......K....',
			'..SSS....SSSSSS..',
			'.................',
			'...........b.....',
			'..SSSS.....SSSS..',
			'.................',
			'.....K.......b...',
			'..SSSS..SSSSSSS..',
			'.................',
			'..K........DD....',
			'.................',
			'....p............',
		]],
		// west, the corridor
		[14, 18, [
			'.................',
			'.p.............p.',
			'...DD......KK....',
			'.................',
			'.................',
			'......p....k.....',
			'.................',
			'..k.....c........',
			'........c.....k..',
			'.................',
			'.....k....p......',
			'.................',
			'.................',
			'....KK......DD...',
			'.p.............p.',
			'.................',
		]],
		// centre, the canteen: open in the middle, a counter on each side. The lower half is this half turned round
		[32, 18, [
			'....................',
			'.p......p..p......p.',
			'....................',
			'....=..t.....t..=...',
			'....=...........=...',
			'....=.t...t.....=...',
			'....=.......t...=...',
			'....................',
		]],
	],
	props: [],
	points: [['A', 24.5, 9.5], ['B', 42, 11], ['D', 42, 26], ['C', 22, 42.5]],
	names: { A: 'A', B: 'B', C: 'C', D: 'D' }, twin: { A: 'G', B: 'F', C: 'E', D: 'D' },
	// good places for a gun: cell and direction. test/map.mjs checks that each covers its circle and has a blind side both teams can walk to
	guns: { A: [[19, 10, 240], [30, 4, 96], [28, 12, 144]], B: [[34, 10, 0], [49, 11, 128], [38, 1, 48]], C: [[18, 45, 240], [26, 42, 128], [18, 38, 48]], D: [[35, 21, 16], [34, 29, 240]] },
	// the room that goes with each point: it changes colour with the point, and its owners heal there
	rooms: { A: [14, 1, 17, 16], B: [32, 1, 20, 16], C: [14, 35, 17, 16], D: [32, 18, 20, 16] },
	homes: [{ x: 7, y: 10.5, f: 0, rx: 18, ry: 10.5 }, { x: 7, y: 41.5, f: 0, rx: 17.5, ry: 41 }],
	badge: [[1, 1, 13, 50]],
	// where the office furniture grows: cells nobody walks on, by step of the track
	lots: [[[1, 1, 5, 4], [1, 7, 2, 8], [1, 17, 5, 5], [7, 1, 6, 3], [6, 18, 4, 4]], [[1, 47, 5, 4], [1, 37, 2, 8], [1, 30, 5, 5], [7, 48, 6, 3], [6, 30, 4, 4]]],
};
// One room for trying the fight itself.
const ROOM = {
	w: 34, h: 24, walls: [], gaps: [],
	props: [['desk', 20, 8], ['desk', 22, 8], ['deskv', 20, 10], ['deskv', 20, 13], ['copier', 20, 16], ['chair', 19, 6], ['desk', 8, 6], ['deskv', 9, 10], ['deskv', 9, 13], ['copier', 9, 17], ['cabinet', 13, 3], ['cabinet', 13, 4], ['plant', 14, 12], ['chair', 15, 18], ['plant', 16, 20], ['cabinet', 24, 20], ['cabinet', 25, 20]],
	points: [], homes: [{ x: 3, y: 12, f: 0, rx: 6, ry: 12 }, { x: 31, y: 12, f: 128, rx: 28, ry: 12 }], teamed: true, badge: [],
};
const EMPTY = { w: 34, h: 24, walls: [], gaps: [], props: [['deskv', 22, 8], ['deskv', 22, 10], ['deskv', 22, 12], ['deskv', 22, 14]], points: [], homes: ROOM.homes, teamed: true, badge: [] };

const U = (v) => Math.round(v * 1024);
function make(d) {
	const { w, h } = d, n = w * h, wall = new Uint8Array(n), home = new Uint8Array(n), lot = new Uint8Array(n), T = d.turned;
	const fill = (a, [x, y, rw, rh], v) => { for (let j = y; j < y + rh; j++) for (let i = x; i < x + rw; i++) { a[j * w + i] = v; } };
	const both = (a, r, v, v2 = v) => { fill(a, r, v); if (T) fill(a, [w - r[0] - r[2], h - r[1] - r[3], r[2], r[3]], v2); };
	for (const r of d.walls) both(wall, r, 1);
	for (const r of d.gaps) both(wall, r, 0);
	for (const r of [[0, 0, w, 1], [0, h - 1, w, 1], [0, 0, 1, h], [w - 1, 0, 1, h]]) fill(wall, r, 1);
	for (const r of d.badge) both(home, r, 1, 2);
	const turned = (r) => [w - r[0] - r[2], h - r[1] - r[3], r[2], r[3]], lots = d.lots ? [d.lots, d.lots.map((l) => l.map(turned))] : null;
	if (lots) for (const t of lots) for (const seat of t) for (const r of seat) fill(lot, r, 1);
	const props = [], seen = new Set();
	const put = (k, x, y) => { const p = PROPS[k]; for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) { const c = (y + j) * w + x + i; if (seen.has(c) || wall[c]) return; } for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) seen.add((y + j) * w + x + i); props.push([k, x, y]); };
	const list = d.props.slice();
	for (const [px, py, rows] of d.plans || []) rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = r[i]; if (c === '.') continue; if (c === 'D') list.push(['desk', px + i++, py + j]); else if (c === 'O') list.push(['gong', px + i++, py + j]); else if (c === 'V') { if (rows[j + 1]?.[i] === 'V' && rows[j - 1]?.[i] !== 'V') list.push(['deskv', px + i, py + j]); } else list.push([SIGN[c], px + i, py + j]); } });
	for (const [k, x, y] of list) { put(k, x, y); if (T) put(k, w - x - PROPS[k].w, h - y - PROPS[k].h); }
	const points = [];
	for (const [k, x, y] of d.points) { points.push([k, U(x), U(y)]); if (T && (x !== w / 2 || y !== h / 2)) points.push([d.twin[k], w * 1024 - U(x), h * 1024 - U(y)]); }
	points.sort((a, b) => (a[0] < b[0] ? -1 : 1));
	const room = new Uint8Array(n), rects = []; // room: point number + 1. rects: the same by point, for drawing
	for (const k in d.rooms || {}) { const no = (l) => points.findIndex((p) => p[0] === l) + 1; fill(room, d.rooms[k], no(k)); rects[no(k) - 1] = d.rooms[k]; if (T) { fill(room, turned(d.rooms[k]), no(d.twin[k])); rects[no(d.twin[k]) - 1] = turned(d.rooms[k]); } }
	const guns = points.map(() => []);
	for (const k in d.guns || {}) for (const [x, y, f] of d.guns[k]) { points.forEach((p, i) => { if (p[0] === k) guns[i].push([x, y, f]); if (T && p[0] === d.twin[k]) guns[i].push([w - 1 - x, h - 1 - y, (f + 128) & 255]); }); }
	const H = (o, t) => (t && T ? { x: w * 1024 - U(o.x), y: h * 1024 - U(o.y), f: (o.f + 128) & 255, rx: w * 1024 - U(o.rx), ry: h * 1024 - U(o.ry) } : { x: U(o.x), y: U(o.y), f: o.f, rx: U(o.rx), ry: U(o.ry) });
	const homes = T ? [d.homes.map((o) => H(o, 0)), d.homes.map((o) => H(o, 1))] : [[H(d.homes[0], 0)], [H(d.homes[1], 0)]];
	return { w, h, wall, room, rects, guns, home, lot, props, points, homes, lots };
}
export const MAPS = { office: make(OFFICE), room: make(ROOM), empty: make(EMPTY) };
