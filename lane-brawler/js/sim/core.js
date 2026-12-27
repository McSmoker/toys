// The whole state is one Int32Array: globals, four fighters, then the things in flight. Fighters 0 and 1 are the players (or
// player and opponent in the one-lane modes, where 2 and 3 are absent); in the areas 2 and 3 are the opponents of lanes 0 and 1. Copying, rewinding and
// hashing are one call each. Lengths are pixels * 256, times are ticks (60 a second).
const names = (s) => Object.freeze(Object.fromEntries(s.trim().split(/\s+/).map((n, i) => [n, i])));

export const ONE = 256, NF = 4, NS = 26;
// phase: see PH. freeze: a super's flash. ai: seat 1 is played by the computer, lvl: how well. dummy: see DUMMY.
// freeze frz1: a super's flash, a lane each. area: 0 to 2, 3 is the boss. lc0 lc1: ticks since a lane was won. falls: starts again.
export const G = names('tick rng mode phase pt round clock freeze frz1 lvl beaten dummy winner slow goal area lc0 lc1 falls');
// st f: state and ticks in it. mv: move, hit: 1 it hit, 2 blocked, 3 perfectly blocked. rh nh: tick and number of its last hit.
// aj ad: air jumps and dashes left. cc cd wear: combo on this fighter, hits, damage, how worn out. cmd ct cdir: what the hands
// asked for, how long it still counts, the direction held then. ey: a motion may still follow the button. os: O is waiting.
// bk bkok: tick of the last tap back, may it be a perfect block. dq dqt upt: asked for a dash, a jump. a*: the computer's plan.
// on: is there. ln: lane. tg: number of the one it fights. tel tk: ticks an attack is still announced, which kind. hop: ticks a drop into
// a friend's lane still counts. sav: on the way to get somebody up. arm: armour left. hld: hits taken while holding someone. bt bs: the
// boss's next big move. cpu: played by the computer.
export const F = names(`ch st f fc x y vx vy hp mhp mp hs stun mv hit rh nh used aj ad cc cd wear kd gb gbn inv tinv
	inp prv cmd ct cdir ey os bk bkok tapd tapt dq dqt upt weak go pon pot rse wins low held mu mi best bestd bn sdir cbr nx nd
	ap at ad1 aseen aroll await acd dmgt lp lp2
	on ln tg tel tk hop sav arm hld bt bs cpu`);
export const MOT = 88, NMOT = 16, FS = 104, F0 = 24;
export const Q = names('k ow x y vx vy t hits rh fc nb cb ln');
export const QS = 14, Q0 = F0 + NF * FS, SIZE = Q0 + NS * QS;
export const ST = names('idle walk back crouch run bdash squat air adash land attack bstun hurt fall down getup held ko win tech hop drop');
export const PH = names('intro fight ko end walk');
export const MODE = names('lane versus train coop');
export const DUMMY = names('stand crouch jump block fight');
export const B = { L: 1, R: 2, U: 4, D: 8, W: 16, M: 32, H: 64, T: 128, S: 256, J: 512, A: 1024, C: 2048 }; // weak medium heavy throw super jump dash, and: the computer plays this one
export const SEG = 1000, FULL = 3000, WALL0 = 20 * ONE, WALL1 = 780 * ONE, SPREAD = 400 * ONE;

export let S = null, EV = null;
export const bind = (s, ev) => { S = s; EV = ev; };
export const make = () => new Int32Array(SIZE);
export const fb = (i) => F0 + i * FS;
export const qb = (n) => Q0 + n * QS;
export const seat = (e) => (e - F0) / FS;
export const foe = (e) => F0 + S[e + F.tg] * FS;
export const team = (i) => (S[G.mode] === MODE.coop ? i >> 1 : i);
// May fighter number i be hit by, or bump into, fighter e?
export const rival = (e, i) => { const o = fb(i); return S[o + F.on] === 1 && S[o + F.ln] === S[e + F.ln] && team(i) !== team(seat(e)); };

// Events are for eyes and ears. They never come back into the state.
let LANE = 0; export const inLane = (n) => { LANE = n; }; // events say which lane they belong to
export const ev = (type, x = 0, y = 0, a = 0, b = 0, c = 0) => { if (EV) EV.push({ tick: S[G.tick], type, x: x >> 8, y: y >> 8, a, b, c, l: LANE }); };

export function rnd(n) {
	let a = (S[G.rng] + 0x6d2b79f5) | 0; S[G.rng] = a;
	let t = Math.imul(a ^ (a >>> 15), 1 | a);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return n <= 1 ? 0 : ((t ^ (t >>> 14)) >>> 0) % n;
}
export const div = (a, b) => (a / b) | 0;
export const abs = (a) => (a < 0 ? -a : a);
export const min = (a, b) => (a < b ? a : b);
export const max = (a, b) => (a > b ? a : b);
export const clamp = (a, lo, hi) => (a < lo ? lo : a > hi ? hi : a);
export function hash(s) {
	let h = 0x811c9dc5 | 0;
	for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s[i], 0x01000193) ^ (h >>> 15);
	return h | 0;
}
// Mostly zeros, so runs of zeros pack well. Used for sending a full state.
export function pack(s) {
	const out = []; for (let i = 0; i < s.length;) { if (s[i] === 0) { let n = 0; while (i < s.length && s[i] === 0) { i++; n++; } out.push(0, n); } else out.push(s[i++]); } return Int32Array.from(out);
}
export function unpack(a) { const s = make(); let j = 0; for (let i = 0; i < a.length && j < SIZE; i++) { if (a[i] === 0) j += a[++i]; else s[j++] = a[i]; } return s; }
