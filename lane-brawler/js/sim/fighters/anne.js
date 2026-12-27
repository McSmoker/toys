import { m } from '../make.js';
// Quick and direct. Leans in, bounces, swings with the whole body.
export default { id: 'anne', name: 'Anne', hp: 1000, walk: 24, back: 20, run: 50, jump: 84, hop: 58, dash: 62, bdash: 58, grav: 42, w: 11, h: 60, ch: 42,
	hotfix: 1, rule: 'Hotfix', how: 'A special that hits cancels into a different special, each once per combo.',
	combos: [
		{ n: 'Hello, World', seq: 'J K L vL jump J K L' },
		{ n: 'Hotfix', seq: 'J J K BK FJ DK' },
		{ n: 'Rolling Release', seq: 'vJ vK L FK BJ DL' },
		{ n: 'Friday Deploy', seq: 'J K vL jump J K BJ FJ DK' },
		{ n: 'Scope Creep', seq: 'J K vL jump J K jump J K BJ FJ DK' }],
	moves: {
		W1: m('Ping', 'jab', 4, 3, 7, [4, 42, 32, 50], 28, { st: 16, bs: 11, kx: 16, hs: 5, v: [[2, 10]] }),
		W2: m('Pong', 'cross', 4, 3, 8, [4, 45, 32, 50], 28, { st: 16, bs: 11, kx: 16, hs: 5, v: [[2, 18]] }),
		W3: m('Merge', 'hook', 5, 3, 10, [4, 44, 30, 52], 32, { st: 17, bs: 12, kx: 18, hs: 6, v: [[2, 20]] }),
		M: m('Stack Trace', 'roundkick', 7, 4, 13, [4, 50, 26, 58], 55, { st: 20, bs: 15, kx: 22, hs: 9, sh: 1, v: [[3, 26]] }),
		H: m('Stack Smash', 'haymaker', 10, 4, 19, [4, 54, 18, 58], 85, { st: 25, bs: 18, kx: 28, hs: 13, sh: 2, v: [[5, 36]] }),
		O: m('Force Push', 'overhead', 19, 4, 17, [4, 48, 6, 66], 75, { lv: 'O', st: 26, bs: 16, kx: 18, hs: 10, sh: 2, v: [[10, 26]] }),
		cW: m('Tab', 'cjab', 4, 3, 7, [4, 42, 14, 35], 24, { lv: 'L', st: 15, bs: 11, kx: 16, hs: 5, low: 1 }),
		cM: m('Trip Hazard', 'clow', 6, 4, 13, [4, 50, 0, 18], 48, { lv: 'L', st: 20, bs: 14, kx: 20, hs: 9, sh: 1, low: 1, v: [[3, 16]] }),
		cH: m('Pop the Stack', 'upper', 7, 5, 20, [-2, 42, 14, 86], 70, { st: 40, bs: 17, kx: 9, ky: 88, pop: 88, hs: 10, sh: 2, jc: 1, v: [[3, 22]] }),
		aW: m('Hover State', 'airhook', 4, 5, 7, [0, 42, 10, 54], 26, { lv: 'O', st: 17, bs: 12, kx: 11, pop: 36, hs: 5 }),
		aM: m('Drag and Drop', 'airkick', 5, 6, 9, [0, 48, 2, 46], 45, { lv: 'O', st: 20, bs: 14, kx: 12, pop: 38, hs: 8, sh: 1 }),
		aH: m('Drop Table', 'axe', 7, 6, 13, [0, 46, -10, 56], 75, { lv: 'O', st: 26, bs: 17, kx: 18, pop: -90, spike: 1, kd: 1, hs: 11, sh: 2 }),
		T: m('Cut', 'grab', 4, 3, 19, [0, 30, 10, 50], 0, { grab: 1 }),
		TF: m('Cut & Paste', 'throwf', 12, 2, 16, [0, 0, 0, 0], 110, { kx: 60, ky: 50, kd: 1, st: 60, hs: 10, sh: 2 }),
		TB: m('Undo', 'throwb', 14, 2, 16, [0, 0, 0, 0], 110, { kx: -60, ky: 54, kd: 1, st: 60, hs: 10, sh: 2 }),
		aT: m('Air Drop', 'grab', 4, 4, 12, [0, 34, 4, 60], 0, { grab: 1, air: 1 }),
		aTF: m('Air Drop', 'slam', 9, 3, 14, [0, 0, 0, 0], 110, { kx: 16, ky: -110, kd: 1, st: 60, hs: 12, sh: 3 }),
		SU: m('It Works on My Machine', 'barrage', 8, 56, 26, [0, 66, 4, 74], 22, { st: 32, bs: 22, kx: 4, pop: 24, hs: 3, sh: 1, rh: 5, inv: [0, 14], v: [[8, 20]], fin: { dmg: 110, ky: 80, kx: 46, pop: 80, kd: 1, hs: 14, sh: 3, st: 60 } }),
		F: [
			m('Rubber Duck', 'throwitem', 9, 2, 22, null, 0, { pr: [[9, 'duck', 22, 36, 44, 0]] }),
			m('Rubber Duck: Skipping', 'throwlow', 12, 2, 22, null, 0, { pr: [[12, 'duckm', 24, 22, 46, 10]] }),
			m('Rubber Duck: Senior', 'overhead', 13, 3, 24, null, 0, { cost: 1, pr: [[13, 'duckh', 22, 26, 21, 0]] })],
		B: [
			m('Sprint Review', 'spinfwd', 6, 10, 18, [-24, 42, 10, 58], 30, { st: 22, bs: 15, kx: 16, pop: 40, hs: 5, rh: 5, v: [[3, 44], [16, 0]] }),
			m('Sprint Review: Extended', 'spinfwd', 9, 20, 20, [-12, 42, 8, 60], 28, { st: 22, bs: 15, kx: 34, pop: 36, hs: 4, rh: 5, v: [[5, 52], [29, 8]], fin: { ky: 60, pop: 60, kx: 16, st: 36, hs: 8 } }),
			m('Sprint Review: Retrospective', 'spinfwd', 8, 36, 20, [-28, 44, 4, 66], 22, { cost: 1, st: 26, bs: 18, kx: 10, pop: 34, hs: 4, sh: 1, rh: 5, v: [[4, 58], [20, -40], [32, 50], [44, 0]], fin: { ky: 84, pop: 84, kx: 10, st: 46, hs: 10, sh: 2 } })],
		D: [
			m('Kernel Panic', 'uppercutj', 4, 7, 24, [0, 38, 6, 84], 80, { both: 1, inv: [0, 7], st: 40, bs: 17, kx: 14, ky: 68, pop: 68, hs: 10, sh: 2, v: [[3, 10, 46]], fall: 1 }),
			m('Kernel Panic: Core Dump', 'uppercutj', 6, 16, 26, [0, 42, 4, 88], 45, { both: 1, st: 40, bs: 17, kx: 15, ky: 72, pop: 66, hs: 6, sh: 1, rh: 5, v: [[4, 16, 70]], fall: 1 }),
			m('Kernel Panic: Blue Screen', 'flipkick', 6, 22, 24, [-26, 48, -4, 96], 32, { cost: 1, both: 1, inv: [0, 14], st: 44, bs: 20, kx: 12, ky: 78, pop: 70, hs: 5, sh: 1, rh: 5, v: [[5, 14, 82]], fall: 1, fin: { dmg: 70, spike: 1, pop: -110, ky: -110, gb: 1, kd: 1, st: 60, hs: 12, sh: 3 } })],
		aF: [
			m('Rubber Duck, dropped', 'throwitem', 7, 2, 12, null, 0, { hang: 26, pr: [[7, 'duck', 18, 24, 48, -30]] }),
			m('Rubber Duck, bounced', 'throwitem', 9, 2, 12, null, 0, { hang: 32, pr: [[9, 'duckm', 18, 24, 40, -40]] }),
			m('Rubber Duck, delegated', 'overhead', 11, 3, 14, null, 0, { cost: 1, hang: 40, pr: [[11, 'duckh', 22, 16, 26, -16]] })],
		aB: [
			m('Crash to Desktop', 'dive', 6, 30, 12, [-6, 38, -10, 40], 60, { lv: 'O', st: 30, bs: 16, kx: 18, ky: 44, pop: 44, hs: 9, sh: 1, v: [[5, 46, -60]], land: 1 }),
			m('Crash to Desktop: Fatal', 'dive', 8, 30, 14, [-6, 40, -12, 42], 85, { lv: 'O', st: 40, bs: 17, kx: 14, pop: -100, spike: 1, gb: 1, kd: 1, hs: 11, sh: 2, v: [[7, 24, -100]], land: 1 }),
			m('Crash to Desktop: Meltdown', 'spinfwd', 8, 40, 14, [-28, 44, -12, 58], 26, { cost: 1, lv: 'O', st: 34, bs: 18, kx: 24, pop: 10, hs: 4, sh: 1, rh: 5, v: [[6, 50, -26]], land: 1 })],
	} };
