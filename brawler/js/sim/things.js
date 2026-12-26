// Everything in the building that isn't a fighter: enemies, bosses, furniture, things that fly, things you pick up, perks.
import { m, reg } from './moves.js';

// ---------------------------------------------------------------- enemies
// hp, speed (px a tick * 10), w weight (0 light to 4 huge), keep: distance to hold while waiting its turn, tok: attack turns it needs.
// Each move has near/far: the distance at which it is chosen, and a long wind-up, which is the tell.
// skill: something it does besides hitting. every: ticks between uses.
const e = (id, name, hp, spd, w, keep, moves, o = {}) => ({ id, name, hp, spd, w, keep, tok: 1, moves, cash: 2, hh: 58, hw: 13, ...o });
const jab = (n, su, d, reach = 38, o = {}) => m(n, 'jab', su, 4, 22, [4, reach, 20, 56], d, 'L', 16, 0, { near: 0, far: reach - 6, v: [[su - 3, 16]], ...o });

export const ENEMIES = [
	e('intern', 'Intern', 22, 17, 0, 60, [jab('Eager Slap', 20, 4, 36), m('Coffee Run', 'shoulder', 24, 10, 26, [0, 34, 8, 50], 5, 'H', 24, 0, { near: 50, far: 110, v: [[24, 40], [34, 8]] })], { cash: 1, hh: 50, swarm: 1 }),
	e('clerk', 'Clerk', 40, 14, 1, 84, [jab('Memo', 22, 6), m('Reply All', 'hook', 28, 4, 26, [4, 42, 18, 58], 9, 'K', 40, 26, { near: 0, far: 38, v: [[24, 24]] })]),
	e('runner', 'Go-Getter', 30, 24, 0, 130, [m('Circle Back', 'flykick', 24, 16, 30, [0, 42, 8, 50], 8, 'K', 44, 30, { near: 60, far: 190, v: [[24, 60, 22], [40, 14]] })], { cash: 2 }),
	e('stapler', 'Staple Sniper', 30, 14, 1, 190, [m('Collate', 'cast', 34, 10, 30, [], 0, 'N', 0, 0, { near: 70, far: 280, pr: [[34, 'staple', 20, 40, 56, 0], [40, 'staple', 20, 40, 56, 0]], line: 1 }), jab('Go Away', 20, 4)], { cash: 3 }),
	e('manager', 'Middle Manager', 62, 13, 2, 150, [m('Clipboard', 'overhead', 30, 4, 28, [4, 44, 8, 66], 10, 'S', 14, -40, { near: 0, far: 40, v: [[26, 20]] })], { cash: 5, skill: 'buff', every: 420, hh: 62 }),
	e('guard', 'Security', 70, 12, 3, 74, [m('Shield Shove', 'shoulder', 26, 8, 28, [0, 40, 6, 58], 9, 'K', 46, 24, { near: 0, far: 60, v: [[26, 42], [34, 6]] }), m('Baton', 'overhead', 26, 4, 26, [4, 44, 10, 66], 10, 'H', 22, 0, { near: 0, far: 40 })], { cash: 4, shield: 1, hh: 62, hw: 15 }),
	e('cable', 'Cable Guy', 45, 14, 1, 140, [m('Yank', 'whip', 34, 6, 32, [10, 150, 16, 50], 6, 'H', 0, 0, { near: 40, far: 150, pull: 90, fx: 'shock', line: 1 }), jab('Crimp', 22, 6)], { cash: 3 }),
	e('hr', 'HR Partner', 42, 14, 1, 200, [m('Mediate', 'shout', 30, 6, 26, [0, 54, 0, 62], 5, 'K', 50, 20, { near: 0, far: 50, z: 24 })], { cash: 4, skill: 'heal', every: 330 }),
	e('sales', 'Sales Bro', 55, 18, 1, 170, [m('Hard Close', 'shoulder', 34, 26, 34, [0, 44, 6, 58], 13, 'W', 70, 30, { near: 70, far: 300, v: [[34, 66], [60, 10]], line: 1 }), m('Nine Iron', 'swing', 28, 5, 28, [0, 56, 14, 64], 10, 'K', 50, 32, { near: 0, far: 52 })], { cash: 4, prop: 'club' }),
	e('copy', 'Copy of Clerk', 34, 16, 0, 80, [jab('Duplicate', 20, 5), m('Triplicate', 'cross', 26, 4, 22, [4, 42, 20, 56], 7, 'H', 22, 0, { near: 0, far: 38, v: [[22, 22]] })], { split: 1, cash: 1 }),
	e('vacuum', 'Clean-O-Bot', 36, 20, 2, 60, [m('Suck Up', 'ball', 24, 40, 30, [-14, 24, 0, 20], 7, 'K', 20, 40, { near: 20, far: 220, v: [[24, 44], [64, 6]], line: 1 })], { hh: 20, hw: 18, low: 1, bot: 1, cash: 3 }),
	e('speaker', 'Motivator', 50, 13, 1, 160, [m('You Got This!', 'shout', 36, 16, 30, [10, 130, 0, 70], 8, 'K', 64, 24, { near: 20, far: 140, z: 26, rh: 20, line: 1 })], { cash: 4, prop: 'horn' }),
	e('auditor', 'Auditor', 44, 23, 1, 90, [m('Sticky Fingers', 'grab', 18, 6, 22, [0, 36, 10, 56], 3, 'H', 10, 0, { near: 0, far: 32, steal: 1, v: [[16, 24]] })], { cash: 10, thief: 1 }),
	e('yoga', 'Wellness Coach', 48, 17, 1, 90, [m('Sun Salutation', 'roundkick', 22, 5, 22, [0, 50, 20, 66], 9, 'K', 44, 32, { near: 0, far: 46 }), m('Inner Peace', 'spinkick', 26, 14, 26, [-36, 44, 10, 60], 6, 'H', 20, 0, { near: 0, far: 44, rh: 7, z: 22 })], { evade: 45, cash: 3 }),
	e('chef', 'Line Cook', 58, 13, 2, 130, [m('Soup of the Day', 'throwitem', 34, 4, 30, [], 0, 'N', 0, 0, { near: 60, far: 220, pr: [[34, 'soup', 20, 50, 34, 34]] }), m('Pan Out', 'swing', 26, 5, 26, [0, 52, 12, 64], 11, 'K', 46, 30, { near: 0, far: 46 })], { cash: 4, prop: 'pan' }),
	e('barista', 'Barista', 36, 17, 0, 110, [m('Extra Hot', 'throwitem', 26, 8, 24, [4, 66, 0, 58], 7, 'H', 20, 0, { near: 0, far: 62, fx: 'burn', z: 20 })], { cash: 3 }),
	e('loader', 'Loader', 105, 11, 4, 70, [m('Lift With Your Back', 'grab', 30, 6, 34, [0, 44, 0, 62], 12, 'K', 88, 44, { near: 0, far: 38, toss: 1, v: [[26, 26]] }), m('Pallet Drop', 'groundpound', 40, 5, 38, [-50, 56, 0, 30], 14, 'U', 10, 54, { near: 0, far: 60, z: 36, wv: 60 })], { cash: 7, tok: 2, hh: 70, hw: 18, big: 1, arm: 1 }),
	e('courier', 'Bike Courier', 40, 30, 1, 240, [m('Bike Lane', 'ride', 30, 70, 20, [-20, 34, 0, 56], 11, 'K', 50, 44, { near: 0, far: 600, v: [[30, 78]], z: 14, line: 1, thru: 1 })], { cash: 4, ride: 1 }),
	e('drone', 'Survey Drone', 26, 18, 0, 120, [m('Feedback', 'cast', 34, 6, 26, [], 0, 'N', 0, 0, { near: 0, far: 200, pr: [[34, 'spark', 8, 10, 40, -20]] })], { fly: 52, hh: 22, hw: 14, bot: 1, cash: 3 }),
	e('lawyer', 'Paralegal', 46, 15, 1, 150, [m('Red Tape', 'cast', 34, 4, 28, [], 0, 'N', 0, 0, { near: 40, far: 220, pr: [[34, 'tape', 20, 36, 46, 0]] }), jab('Subpoena', 22, 7, 42)], { cash: 4 }),
	e('exec', 'Assistant', 40, 18, 0, 230, [jab('He Is Busy', 20, 6)], { skill: 'call', every: 400, cash: 5 }),
	e('bodyguard', 'Bodyguard', 125, 13, 4, 80, [m('Escort Out', 'haymaker', 30, 5, 30, [0, 52, 14, 62], 15, 'W', 90, 30, { near: 0, far: 46, v: [[26, 30]] }), m('Lockdown', 'lariat', 34, 16, 32, [-30, 46, 24, 66], 12, 'K', 50, 40, { near: 30, far: 130, v: [[34, 44], [50, 8]], z: 18 })], { cash: 8, tok: 2, hh: 72, hw: 17, big: 1, arm: 1, nograb: 1 }),
	e('share', 'Shareholder', 56, 15, 1, 150, [m('Hostile Bid', 'poleswing', 26, 5, 26, [0, 64, 14, 62], 11, 'K', 50, 32, { near: 0, far: 58 }), m('Drop In Value', 'stomp', 30, 30, 26, [-18, 22, -10, 16], 10, 'S', 10, -60, { near: 50, far: 180, v: [[28, 40, 76]], land: 1, wv: 40 })], { cash: 9, chute: 1, prop: 'umbrella' }),
	e('consult', 'Consultant', 52, 16, 1, 150, [m('Synergy Cut', 'poke', 20, 5, 24, [6, 70, 20, 54], 10, 'H', 26, 0, { near: 0, far: 64 }), m('Deck', 'cast', 30, 6, 26, [], 0, 'N', 0, 0, { near: 80, far: 240, pr: [[30, 'paper', 20, 40, 52, 8], [30, 'paper', 20, 40, 52, 0], [30, 'paper', 20, 40, 52, -6]] })], { cash: 5, blink: 1 }),
	// The tutorial's punching bag, and the bosses' helpers and parts.
	e('dummy', 'Beanbag Dave', 9999, 0, 1, 60, [], { cash: 0, dummy: 1, hh: 62 }),
	e('rack', 'Server Rack', 85, 0, 4, 0, [], { cash: 4, still: 1, hh: 78, hw: 18, bot: 1, nograb: 1, arm: 1 }),
	// ---------------- bosses
	e('reggie', 'Reggie, Head of Security', 460, 13, 4, 70, [
		m('Bag Check', 'haymaker', 28, 5, 28, [0, 56, 12, 66], 13, 'K', 60, 30, { near: 0, far: 50, v: [[24, 34]] }),
		m('Badge Please', 'shoulder', 40, 60, 40, [-4, 50, 0, 66], 16, 'W', 90, 34, { near: 90, far: 700, v: [[40, 74]], line: 1, crash: 1 }),
		m('Pat Down', 'groundpound', 40, 5, 36, [-60, 66, 0, 30], 13, 'U', 10, 58, { near: 0, far: 70, z: 40, wv: 74 })], { boss: 1, hh: 76, hw: 20, phases: 2, gim: 'gates', calls: 'guard' }),
	e('sorter', 'The Sorter', 560, 13, 4, 130, [
		m('Two-Day Shipping', 'ride', 44, 80, 46, [-10, 62, 0, 60], 17, 'W', 90, 40, { near: 40, far: 900, v: [[44, 72]], line: 1, crash: 1, z: 22 }),
		m('Overhead Bin', 'throwitem', 32, 6, 28, [], 0, 'N', 0, 0, { near: 60, far: 400, pr: [[32, 'crate', 20, 80, 36, 40]] }),
		m('Forks Up', 'upper', 28, 5, 30, [0, 60, 0, 80], 13, 'U', 12, 70, { near: 0, far: 56 })], { boss: 1, hh: 82, hw: 24, phases: 2, gim: 'belts', calls: 'loader', mount: 1 }),
	e('chefboss', 'Chef Supreme', 620, 14, 4, 100, [
		m('Cleaver Clause', 'overhead', 28, 5, 28, [4, 60, 4, 76], 14, 'S', 16, -56, { near: 0, far: 56, v: [[24, 26]] }),
		m('Tasting Menu', 'throwitem', 34, 24, 28, [], 0, 'N', 0, 0, { near: 60, far: 500, pr: [[34, 'soup', 20, 60, 30, 36], [42, 'soup', 20, 60, 42, 36], [50, 'soup', 20, 60, 54, 36]] }),
		m('Flambé', 'cast', 40, 40, 30, [20, 170, 0, 56], 6, 'K', 40, 30, { near: 0, far: 170, rh: 10, fx: 'burn', beam: 'fire', z: 18, line: 1 })], { boss: 1, hh: 80, hw: 22, phases: 3, gim: 'buffet', calls: 'chef', prop: 'pan' }),
	e('brenda', 'Brenda from People', 580, 17, 2, 150, [
		m('Exit Interview', 'poke', 24, 5, 24, [6, 70, 20, 56], 12, 'K', 60, 28, { near: 0, far: 62 }),
		m('Paperwork', 'cast', 32, 20, 26, [], 0, 'N', 0, 0, { near: 60, far: 500, pr: [[32, 'paper', 20, 44, 50, 8], [38, 'paper', 20, 44, 50, 0], [44, 'paper', 20, 44, 50, -5], [50, 'tape', 20, 36, 46, 0]] }),
		m('Trust Fall', 'flop', 34, 40, 34, [-26, 30, -10, 40], 15, 'K', 50, 44, { near: 40, far: 240, v: [[32, 44, 84]], land: 1, wv: 70 })], { boss: 1, hh: 66, hw: 15, phases: 3, gim: 'stamps', calls: 'hr' }),
	e('mainframe', 'M.A.I.N.F.R.A.M.E.', 520, 0, 4, 0, [
		m('Ping Flood', 'cast', 34, 40, 30, [], 0, 'N', 0, 0, { near: 0, far: 900, pr: [[34, 'spark', -30, 30, 44, 0], [42, 'spark', -30, 50, 44, -2], [50, 'spark', -30, 30, 44, 3], [58, 'spark', -30, 50, 44, 0], [66, 'spark', -30, 30, 44, -3]] }),
		m('Fan Speed 100%', 'shout', 40, 40, 30, [20, 420, 0, 90], 3, 'L', 60, 10, { near: 0, far: 420, rh: 8, z: 70, line: 1 }),
		m('Segfault', 'groundpound', 44, 6, 40, [-70, 90, 0, 60], 16, 'K', 80, 40, { near: 0, far: 100, z: 60, fx: 'shock', wv: 100 })], { boss: 1, hh: 110, hw: 44, phases: 3, gim: 'floorzap', calls: 'drone', still: 1, bot: 1, core: 1 }),
	e('chad', 'Chad, VP of Sales', 560, 20, 3, 160, [
		m('Close the Deal', 'shoulder', 34, 26, 30, [0, 48, 6, 60], 14, 'W', 80, 30, { near: 70, far: 500, v: [[34, 70], [60, 10]], line: 1 }),
		m('Fore!', 'swing', 28, 6, 26, [0, 62, 10, 66], 13, 'K', 64, 36, { near: 0, far: 56, pr: [[29, 'golf', 30, 20, 90, 12]] }),
		m('Bucket of Balls', 'swing', 30, 30, 26, [], 0, 'N', 0, 0, { near: 80, far: 500, pr: [[30, 'golf', 30, 20, 80, 14], [38, 'golf', 30, 20, 80, 4], [46, 'golf', 30, 20, 80, 22]] })], { boss: 1, hh: 68, hw: 15, phases: 3, gim: 'traffic', calls: 'sales', prop: 'club' }),
	e('synergy', 'Synergy', 380, 19, 2, 90, [
		m('Align', 'roundkick', 22, 5, 22, [0, 54, 18, 68], 11, 'K', 50, 34, { near: 0, far: 48 }),
		m('Low-Hanging Fruit', 'slide', 28, 16, 28, [0, 46, 0, 26], 11, 'U', 14, 60, { near: 50, far: 260, v: [[28, 64], [44, 8]], line: 1 }),
		m('Win-Win', 'spinkick', 26, 20, 26, [-46, 50, 6, 64], 7, 'H', 24, 0, { near: 0, far: 50, rh: 7, z: 26, v: [[26, 26]] })], { boss: 1, hh: 66, hw: 14, phases: 2, gim: 'twins', evade: 25 }),
	e('leverage', 'Leverage', 480, 12, 4, 80, [
		m('Core Strength', 'doublefist', 30, 5, 30, [0, 58, 6, 74], 16, 'W', 90, 34, { near: 0, far: 52, v: [[26, 28]] }),
		m('Dead Lift', 'grab', 30, 6, 34, [0, 48, 0, 66], 15, 'K', 96, 48, { near: 0, far: 42, toss: 1, v: [[26, 30]] }),
		m('Leg Day', 'groundpound', 40, 5, 36, [-70, 76, 0, 34], 14, 'U', 10, 60, { near: 0, far: 90, z: 44, wv: 86 })], { boss: 1, hh: 78, hw: 20, phases: 2, gim: 'twins', big: 1 }),
	e('chair', 'The Chairwoman', 700, 15, 3, 120, [
		m('Point of Order', 'overhead', 28, 5, 26, [4, 64, 4, 78], 15, 'S', 16, -56, { near: 0, far: 58 }),
		m('Motion Carried', 'shoulder', 36, 30, 32, [0, 50, 0, 62], 15, 'W', 90, 32, { near: 80, far: 500, v: [[36, 72], [66, 10]], line: 1 }),
		m('Minutes', 'cast', 32, 24, 26, [], 0, 'N', 0, 0, { near: 70, far: 500, pr: [[32, 'paper', 20, 50, 52, 6], [36, 'paper', 20, 50, 52, 0], [40, 'paper', 20, 50, 52, -4], [48, 'gavel', 20, 70, 40, 40]] })], { boss: 1, hh: 70, hw: 16, phases: 3, gim: 'board', calls: 'share', prop: 'gavel' }),
	e('ceo', 'Mr. Evermore', 900, 17, 3, 120, [
		m('Golden Handshake', 'haymaker', 26, 5, 26, [0, 58, 10, 66], 15, 'W', 90, 32, { near: 0, far: 52, v: [[22, 36]] }),
		m('Restructure', 'poleswing', 28, 16, 26, [-50, 74, 4, 64], 12, 'K', 60, 40, { near: 0, far: 70, rh: 9, z: 28 }),
		m('Bonus Round', 'cast', 32, 30, 26, [], 0, 'N', 0, 0, { near: 60, far: 600, pr: [[32, 'coinshot', 20, 44, 60, 8], [38, 'coinshot', 20, 44, 60, 0], [44, 'coinshot', 20, 44, 60, -6], [50, 'coinshot', 20, 44, 60, 14], [56, 'coinshot', 20, 44, 60, 3]] }),
		m('Quarterly Drop', 'stomp', 34, 40, 30, [-30, 34, -10, 30], 17, 'K', 50, 50, { near: 60, far: 400, v: [[32, 40, 90]], land: 1, wv: 96 })], { boss: 1, hh: 74, hw: 16, phases: 4, gim: 'clock', calls: 'bodyguard', prop: 'cane' }),
];
export const EK = Object.fromEntries(ENEMIES.map((x, i) => [x.id, i]));
ENEMIES.forEach((x) => { x.mv = x.moves.map((mv) => { mv.foe = 1; return reg(mv); }); });
// Elites: one of the above, with a title.
export const ELITES = [null,
	{ id: 'caffeine', name: 'Caffeinated', hp: 1.3, spd: 1.35, cd: 0.6 },
	{ id: 'tenured', name: 'Tenured', hp: 1.6, spd: 0.95, cd: 1, arm: 1 },
	{ id: 'golden', name: 'Overpaid', hp: 1.5, spd: 1.1, cd: 1, cash: 12 },
	{ id: 'volatile', name: 'Volatile', hp: 1.3, spd: 1.1, cd: 0.9, boom: 1 },
	{ id: 'sticky', name: 'Passive-Aggressive', hp: 1.4, spd: 1, cd: 0.8, thorn: 1 }];

