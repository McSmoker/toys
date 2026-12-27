import { m } from '../make.js';
// Upright and unhurried. One hand stays in the pocket until it is worth taking out. Long legs, small gestures.
export default { id: 'vivian', name: 'Vivian Lau', hp: 1000, walk: 21, back: 21, run: 46, jump: 80, hop: 54, dash: 56, bdash: 66, grav: 39, w: 11, h: 64, ch: 44,
	pot: 0, // on the shelf (Anne: interesting, but hard to do). 1 brings the raise back, with its tests and the combos in 'potCombos'.
	rule: 'After You', how: 'Twice down is a taunt. Get hit during it and she hits back and sends them up, ready to follow.',
	potCombos: [
		{ n: 'Small Blind', seq: 'J J K DJ J J K L BJ' },
		{ n: 'Double Down', seq: 'J K DK jump J K jump J K BJ' },
		{ n: 'House Money', seq: 'vJ vK DJ J J K vL jump J K BJ' },
		{ n: 'High Roller', seq: 'J K vL jump J J K jump J K DJ J K BJ' }],
	combos: [
		{ n: 'Full House', seq: 'J K L vL jump J K L' },
		{ n: 'Straight', seq: 'J J K L vL jump J K jump J K L' },
		{ n: 'Under the Counter', seq: 'vJ vK L vL jump J K jump J K BJ' }],
	moves: {
		W1: m('Ante', 'vflick', 5, 3, 7, [4, 47, 34, 50], 26, { st: 16, bs: 11, kx: 15, hs: 5, v: [[2, 8]] }),
		W2: m('Call', 'vback', 5, 3, 8, [4, 48, 36, 58], 28, { st: 17, bs: 11, kx: 15, hs: 5, v: [[2, 16]] }),
		W3: m('Check', 'vpalm', 5, 3, 10, [4, 47, 28, 50], 30, { st: 18, bs: 12, kx: 18, hs: 6, v: [[2, 18]] }),
		M: m('Side Bet', 'vkick', 8, 4, 13, [6, 60, 24, 52], 55, { st: 21, bs: 15, kx: 22, hs: 9, sh: 1, v: [[4, 16]] }),
		H: m('Heel Turn', 'vheel', 11, 4, 18, [6, 62, 28, 66], 80, { st: 26, bs: 18, kx: 26, hs: 13, sh: 2, v: [[4, 34]] }),
		O: m('Read Your Tell', 'vaxe', 20, 4, 16, [4, 50, 6, 74], 72, { lv: 'O', st: 27, bs: 16, kx: 16, hs: 10, sh: 2, v: [[12, 24]] }),
		cW: m('Under the Table', 'vtoe', 5, 3, 8, [4, 48, 0, 16], 24, { lv: 'L', st: 16, bs: 11, kx: 15, hs: 5, low: 1 }),
		cM: m('Loose Change', 'vsweep', 7, 5, 14, [4, 62, 0, 16], 48, { lv: 'L', st: 21, bs: 14, kx: 19, hs: 9, sh: 1, low: 1 }),
		cH: m('Raise the Roof', 'vrise', 8, 5, 20, [-2, 44, 14, 92], 68, { st: 42, bs: 17, kx: 9, ky: 88, pop: 88, hs: 10, sh: 2, jc: 1, v: [[4, 20]] }),
		aW: m('Tip', 'vaflick', 5, 5, 7, [0, 45, 12, 56], 25, { lv: 'O', st: 18, bs: 12, kx: 11, pop: 36, hs: 5 }),
		aM: m('Cut the Deck', 'vakick', 6, 6, 9, [0, 56, 4, 42], 44, { lv: 'O', st: 21, bs: 14, kx: 12, pop: 38, hs: 8, sh: 1 }),
		aH: m('Fold', 'vaheel', 8, 6, 13, [0, 48, -12, 60], 72, { lv: 'O', st: 27, bs: 17, kx: 14, pop: -90, spike: 1, kd: 1, hs: 11, sh: 2 }),
		T: m('May I', 'vgrab', 4, 3, 19, [0, 32, 10, 54], 0, { grab: 1 }),
		TF: m('This Way, Please', 'vthrow', 13, 2, 15, [0, 0, 0, 0], 105, { kx: 66, ky: 40, kd: 1, st: 60, hs: 10, sh: 2 }),
		TB: m('Mind the Step', 'vthrowb', 14, 2, 15, [0, 0, 0, 0], 105, { kx: -56, ky: 60, kd: 1, st: 60, hs: 10, sh: 2 }),
		aT: m('House Rules', 'vgrab', 4, 4, 12, [0, 36, 4, 62], 0, { grab: 1, air: 1 }),
		aTF: m('House Rules', 'vaheel', 10, 3, 14, [0, 0, 0, 0], 105, { kx: 14, ky: -110, kd: 1, st: 60, hs: 12, sh: 3 }),
		SU: m('Thirteen Orphans', 'vwall', 9, 50, 30, null, 0, { inv: [0, 14], pr: [...Array(12)].map((_, i) => [10 + i * 4, 'orphan', 20, 22 + (i * 17) % 34, 96, 0]).concat([[60, 'orphanx', 22, 34, 96, 0]]) }),
		F: [
			m('Discard', 'vdeal', 8, 2, 21, null, 0, { pr: [[8, 'tile', 24, 42, 72, 0]] }),
			m('Discard: Three of a Kind', 'vfan', 11, 2, 23, null, 0, { pr: [[11, 'tiles', 22, 30, 62, -5], [11, 'tiles', 24, 42, 64, 8], [11, 'tiles', 22, 54, 60, 24]] }),
			m('Discard: The Great Wall', 'vwall', 13, 3, 24, null, 0, { cost: 1, pr: [[13, 'wall', 24, 30, 24, 0]] })],
		B: [
			m('Cash Out', 'vslap', 8, 4, 22, [0, 52, 0, 62], 62, { cash: 1, st: 44, bs: 16, kx: 34, ky: 52, pop: 46, kd: 1, hs: 13, sh: 3, v: [[3, 26]] }),
			m('Cash Out: Reach Across', 'vslap', 12, 5, 23, [0, 62, 0, 72], 78, { cash: 1, st: 50, bs: 17, kx: 44, ky: 56, pop: 50, kd: 1, hs: 14, sh: 3, v: [[4, 66], [13, 10]] }),
			m('Cash Out: House Always Wins', 'vslap', 9, 8, 26, [-40, 84, 0, 110], 120, { cash: 1, cost: 1, inv: [0, 12], st: 60, bs: 20, kx: 20, ky: 96, pop: 90, kd: 1, hs: 16, sh: 3, v: [[3, 30]] })],
		D: [ // in a combo: raise. The three differ in what can come next.
			m('Raise', 'vraise', 5, 3, 14, [0, 56, 8, 70], 14, { pot: 1, go: 8, st: 21, bs: 12, kx: 6, pop: 48, hs: 6, v: [[1, 26]] }),
			m('Raise: Under Pressure', 'vraise', 7, 3, 16, [0, 58, 0, 80], 20, { pot: 1, go: 10, st: 46, bs: 12, kx: 9, ky: 86, pop: 86, hs: 8, sh: 1, v: [[1, 30]] }),
			m('Raise: All In', 'vraise', 7, 4, 16, [0, 64, 0, 90], 30, { cost: 1, pot: 1, stake: 60, go: 10, st: 60, bs: 14, kx: 4, ky: -90, pop: -100, spike: 1, gb: 1, hs: 12, sh: 2, v: [[1, 34]] })],
		N: [ // on its own: a taunt that dares them in and catches a careless hit
			m('After You', 'vtaunt', 4, 24, 14, null, 0, { ctr: [3, 26], ans: 'X' }),
			m('After You: Take Your Time', 'vtaunt', 5, 40, 16, null, 0, { ctr: [4, 42], ans: 'X' }),
			m('After You: I Insist', 'vtaunt', 2, 34, 12, null, 0, { cost: 1, ctr: [1, 34], ans: 'X2' })],
		X: m('Thank You', 'vback', 5, 5, 14, [-10, 64, 0, 76], 60, { inv: [0, 10], st: 44, bs: 16, kx: 12, ky: 76, pop: 76, hs: 11, sh: 2, jc: 1, v: [[1, 40]] }),
		X2: m('Thank You So Much', 'vheel', 5, 6, 14, [-30, 74, 0, 90], 100, { inv: [0, 12], st: 60, bs: 18, kx: 10, ky: 92, pop: 92, hs: 14, sh: 3, jc: 1, v: [[1, 50]] }),
		aF: [
			m('Discard, dropped', 'vdeal', 7, 2, 12, null, 0, { hang: 24, pr: [[7, 'tile', 20, 28, 62, -34]] }),
			m('Discard, scattered', 'vfan', 9, 2, 13, null, 0, { hang: 30, pr: [[9, 'tiles', 20, 26, 62, -20], [9, 'tiles', 20, 26, 52, -36], [9, 'tiles', 20, 26, 38, -50]] }),
			m('Discard, walled off', 'vwall', 11, 3, 14, null, 0, { cost: 1, hang: 40, pr: [[11, 'wall', 22, 16, 34, -10]] })],
		aB: [
			m('Cash Out, coming down', 'vaslap', 7, 8, 12, [0, 50, -16, 54], 62, { cash: 1, hang: 10, st: 50, bs: 16, kx: 20, pop: -100, spike: 1, kd: 1, hs: 13, sh: 3 }),
			m('Cash Out, from the top', 'vaslap', 9, 30, 14, [-4, 52, -20, 54], 78, { cash: 1, lv: 'O', st: 50, bs: 17, kx: 14, pop: -110, spike: 1, kd: 1, hs: 14, sh: 3, v: [[8, 30, -84]], land: 1 }),
			m('Cash Out, the whole table', 'vaslap', 6, 10, 14, [-40, 80, -40, 80], 120, { cash: 1, cost: 1, inv: [0, 12], hang: 30, st: 60, bs: 20, kx: 12, pop: -120, spike: 1, kd: 1, hs: 16, sh: 3 })],
		aD: [
			m('Raise, mid-air', 'varaise', 5, 4, 12, [0, 50, -4, 64], 14, { pot: 1, hang: 22, go: 8, st: 34, kx: 6, pop: 44, hs: 6 }),
			m('Raise, higher', 'varaise', 6, 4, 13, [0, 54, -10, 70], 20, { pot: 1, hang: 46, go: 9, st: 44, kx: 7, pop: 68, hs: 8, sh: 1 }),
			m('Raise, all in', 'varaise', 6, 5, 14, [-10, 60, -20, 80], 30, { cost: 1, pot: 1, stake: 60, hang: 50, go: 9, st: 56, kx: 5, pop: 74, hs: 12, sh: 2 })],
	} };
