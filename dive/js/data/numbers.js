// Every number of the night. Seconds and metres unless it says otherwise. y is up, 0 is the surface; the deep is towards -z.
export const TPS = 20, DT = 1 / TPS;
export const COLORS = ['#f2b632', '#e5553f', '#49a6e0', '#86c552'];
export const N = {
	// the evening
	out: 30, horn: 300, dark: 180, home: 20, grace: 6, // grace: how long the ladder can still be grabbed once the boat moves
	empty: 7, // when nobody is left alive, how long until the harbour
	// swimming
	thrust: 2.25, sprint: 1.62, drag: 0.95, bodyTurn: 6.5, side: 0.7, rise: 0.85, beltDrag: 0.035,
	riseTo: 0.6, riseBy: 0.4, // after the horn the deep fish come up to this part of their depth, this fast
	radius: 0.45, vmax: 6.2,
	// air
	air: 125, airSprint: 2.3, airHaul: 1.25, airFear: 1.2, surface: -0.7, blackout: 7,
	// torch
	torchRange: 17, torchCone: 0.32, // half angle, radians
	// gun
	spearSpeed: 31, range: 13, returnSpeed: 9, load: 3, haul: 2.7, hitSlack: 2.6,
	// belt, clipping
	belt: 4, clip: 2, clipNear: 1.9, takeNear: 1.7,
	// boat
	ladderNear: 1.9, climb: 1.5, haulUp: 12, haulTwo: 1.7, dropAnchor: 0.8, engine: 4, walk: 2,
	// blood
	bloodEvery: 0.5, bloodLife: 42,
	// the thing below
	beast: {
		home: { x: 0, y: -61, z: -92, r: 13 }, slow: 2.6, go: 6, charge: 7.6, turn: 1.5, length: 17, nodes: 7,
		smell: 0.05, noise: 1, fade: 0.012, bold: 0.2, near: 38, // bold = how much more by full dark; how fast blood adds up to a hunt (1 = it comes), and how fast that is forgotten
		rings: [0, 60, 27, 18, 11.5], dwell: [0, 2.5, 3, 3, 1.6], lurk: 6.5, // distance and least time for each sign: call, fish gone, silence, shape; lurk = how close it circles before it comes
		see: 17, seenLit: 0.22, seenBlood: 0.16, seenMove: 0.12, seenHidden: 0.035, reach: 2.1, callEvery: [11, 17],
		drag: 4, dragSpeed: 4.6, eat: 3, full: 1.1, search: 9,
		calmEat: 18, calmHit: 36, calmCaught: 60, patience: 40,
	},
	// the drowned
	ghost: { wait: 20, flick: 2.4, speed: 1.35 },
	// harbour
	crateFirst: 2.5, crateGap: 2.2, crateFish: 0.45, afterCrates: 2,
};
// The boat, in its own coordinates: -z is the bow. Deck height above the water.
export const BOAT = {
	deck: 0.42, eye: 1.55, w: 0.85, l: 2.55, hullW: 1.35, hullL: 3.5, draft: 0.75,
	seats: [{ x: 0.35, z: 1.75 }, { x: -0.62, z: 0.35 }, { x: 0.62, z: 0.1 }, { x: -0.5, z: -1.15 }],
	crates: [{ x: 0.36, z: -0.75 }, { x: -0.36, z: -0.35 }, { x: 0.36, z: -0.2 }, { x: -0.36, z: 0.2 }],
	anchor: { x: 0, z: -2.35 }, engine: { x: -0.25, z: 2.45 }, ladder: { x: 1.62, z: 1.2 }, near: 1.05,
};