// ---------------------------------------------------------------- shots: things in flight, traps, and things that go off
// g gravity*10, life ticks, r radius, boom blast radius, stay: hits again every n ticks, art and size: drawn as that, bigger.
// gadget: stays, three at most. fuse: lies there until its time is up or somebody touches it. sets: sets off every gadget its owner has when it passes one. trail: leaves puddles every n ticks.
export const SHOTS = [
	{ id: 'duck', g: 3, life: 90, r: 9, d: 12, re: 'H', kx: 26, ky: 0, bounce: 2 },
	{ id: 'duckm', art: 'duck', size: 1.4, g: 3, life: 90, r: 12, d: 11, re: 'U', kx: 10, ky: 54, bounce: 4 },
	{ id: 'duckh', art: 'duck', size: 3, g: 2, life: 120, r: 24, d: 8, re: 'U', kx: 12, ky: 42, bounce: 5, pierce: 1, stay: 13 },
	{ id: 'coffee', g: 3, life: 100, r: 11, d: 12, re: 'H', kx: 14, ky: 0, fx: 'burn', boom: 40 },
	{ id: 'bubble', g: 0, life: 150, r: 13, d: 4, re: 'T', kx: 4, ky: 0, fx: 'wet', slow: 1 },
	{ id: 'bubbleh', art: 'bubble', size: 2.6, g: 0, life: 200, r: 32, d: 7, re: 'T', kx: 4, ky: 0, fx: 'wet', slow: 1, pierce: 1 },
	{ id: 'sparkh', art: 'spark', size: 2.6, g: 0, life: 110, r: 20, d: 6, re: 'H', kx: 12, ky: 26, fx: 'shock', pierce: 1, stay: 9, sets: 1 },
	{ id: 'mine', art: 'parcel', g: 3, life: 70, r: 12, d: 12, re: 'U', kx: 10, ky: 60, boom: 46, fuse: 1 },
	{ id: 'mineh', art: 'parcel', size: 2, g: 3, life: 56, r: 20, d: 24, re: 'W', kx: 70, ky: 56, boom: 84, fuse: 1 },
	{ id: 'frog', g: 3, life: 120, r: 10, d: 9, re: 'U', kx: 10, ky: 50, bounce: 3, pierce: 1 },
	{ id: 'router', g: 3, life: 480, r: 12, d: 6, re: 'L', kx: 6, ky: 0, fx: 'shock', zap: 52, every: 44, gadget: 1, blast: 62, bd: 9, wear: 130 },
	{ id: 'spark', g: 0, life: 70, r: 9, d: 7, re: 'H', kx: 10, ky: 0, fx: 'shock', sets: 1 },
	{ id: 'bomb', g: 3, life: 120, r: 9, d: 14, re: 'U', kx: 20, ky: 54, boom: 46 },
	{ id: 'bolt', g: 0, life: 60, r: 16, d: 13, re: 'K', kx: 24, ky: 40, fx: 'shock', boom: 34 },
	{ id: 'paper', g: 0, life: 80, r: 9, d: 8, re: 'H', kx: 20, ky: 0 },
	{ id: 'staple', g: 0, life: 60, r: 6, d: 5, re: 'L', kx: 12, ky: 0 },
	{ id: 'parcel', g: 3, life: 100, r: 10, d: 15, re: 'K', kx: 46, ky: 44, boom: 42 },
	{ id: 'bucket', g: 3, life: 100, r: 11, d: 9, re: 'H', kx: 16, ky: 0, fx: 'wet', puddle: 'water' },
	{ id: 'soup', g: 3, life: 120, r: 11, d: 9, re: 'H', kx: 10, ky: 0, fx: 'burn', puddle: 'soup' },
	{ id: 'tape', g: 0, life: 100, r: 10, d: 4, re: 'D', kx: 0, ky: 0 },
	{ id: 'golf', g: 1, life: 90, r: 7, d: 9, re: 'H', kx: 26, ky: 0, bounce: 2 },
	{ id: 'crate', g: 3, life: 140, r: 18, d: 15, re: 'K', kx: 40, ky: 40, boom: 40 },
	{ id: 'gavel', g: 3, life: 120, r: 14, d: 15, re: 'S', kx: 10, ky: -50, boom: 46 },
	{ id: 'coinshot', g: 0, life: 90, r: 8, d: 8, re: 'H', kx: 24, ky: 0 },
	{ id: 'fog', g: 0, life: 200, r: 44, d: 0, re: 'N', kx: 0, ky: 0, stay: 30, pierce: 1, fx: 'cold', cloud: 1 },
];
export const SK = Object.fromEntries(SHOTS.map((x, i) => [x.id, i]));

