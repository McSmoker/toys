import { m } from '../make.js';
// Owns the floor. Puddles stay; he slides on them, everybody else loses their feet on them.
export default { id: 'gus', name: 'Gus', job: 'Facilities', type: 'power', hp: 215, walk: 17, run: 31, jump: 48, w: 2, hh: 64, cost: 90, prop: 'mop', slick: 1, grav: 84, ease: 34, wz: 12, lift: 11, jcup: 6, airsp: 1, dash: { v: 46, z: 22, len: 21, iv: 8, an: 'poles' },
	rule: 'Puddles stay on the floor: he glides on them, everybody else slips.',
	how: 'Wet the floor first. Then every little poke knocks somebody over, and every sweep goes twice as far.',
	ai: { far: ['FK', 'DK', 'FJ'], mid: ['FJ', 'BK', 'DJ'], crowd: ['BK', 'FL', 'BJ', 'DK'], up: ['DJ', 'BJ', 'J K'] },
	combos: [
		{ n: 'Wet Floor Sign', seq: 'J FJ K L DJ' },
		{ n: 'Mop-Up Operation', seq: 'FJ K DJ DJ' },
		{ n: 'Spring Cleaning', seq: 'J FJ J J K DJ FK DJ' }],
	moves: {
		W1: m('Dust', 'poleswing', 7, 4, 10, [0, 68, 8, 56], 6, 'L', 9, 0, { z: 20, fx: 'wet', v: [[4, 14]] }),
		W2: m('Wipe', 'poles', 7, 4, 11, [0, 70, 0, 44], 6, 'L', 9, 0, { z: 22, fx: 'wet', v: [[4, 16]] }),
		WE: m('Rinse', 'polespin', 9, 8, 17, [-60, 70, 4, 60], 11, 'K', 50, 36, { z: 28, fx: 'wet', hs: 3 }),
		M1: m('Clean Sweep', 'poles', 10, 6, 16, [-20, 80, 0, 40], 11, 'H', 12, 0, { z: 28, fx: 'wet', hs: 2, v: [[5, 20]] }),
		H1: m('Garbage Day', 'poleswing', 14, 6, 21, [-10, 82, 4, 72], 18, 'W', 90, 38, { z: 26, hs: 7, v: [[7, 26]] }),
		HU: m('Bucket Lift', 'polevault', 10, 6, 20, [0, 60, 2, 88], 11, 'U', 7, 68, { fx: 'wet', hs: 4, jc: 1 }),
		BK: m('Handle', 'poke', 6, 4, 14, [2, 66, 18, 50], 9, 'H', 28, 0, {}),
		RW: m('Zamboni', 'lunge', 7, 18, 15, [2, 68, 0, 36], 9, 'K', 40, 36, { v: [[1, 44], [25, 14]], fx: 'wet', z: 18 }),
		RH: m('Hammer Toss', 'polespin', 9, 22, 18, [-56, 68, 4, 62], 9, 'K', 58, 40, { v: [[2, 32], [30, 8]], rh: 11, z: 28 }),
		AW1: m('High Shelf', 'poleswing', 6, 7, 8, [-10, 64, -14, 54], 7, 'L', 11, 20, { air: 1, z: 18 }),
		AM: m('Dust the Lights', 'polespin', 7, 10, 10, [-50, 60, -10, 54], 9, 'K', 34, 30, { air: 1, z: 22, fx: 'wet' }),
		AH: m('Plunger', 'dive', 7, 30, 13, [-10, 38, -18, 38], 14, 'S', 10, -70, { air: 1, land: 1, v: [[6, 14, -80]], wv: 36, hs: 4 }),
		AT: m('Down the Drain', 'slam', 5, 5, 17, [0, 48, -20, 62], 20, 'S', 16, -96, { hs: 8 }),
		PM: m('Squeegee', 'knee', 6, 3, 10, [0, 34, 10, 50], 7, 'N', 0, 0, { fx: 'wet' }),
		TF: m('Take Out the Trash', 'throwf', 11, 2, 15, [], 17, 'K', 104, 46, {}),
		TB: m('Over the Shoulder', 'throwb', 12, 2, 15, [], 17, 'K', 98, 50, {}),
		TS: m('Compactor', 'slam', 18, 3, 19, [], 25, 'S', 6, -80, { wv: 54 }),
		SU: m('Deep Clean', 'polespin', 16, 80, 26, [-110, 116, 0, 76], 7, 'L', 10, 26, { rh: 8, z: 66, i: [0, 116], v: [[16, 20]], fx: 'wet', fin: ['W', 32, 110, 60] }),
		DA: m('Slip Hazard', 'poles', 6, 5, 15, [0, 68, 0, 26], 9, 'K', 24, 32, { z: 20, fx: 'wet' }),
		WK: m('Still On Shift', 'polespin', 7, 8, 16, [-56, 60, 0, 50], 9, 'K', 54, 30, { i: [0, 15], z: 26 }),
		F: [ // at his feet, over there, everywhere
			m('Spill', 'swing', 8, 3, 18, [], 0, 'N', 0, 0, { pr: [[8, 'bucket', 24, 26, 26, 6]] }),
			m('Spill: Aisle Nine', 'throwitem', 11, 2, 21, [], 0, 'N', 0, 0, { pr: [[11, 'bucket', 24, 44, 62, 30]] }),
			m('Spill: Flood', 'poleswing', 12, 8, 22, [-20, 90, 0, 60], 14, 'U', 14, 60, { z: 34, fx: 'wet', hs: 4, i: [0, 12], pr: [[13, 'bucket', 20, 20, 24, 6], [15, 'bucket', 30, 40, 64, 20], [17, 'bucket', 30, 44, 96, 34], [19, 'bucket', -20, 30, -40, 14]] })],
		B: [ // one turn, a long slide, the whole floor and wet all the way
			m('Floor Polish', 'polespin', 7, 10, 19, [-60, 68, 2, 60], 6, 'L', 10, 18, { v: [[5, 30], [18, 6]], rh: 5, z: 26 }),
			m('Floor Polish: Buffed', 'polespin', 9, 30, 21, [-60, 68, 2, 60], 5, 'L', 20, 18, { v: [[7, 44], [40, 6]], rh: 6, z: 28, ar: [6, 38], drag: 115, fin: ['K', 11, 80, 44] }),
			m('Floor Polish: Mirror Finish', 'polespin', 10, 54, 20, [-70, 78, 0, 70], 5, 'L', 22, 18, { v: [[7, 64], [66, 6]], rh: 6, z: 36, ar: [4, 64], drag: 120, soak: 1, i: [0, 12], fin: ['W', 18, 110, 50] })],
		D: [ // a squirt, a line to the wall, straight at the ground and up everybody goes
			m('Pressure Washer', 'cast', 7, 10, 18, [8, 92, 8, 56], 3, 'L', 16, 0, { rh: 3, z: 14, fx: 'wet', beam: 1, fin: ['H', 5, 24, 0], hang: 20, both: 1 }),
			m('Pressure Washer: Full Hose', 'cast', 10, 28, 20, [10, 178, 8, 58], 3, 'L', 30, 0, { rh: 5, z: 18, fx: 'wet', beam: 1, soak: 48, fin: ['K', 8, 90, 30], hang: 30 }),
			m('Pressure Washer: Burst Main', 'groundpound', 12, 30, 22, [-84, 90, 0, 110], 4, 'U', 2, 50, { rh: 6, z: 50, fx: 'wet', beam: 2, soak: 26, i: [0, 14], ar: [0, 40], hang: 40, fin: ['U', 14, 10, 84] })],
		aF: [
			m('Spill, overhead', 'throwitem', 7, 2, 13, [], 0, 'N', 0, 0, { hang: 12, pr: [[7, 'bucket', 16, 20, 24, -40]] }),
			m('Ceiling Tile', 'overhead', 8, 30, 15, [0, 66, -22, 62], 14, 'S', 10, -70, { land: 1, wv: 46, v: [[7, 16, -80]], hs: 4 }),
			m('Burst Pipe', 'overhead', 9, 30, 18, [-20, 76, -24, 66], 16, 'U', 10, 64, { land: 1, wv: 96, v: [[8, 20, -110]], fx: 'wet', z: 28, soak: 1, i: [0, 12], hs: 5 })] } };
