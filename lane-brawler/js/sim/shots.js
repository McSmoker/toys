// Things that fly. r: half width and height of the box. n: hits before it is used up. g: gravity * 100. hop: bounces off the
// floor with this speed. t: ticks it lasts. The rest is as in make.js.
export const SHOTS = [null,
	{ id: 'duck', r: [9, 8], n: 1, t: 150, dmg: 48, lv: 'H', st: 24, bs: 15, kx: 14, ky: 0, pop: 40, hs: 6 },
	{ id: 'duckm', r: [9, 8], n: 1, t: 170, g: 22, hop: 30, dmg: 48, lv: 'L', st: 26, bs: 16, kx: 10, ky: 46, pop: 46, hs: 7 },
	{ id: 'duckh', r: [19, 19], n: 4, rh: 5, t: 190, dmg: 30, lv: 'H', st: 28, bs: 18, kx: 14, ky: 0, pop: 34, hs: 5, sh: 1 },
	{ id: 'tile', r: [7, 6], n: 1, t: 90, dmg: 38, lv: 'H', st: 23, bs: 14, kx: 16, ky: 0, pop: 38, hs: 5 },
	{ id: 'tiles', r: [7, 7], n: 1, t: 70, dmg: 22, lv: 'H', st: 24, bs: 15, kx: 10, ky: 0, pop: 42, hs: 4 },
	{ id: 'wall', r: [10, 30], n: 5, rh: 4, t: 130, dmg: 25, lv: 'H', st: 26, bs: 18, kx: 24, ky: 0, pop: 34, hs: 4, sh: 1 },
	{ id: 'orphan', r: [9, 9], n: 1, t: 60, dmg: 23, lv: 'H', st: 32, bs: 20, kx: 6, ky: 0, pop: 22, hs: 3, sh: 1 },
	{ id: 'orphanx', r: [16, 26], n: 1, t: 60, dmg: 60, lv: 'H', st: 60, bs: 24, kx: 16, ky: 92, pop: 92, hs: 12, sh: 3 },
];
export const SHOT = Object.fromEntries(SHOTS.map((s, i) => [s?.id, i]));
