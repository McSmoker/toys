import { m } from '../make.js';
// Weak by himself. His gadgets stay in the room, three at most, and a spark past any of them sets them all off.
export default { id: 'marv', name: 'Marv', job: 'IT Support', type: 'tech', hp: 178, walk: 19, run: 34, jump: 53, w: 1, cost: 60, gadgets: 1, lift: 13, jcup: 8, dash: { v: 54, z: 18, len: 22, iv: 9, an: 'sit' },
	rule: 'Gadgets stay in the room, and one spark sets them all off.',
	how: 'His hands do very little. Plant routers where they will be, then send one spark.',
	ai: { far: ['DK', 'FJ', 'FK', 'DJ FJ'], mid: ['DJ FJ', 'FK', 'BJ'], crowd: ['DJ FJ', 'BK', 'FL'], up: ['FJ', 'BJ', 'DJ FJ'] },
	combos: [
		{ n: 'Cascade Failure', seq: 'DJ J K DJ FK' },
		{ n: 'Have You Tried', seq: 'DJ J J K L DJ DJ FK' },
		{ n: 'Rolling Outage', seq: 'DJ J K L FJ ^L jump K FK' }],
	moves: {
		W1: m('Click', 'jab', 5, 3, 7, [4, 42, 24, 54], 3, 'L', 8, 0, { v: [[3, 12]] }),
		W2: m('Double Click', 'cross', 5, 3, 8, [4, 46, 24, 54], 3, 'L', 8, 0, { v: [[3, 14]] }),
		W3: m('Right Click', 'cross', 5, 3, 9, [4, 46, 24, 54], 3, 'L', 8, 0, { v: [[3, 14]] }),
		WE: m('Unplug', 'whip', 9, 5, 17, [6, 98, 10, 56], 8, 'K', 56, 32, { fx: 'shock', hs: 3 }),
		M1: m('Cable Whip', 'whip', 8, 5, 14, [6, 92, 14, 52], 6, 'H', 8, 0, { fx: 'shock', hs: 1 }),
		H1: m('Surge', 'thrust', 11, 5, 18, [2, 62, 6, 62], 10, 'D', 6, 0, { fx: 'shock', hs: 5, v: [[5, 26]] }),
		HU: m('Pull the Plug', 'upper', 8, 5, 18, [0, 50, 6, 84], 7, 'U', 6, 70, { hs: 3, jc: 1 }),
		BK: m('Back Up', 'backfist', 6, 4, 13, [2, 46, 20, 58], 7, 'K', 56, 26, {}),
		RW: m('Wheelie Chair', 'dashpunch', 6, 12, 14, [2, 42, 8, 50], 8, 'K', 40, 30, { v: [[1, 52]] }),
		RH: m('Lasso', 'whip', 10, 6, 15, [4, 118, 10, 58], 8, 'H', 0, 0, { pull: 74, v: [[1, 24]] }),
		AW1: m('Dongle', 'airhook', 5, 6, 7, [0, 46, -8, 50], 4, 'L', 10, 22, { air: 1 }),
		AM: m('Adapter', 'whip', 5, 5, 9, [0, 82, -12, 46], 5, 'L', 8, 26, { air: 1, fx: 'shock' }),
		AH: m('Drop Packet', 'axe', 7, 7, 11, [0, 46, -22, 48], 9, 'S', 14, -66, { air: 1, hs: 3 }),
		AT: m('Unmount', 'slam', 5, 5, 15, [0, 42, -18, 58], 14, 'S', 20, -90, { hs: 6, fx: 'shock' }),
		PM: m('Static', 'headbutt', 6, 3, 8, [0, 34, 10, 50], 4, 'N', 0, 0, { fx: 'shock' }),
		TF: m('Eject', 'throwf', 10, 2, 14, [], 11, 'K', 100, 40, {}),
		TB: m('Recycle Bin', 'throwb', 11, 2, 14, [], 11, 'K', 96, 46, {}),
		TS: m('Force Quit', 'slam', 16, 3, 17, [], 17, 'S', 8, -70, { wv: 44, fx: 'shock' }),
		SU: m('Server Farm', 'cast', 16, 70, 24, [-20, 30, 0, 60], 6, 'K', 40, 30, { rh: 20, i: [0, 108], pr: [[18, 'router', 40, 0, 0, 0], [22, 'router', -50, 0, 0, 0], [30, 'bolt', 60, 140, 0, -90], [38, 'bolt', -50, 140, 0, -90], [46, 'bolt', 110, 140, 0, -90], [54, 'bolt', -100, 140, 0, -90], [62, 'bolt', 160, 140, 0, -90], [70, 'bolt', 20, 140, 0, -90]] }),
		DA: m('Zap', 'elbow', 5, 4, 13, [0, 42, 14, 52], 6, 'H', 16, 0, { fx: 'shock' }),
		WK: m('Safe Mode', 'spin', 6, 8, 15, [-40, 44, 0, 52], 6, 'K', 52, 28, { i: [0, 14], fx: 'shock', z: 22 }),
		F: [ // one spark, three in a fan, a slow ball that chews through everything
			m('Packet Storm', 'cast', 7, 3, 20, [], 0, 'N', 0, 0, { pr: [[7, 'spark', 24, 34, 74, 0]] }),
			m('Packet Storm: Broadcast', 'cast', 9, 12, 21, [], 0, 'N', 0, 0, { pr: [[9, 'spark', 24, 34, 80, 0], [14, 'spark', 24, 40, 74, 16], [19, 'spark', 24, 26, 90, -4]] }),
			m('Packet Storm: Denial of Service', 'cast', 13, 4, 22, [], 0, 'N', 0, 0, { pr: [[13, 'sparkh', 30, 34, 30, 0]], i: [0, 12] })],
		B: [ // one bomb, a line walking away, the whole sky
			m('Drone Strike', 'cast', 8, 3, 20, [], 0, 'N', 0, 0, { pr: [[8, 'bomb', 52, 130, 0, -60]], hang: 16, both: 1 }),
			m('Drone Strike: Flight Path', 'cast', 9, 18, 18, [], 0, 'N', 0, 0, { pr: [[9, 'bomb', 40, 140, 10, -60], [17, 'bomb', 90, 140, 10, -60], [25, 'bomb', 140, 140, 10, -60]], hang: 26 }),
			m('Drone Strike: Fleet', 'cast', 10, 40, 16, [], 0, 'N', 0, 0, { pr: [[10, 'bolt', 36, 150, 0, -90], [16, 'bolt', -40, 150, 0, -90], [22, 'bolt', 80, 150, 0, -90], [28, 'bolt', -90, 150, 0, -90], [34, 'bolt', 130, 150, 0, -90], [40, 'bolt', 180, 150, 0, -90]], hang: 40, i: [0, 12] })],
		D: [ // one here, one over there, one everywhere
			m('Router', 'place', 7, 2, 15, [], 0, 'N', 0, 0, { pr: [[7, 'router', 32, 0, 0, 0]], hang: 10, both: 1 }),
			m('Router: Long Range', 'throwitem', 10, 2, 17, [], 0, 'N', 0, 0, { pr: [[10, 'router', 24, 40, 64, 30]], hang: 18 }),
			m('Router: Mesh Network', 'groundpound', 12, 6, 20, [-50, 54, 0, 50], 10, 'D', 4, 0, { z: 34, fx: 'shock', pr: [[13, 'router', 44, 0, 0, 0], [14, 'router', -44, 0, 0, 0], [15, 'router', 110, 0, 0, 0]], hang: 24, i: [0, 14] })],
		aF: [
			m('Packet Storm, downlink', 'cast', 6, 3, 12, [], 0, 'N', 0, 0, { hang: 16, pr: [[6, 'spark', 16, 20, 60, -34]] }),
			m('Packet Storm, multicast', 'cast', 7, 10, 13, [], 0, 'N', 0, 0, { hang: 26, pr: [[7, 'spark', 16, 20, 74, -20], [11, 'spark', 16, 20, 54, -40], [15, 'spark', 10, 16, 30, -54]] }),
			m('Packet Storm, satellite', 'cast', 9, 4, 15, [], 0, 'N', 0, 0, { hang: 34, pr: [[9, 'sparkh', 20, 10, 26, -14]] })] } };
