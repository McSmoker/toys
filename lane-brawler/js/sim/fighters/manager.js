import { m } from '../make.js';
// The boss: the Night Manager, who closes the market. Always fought by two. Armour takes the first hits; when it is gone, or one of the
// three big moves is answered, there is a long opening. The three: Last Orders (both block at once), Closed Door (one keeps him busy in
// front, the other hits his back) and House Arrest (hit him until he lets your friend go).
export default { id: 'manager', name: 'The Night Manager', hp: 2500, armor: 12, walk: 14, back: 10, run: 30, jump: 70, hop: 50, dash: 38, bdash: 30, grav: 44, w: 18, h: 92, ch: 70, npc: 1,
	rule: '', how: '', combos: [],
	moves: {
		W1: m('Tab, Please', 'slap', 9, 3, 13, [4, 60, 40, 76], 30, { st: 18, bs: 13, kx: 22, hs: 6, v: [[5, 12]] }),
		W2: m('And the Other Tab', 'cross', 8, 3, 15, [4, 64, 40, 76], 32, { st: 18, bs: 13, kx: 24, hs: 7, sh: 1, v: [[4, 14]] }),
		M: m('Step Outside', 'sidekick', 13, 4, 20, [6, 72, 22, 66], 50, { st: 22, bs: 16, kx: 36, hs: 9, sh: 1, v: [[7, 18]] }),
		H: m('Out of Order', 'hipcheck', 16, 5, 26, [4, 62, 14, 86], 82, { st: 26, bs: 19, kx: 44, ky: 44, pop: 50, kd: 1, hs: 13, sh: 3, v: [[9, 36]] }),
		O: m('Final Notice', 'doublefist', 27, 4, 26, [4, 74, 4, 96], 90, { lv: 'O', st: 32, bs: 18, kx: 28, hs: 13, sh: 3, v: [[16, 26]] }),
		cW: m('Mind Your Feet', 'cjab', 9, 3, 13, [4, 56, 12, 46], 36, { lv: 'L', st: 17, bs: 12, kx: 20, hs: 6, low: 1 }),
		cM: m('Mop Up', 'sweep', 14, 4, 22, [4, 74, 0, 22], 56, { lv: 'L', st: 24, bs: 16, kx: 24, ky: 36, pop: 36, kd: 1, hs: 10, sh: 1, low: 1 }),
		cH: m('Upstairs', 'upper', 13, 5, 28, [0, 56, 18, 116], 80, { st: 38, bs: 18, kx: 18, ky: 78, pop: 78, hs: 12, sh: 2 }),
		aW: m('Heavy Hand', 'airelbow', 7, 8, 10, [0, 48, 4, 60], 45, { lv: 'O', st: 19, bs: 13, kx: 16, hs: 6 }),
		aM: m('Size Fourteen', 'flykick', 8, 9, 12, [0, 62, 0, 50], 70, { lv: 'O', st: 23, bs: 16, kx: 20, hs: 9, sh: 1 }),
		aH: m('Lights Out', 'flop', 10, 10, 18, [-10, 58, -10, 50], 95, { lv: 'O', st: 30, bs: 18, kx: 20, pop: -80, spike: 1, kd: 1, hs: 12, sh: 3 }),
		T: m('Come Here', 'grab', 14, 4, 30, [0, 50, 10, 80], 0, { grab: 1 }),
		TF: m('House Arrest', 'holdup', 170, 2, 24, [0, 0, 0, 0], 240, { duo: 4, kx: 70, ky: 60, kd: 1, st: 60, hs: 14, sh: 3 }),
		F: [m('Rent Is Due', 'shoulder', 24, 18, 30, [0, 54, 8, 86], 88, { st: 38, bs: 20, kx: 48, ky: 50, pop: 54, kd: 1, hs: 13, sh: 3, v: [[22, 66], [42, 12]] })],
		B: [m('Last Orders', 'groundpound', 96, 4, 40, [-600, 600, 0, 200], 190, { pair: 1, st: 50, kx: 40, ky: 70, pop: 70, kd: 1, hs: 14, sh: 3 })],
		D: [m('Closed Door', 'closed', 150, 6, 36, [-70, 96, 0, 90], 160, { shell: [6, 148], st: 44, bs: 24, kx: 60, ky: 56, pop: 60, kd: 1, hs: 14, sh: 3 })],
	} };
