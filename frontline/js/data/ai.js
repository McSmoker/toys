// How the computer players weigh things. Percent of strength, points of interest, cells.
export const AI = {
	run: 24, runPinned: 36, runCart: 25, outgunned: 300, dodge: 45, detour: 42,
	urnFor: 75, wait: 150, // health of friends that is worth an urn; longest wait beside it or in ambush
	rested: 85, tired: 50, // health of those left: rest until, look for a room to rest in
	empty: 90, take: 84, defend: 96, guard: 24, idle: 12, walk: 16, crowd: 34, keep: 18,
};
export const WORTH = { temps: 100, closers: 100, baristas: 80, labelers: 125, handymen: 110, cart: 190, mortar: 80 };
export const CPU_NAMES = ['Brenda', 'Gary', 'Linda', 'Keith', 'Sheila', 'Norman', 'Doreen', 'Clive', 'Pam', 'Trevor'];
