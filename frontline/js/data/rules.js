// Every number of the fight. Distances are cells, times are ticks (10 a second), chances are percent.
export const RULES = {
	hp: 80, // each coworker
	// cover: chance to be hit, damage that gets through, and suppression taken, by quality (none, light, heavy)
	coverHit: [100, 58, 30], coverSup: [100, 62, 30], coverBlast: [100, 85, 60],
	close: 1536, // closer than this (units) nobody has cover
	moveHit: 88, retreatHit: 42, // how much easier or harder a moving or fleeing target is to hit
	sup: { slow: 350, pin: 700, unslow: 150, unpin: 430, decay: 10, decayHot: 2, hot: 12, speed: [100, 50, 18], acc: [100, 55, 25], rof: [100, 130, 200] },
	retreatSpeed: 165,
	ranks: [0, 260, 700], rankAcc: 10, rankTough: 9, rankNames: ['', 'Senior', 'Lead'],
	capture: { r: 3072, need: 900, one: 10, more: 5, max: 18 }, // radius in units; progress a tick for one squad, for each more
	score: 3600, // drained by the difference in points held, a tick
	drain: [0, 6, 8, 9, 11, 12, 13, 14], drainPer: 10,
	grow: { base: 10, point: 2 }, // office growth a tick: base, and for each point your team holds
	heal: 3, // health a tick at home
	rest: { every: 2, hp: 1, calm: 50 }, // in a room your team holds: hp each `every` ticks, after `calm` ticks without being shot at, no enemy in the room
	cap: 6,
};

// near and far: chance to hit at arm's length and at full range. sup: suppression a shot. mv: accuracy while walking (0 = cannot).
export const WEAPONS = {
	stapler: { name: 'long-arm stapler', range: 9, near: 62, far: 34, dmg: 10, rof: 11, sup: 12, mv: 35 },
	quick: { name: 'rapid stapler', range: 6, near: 66, far: 24, dmg: 8, rof: 5, sup: 9, mv: 65 },
	sugar: { name: 'sugar packets', range: 7, near: 55, far: 28, dmg: 8, rof: 10, sup: 8, mv: 40 },
	nailer: { name: 'nail gun', range: 7.5, near: 74, far: 36, dmg: 18, rof: 13, sup: 14, mv: 30 },
	label: { name: 'label gun', range: 13, near: 34, far: 22, dmg: 8, rof: 2, sup: 46, mv: 0, burst: 14, pause: 14, arc: 24, wide: 2600, setup: 20, turn: 15,
		modes: [{ name: 'normal', arc: 24, range: 13 }, { name: 'wide', arc: 46, range: 8.5 }, { name: 'narrow', arc: 10, range: 18 }] }, // chosen when it is placed
	bands: { name: 'rubber band gun', range: 9, near: 46, far: 24, dmg: 8, rof: 3, sup: 17, mv: 85, burst: 12, pause: 12 },
	tube: { name: 'mail tube mortar', range: 21, min: 6, shell: 'paperweight', rof: 56, mv: 0, setup: 30, turn: 12, arc: 128 },
};
// Things that fly in an arc and burst.
export const SHELLS = {
	coffee: { name: 'hot coffee', range: 7.5, r: 2200, dmg: 58, sup: 380, fly: 13, wind: 6, cd: 170, prop: 90, scatter: 200 },
	paperweight: { name: 'paperweight', r: 2300, dmg: 42, sup: 260, fly: 24, prop: 55, scatter: 950 },
};
// One squad type each. n: people. speed: units a tick. refill: ticks for each person who comes back at home. train: ticks for a new squad.
export const SQUADS = {
	temps: { name: 'Temps', n: 5, w: 'stapler', speed: 250, refill: 34, train: 330, blurb: 'Plain and steady at any range.' },
	closers: { name: 'Closers', n: 5, w: 'quick', speed: 285, refill: 28, train: 280, set: 'ambush', blurb: 'Fast. Deadly up close. Can lie in ambush.' },
	baristas: { name: 'Baristas', n: 4, w: 'sugar', speed: 285, refill: 32, train: 300, toss: 'coffee', set: 'urn', blurb: 'Throw hot coffee over cover. Can put up an urn that heals.' },
	labelers: { name: 'Label Gun', n: 4, w: 'label', side: 'stapler', speed: 235, refill: 34, train: 340, gun: 1, blurb: 'Pins whoever walks into its arc. Slow to turn.' },
	handymen: { name: 'Handymen', n: 5, w: 'nailer', speed: 250, refill: 32, train: 310, build: 'boxes', blurb: 'Hit hard. Put up cardboard cover.' },
	cart: { name: 'Mail Cart', n: 1, w: 'bands', speed: 310, refill: 0, train: 700, hp: 380, tough: 46, wheels: 1, heal: 5, blurb: 'A gun on wheels. Cannot be pinned, cannot capture.' },
	mortar: { name: 'Tube Mortar', n: 3, w: 'tube', side: 'sugar', speed: 190, refill: 55, train: 700, gun: 1, blurb: 'Drops paperweights on whoever sits still.' },
};
// Things a squad sets up, besides guns and boxes. It takes `time` ticks, and any walk or run ends it.
export const SETUPS = {
	// hold fire until somebody comes within range and arc; then `shots` shots each at once, with more damage and accuracy, and suppression on the victim
	ambush: { time: 14, arc: 40, range: 4.5, shots: 2, dmg: 190, acc: 160, sup: 420, cd: 60 },
	// a coffee urn in front of them: friends within r mend `hp` every `every` ticks after `calm` ticks. `aim`: percent of shots at the squad that go for the urn
	urn: { time: 26, r: 3.5, every: 1, hp: 1, calm: 25, aim: 45, cd: 200 },
};
export const BUILD = { boxes: { cd: 200, time: 22, reach: 5, wide: 3 } };