// ---------------------------------------------------------------- furniture and things to throw
// lift: how it is held (1 one hand, 2 overhead, 0 can't), d throw damage, uses: swings or shots before it breaks
export const PROPS = [
	{ id: 'chair', name: 'Swivel Chair', hp: 14, d: 16, lift: 2, uses: 4, hw: 14, hh: 34, loot: 0, on: '' },
	{ id: 'stapler', name: 'Stapler', hp: 8, d: 8, lift: 1, uses: 10, shoot: 1, hw: 8, hh: 12, loot: 0, on: '' },
	{ id: 'cooler', name: 'Water Cooler', hp: 22, d: 24, lift: 2, uses: 2, hw: 13, hh: 48, loot: 1, on: 'water' },
	{ id: 'printer', name: 'Printer', hp: 34, d: 34, lift: 2, uses: 2, hw: 18, hh: 34, loot: 2, on: 'boom' },
	{ id: 'exting', name: 'Fire Extinguisher', hp: 12, d: 18, lift: 1, uses: 3, hw: 8, hh: 26, loot: 0, on: 'fog' },
	{ id: 'plant', name: 'Office Plant', hp: 10, d: 13, lift: 2, uses: 2, hw: 12, hh: 42, loot: 1, on: '' },
	{ id: 'monitor', name: 'Monitor', hp: 10, d: 17, lift: 2, uses: 2, hw: 14, hh: 26, loot: 1, on: 'zap' },
	{ id: 'bin', name: 'Recycling Bin', hp: 14, d: 14, lift: 2, uses: 3, hw: 12, hh: 28, loot: 2, on: '' },
	{ id: 'box', name: 'Moving Box', hp: 8, d: 12, lift: 2, uses: 1, hw: 15, hh: 26, loot: 3, on: '' },
	{ id: 'club', name: 'Golf Club', hp: 20, d: 12, lift: 1, uses: 8, hw: 8, hh: 14, loot: 0, on: '' },
	{ id: 'desk', name: 'Desk', hp: 60, d: 0, lift: 0, uses: 0, hw: 32, hh: 34, loot: 3, on: 'paper', solid: 1 },
	{ id: 'vending', name: 'Snack Machine', hp: 80, d: 0, lift: 0, uses: 0, hw: 22, hh: 76, loot: 5, on: 'zap', solid: 1 },
	{ id: 'cabinet', name: 'Filing Cabinet', hp: 45, d: 0, lift: 0, uses: 0, hw: 14, hh: 54, loot: 3, on: 'paper', solid: 1 },
	{ id: 'buffet', name: 'Buffet Cart', hp: 60, d: 0, lift: 0, uses: 0, hw: 30, hh: 36, loot: 3, on: 'soup', solid: 1 },
	{ id: 'dumbbell', name: 'Dumbbell', hp: 40, d: 30, lift: 1, uses: 6, hw: 9, hh: 12, loot: 0, on: '' },
	{ id: 'vase', name: 'Priceless Vase', hp: 6, d: 15, lift: 2, uses: 1, hw: 11, hh: 36, loot: 4, on: '' },
	{ id: 'vent', name: 'Loose Vent Cover', hp: 26, d: 0, lift: 0, uses: 0, hw: 16, hh: 30, loot: 6, on: '', secret: 1 },
	{ id: 'glass', name: 'Glass Wall', hp: 16, d: 0, lift: 0, uses: 0, hw: 5, hh: 120, loot: 0, on: 'glass', wall: 1 },
	{ id: 'gate', name: 'Turnstile', hp: 60, d: 0, lift: 0, uses: 0, hw: 10, hh: 44, loot: 1, on: '', solid: 1 },
];
export const PK = Object.fromEntries(PROPS.map((x, i) => [x.id, i]));

