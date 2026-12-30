// How a night is shown. Seconds. The coins turn over first; then the recording runs, on the same clock.
export const OPEN = { up: 0.7, flip: 1.9, snap: 2.6, drop: 3.5, start: 1.6, arrows: 2.4, gone: 9 }; // start: when the recording begins; the gates open at tick NIGHT.open of it; arrows, gone: when it is shown where everybody was sent
export const SLOW = { most: 3, before: 0.25, after: 0.55, rate: 0.4 }; // the biggest betrayals run slower
export const LINES = { hold: 2.7, gap: 0.5, from: 9 }; // live lines: how long each stays, the pause after it, the earliest one
export const ALONE = 0.8; // somebody working without a partner this long gets a snail
export const PURSE = { wait: 1.3, gap: 0.6, stay: 7 }; // morning: when the first extra coin falls, the time between them, how long the sum stays
export const MORNING = 9; // looking at the counts and the reasons
export const COUNT = { fight: 6, after: 1.8, strike: 2.6 }; // how long the numbers of a clash, its result, and a raid on a table stay
export const SIZE = 1.5; // how big people are drawn at night, seen from far away
