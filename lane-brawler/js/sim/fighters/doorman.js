import { m } from '../make.js';
// The one enemy type. Broad, patient, slow to start and heavy when it lands. Everything he does can be seen coming.
export default { id: 'doorman', name: 'Doorman', hp: 620, walk: 17, back: 14, run: 36, jump: 78, hop: 58, dash: 44, bdash: 44, grav: 43, w: 14, h: 72, ch: 52, npc: 1,
	rule: '', how: '', combos: [],
	moves: {
		W1: m('Hand Up', 'slap', 7, 3, 10, [4, 48, 34, 58], 30, { st: 17, bs: 12, kx: 18, hs: 5, v: [[4, 10]] }),
		W2: m('Other Hand', 'cross', 6, 3, 12, [4, 50, 34, 58], 32, { st: 17, bs: 12, kx: 20, hs: 6, v: [[3, 14]] }),
		M: m('Step Back, Sir', 'sidekick', 11, 4, 16, [6, 54, 18, 50], 55, { st: 21, bs: 15, kx: 30, hs: 9, sh: 1, v: [[6, 18]] }),
		H: m('Shoulder Check', 'hipcheck', 14, 5, 22, [4, 46, 12, 66], 80, { st: 25, bs: 18, kx: 36, hs: 13, sh: 2, v: [[8, 34]] }),
		O: m('Closing Time', 'doublefist', 25, 4, 22, [4, 54, 4, 78], 95, { lv: 'O', st: 30, bs: 17, kx: 26, hs: 12, sh: 2, v: [[14, 24]] }),
		cW: m('Shoe Shine', 'cjab', 7, 3, 10, [4, 44, 14, 36], 26, { lv: 'L', st: 16, bs: 11, kx: 18, hs: 5, low: 1 }),
		cM: m('Wet Floor', 'sweep', 12, 4, 18, [4, 56, 0, 18], 55, { lv: 'L', st: 24, bs: 15, kx: 22, ky: 34, pop: 34, kd: 1, hs: 10, sh: 1, low: 1 }),
		cH: m('Coat Check', 'upper', 10, 5, 24, [0, 44, 16, 94], 75, { st: 36, bs: 17, kx: 16, ky: 76, pop: 76, hs: 10, sh: 2 }),
		aW: m('Elbow Room', 'airelbow', 6, 8, 8, [0, 38, 4, 50], 32, { lv: 'O', st: 18, bs: 12, kx: 14, hs: 5 }),
		aM: m('Big Shoes', 'flykick', 7, 9, 10, [0, 50, 0, 40], 55, { lv: 'O', st: 22, bs: 15, kx: 18, hs: 9, sh: 1 }),
		aH: m('Last Call', 'flop', 9, 10, 14, [-6, 46, -10, 40], 78, { lv: 'O', st: 28, bs: 17, kx: 18, pop: -80, spike: 1, kd: 1, hs: 11, sh: 2 }),
		T: m('A Word', 'grab', 6, 3, 22, [0, 34, 10, 60], 0, { grab: 1 }),
		TF: m('Out You Go', 'throwf', 14, 2, 18, [0, 0, 0, 0], 115, { kx: 66, ky: 50, kd: 1, st: 60, hs: 11, sh: 2 }),
		TB: m('Back of the Queue', 'throwb', 16, 2, 18, [0, 0, 0, 0], 115, { kx: -60, ky: 54, kd: 1, st: 60, hs: 11, sh: 2 }),
		F: [m('Not on the List', 'shoulder', 16, 14, 24, [0, 42, 8, 66], 85, { st: 36, bs: 18, kx: 40, ky: 46, pop: 50, kd: 1, hs: 12, sh: 2, v: [[14, 62], [30, 10]] })],
		B: [m('Lower Your Voice', 'groundpound', 18, 4, 24, [-30, 66, 0, 26], 70, { lv: 'L', st: 40, bs: 17, kx: 14, ky: 60, pop: 60, kd: 1, hs: 11, sh: 3 })],
		D: [m('Dress Code', 'uppercutj', 7, 9, 30, [0, 44, 10, 98], 90, { inv: [0, 10], st: 40, bs: 18, kx: 20, ky: 72, pop: 70, kd: 1, hs: 11, sh: 2, v: [[6, 12, 48]], fall: 1 })],
	} };
