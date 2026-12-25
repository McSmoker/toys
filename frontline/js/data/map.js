// The floors. Half of the office is written down; the other half is the same turned around, so neither side has the better one.
// walls and gaps: [x, y, w, h] in cells. props: [kind, x, y]. points: [name, x, y]. Points and homes are in cells, half cells allowed.
import { PROPS } from './rules.js';

const OFFICE = {
	w: 84, h: 52, turned: true,
	walls: [
		[13, 1, 1, 50], [1, 22, 12, 1], [1, 29, 12, 1], // the two offices on the west side and the reception between them
		[14, 17, 56, 1], // north rooms from the middle
		[31, 1, 1, 50], // west rooms from the centre
	],
	gaps: [
		[13, 9, 1, 3], [13, 24, 1, 4], [13, 40, 1, 3], [10, 22, 3, 1], [10, 29, 3, 1],
		[17, 17, 3, 1], [26, 17, 2, 1], [34, 17, 2, 1], [47, 17, 3, 1], [56, 17, 2, 1], [64, 17, 3, 1],
		[31, 3, 1, 2], [31, 8, 1, 4], [31, 19, 1, 2], [31, 24, 1, 4], [31, 31, 1, 2], [31, 40, 1, 4], [31, 47, 1, 2],
	],
	props: [
		// north-west: sales floor
		['desk', 17, 4], ['desk', 20, 4], ['deskv', 26, 3], ['deskv', 19, 8], ['deskv', 27, 8], ['deskv', 27, 11], ['desk', 21, 13], ['desk', 24, 13], ['cabinet', 24, 6], ['cabinet', 25, 6], ['copier', 16, 14],
		['chair', 21, 6], ['chair', 24, 10], ['chair', 21, 11], ['plant', 29, 2], ['plant', 29, 14], ['plant', 15, 7], ['chair', 18, 12],
		// west: corridor
		['desk', 16, 20], ['cabinet', 21, 19], ['cabinet', 21, 20], ['copier', 20, 25], ['copier', 20, 26], ['desk', 24, 22], ['desk', 24, 29], ['deskv', 28, 25], ['cabinet', 21, 31], ['cabinet', 21, 32], ['desk', 16, 31],
		['plant', 17, 24], ['plant', 17, 27], ['chair', 25, 23], ['chair', 25, 28], ['plant', 29, 21], ['plant', 29, 30],
		// south-west: archive
		['cabinet', 17, 37], ['cabinet', 18, 37], ['cabinet', 19, 37], ['deskv', 26, 38], ['deskv', 19, 41], ['deskv', 26, 42], ['cabinet', 22, 46], ['cabinet', 23, 46], ['cabinet', 24, 46], ['desk', 21, 39], ['copier', 28, 46], ['copier', 17, 47],
		['chair', 22, 44], ['chair', 24, 41], ['plant', 29, 37], ['chair', 16, 43], ['plant', 20, 48], ['chair', 27, 48],
		// north middle: copy room (its twin is the south middle)
		['deskv', 38, 6], ['deskv', 45, 6], ['copier', 38, 10], ['copier', 45, 10], ['desk', 41, 5], ['desk', 41, 12], ['cabinet', 34, 6], ['cabinet', 34, 7], ['cabinet', 49, 6], ['cabinet', 49, 7], ['deskv', 34, 12], ['deskv', 49, 12],
		['chair', 40, 8], ['chair', 43, 9], ['plant', 36, 3], ['plant', 47, 3], ['plant', 37, 14], ['plant', 46, 14], ['chair', 35, 9], ['chair', 48, 9],
		// centre: canteen, left half
		['deskv', 38, 23], ['deskv', 38, 27], ['desk', 40, 21], ['copier', 35, 21], ['copier', 35, 30], ['desk', 34, 25], ['cabinet', 38, 32], ['cabinet', 38, 31], ['plant', 36, 27], ['chair', 40, 25], ['chair', 41, 28], ['plant', 33, 20], ['plant', 33, 31], ['chair', 36, 23], ['desk', 40, 30],
	],
	points: [['A', 22.5, 9.5], ['B', 42, 8.5], ['D', 42, 26], ['C', 22.5, 42.5]],
	names: { A: 'A', B: 'B', C: 'C', D: 'D' }, twin: { A: 'G', B: 'F', C: 'E', D: 'D' },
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
	for (const [k, x, y] of d.props) { put(k, x, y); if (T) put(k, w - x - PROPS[k].w, h - y - PROPS[k].h); }
	const points = [];
	for (const [k, x, y] of d.points) { points.push([k, U(x), U(y)]); if (T && (x !== w / 2 || y !== h / 2)) points.push([d.twin[k], w * 1024 - U(x), h * 1024 - U(y)]); }
	points.sort((a, b) => (a[0] < b[0] ? -1 : 1));
	const H = (o, t) => (t && T ? { x: w * 1024 - U(o.x), y: h * 1024 - U(o.y), f: (o.f + 128) & 255, rx: w * 1024 - U(o.rx), ry: h * 1024 - U(o.ry) } : { x: U(o.x), y: U(o.y), f: o.f, rx: U(o.rx), ry: U(o.ry) });
	const homes = T ? [d.homes.map((o) => H(o, 0)), d.homes.map((o) => H(o, 1))] : [[H(d.homes[0], 0)], [H(d.homes[1], 0)]];
	return { w, h, wall, home, lot, props, points, homes, lots };
}
export const MAPS = { office: make(OFFICE), room: make(ROOM), empty: make(EMPTY) };
