// The whole simulation state is one Int32Array, so copying, restoring, hashing and sending it is trivial.
// Layout: globals G, then 4 players P (progress, perks, stats), then entities E (bodies in the room).
// Lengths are pixels * 256, times are ticks (60 a second). Players own entity slots 0 to 3.
const names = (s) => Object.freeze(Object.fromEntries(s.trim().split(/\s+/).map((n, i) => [n, i])));

export const ONE = 256, NP = 4, NE = 88;
export const G = names(`tick rng seed scene st mode diff ff nstart floor route room rooms wave wleft wtime cam camlo camhi zmax rw go
	money env envt slow shake flash lives retry tut tutn combo combot cobest floort dmgt style rank line lines story vote0 vote1 votet
	winner round rwin arena rtime choice end boss bosshp pend npend endless rush daily dmod scroll scrollv lift done over kills hint secret
	belt hz1 hz2 freeze best teamj sfx unlock vsgoal wn wtot clock mark sync gold t1 t2 t3 t4 taker seenenv fade`);
export const GS = 224; // wave queue lives at Q0, inside the globals
export const Q0 = 112, QN = 100;
export const P = names(`on ch alt skin inp prv tl tr td meter combo combot score pick cur sel ready vote choice wins stock buys team
	mi mu lb lt styl os free dead sup hold out bot lastk`);
export const PERK0 = 40, NPERK = 64, STAT0 = 104, NSTAT = 28, OFFER0 = 132, SHOP0 = 136, MOT0 = 144, NMOT = 16, PS = 192;
export const STAT = names(`dmg taken kills friend coins env steals revives search props parry deaths maxc food throws grabbed cofriend supers dodges air hits blocks wall team floors time glass presses`);
export const E = names(`t k st f mv x y z vx vy vz fc hp mhp hs sn tm ow h0 h1 h2 tg gr gb iv jg bn lb ai a1 a2 a3 cd el it iu bf wt sh br sl
	cm bb bt rn aa hc gd ph mo mf sg us sa cn tp fh pu slp gl ad sb sc sct rv dt fl hx ar w hh ld wb tk life pal gg xt dbl mash`);
export const ES = 88, P0 = GS, E0 = GS + NP * PS, SIZE = E0 + NE * ES;
export const T = names('none fighter enemy prop shot pick hazard glass');
export const ST = names(`idle walk run jump attack hurt air down getup block dodge hold held ko out dizzy spawn revive search land taunt win ride flee stand`);
export const SC = names('none fight story shop vote choose ending results over versus vsend train');
// The power bar: three segments. A heavy special costs one, the super all of them.
export const SEG = 1000, FULL = 3000;
export const MODE = names('story endless rush daily versus train');
export const B = { L: 1, R: 2, U: 4, D: 8, weak: 16, medium: 32, jump: 64, grab: 128, dodge: 256, heavy: 512, block: 1024, super: 2048, start: 4096 };

export let S = null, EV = null;
export const bind = (s, ev) => { S = s; EV = ev; };
export const make = () => new Int32Array(SIZE);
export const pb = (i) => P0 + i * PS;
export const eb = (i) => E0 + i * ES;
export const slot = (e) => (e - E0) / ES;

// Events are for the eyes and ears only. They never feed back into the state.
export const ev = (type, x = 0, y = 0, z = 0, a = 0, b = 0) => { if (EV) EV.push({ tick: S[G.tick], type, x: x >> 8, y: y >> 8, z: z >> 8, a, b }); };

export function rnd(n) {
	let a = (S[G.rng] + 0x6d2b79f5) | 0; S[G.rng] = a;
	let t = Math.imul(a ^ (a >>> 15), 1 | a);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return n <= 1 ? 0 : ((t ^ (t >>> 14)) >>> 0) % n;
}
export const rr = (a, b) => a + rnd(b - a + 1);
export const chance = (pct) => rnd(100) < pct;
export const div = (a, b) => (a / b) | 0;
export const abs = (a) => (a < 0 ? -a : a);
export const min = (a, b) => (a < b ? a : b);
export const max = (a, b) => (a > b ? a : b);
export const clamp = (a, lo, hi) => (a < lo ? lo : a > hi ? hi : a);
export const sign = (a) => (a < 0 ? -1 : 1);
export const dist = (dx, dz) => { dx = abs(dx); dz = abs(dz); return dx > dz ? dx + ((dz * 3) >> 3) : dz + ((dx * 3) >> 3); };
// Sine in whole numbers: degrees in, -256..256 out.
export const isin = (d) => { d = ((d % 360) + 360) % 360; const s = d >= 180 ? -1 : 1; if (d >= 180) d -= 180; const q = d * (180 - d); return s * div(1024 * q, 40500 - q); };
export const icos = (d) => isin(d + 90);

export function hash(s) {
	let h = 0x811c9dc5 | 0;
	for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s[i], 0x01000193) ^ (h >>> 15);
	return h | 0;
}
// Mostly zeros, so runs of zeros pack well. Used for saves and for sending a full state.
export function pack(s) {
	const out = [];
	for (let i = 0; i < s.length;) {
		if (s[i] === 0) { let n = 0; while (i < s.length && s[i] === 0 && n < 65535) { i++; n++; } out.push(0, n); }
		else out.push(s[i++]);
	}
	return Int32Array.from(out);
}
export function unpack(a) {
	const s = make(); let j = 0;
	for (let i = 0; i < a.length && j < SIZE; i++) { if (a[i] === 0) j += a[++i]; else s[j++] = a[i]; }
	return s;
}
