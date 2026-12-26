// Fighters and their moves, as data. The engine knows nothing about any one fighter. How to read a move: make.js.
import { m, SLOTS, GROUPS } from './make.js';
import anne from './fighters/anne.js';
import anna from './fighters/anna.js';
import dolores from './fighters/dolores.js';
import ribbit from './fighters/ribbit.js';
import marv from './fighters/marv.js';
import octavia from './fighters/octavia.js';
import gus from './fighters/gus.js';
import juno from './fighters/juno.js';
export { m, SLOTS, GROUPS };

export const FIGHTERS = [anne, anna, ribbit, dolores, marv, octavia, gus, juno];

// Moves anybody can learn in the locker. An equipped one replaces twice down.
export const ALTS = [
	null,
	{ id: 'stapler', name: 'Staple Gun', cost: 40, desc: 'Staples across the room: one, three, or a whole box.', mv: [
		m('Staple Gun', 'cast', 5, 3, 9, [], 0, 'N', 0, 0, { pr: [[5, 'staple', 22, 42, 100, 0]], hang: 14 }),
		m('Staple Gun: Triplicate', 'cast', 6, 12, 10, [], 0, 'N', 0, 0, { pr: [[6, 'staple', 22, 42, 100, 0], [11, 'staple', 22, 42, 100, 0], [16, 'staple', 22, 42, 100, 0]], hang: 24 }),
		m('Staple Gun: Whole Box', 'cast', 8, 32, 14, [], 0, 'N', 0, 0, { pr: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => [8 + k * 3, 'staple', 22, 34 + (k % 3) * 8, 104, (k % 3) * 9 - 9]), hang: 40 })] },
	{ id: 'coffee', name: 'Hot Coffee', cost: 40, desc: 'A burning splash in front of you. The big one is a pot, all around.', mv: [
		m('Hot Coffee', 'throwitem', 6, 5, 12, [4, 60, 0, 60], 8, 'H', 14, 0, { z: 20, fx: 'burn', hang: 14 }),
		m('Hot Coffee: To Go', 'throwitem', 9, 2, 14, [], 0, 'N', 0, 0, { pr: [[9, 'coffee', 24, 40, 50, 24]], hang: 20 }),
		m('Hot Coffee: The Pot', 'spin', 10, 14, 16, [-76, 80, 0, 70], 8, 'U', 14, 50, { rh: 7, z: 40, fx: 'burn', ar: [0, 24], hang: 30 })] },
	{ id: 'pep', name: 'Pep Talk', cost: 50, desc: 'Shoves people back. Medium heals you, heavy heals everybody near.', mv: [
		m('Pep Talk', 'shout', 7, 5, 13, [-50, 58, 0, 70], 4, 'K', 40, 26, { z: 34, hang: 14 }),
		m('Pep Talk: One on One', 'shout', 14, 6, 26, [-50, 58, 0, 70], 4, 'K', 50, 26, { z: 34, heal: 4, hang: 20 }),
		m('Pep Talk: All Hands', 'shout', 14, 6, 22, [-90, 94, 0, 80], 12, 'K', 64, 34, { z: 60, heal: 22, healall: 1, i: [0, 20], hang: 30 })] },
	{ id: 'nap', name: 'Power Nap', cost: 50, desc: 'Lie down, get up angry. Longer naps, more anger.', mv: [
		m('Power Nap', 'nap', 16, 4, 12, [-46, 50, 0, 60], 9, 'K', 40, 34, { i: [6, 20], z: 28, hang: 10 }),
		m('Power Nap: Deep Sleep', 'nap', 34, 4, 12, [-54, 58, 0, 60], 14, 'K', 60, 40, { i: [8, 38], z: 34, buff: 200, hang: 10 }),
		m('Power Nap: Sabbatical', 'nap', 30, 5, 12, [-90, 94, 0, 70], 22, 'W', 90, 40, { i: [0, 38], z: 50, buff: 480, heal: 12, hang: 10 })] },
];

// What two supers become when set off together. Which one depends on the two fighters' types.
export const DUOS = {
	'fast+fast': { n: 'Speed Dating', d: 11, hits: 9, every: 8, r: 'L', w: 'dash', fin: 40 },
	'fast+power': { n: 'Fastball Special', d: 16, hits: 5, every: 14, r: 'U', w: 'quake', fin: 60 },
	'fast+tech': { n: 'Same-Day Injunction', d: 10, hits: 10, every: 7, r: 'L', w: 'rain', shot: 'paper', fin: 40 },
	'fast+wild': { n: 'Casual Friday', d: 12, hits: 8, every: 9, r: 'U', w: 'dash', fin: 44 },
	'power+power': { n: 'Load-Bearing Wall', d: 24, hits: 4, every: 18, r: 'U', w: 'quake', fin: 70 },
	'power+tech': { n: 'Hostile Takeover', d: 14, hits: 6, every: 12, r: 'U', w: 'rain', shot: 'bolt', fin: 60 },
	'power+wild': { n: 'Team Building', d: 17, hits: 5, every: 14, r: 'U', w: 'quake', fin: 60 },
	'tech+tech': { n: 'Terms and Conditions', d: 8, hits: 13, every: 6, r: 'L', w: 'rain', shot: 'bolt', fin: 44 },
	'tech+wild': { n: 'Unscheduled Maintenance', d: 11, hits: 9, every: 8, r: 'U', w: 'rain', shot: 'duck', fin: 46 },
	'wild+wild': { n: 'Bring Your Frog to Work', d: 13, hits: 8, every: 9, r: 'U', w: 'rain', shot: 'frog', fin: 46 },
};
export const DUOKEYS = Object.keys(DUOS);
export const duoOf = (a, b) => DUOKEYS.indexOf([FIGHTERS[a].type, FIGHTERS[b].type].sort().join('+'));

