// Furniture, robots, things in flight and things to pick up. Painted once, like the people.
import { Canvas, toCanvas, ramp, hex, mix } from './raster.js';
const cv = new Canvas(180, 160, 90, 140), R = ramp;
const cache = new Map();
export function art(key, fn) { let s = cache.get(key); if (s) return s; cv.clear(); fn(cv); const b = cv.bake(false); s = { w: b.w, h: b.h, ox: b.ox, oy: b.oy, c: toCanvas(b.data, b.w, b.h), f: toCanvas(b.white, b.w, b.h) }; cache.set(key, s); return s; }
const px = (c, x, y, w, h, col) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) c.set(x + i, y + j, col); };
const PAL4 = ['c04a50', '4a80b0', '5a9a58', 'd8a040'];

export const PROP_ART = {
	chair(c, p) { const q = R(PAL4[p]); c.limb(-9, 3, 9, 3, 1.5, 1.5, R('4a4654')); c.limb(0, 3, 0, 12, 1.6, 1.6, R('8a8694')); for (const x of [-9, 0, 9]) c.blob(x, 2, 2, 2, 0, R('26222e')); c.limb(-7, 14, 9, 14, 3, 3, q); c.limb(-9, 17, -11, 32, 3.4, 3.4, q); },
	stapler(c) { c.limb(-7, 3, 7, 3, 2, 1.5, R('34303e')); c.limb(-7, 6, 7, 8, 2.4, 1.8, R('d04848')); },
	cooler(c) { c.rect(-9, 0, 18, 26, R('e4e8ee')); px(c, -4, 14, 3, 3, 0x4080d0); px(c, 2, 14, 3, 3, 0xd05050); px(c, -5, 8, 11, 2, 0x8a90a0); c.blob(0, 36, 9, 11, 0, R('70b8e0')); px(c, -5, 36, 2, 7, 0xd0f0fc); },
	printer(c) { c.rect(-18, 0, 36, 20, R('c8ccd4')); c.rect(-16, 20, 32, 10, R('9aa0b0')); c.rect(-10, 29, 20, 6, R('f8f8f4')); px(c, -13, 13, 26, 2, 0x5a6070); c.rect(-10, 5, 20, 3, R('f8f8f4')); px(c, 10, 23, 3, 3, 0x40d080); px(c, 5, 23, 3, 3, 0xe85040); },
	exting(c) { c.rect(-5, 0, 11, 20, R('d83c3c')); px(c, -3, 7, 7, 6, 0xf4e8d8); c.limb(0, 21, 0, 24, 2, 2, R('3a3440')); c.limb(1, 24, 9, 22, 1.4, 1.2, R('26222e')); },
	plant(c, p) { c.poly([[-8, 13], [9, 13], [6, 0], [-5, 0]], R(['b86a48', '7a80a0', 'd0c8b8', '8a5a80'][p])); for (const [x, y, a] of [[-12, 28, 2.4], [12, 28, 0.7], [-6, 37, 2], [7, 38, 1.1], [0, 40, 1.57], [-15, 19, 2.9], [15, 20, 0.2]]) c.limb(0, 13, x, y, 1.6, 3.6, R(p & 1 ? '4a9a50' : '5fa848')); },
	monitor(c) { c.rect(-6, 0, 12, 3, R('4a4654')); c.rect(-2, 3, 4, 4, R('4a4654')); c.rect(-14, 7, 28, 19, R('34303e')); for (let y = 0; y < 13; y++) px(c, -11, 10 + y, 22, 1, y > 8 ? 0x80e0f0 : 0x50b0d8); px(c, -9, 19, 10, 1, 0xf4fcff); px(c, -9, 16, 14, 1, 0xf4fcff); px(c, -9, 13, 7, 1, 0xf4fcff); },
	bin(c) { c.poly([[-11, 26], [12, 26], [9, 0], [-8, 0]], R('4a80b8')); c.rect(-12, 24, 25, 4, R('5a98d0')); for (const x of [-4, 0, 4]) px(c, x, 8, 2, 8, 0xe8f0f8); },
	box(c, p) { c.rect(-15, 0, 30, 25, R(['c8985a', 'b88448', 'd8a868', 'c08c50'][p])); px(c, -3, 0, 5, 25, 0xe8d8a0); px(c, -12, 5, 7, 6, 0xf4ecd8); px(c, 5, 15, 6, 2, 0x7a5228); px(c, 5, 11, 6, 2, 0x7a5228); },
	club(c) { c.limb(-12, 3, 16, 5, 1, 1, R('b8c0cc')); c.limb(15, 5, 18, 8, 2.6, 2.6, R('707888')); },
	desk(c) { c.rect(-30, 0, 14, 26, R('9a6a48')); c.rect(18, 0, 12, 26, R('9a6a48')); c.rect(-33, 26, 66, 6, R('c8946a')); px(c, -27, 17, 8, 1, 0x5a3a28); px(c, -27, 9, 8, 1, 0x5a3a28); c.rect(-8, 32, 20, 13, R('34303e')); px(c, -5, 35, 14, 8, 0x70c8e0); c.rect(17, 32, 6, 6, R('f0f0f4')); c.rect(-26, 32, 12, 3, R('f4ecd8')); },
	vending(c) { c.rect(-22, 0, 44, 76, R('c83848')); c.rect(-18, 20, 26, 50, R('26304a')); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) c.set(0, 0, -1), px(c, -16 + i * 6, 24 + j * 12, 4, 7, [0xf0c040, 0x60c080, 0xe87050, 0x70a0e0][(i + j * 3) % 4]); c.rect(-16, 5, 24, 9, R('2a2030')); for (let i = 0; i < 6; i++) px(c, 12 + (i & 1) * 4, 44 + (i >> 1) * 4, 3, 3, 0xf4ecd8); px(c, 12, 34, 7, 4, 0x26222e); px(c, -20, 72, 40, 2, 0xf09090); },
	cabinet(c) { c.rect(-14, 0, 28, 53, R('8890a0')); for (let j = 0; j < 3; j++) { c.rect(-11, 3 + j * 17, 22, 13, R('a0a8b8')); px(c, -3, 9 + j * 17, 7, 2, 0x4a5060); px(c, -4, 13 + j * 17, 9, 2, 0xf4ecd8); } },
	buffet(c) { c.rect(-30, 5, 60, 20, R('b8bcc8')); for (const x of [-24, 24]) c.blob(x, 4, 4, 4, 0, R('26222e')); c.rect(-32, 24, 64, 4, R('dce0e8')); for (const [x, q] of [[-20, 'c86038'], [0, 'd8b048'], [20, '7a9a48']]) { c.blob(x, 29, 8, 5, 0, R(q)); } c.limb(-30, 30, -30, 42, 1, 1, R('8890a0')); c.limb(30, 30, 30, 42, 1, 1, R('8890a0')); c.rect(-32, 42, 64, 3, R('9adce8')); px(c, -24, 13, 48, 2, 0x8a90a0); },
	dumbbell(c) { c.limb(-7, 5, 7, 5, 1.6, 1.6, R('b0b4c0')); for (const x of [-9, 9]) c.rect(x - 2, 0, 5, 11, R('4a4654')); },
	vase(c, p) { c.blob(0, 12, 10, 12, 0, R(['4a80c0', 'c05a80', '50a090', 'd8a040'][p])); c.rect(-4, 23, 9, 8, R(['4a80c0', 'c05a80', '50a090', 'd8a040'][p])); c.rect(-6, 30, 13, 3, R('f4ecd8')); px(c, -8, 12, 17, 2, 0xf4ecd8); for (let i = 0; i < 5; i++) px(c, -7 + i * 4, 8 + (i & 1) * 2, 2, 2, 0xf4ecd8); },
	vent(c) { c.rect(-16, 2, 32, 28, R('9098a8')); for (let i = 0; i < 5; i++) px(c, -12, 7 + i * 4, 25, 2, 0x3a4050); for (const [x, y] of [[-14, 4], [13, 4], [-14, 27]]) c.set(x, y, 0x3a4050); },
	gate(c) { c.rect(-7, 0, 14, 34, R('a0a8b8')); c.rect(-9, 33, 18, 6, R('c8ccd8')); px(c, -5, 24, 10, 4, 0xe84848); for (const a of [-0.3, 0.5, 1.3]) c.limb(0, 28, Math.cos(a) * 20, 28 + Math.sin(a) * 16, 1.5, 1.5, R('e0e4ec')); },
};
export const SHOT_ART = {
	duck(c) { c.blob(-1, 5, 8, 5.5, 0, R('f8d030')); c.blob(5, 11, 5, 5, 0, R('f8d030')); c.limb(9, 10, 12, 10, 1.8, 1, R('f08030')); c.set(6, 12, 0x201018); c.set(6, 13, 0x201018); c.limb(-7, 7, -10, 9, 2, 1, R('f8d030')); },
	bubble(c) { for (let a = 0; a < 6.28; a += 0.04) for (const [r, q] of [[13, 0xa0e8f8], [12, 0x60b8e0]]) c.set(Math.cos(a) * r, Math.sin(a) * r, q); px(c, -7, 5, 3, 2, 0xffffff); px(c, -8, 3, 2, 2, 0xffffff); px(c, 6, -7, 3, 1, 0xd0f4fc); },
	frog(c) { c.blob(0, 6, 9, 6, 0, R('58a840')); for (const x of [-4, 5]) { c.blob(x, 13, 3, 3, 0, R('f4f4e8')); c.set(x + 1, 13, 0x201018); c.set(x + 1, 12, 0x201018); } c.limb(-8, 2, -11, 0, 2.4, 1.6, R('4a9038')); c.limb(7, 2, 11, 0, 2.4, 1.6, R('4a9038')); px(c, -2, 5, 7, 1, 0x2a5020); },
	router(c) { c.rect(-10, 0, 20, 6, R('34384a')); c.limb(-7, 6, -9, 18, 1, 0.8, R('26222e')); c.limb(7, 6, 9, 18, 1, 0.8, R('26222e')); px(c, -6, 2, 2, 2, 0x40f090); px(c, -2, 2, 2, 2, 0x40f090); px(c, 2, 2, 2, 2, 0xf0a030); },
	spark(c) { c.blob(0, 0, 5, 5, 0, R('70e8f8'), 0x2050a0); px(c, -1, -1, 3, 3, 0xffffff); for (const [x, y] of [[-8, 4], [7, 6], [5, -8], [-6, -7]]) c.line(0, 0, x, y, 0xc0f8ff); },
	bomb(c) { c.blob(0, 7, 7, 7, 0, R('3a3648')); c.limb(3, 14, 6, 18, 1, 1, R('c89058')); px(c, 6, 18, 3, 3, 0xffd050); },
	bolt(c) { c.poly([[2, 34], [10, 34], [4, 18], [11, 18], [-3, -6], [1, 12], [-7, 12]], R('ffe860'), 0x8a4a10); },
	paper(c) { c.poly([[-9, 4], [6, 7], [10, -3], [-5, -6]], R('fcf8ec')); c.line(-5, 2, 4, 4, 0x9098a8); c.line(-4, -1, 5, 1, 0x9098a8); },
	staple(c) { c.line(-6, 0, 6, 0, 0xf4f8fc); c.line(-6, -1, 6, -1, 0x8a90a0); c.line(6, 0, 6, -3, 0xf4f8fc); c.line(-6, 0, -6, -3, 0xf4f8fc); px(c, -14, 0, 6, 1, 0xf8e8c0); },
	parcel(c) { c.rect(-9, 0, 18, 15, R('c8985a')); px(c, -1, 0, 3, 15, 0xd84040); px(c, -9, 6, 18, 3, 0xd84040); },
	bucket(c) { c.poly([[-9, 14], [9, 14], [6, 0], [-6, 0]], R('50a0d0')); c.blob(0, 14, 8, 2.5, 0, R('90d8f0')); },
	soup(c) { c.poly([[-10, 9], [10, 9], [5, 0], [-5, 0]], R('f0ece0')); c.blob(0, 10, 9, 3, 0, R('d86830')); px(c, -5, 15, 1, 4, 0xf8e0c0); px(c, 2, 16, 1, 4, 0xf8e0c0); },
	tape(c) { for (let i = -12; i < 12; i++) c.blob(i, Math.sin(i / 3) * 3, 2, 2.4, 0, R('d83848')); },
	golf(c) { c.blob(0, 0, 4, 4, 0, R('fcfcf8')); c.set(-1, 1, 0xb0b4c0); c.set(1, -1, 0xb0b4c0); },
	crate(c) { c.rect(-17, 0, 34, 30, R('b07a42')); c.line(-14, 3, 13, 26, 0x7a4e24); c.line(-14, 26, 13, 3, 0x7a4e24); px(c, -17, 13, 34, 3, 0x8a5a2c); },
	gavel(c) { c.limb(-16, 0, 2, 0, 1.6, 1.6, R('8a5a34')); c.limb(6, -10, 6, 10, 6, 6, R('a86c3c')); },
	coinshot(c) { c.blob(0, 0, 6, 6, 0, R('f8c838')); px(c, -1, -3, 2, 7, 0xa87010); },
	fog(c) { for (const [x, y, r] of [[-20, 8, 13], [18, 10, 14], [0, 16, 17], [-6, 5, 12], [30, 4, 9]]) for (let i = 0; i < 6.3; i += 0.02) for (let k = 0; k < r; k += 1) if ((Math.round(x + Math.cos(i) * k) + Math.round(y + Math.sin(i) * k)) & 1) c.set(x + Math.cos(i) * k, y + Math.sin(i) * k, k > r * 0.6 ? 0xc8dcec : 0xeef6fc); },
};
export const PICK_ART = {
	coin(c, f) { const w = [5, 3.6, 1.4, 3.6][f]; c.blob(0, 5, w, 5, 0, R('f8c838')); if (w > 2) px(c, 0, 3, 1, 5, 0xa87010); },
	cash(c) { c.poly([[-10, 3], [8, 0], [11, 7], [-7, 10]], R('6ab868')); c.poly([[-2, 1], [2, 1], [4, 9], [0, 9]], R('f4ecd8'), -1); },
	donut(c) { c.blob(0, 6, 9, 6, 0, R('e8a858')); c.blob(0, 8, 8, 4.4, 0, R('f080a8'), -1); c.blob(0, 7, 2.6, 1.6, 0, R('6a3a28')); for (const [x, y] of [[-5, 9], [4, 10], [6, 7], [-3, 6]]) c.set(x, y, 0xfffce0); },
	lunch(c) { c.poly([[-9, 18], [9, 18], [10, 0], [-10, 0]], R('c89a60')); px(c, -9, 14, 18, 1, 0x8a6030); px(c, -5, 5, 11, 6, 0xf4ecd8); px(c, -3, 7, 7, 1, 0x603020); },
	coffee(c) { c.poly([[-6, 15], [6, 15], [4, 0], [-4, 0]], R('f4f0e8')); c.rect(-7, 14, 14, 3, R('5a3a2a')); px(c, -5, 5, 10, 5, 0x9a6038); },
	envelope(c) { c.rect(-14, 1, 28, 18, R('f8ecc8')); c.line(-14, 18, 0, 8, 0xb08a48); c.line(13, 18, 0, 8, 0xb08a48); c.blob(0, 9, 4, 4, 0, R('d83040')); px(c, 0, 8, 1, 3, 0xffd8a0); },
	token(c) { c.blob(0, 7, 7, 7, 0, R('b080f0')); px(c, -1, 3, 2, 9, 0xf0e4ff); px(c, -4, 6, 8, 2, 0xf0e4ff); },
};
export const BOT_ART = {
	drone(c, f, st) { c.limb(-16, 14, 16, 14, 1.3, 1.3, R('50566a')); for (const x of [-16, 16]) { c.limb(x, 14, x, 18, 1.4, 1.4, R('8a90a4')); if (f & 1) c.limb(x - 10, 19, x + 10, 19, 0.8, 0.8, R('d8dce8')); else c.limb(x - 5, 20, x + 5, 18, 0.8, 0.8, R('d8dce8')); } c.blob(0, 11, 11, 8, 0, R(st === 1 ? 'e87058' : 'd8dce8')); c.blob(4, 10, 4.4, 4.4, 0, R('26304a')); px(c, 4, 10, 2, 2, st === 1 ? 0xff4040 : 0x60e8f8); c.limb(-5, 4, -7, 0, 1, 1, R('50566a')); c.limb(6, 4, 8, 0, 1, 1, R('50566a')); },
	vacuum(c, f, st) { c.blob(0, 8, 18, 8, 0, R(st === 1 ? 'e87058' : 'e4e8ee')); c.rect(-17, 3, 34, 4, R('3a3e50')); c.blob(2, 13, 7, 4, 0, R('4a5068')); px(c, 3, 13, 3, 2, st === 1 ? 0xff3030 : 0x50f0a0); for (let i = 0; i < 4; i++) c.line(-12 + i * 8, 2, -14 + i * 8 + (f & 1) * 3, 0, 0x26222e); },
	rack(c, f) { c.rect(-18, 0, 36, 78, R('2c3650')); for (let j = 0; j < 9; j++) { c.rect(-14, 5 + j * 8, 28, 4, R('4a5878'), -1); for (let i = 0; i < 4; i++) px(c, -12 + i * 4, 6 + j * 8, 2, 2, (i * 3 + j * 5 + f * 7) % 4 ? 0x40f0a0 : 0xf05040); } },
	mainframe(c, f, st) {
		c.rect(-44, 0, 88, 106, R('3a4668')); c.rect(-40, 4, 18, 96, R('2a3350')); c.rect(24, 4, 17, 96, R('2a3350')); for (let j = 0; j < 11; j++) for (const x of [-37, -31, 28, 34]) px(c, x, 9 + j * 8, 4, 3, (x * 3 + j * 5 + f * 11 + 200) % 5 > 1 ? 0x40f0a0 : 0xf0b040);
		c.rect(-19, 44, 40, 46, R('141a28')); const q = st === 2 ? 0x4060a0 : st === 1 ? 0xff5040 : 0x50f0d0; for (let y = 0; y < 40; y++) for (let x = 0; x < 34; x++) if ((y & 1) === 0) c.set(-16 + x, 47 + y, st === 1 ? 0x3a1018 : 0x103038);
		if (st === 2) { for (const x of [-9, 6]) { c.line(x, 72, x + 5, 78, q); c.line(x, 78, x + 5, 72, q); } px(c, -6, 56, 14, 2, q); } else { px(c, -10, 70, 6, st === 1 ? 5 : 9, q); px(c, 6, 70, 6, st === 1 ? 5 : 9, q); if (st === 1) { c.line(-12, 80, -4, 76, q); c.line(14, 80, 6, 76, q); px(c, -8, 53, 18, 8, q); px(c, -6, 55, 14, 3, 0x3a1018); } else { px(c, -7, 56, 16, 2, q); px(c, -9, 58, 2, 2, q); px(c, 9, 58, 2, 2, q); } }
		for (let i = 0; i < 7; i++) px(c, -17, 10 + i * 4, 36, 2, 0x26304a); c.rect(-30, 105, 14, 6, R('8a90a4')); c.rect(12, 105, 14, 6, R('8a90a4')); c.blob(0, 109, 5, 5, 0, R(f & 1 ? 'ff5040' : '8a2030'));
	},
	forklift(c) { const Y = R('f0b828'), K = R('34303e'); c.rect(-34, 8, 46, 20, Y); c.rect(-30, 28, 4, 34, K); c.rect(6, 28, 4, 34, K); c.rect(-32, 60, 44, 4, K); c.rect(14, 2, 5, 60, K); c.rect(18, 3, 28, 4, R('8a90a4')); c.rect(-10, 28, 12, 10, K); c.blob(-23, 7, 8, 8, 0, K); c.blob(4, 7, 8, 8, 0, K); c.blob(-23, 7, 3, 3, 0, R('a0a0ac')); c.blob(4, 7, 3, 3, 0, R('a0a0ac')); },
	car(c, p) { const q = R(['4a80b0', 'b04a4a', '5a9a68', 'e0d8c8'][p]); c.rect(-52, 8, 104, 18, q); c.poly([[-34, 26], [30, 26], [20, 44], [-20, 44]], q); c.poly([[-28, 27], [-2, 27], [-2, 41], [-17, 41]], R('26304a')); c.poly([[2, 27], [24, 27], [17, 41], [2, 41]], R('26304a')); for (const x of [-32, 32]) { c.blob(x, 8, 10, 10, 0, R('26222e')); c.blob(x, 8, 4, 4, 0, R('a0a0ac')); } px(c, -51, 17, 4, 5, 0xfff0a0); px(c, 48, 17, 3, 5, 0xff5040); },
};
export const propArt = (id, p) => art('p' + id + p, (c) => PROP_ART[id](c, p));
export const shotArt = (id) => art('s' + id, SHOT_ART[id]);
export const pickArt = (id, f = 0) => art('i' + id + f, (c) => PICK_ART[id](c, f));
export const botArt = (id, f = 0, st = 0) => art('b' + id + f + '_' + st, (c) => BOT_ART[id](c, f, st));
// The same picture in one flat colour: for flashes, frost, elites' rims.
const tint = new Map(); let n = 0;
export function tinted(s, col) { let m = tint.get(col); if (!m) tint.set(col, (m = new WeakMap())); let c = m.get(s); if (c) return c; c = document.createElement('canvas'); c.width = s.w; c.height = s.h; const g = c.getContext('2d'); g.drawImage(s.f, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, s.w, s.h); m.set(s, c); n++; return c; }
