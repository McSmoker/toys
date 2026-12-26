import { m } from '../make.js';
// Hotfix: a special that hits cancels into a different special, each once per combo.
export default { id: 'anne', name: 'Anne', job: 'Software', type: 'wild', hp: 200, walk: 21, run: 40, jump: 59, w: 1, hotfix: 1, free: 1,
	rule: 'Hotfix: a special that hits cancels into a different special, each once per combo.',
	how: 'All-rounder. Hit with anything, then patch it with a special, and patch that with another.',
	ai: { far: ['FJ', 'FK', 'FJ'], mid: ['BK', 'BK FJ', 'FJ'], crowd: ['BK', 'DK', 'BJ DK'], up: ['DJ BJ', 'DK', 'jump J K BK'] },
	combos: [
		{ n: 'Hotfix', seq: 'J J K L BJ FJ DK' },
		{ n: 'Rolling Release', seq: 'J J K FK BJ DK' },
		{ n: 'Friday Deploy', seq: 'J K ^L jump J K BK' },
		{ n: 'Scope Creep', seq: 'J J K FJ BK DL', pow: 1 }],
	moves: {
		W1: m('Ping', 'jab', 4, 3, 7, [6, 40, 28, 56], 4, 'L', 10, 0, { v: [[2, 14]] }),
		W2: m('Pong', 'cross', 4, 3, 8, [6, 44, 26, 56], 4, 'L', 12, 0, { v: [[2, 20]] }),
		W3: m('Merge', 'hook', 5, 3, 10, [4, 44, 24, 58], 5, 'L', 12, 0, { v: [[2, 24]] }),
		WE: m('Force Push', 'thrust', 7, 4, 15, [6, 52, 16, 56], 10, 'K', 58, 34, { v: [[4, 40]], hs: 4 }),
		M1: m('Stack Trace', 'roundkick', 7, 4, 13, [4, 52, 16, 64], 8, 'H', 14, 0, { v: [[3, 30]], hs: 2 }),
		H1: m('Stack Smash', 'haymaker', 10, 4, 19, [4, 56, 8, 66], 13, 'K', 16, 36, { v: [[5, 36]], hs: 5 }),
		HU: m('Pop the Stack', 'upper', 7, 5, 20, [0, 42, 10, 86], 9, 'U', 9, 70, { v: [[3, 22]], hs: 4, jc: 1 }),
		BK: m('Rollback', 'backfist', 6, 4, 14, [2, 44, 24, 60], 8, 'H', 24, 0, {}),
		RW: m('Fast Forward', 'dashpunch', 5, 7, 13, [4, 44, 24, 56], 8, 'H', 26, 0, { v: [[1, 52], [12, 20]] }),
		RH: m('Slide Deploy', 'slide', 5, 14, 14, [0, 40, 0, 26], 10, 'U', 20, 58, { v: [[1, 56], [16, 20]], z: 16, jc: 1 }),
		AW1: m('Hover State', 'airkick', 4, 6, 6, [0, 42, -4, 50], 5, 'L', 10, 22, { air: 1 }),
		AW2: m('Double Click', 'airhook', 4, 5, 7, [0, 42, 4, 60], 5, 'L', 10, 24, { air: 1 }),
		AM: m('Drag and Drop', 'dropkick', 5, 6, 9, [0, 48, -4, 54], 8, 'L', 12, 28, { air: 1, hs: 1 }),
		AH: m('Drop Table', 'axe', 6, 7, 11, [0, 46, -18, 54], 12, 'S', 16, -70, { air: 1, hs: 5 }),
		AT: m('Air Drop', 'slam', 4, 5, 14, [0, 40, -16, 60], 17, 'S', 26, -90, { hs: 7, wv: 0 }),
		PM: m('Knee Jerk', 'knee', 5, 3, 9, [0, 34, 10, 50], 5, 'N', 0, 0, {}),
		TF: m('Cut & Paste', 'throwf', 10, 2, 14, [], 14, 'K', 90, 42, {}),
		TB: m('Undo', 'throwb', 12, 2, 14, [], 14, 'K', 90, 46, {}),
		TS: m('Print Screen', 'slam', 16, 3, 18, [], 22, 'S', 10, -70, { wv: 46 }),
		SU: m('It Works on My Machine', 'barrage', 12, 66, 26, [0, 82, 0, 90], 7, 'L', 5, 12, { rh: 6, z: 34, i: [0, 90], fin: ['W', 30, 100, 60], pr: [[20, 'duck', 24, 50, 66, 14], [40, 'duck', 24, 36, 66, 4], [60, 'duck', 24, 60, 66, 20]] }),
		DA: m('Patch', 'elbow', 4, 4, 12, [0, 38, 18, 54], 7, 'H', 20, 0, { v: [[1, 40]] }),
		WK: m('Reboot', 'spin', 5, 8, 14, [-36, 40, 0, 50], 7, 'K', 46, 30, { i: [0, 13], z: 22 }),
		F: [ // one duck, a skipping duck that trips people up, the duck
			m('Rubber Duck', 'throwitem', 7, 2, 21, [], 0, 'N', 0, 0, { pr: [[7, 'duck', 22, 36, 66, 6]] }),
			m('Rubber Duck: Skipping', 'throwitem', 11, 2, 25, [], 0, 'N', 0, 0, { pr: [[11, 'duckm', 24, 30, 84, 22]] }),
			m('Rubber Duck: Senior', 'overhead', 15, 3, 24, [], 0, 'N', 0, 0, { pr: [[15, 'duckh', 26, 26, 34, 20]] })],
		B: [ // a turn on the spot, a rush through the room, there and back again
			m('Sprint Review', 'spinfwd', 5, 9, 22, [-34, 42, 6, 62], 5, 'L', 9, 16, { v: [[2, 26], [12, 6]], rh: 4, z: 20 }),
			m('Sprint Review: Extended', 'spinfwd', 7, 21, 25, [-12, 42, 6, 64], 4, 'L', 24, 18, { v: [[4, 50], [26, 10]], rh: 5, z: 20, ar: [4, 26], fin: ['H', 7, 14, 26] }),
			m('Sprint Review: Retrospective', 'spinfwd', 8, 40, 22, [-30, 44, 0, 70], 5, 'L', 16, 20, { v: [[4, 66], [24, -66], [44, 4]], rh: 5, z: 26, ar: [2, 48], hs: 1, fin: ['U', 14, 6, 76] })],
		D: [ // a knee-high uppercut, one that takes them along, the whole system
			m('Kernel Panic', 'uppercutj', 4, 6, 24, [0, 38, 4, 80], 9, 'U', 8, 60, { v: [[3, 10, 34]], hs: 3, fall: 1, both: 1 }),
			m('Kernel Panic: Core Dump', 'uppercutj', 5, 15, 26, [0, 42, 4, 94], 5, 'U', 9, 62, { v: [[4, 14, 62]], rh: 5, i: [0, 7], fall: 1 }),
			m('Kernel Panic: Blue Screen', 'flipkick', 6, 24, 24, [-30, 48, -6, 104], 5, 'U', 6, 58, { v: [[5, 12, 78]], rh: 5, z: 26, i: [0, 16], fin: ['S', 16, 26, -90], hs: 1, fall: 1 })],
		aF: [
			m('Rubber Duck, dropped', 'throwitem', 6, 2, 9, [], 0, 'N', 0, 0, { hang: 14, pr: [[6, 'duck', 16, 24, 48, -30]] }),
			m('Rubber Duck, bounced', 'throwitem', 8, 2, 11, [], 0, 'N', 0, 0, { hang: 22, pr: [[8, 'duckm', 16, 24, 40, -60]] }),
			m('Rubber Duck, delegated', 'overhead', 10, 3, 14, [], 0, 'N', 0, 0, { hang: 30, pr: [[10, 'duckh', 18, 16, 26, -20]] })],
		aB: [
			m('Crash to Desktop', 'dive', 5, 30, 10, [-4, 36, -14, 44], 10, 'K', 14, 34, { v: [[4, 44, -70]], land: 1 }),
			m('Crash to Desktop: Fatal', 'dive', 7, 30, 13, [-6, 38, -16, 46], 14, 'S', 14, -70, { v: [[6, 20, -110]], land: 1, wv: 40 }),
			m('Crash to Desktop: Meltdown', 'spinfwd', 7, 44, 15, [-32, 44, -14, 60], 5, 'L', 14, -10, { v: [[5, 52, -34]], rh: 5, land: 1, wv: 74, z: 26, ar: [0, 50] })] } };
