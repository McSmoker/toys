import { m } from '../make.js';
// Never walks: every step is a hop. Heads and walls are floors too.
export default { id: 'ribbit', name: 'Ribbit', job: 'Unclear', type: 'wild', hp: 190, walk: 24, run: 38, jump: 74, w: 0, hh: 52, free: 1, grav: 84, hop: 24, wz: 16, bouncy: 66, airctl: 80, lift: 20, airsp: 2, jcup: 6, dash: { v: 48, z: 30, len: 14, iv: 13, vy: 44 },
	rule: 'Never walks: hops everywhere, and bounces off heads and walls.',
	how: 'Land on people. Every head throws you up again with everything back. The tongue brings the next head.',
	ai: { far: ['FJ', 'FK', 'DJ'], mid: ['FJ', 'jump>', 'BK'], crowd: ['jump>', 'BK', 'BJ', 'DK'], up: ['jump J J', 'FJ', 'jump K'], jumpy: 14 },
	combos: [
		{ n: 'Free Lunch', seq: 'K FJ ^L jump J head K BK' },
		{ n: 'Office Pond', seq: 'J K ^L jump J head K' },
		{ n: 'Trampoline', seq: 'jump> head K L jump J J K DK' },
		{ n: 'Food Chain', seq: 'FJ J K jump J J K ^L jump J head K' }],
	moves: {
		W1: m('Bap', 'jab', 4, 3, 6, [2, 38, 14, 50], 6, 'L', 8, 0, { v: [[2, 14]] }),
		W2: m('Bap Bap', 'cross', 4, 3, 7, [2, 42, 14, 50], 6, 'L', 8, 0, { v: [[2, 16]] }),
		WE: m('Both Feet', 'dropkick', 7, 7, 18, [2, 54, 8, 50], 11, 'W', 70, 30, { v: [[4, 40, 24]], hs: 4 }),
		M1: m('Tongue Lash', 'tongue', 8, 5, 14, [4, 84, 20, 48], 9, 'H', 0, 0, { z: 12, pull: 30, hs: 1 }),
		H1: m('Belly Flop', 'flop', 9, 5, 19, [-10, 50, 0, 40], 12, 'K', 26, 40, { v: [[4, 44, 24]], z: 20, wv: 34, hs: 4 }),
		HU: m('Lily Leap', 'uppercutj', 6, 8, 17, [0, 40, 2, 88], 8, 'U', 6, 72, { v: [[4, 12]], hs: 3, jc: 1 }),
		BK: m('Donkey Hop', 'backkick', 6, 5, 13, [2, 48, 8, 48], 8, 'H', 22, 0, {}),
		RW: m('Leapfrog', 'flykick', 4, 14, 10, [0, 40, 2, 48], 8, 'H', 18, 0, { v: [[1, 52, 36]] }),
		RH: m('Cannonball', 'ball', 6, 22, 14, [-16, 28, 0, 44], 12, 'K', 40, 48, { v: [[2, 62, 30]], z: 18 }),
		AW1: m('Flutter', 'airkick', 4, 7, 5, [-4, 40, -8, 42], 5, 'L', 8, 26, { air: 1 }),
		AW2: m('Air Bap', 'airhook', 4, 5, 6, [-4, 42, -4, 54], 5, 'L', 8, 28, { air: 1 }),
		AM: m('Tongue Tied', 'tongue', 5, 6, 8, [0, 78, -14, 44], 6, 'L', 0, 30, { air: 1, pull: 34, hs: 1 }),
		AH: m('Stomp', 'stomp', 4, 26, 6, [-18, 26, -16, 16], 13, 'S', 6, -60, { air: 1, v: [[4, 6, -76]], bounce: 70, hs: 3 }),
		AT: m('Down the Well', 'ball', 4, 5, 14, [-10, 42, -20, 58], 15, 'S', 14, -96, { hs: 6 }),
		PM: m('Lick', 'headbutt', 5, 3, 8, [0, 34, 10, 50], 4, 'N', 0, 0, { heal: 1 }),
		TF: m('Fling', 'throwf', 9, 2, 13, [], 12, 'K', 98, 40, {}),
		TB: m('Over You Go', 'throwb', 10, 2, 13, [], 12, 'K', 92, 50, {}),
		TS: m('Piggyback', 'slam', 18, 3, 16, [], 19, 'S', 8, -70, { v: [[4, 0, 60]], wv: 44 }),
		SU: m('Plague of One', 'whirl', 14, 84, 22, [-90, 94, 0, 90], 8, 'L', 6, 30, { rh: 9, z: 60, i: [0, 110], v: [[14, 14, 60]], fin: ['S', 28, 20, -90], pr: [[24, 'frog', 0, 90, 30, 10], [40, 'frog', 0, 90, -30, 10], [56, 'frog', 0, 90, 44, 20], [70, 'frog', 0, 90, -44, 20]] }),
		DA: m('Slip Kick', 'slide', 4, 7, 11, [0, 40, 0, 26], 7, 'K', 24, 34, { v: [[1, 46]] }),
		WK: m('Spring', 'uppercutj', 4, 9, 14, [-24, 30, 0, 74], 7, 'U', 20, 60, { i: [0, 13], v: [[2, 0, 50]], z: 20 }),
		F: [ // one snack, a long reach that throws them up, everybody at once
			m('Snack Time', 'tongue', 7, 5, 18, [4, 124, 10, 54], 11, 'H', 0, 0, { z: 14, pull: 78 }),
			m('Snack Time: Second Helping', 'tongue', 9, 7, 24, [4, 176, 4, 62], 13, 'U', -10, 56, { z: 18, pull: 130, hs: 2 }),
			m('Snack Time: Buffet', 'tongue', 10, 30, 20, [-10, 236, 0, 76], 4, 'L', 0, 0, { z: 60, pull: 60, rh: 7, i: [0, 12], hs: 0, fin: ['U', 12, 6, 74] })],
		B: [ // over and behind, over with a thump, three thumps through the room
			m('Big Hop', 'ball', 5, 26, 9, [-18, 24, -8, 44], 8, 'H', 6, 0, { v: [[3, 40, 52]], land: 1, cross: 1, i: [0, 6] }),
			m('Bigger Hop', 'ball', 6, 34, 13, [-22, 28, -10, 46], 11, 'U', 6, 58, { v: [[3, 48, 74]], land: 1, wv: 54, cross: 1, i: [0, 8], hs: 2 }),
			m('Biggest Hop', 'ball', 7, 44, 16, [-26, 32, -12, 50], 12, 'U', 8, 60, { v: [[3, 58, 70]], land: 1, wv: 84, hop: 2, cross: 1, i: [0, 14], ar: [0, 40], z: 26, hs: 2 })],
		D: [ // one bubble, a row of them, one big enough for a meeting
			m('Bubble Bath', 'shout', 8, 3, 18, [], 0, 'N', 0, 0, { pr: [[8, 'bubble', 22, 34, 26, 2]], hang: 26, both: 1 }),
			m('Bubble Bath: With Friends', 'shout', 9, 10, 22, [], 0, 'N', 0, 0, { pr: [[9, 'bubble', 22, 30, 40, 0], [13, 'bubble', 22, 44, 28, 6], [17, 'bubble', 22, 24, 18, 0]], hang: 34 }),
			m('Bubble Bath: Jacuzzi', 'shout', 12, 6, 22, [], 0, 'N', 0, 0, { pr: [[12, 'bubbleh', 30, 40, 24, 0]], hang: 44, i: [0, 12] })],
		aF: [
			m('Snack Time, to go', 'tongue', 5, 6, 12, [0, 110, -46, 40], 7, 'L', 0, 34, { pull: 70, hang: 20, z: 14 }),
			m('Snack Time, takeaway', 'tongue', 6, 8, 13, [0, 160, -60, 44], 9, 'S', 0, -40, { pull: 110, hang: 26, z: 18, hs: 2 }),
			m('Snack Time, delivery', 'tongue', 7, 28, 12, [-10, 210, -80, 60], 4, 'L', 0, 30, { pull: 60, rh: 7, hang: 40, float: 1, z: 60, fin: ['U', 12, 6, 60] })],
		aB: [
			m('Meteor Frog', 'ball', 4, 44, 11, [-20, 24, -12, 38], 10, 'K', 14, 40, { v: [[4, 14, -90]], land: 1, wv: 34 }),
			m('Meteor Frog: Large', 'ball', 6, 44, 14, [-24, 28, -14, 40], 13, 'S', 12, -70, { v: [[5, 20, -120]], land: 1, wv: 66, hs: 3 }),
			m('Meteor Frog: Extinction', 'ball', 8, 44, 16, [-30, 34, -16, 44], 14, 'U', 10, 60, { v: [[7, 24, -140]], land: 1, wv: 110, hop: 2, z: 28, i: [0, 14], hs: 4 })] } };
