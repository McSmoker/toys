// Every number that decides a game. Whole numbers only.
export const DAYS = 5, COINS = 10, START = 20, FLOOR = 12; // people at the start, and the fewest a people can have
export const DAY_SECONDS = 120;
export const BONUS_FRIEND = 1, BONUS_KEPT = [0, 0, 2, 1, 1]; // bonus coins for a good night: made a friend, kept your banner. With 2 players hardly anybody makes friends, so a kept banner is worth more

// The night. Times in ticks (10 a second), places in hundredths of a step, speeds in hundredths of a step per tick.
export const TICK = 10;
export const NIGHT = { open: 30, rally: 85, bell: 450, close: 550, last: 700 };
export const LAND = { village: 1900, inside: 1180, outside: 930, ring: 1265, edge: 880 }; // how far from the middle of the meadow
export const SPEED = { walk: 24, table: 21, flee: 33, charge: 35, back: 30, carry: 19, drag: 8, guard: 31, sneak: [0, 0, 30, 21, 20], lead: [0, 0, 27, 17, 16], home: 40, late: 70 };
export const SKILL = { per: 3, most: 12 }; // every 3 old coins make a people 1% better at that job, 12% at most
export const FEAST = { need: 5000, base: [0, 55, 105, 109, 109], guest: 1, see: 330, calm: 700, rest: 35, friend: 3, together: 60, seconds: 6, most: 90, brave: 3, grabbed: 130 };
export const SWORDS = { see: 420, grab: 9, reach: 85, rest: 60, puff: 26, dizzy: 110, fight: 260, rob: 600, trips: 1, catch: 550 };
export const WALLS = { reach: 105, out: 500, again: 36, stun: 38, keep: 74, hands: 4 };
export const TRICKS = { wake: [0, 0, 170, 300, 220], stir: 50, solo: 60, trips: 1, tempt: [0, 0, 500, 560, 1000], nose: 200, indoors: 50, sit: 40, hear: 420, alone: 420, talk: 18, again: 170 };
export const FOE_SPEED = 10; // percent faster when going after somebody who wronged you
