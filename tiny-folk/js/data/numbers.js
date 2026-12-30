// Every number that decides a game. Whole numbers only.
export const DAYS = 5, COINS = 10, START = 20, FLOOR = 12; // people at the start, and the fewest a people can have
export const DAY_SECONDS = 120;
export const BONUS_MOST = 2, BONUS_FRIEND = 1, BONUS_KEPT = [0, 0, 2, 1, 1]; // bonus coins for a good night: made a friend, kept your banner. With 2 players hardly anybody makes friends, so a kept banner is worth more

// The night. Times in ticks (10 a second), places in hundredths of a step, speeds in hundredths of a step per tick.
export const TICK = 10;
export const NIGHT = { open: 30, rally: 130, bell: 450, close: 550, last: 700 };
export const LAND = { village: 1900, inside: 1180, outside: 930, ring: 1265, edge: 880 }; // how far from the middle of the meadow
export const SPEED = { walk: 24, table: 21, flee: 33, charge: 35, back: 30, carry: 19, drag: 8, guard: 31, sneak: [0, 0, 30, 21, 20], lead: [0, 0, 27, 17, 16], home: 40, late: 70 };
// Upgrades: one level for every 10 old coins in one value, 4 at most (all ten coins on it, every day, gets there on day 5).
// A level only works on a night with this many coins on that value.
export const UP = { per: 10, most: 4, coins: 3 };
// Where a people is sent: -1 follows its nose, 0 to 3 is a village, TABLE is the middle of the meadow (only for Swords).
export const NOSE = -1, TABLE = 4;
export const FEAST = { need: 9000, base: [0, 60, 85, 80, 75], guest: 1, calm: 700, friend: 3, together: 60, seconds: 6, most: 90, brave: 4 }; // brave: one raider for this many people flips the table, and one more for each level of a grand table
// Packs. meet: how close two of them clash; clash: how long that takes; strike: how close to a table they grab; group: who counts as together.
export const SWORDS = { grab: 9, reach: 85, rest: 60, meet: 1100, clash: 18, strike: 330, group: 900, dizzy: 35, stun: 110, rob: 600, trips: 1, catch: 550 };
export const WALLS = { reach: 105, out: 500, again: 36, stun: 38, keep: 100, hands: 4 };
// far: percent of the usual speed on the way to the village right across, which is twice as far round the river.
export const TRICKS = { wake: [0, 0, 170, 300, 220], stir: 50, solo: 60, trips: 1, tempt: [0, 0, 500, 560, 1000], nose: 200, indoors: 50, sit: 40, hear: 420, alone: 420, talk: 18, again: 170, far: 150 };
export const FOE_SPEED = 10; // percent faster when going after somebody who wronged you
