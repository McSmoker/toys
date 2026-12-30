// Part 1 has two of the four.
export const CLASSES = {
	bouncer: { name: 'The Bouncer', speed: 5.0, hp: 125, size: 1.22, colour: 0xe2574c, toy: 'grab',
		gun: { name: 'shotgun', mag: 6, wait: 42, reload: 105, pellets: 9, dmg: 8, spread: 0.062, range: 26, push: 6.5, kick: 0.075 }, tip: 'E grab, then E or left mouse to throw. Right mouse puts it down.' },
	plumber: { name: 'The Plumber', speed: 6.6, hp: 90, size: 0.96, colour: 0x3f8fe0, toy: 'hose',
		gun: { name: 'nailgun', mag: 32, wait: 7, reload: 80, pellets: 1, dmg: 11, spread: 0.012, range: 45, push: 2.4, kick: 0.014 }, tip: 'Hold E for the hose. Wet floor is slippery, for everyone.' },
};
export const ORDER = ['bouncer', 'plumber'];