// Every move in one list, so the state can hold a number.
export const MOVES = [null];
const RANK = { W: 1, M: 2, H: 3, B: 2, R: 2, D: 2, A: 0, S: 5 };
export const reg = (mv) => {
	if (!mv) return 0;
	[mv.i0, mv.i1] = mv.i || [1, 0]; [mv.a0, mv.a1] = mv.ar || [1, 0]; [mv.c0, mv.c1] = mv.ctr || [1, 0];
	mv.len = mv.su + mv.ac + mv.rc; mv.z = mv.z || 14; mv.box = mv.b && mv.b.length ? mv.b : null; mv.pr = mv.pr || null; mv.v = mv.v || null; mv.fx = mv.fx || ''; mv.slot = mv.slot || ''; mv.rank = mv.rank || 0; mv.grp = mv.grp || 0; mv.str = mv.str || 0; mv.id = MOVES.length;
	mv.kind = mv.pr ? mv.pr[0][1] : ''; MOVES.push(mv); return mv.id;
};
// Strength in percent, story and versus, from node test/balance.mjs fit. Dealt damage times this, taken damage times 200 minus this.
const ST_ = [106, 116, 119, 108, 100, 109, 118, 109], VS_ = [94, 111, 101, 79, 102, 105, 103, 105];
FIGHTERS.forEach((f, who) => { f.st = ST_[who]; f.vs = VS_[who]; f.grav ||= 78; f.airsp ||= 2; f.lift ??= 16; f.dash = { v: 44, z: 26, len: 19, iv: 15, an: 'ball', ...f.dash };
	f.mv = {}; f.moves.GR ||= m('Grab', 'grab', 4, 5, 13, [0, 34 + (f.grabr || 0), 0, 60], 0, 'G', 0, 0, { z: 15, v: [[2, 20]] });
	// rank: weak 1, medium 2, heavy 3, special 4, super 5. A hit can be followed by anything of a higher rank.
	for (const s of SLOTS) { const mv = f.moves[s]; if (mv) { mv.slot = s; mv.who = who; mv.rank = s[0] === 'A' ? { W: 1, M: 2, H: 3, T: 3 }[s[1]] : 'WMHBRDS'.includes(s[0]) && s !== 'WK' && s !== 'WE' ? RANK[s[0]] : s === 'WE' ? 3 : 0; if (s[0] === 'X' || s[0] === 'C') mv.rank = 4; if (mv.as) mv.rank = mv.as; if (s[0] === 'A') mv.air = 1; if (s === 'AT') mv.toair = 1; if (s[0] === 'T') mv.thr = s[1]; } f.mv[s] = reg(mv); }
	f.weaks = [1, 2, 3, 4].filter((n) => f.mv['W' + n]).length; f.airweaks = [1, 2, 3, 4].filter((n) => f.mv['AW' + n]).length;
	for (const g of GROUPS) { const l = f.moves[g]; if (!l) { f.mv[g] = g[0] === 'a' && f.moves[g[1]] && (f.moves[g[1]][0].both) ? f.mv[g[1]] : null; continue; } f.mv[g] = l.map((mv, k) => { mv.slot = g + (k + 1); mv.grp = 'FBD'.indexOf(g[g.length - 1]) + 1; mv.str = k + 1; mv.who = who; mv.rank = 4; if (g[0] === 'a') mv.air = 1; return reg(mv); }); }
});
ALTS.forEach((a) => { if (a) a.ids = a.mv.map((mv, k) => { mv.slot = 'D' + (k + 1); mv.grp = 3; mv.str = k + 1; mv.rank = 4; return reg(mv); }); });
export const allMoves = (ch) => { const f = FIGHTERS[ch]; return [...SLOTS.map((s) => f.moves[s]), ...GROUPS.flatMap((g) => f.moves[g] || [])].filter(Boolean); };
export const MISC = {
	swing: reg(m('Swing It', 'swing', 7, 4, 13, [0, 54, 8, 70], 14, 'K', 56, 34, { z: 18, hs: 4, item: 1 })),
	toss: reg(m('Throw It', 'throwf', 6, 2, 12, [], 0, 'N', 0, 0, { item: 2 })),
	shoot: reg(m('Staple It', 'cast', 4, 3, 9, [], 0, 'N', 0, 0, { item: 3 })),
};
