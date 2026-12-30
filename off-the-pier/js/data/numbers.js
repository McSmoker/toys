// Every number that decides how it feels. Metres, seconds and ticks (60 a second).
export const TPS = 60, DT = 1 / TPS;
export const G = 16; // one gravity for people, zombies and loose things, a little heavier than real
export const PLAYER = { r: 0.38, h: 1.8, eye: 1.62, sit: 0.85, step: 0.45, jump: 6.4, accel: 60, air: 16, slick: 4, stop: 48, crowd: 0.7, regenWait: 300, regen: 8, up: 45 };
export const HOLD = { pick: 3.2, reach: 4.6, max: 600, again: 180, speed: 16.5, lift: 2.2, steer: 8, fast: 21, wriggle: 2 };
export const LAND = { r: 2.5, push: 8, dmg: 14, keep: 0.35, slide: 0.95, sweep: 1.05 };
export const SHOVE = { r: 2.9, cos: 0.35, wait: 45, push: 9.5, up: 3.2, friend: 7, friendUp: 3.4, dmg: 4 };
export const HOSE = { r: 12, cos: 0.955, push: 34, friend: 26, tank: 300, refill: 1.5, drop: 6, puddle: 1.0, grow: 0.22, max: 2.1, life: 960, many: 36 };
export const HELP = { r: 2.4, need: 180 };
export const SWIM = { bob: 45, swim: 115, climb: 80, y: -2.6, fish: 1500, wet: 900 };
export const ZOMBIE = { max: 40, loose: 20, soft: 15, r: 0.34, h: 1.75, hp: 32, speed: 5.5, vary: 1, quicker: 0.2, quickest: 2.2, lunge: 1.05, accel: 20, climb: 2.6, high: 3.6, reach: 1.4, wind: 17, rest: 38, dmg: 10, slip: 0.09, trip: 0.035, hard: 7.5, bonk: 4.5 };
export const WAVE = { first: 10, more: 5, friend: 0.6, gap: 300, every: 130, clump: 12 };
export const FRIENDLY = 0.12;