export const PICKS = [
	{ id: 'coin', name: 'Petty Cash', v: 1 }, { id: 'cash', name: 'Bundle of Cash', v: 5 },
	{ id: 'donut', name: 'Donut', heal: 25 }, { id: 'lunch', name: "Somebody's Lunch", heal: 70 }, { id: 'coffee', name: 'Coffee', meter: 40 },
	{ id: 'envelope', name: 'The Envelope' }, { id: 'token', name: 'Locker Token' },
];
export const IK = Object.fromEntries(PICKS.map((x, i) => [x.id, i]));

// ---------------------------------------------------------------- perks
// pas: numbers added while you own it. on/do: when something happens, do something. Statuses then work on each other:
// wet + shock chains to neighbours, burn + wet steams (heals nobody, hurts everybody near), cold + heavy hit shatters.
const p = (id, name, desc, o) => ({ id, name, desc, max: 2, ...o });
export const PERKS = [
	p('raise', 'Modest Raise', 'All damage +12%.', { pas: { dmg: 12 } }),
	p('mug', 'World\'s Okayest Boss', 'Health +25%.', { pas: { hp: 25 } }),
	p('shoes', 'Sensible Shoes', 'Walk and run 12% faster.', { pas: { spd: 12 } }),
	p('ergo', 'Ergonomic Chair', 'Take 12% less damage.', { pas: { def: 12 } }),
	p('gym', 'Gym Membership', 'Throws and thrown things do 40% more.', { pas: { thr: 40 } }),
	p('deadline', 'Deadline', 'Below a third of your health: damage +40%.', { pas: { low: 40 } }),
	p('overach', 'Overachiever', 'Damage +1% for every 2 hits in your combo, up to 30%.', { pas: { cmb: 1 } }),
	p('backstab', 'Office Politics', 'Hits from behind do 40% more.', { pas: { back: 40 } }),
	p('firstimp', 'First Impressions', 'Hits on people at full health do 60% more.', { pas: { first: 60 } }),
	p('finisher', 'Closing Time', 'Enemies below a fifth of their health are finished instantly by heavies.', { pas: { exec: 20 }, max: 1 }),
	p('longarm', 'Long Reach', 'All your hits reach 12 pixels further.', { pas: { reach: 12 } }),
	p('wide', 'Open Plan', 'All your hits reach deeper into the room.', { pas: { deep: 7 } }),
	p('tripleshot', 'Triple Shot', 'Heavy specials cost 20% less power.', { pas: { cst: 20 } }),
	p('energy', 'Energy Drink', 'The power bar fills 30% faster.', { pas: { mtr: 30 } }),
	p('stretch', 'Desk Yoga', 'Enemies you launch float: two more juggle hits.', { pas: { jug: 2 } }),
	p('trampoline', 'Rubber Floor', 'Your knockdowns bounce off the floor once more.', { pas: { fbn: 1 }, max: 1 }),
	p('drywall', 'Thin Walls', 'Wall bounces do double damage and stun neighbours.', { on: 'wall', do: 'wave', v: 14, r: 60 }),
	p('hops', 'Trampoline Budget', 'One more jump in the air.', { pas: { jmp: 1 }, max: 1 }),
	p('airtime', 'Frequent Flyer', 'Air attacks do 35% more.', { pas: { air: 35 } }),
	p('longdodge', 'Slip Out Early', 'Dodges last longer and can\'t be hit for longer.', { pas: { ddg: 5 } }),
	p('parrywin', 'Generous Reading', 'The parry window is 5 ticks longer.', { pas: { par: 5 }, max: 1 }),
	p('grabby', 'Firm Handshake', 'Grab from further away, and hold on longer.', { pas: { grb: 16 }, max: 1 }),
	p('piggy', 'Expense Account', 'Cash is worth 35% more to the team.', { pas: { csh: 35 } }),
	p('magnet', 'Sticky Notes', 'Coins, food and coffee come to you.', { pas: { mag: 80 }, max: 1 }),
	p('secondwind', 'Second Wind', 'Once a floor, survive a knockout with a quarter of your health.', { pas: { wind: 1 }, max: 1 }),
	p('nurse', 'First Aid Course', 'Revive friends three times faster, and to more health.', { pas: { nur: 1 }, max: 1 }),
	p('lunchbox', 'Meal Prep', 'Food heals 60% more.', { pas: { fod: 60 } }),
	p('sturdy', 'Built Different', 'Furniture you hold lasts twice as long.', { pas: { stu: 1 }, max: 1 }),
	p('armor', 'Thick Skin', 'Your heavy attacks don\'t flinch.', { pas: { arm: 1 }, max: 1 }),
	p('runner', 'Always Late', 'Running attacks do 45% more.', { pas: { rnd: 45 } }),
	p('static', 'Static Carpet', 'Your fourth hit in a row shocks.', { on: 'nth', do: 'shock', n: 4 }),
	p('hotcoffee', 'Second Coffee', 'Heavy hits set people on fire.', { on: 'heavy', do: 'burn' }),
	p('icebreaker', 'Icebreaker', 'Launching somebody chills them. Heavy hits shatter the chilled.', { on: 'launch', do: 'cold' }),
	p('leaky', 'Leaky Bottle', 'Running attacks and dodges leave people wet.', { on: 'runhit', do: 'wet' }),
	p('puddle', 'Spill Response', 'Dodging leaves a puddle behind.', { on: 'dodge', do: 'puddle' }),
	p('chain', 'Reply-All Storm', 'Shocks jump to one more neighbour, and hurt more.', { pas: { chn: 1 } }),
	p('grease', 'Grease Fire', 'Burning people explode when they are knocked out.', { pas: { grs: 1 }, max: 1 }),
	p('frost', 'Broken Thermostat', 'Chilled people move even slower and shatter for double.', { pas: { frs: 1 }, max: 1 }),
	p('waver', 'Heavy Footsteps', 'Landing from a jump knocks people over.', { on: 'land', do: 'wave', v: 8, r: 46 }),
	p('launchwave', 'Up or Out', 'Launchers send a shockwave.', { on: 'launch', do: 'wave', v: 6, r: 54 }),
	p('throwboom', 'Impact Report', 'People you throw explode where they land.', { on: 'throwland', do: 'wave', v: 16, r: 58 }),
	p('killcoin', 'Finder\'s Fee', 'One in three knockouts drops extra cash.', { on: 'kill', do: 'coin', pct: 34 }),
	p('killheal', 'Schadenfreude', 'Knockouts heal you a little.', { on: 'kill', do: 'heal', v: 3 }),
	p('killcd', 'Momentum', 'Every knockout gives back a tenth of a power segment.', { on: 'kill', do: 'power', v: 100 }),
	p('killstaple', 'Loose Staples', 'Knockouts spray staples.', { on: 'kill', do: 'shot', shot: 'staple', cnt: 4 }),
	p('parryheal', 'Conflict Resolution', 'Parries heal you.', { on: 'parry', do: 'heal', v: 9 }),
	p('parryzap', 'Cease Fire', 'Parries shock everybody near.', { on: 'parry', do: 'wavefx', fx: 'shock', v: 10, r: 70 }),
	p('parrybuff', 'Smug', 'After a parry you do 30% more for 4 seconds.', { on: 'parry', do: 'buff', v: 240 }),
	p('dodgebuff', 'Not My Problem', 'After a dodge your next second hits 30% harder.', { on: 'dodge', do: 'buff', v: 60 }),
	p('dodgeduck', 'Duck and Cover', 'Dodging drops a rubber duck behind you.', { on: 'dodge', do: 'shot', shot: 'duck', cnt: 1 }),
	p('comboduck', 'Duck Season', 'Every tenth hit of a combo throws ducks.', { on: 'tenth', do: 'shot', shot: 'duck', cnt: 3 }),
	p('combomail', 'Bulk Rate', 'Every tenth hit of a combo drops a parcel bomb.', { on: 'tenth', do: 'shot', shot: 'parcel', cnt: 1 }),
	p('specheal', 'Therapeutic Shouting', 'Specials that hit heal you.', { on: 'special', do: 'heal', v: 2 }),
	p('specwave', 'Loud Typing', 'Starting a special shoves people away.', { on: 'specstart', do: 'wave', v: 5, r: 52 }),
	p('specrouter', 'Smart Office', 'Starting a special sometimes leaves a router.', { on: 'specstart', do: 'shot', shot: 'router', cnt: 1, pct: 12 }),
	p('hurtboom', 'Hostile Work Environment', 'When you are knocked down, everybody near you goes too.', { on: 'down', do: 'wave', v: 16, r: 80 }),
	p('hurtmeter', 'Grudge', 'Getting hurt fills your power bar faster.', { pas: { grd: 100 } }),
	p('friendly', 'Team Player', 'Standing near a friend: both of you do 15% more.', { pas: { frd: 15 } }),
	p('revboom', 'Dramatic Return', 'Reviving a friend blows everybody else away.', { on: 'revive', do: 'wave', v: 30, r: 130 }),
	p('breaker', 'Property Damage', 'Things you break explode a little and drop more.', { on: 'break', do: 'wave', v: 12, r: 50 }),
	p('mugger', 'Union Dues', 'Holding somebody and hitting them shakes out coins.', { on: 'pummel', do: 'coin', pct: 60 }),
	p('superlong', 'Overtime Pay', 'Supers do 40% more.', { pas: { sup: 40 } }),
];
export const PERKIX = {}; PERKS.forEach((x, i) => (PERKIX[x.id] = i));
export const PAS = {}; export const TRIG = {};
PERKS.forEach((x, i) => { for (const k in x.pas || {}) (PAS[k] ||= []).push([i, x.pas[k]]); if (x.on) (TRIG[x.on] ||= []).push(i); });

// The vending machine. Prices are for the whole team's money, which is the point.
export const SHOP = [
	{ id: 'perk', name: 'Mystery Perk', desc: 'A random perk, no refunds.', cost: 45 },
	{ id: 'heal', name: 'Microwave Meal', desc: 'Start the next floor with full health and a segment of power.', cost: 15 },
	{ id: 'sick', name: 'Sick Day', desc: 'One more comeback for the team.', cost: 40 },
	{ id: 'armor', name: 'Bubble Wrap', desc: 'Soaks up the next 60 damage you take.', cost: 20 },
	{ id: 'item', name: 'Golf Club', desc: 'Start the next floor holding it.', cost: 10 },
	{ id: 'round', name: 'Snacks for Everyone', desc: 'The whole team starts with full health.', cost: 35 },
	{ id: 'coffee', name: 'Large Coffee', desc: 'Start the next floor with a full power bar.', cost: 18 },
	{ id: 'bribe', name: 'Bribe', desc: 'The envelope starts the next floor in your pocket.', cost: 12 },
];
