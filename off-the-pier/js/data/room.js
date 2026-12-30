// The grey room: a big hall that is open to the sea on one side. Boxes are [x0, y0, z0, x1, y1, z1, kind].
export const ROOM = { x: 20, z: 14, sea: 24, water: -2, wall: 9 };
export const BOXES = [
	[-20, 0, -14, -9, 3.2, -8.5, 'ledge'],
	[9, 0, -4, 14, 2.1, 2, 'deck'],
	[-3.2, 0, -6.2, -1.6, 1.25, -4.6, 'crate'], [-1.5, 0, -6.4, -0.1, 1.1, -5, 'crate'], [-2.6, 1.25, -6, -1.4, 2.35, -4.8, 'crate'],
	[-12.6, 0, 3.4, -11.2, 1.2, 4.8, 'crate'], [4.6, 0, 7.6, 5.9, 1.15, 8.9, 'crate'], [15.8, 0, 8, 17.3, 1.3, 9.5, 'crate'],
	[-6.5, 0, 0.9, 0.5, 1.05, 1.1, 'fence'],
	[-5, 0, 13.7, 5, 1.05, 13.9, 'fence'],
];
// goes up along x, from the floor at x0 to the deck at x1
export const RAMP = { x0: 0.5, x1: 9, z0: -3.6, z1: 1.6 - 0.8, y: 2.1 };
export const PROPS = [ // kind, x, z
	['barrel', -6, -3], ['barrel', 7, 5.5], ['bin', 3, -9], ['bin', -15, 8.5],
];
export const PROP = { barrel: { r: 0.42, h: 0.55, m: 40 }, bin: { r: 0.36, h: 0.45, m: 18 } };
export const LADDERS = [-10, 10]; // x, on the edge of the pier
export const GATES = [[19, -11], [19, 5], [-19, -4], [-19, 11], [1, -13.2]];
export const SPAWNS = [[-2, 8], [1, 9], [-4, 9.5], [3, 10]];