// The two departments. Each step of the office: what appears, when (growth points), and which squad it adds.
export const DEPTS = {
	sales: { name: 'Sales', does: 'attacks', text: 'Fast squads and cheap refills. Fights up close and throws hot coffee. Later: a mail cart with a gun on it.',
		track: [
			{ at: 0, name: 'Two desks', adds: ['temps', 'closers'] },
			{ at: 7000, name: 'Phone row', adds: ['baristas'] },
			{ at: 30000, name: 'Meeting room', adds: ['closers'] },
			{ at: 57000, name: 'Coffee bar', adds: ['temps'] },
			{ at: 88000, name: 'Mail room', adds: ['cart'] },
		] },
	facilities: { name: 'Facilities', does: 'holds', text: 'Label guns pin people down and handymen put up cover. Slower on its feet. Later: a mortar made of mail tube.',
		track: [
			{ at: 0, name: 'Two workbenches', adds: ['temps', 'labelers'] },
			{ at: 7000, name: 'Tool wall', adds: ['handymen'] },
			{ at: 30000, name: 'Storeroom', adds: ['labelers'] },
			{ at: 57000, name: 'Boiler room', adds: ['temps'] },
			{ at: 88000, name: 'Tube works', adds: ['mortar'] },
		] },
};
export const DEPT_IDS = ['sales', 'facilities'];

// Furniture. cov: 1 light, 2 heavy. hp 0 = cannot be broken.
export const PROPS = {
	chair: { name: 'Chair', cov: 1, w: 1, h: 1, hp: 60 },
	plant: { name: 'Plant', cov: 1, w: 1, h: 1, hp: 80 },
	boxes: { name: 'Boxes', cov: 1, w: 1, h: 1, hp: 110 },
	desk: { name: 'Desk', cov: 2, w: 2, h: 1, hp: 320 },
	deskv: { name: 'Desk', cov: 2, w: 1, h: 2, hp: 320 },
	copier: { name: 'Copier', cov: 2, w: 1, h: 1, hp: 460 },
	cabinet: { name: 'Filing cabinet', cov: 2, w: 1, h: 1, hp: 0 },
	urn: { name: 'Coffee urn', cov: 1, w: 1, h: 1, hp: 170 },
	screen: { name: 'Low partition', cov: 1, w: 1, h: 1, hp: 90 },
	cafe: { name: 'Canteen table', cov: 1, w: 1, h: 1, hp: 90 },
	board: { name: 'Boardroom table', cov: 2, w: 1, h: 1, hp: 420 },
	counter: { name: 'Serving counter', cov: 2, w: 1, h: 1, hp: 0 },
	gong: { name: 'Sales gong', cov: 2, w: 2, h: 1, hp: 0 },
	// tall: nobody sees or shoots over it. glass: people see through it, but it stops shots until it breaks.
	panel: { name: 'Tall partition', cov: 1, w: 1, h: 1, hp: 150, tall: 1 },
	shelf: { name: 'Archive shelf', cov: 2, w: 1, h: 1, hp: 0, tall: 1 },
	glass: { name: 'Glass wall', cov: 0, w: 1, h: 1, hp: 200, glass: 1 },
};
export const TEAMS = [{ name: 'Fourth Floor', color: '#ee2540' }, { name: 'Fifth Floor', color: '#2a9dff' }];
