// Sparks, dust, words, paper. Reads events from the simulation, never writes to it.
import { G, E, P, pb, eb } from '../sim/core.js';
import { PROPS, SHOTS, PICKS, PERKS, ENEMIES, SHOP } from '../sim/things.js';
import { MOVES, DUOS, DUOKEYS, FIGHTERS } from '../sim/moves.js';
import { drawText, textW, center } from './font.js';
import { FLOOR0, INK } from './stage.js';

export const PCOL = ['#ff6a5a', '#58b8ff', '#ffd23e', '#8ce060'];
export class Fx {
	constructor() { this.nopow = [0, 0, 0, 0]; this.p = []; this.txt = []; this.rings = []; this.shake = 0; this.flash = 0; this.flashCol = '#fff'; this.banner = null; this.calm = false; this.room = null; this.arcs = []; this.kick = 0; this.cut = null; this.toasts = []; }
	clear() { this.p.length = 0; this.txt.length = 0; this.rings.length = 0; this.arcs.length = 0; }
	add(o) { if (this.p.length > 420) this.p.shift(); this.p.push({ vx: 0, vy: 0, g: 0, l: 20, t: 0, s: 1, k: 'dot', c: '#fff', z: 0, ...o }); }
	burst(n, x, y, z, sp, o, dir = 0) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = sp * (0.4 + Math.random() * 0.8); this.add({ x, y, z, vx: Math.cos(a) * v + dir, vy: Math.sin(a) * v, ...o, l: (o.l || 18) * (0.6 + Math.random() * 0.7), c: Array.isArray(o.c) ? o.c[(Math.random() * o.c.length) | 0] : o.c }); } }
	word(s, x, y, z, c = '#fff', o = {}) { if (this.cam !== undefined && (x < this.cam - 40 || x > this.cam + 680)) return; this.txt.push({ s: String(s), x, y, z, c, t: 0, l: 46, vy: 0.7, sc: 1, ...o }); if (this.txt.length > 40) this.txt.shift(); }
	ring(x, y, z, r, c = '#fff', l = 14) { this.rings.push({ x, y, z, r, c, t: 0, l }); }
	hit(k, hard) { this.shake = Math.max(this.shake, this.calm ? 0 : k); if (hard && !this.calm) this.flash = Math.max(this.flash, 2); }
	say(s, sub, l = 100, c = '#ffe08a') { this.banner = { s, sub, t: 0, l, c }; }
	toast(s, c) { if (this.toasts.some((t) => t.s === s)) return; this.toasts.push({ s, c: c || '#fff4d8', t: 0 }); if (this.toasts.length > 3) this.toasts.shift(); }

	event(e, s, names) {
		const { x, y, z, a, b } = e, W = this;
		const who = (i) => names[i] || FIGHTERS[s[pb(i) + P.ch]]?.name || '';
		switch (e.type) {
			case 'hit': {
				const big = a & 3, fr = a & 8, d = a >> 4, dir = b & 256 ? 1 : -1, c = fr ? ['#ff9ad0', '#fff'] : big > 1 ? ['#fff8d8', '#ffd050', '#ff8030'] : ['#fff8d8', '#ffe080'];
				W.add({ x, y, z, k: 'star', s: big === 3 ? 22 : big === 2 ? 16 : 10, l: big > 1 ? 9 : 6, c: c[0], c2: c[1], a: Math.random() * 6 }); W.burst(big * 3 + 1, x, y, z, 1.6 + big, { k: 'line', l: 10 + big * 3, c, g: 0.05 }, dir * (1 + big)); if (big > 1) { W.ring(x, y, z, 14 + big * 9, '#fff4c8', 10); W.burst(3, x, y, z, 2, { k: 'sweat', g: 0.16, l: 24, c: '#c8f0ff' }, dir * 2); }
				W.hit(big === 3 ? 6 : big === 2 ? 3.2 : 1, big === 3); W.kick = dir * big * 1.4; if (W.numbers !== false) W.word(d, x + dir * 8, y + 16, z, fr ? '#ff9ad0' : big > 1 ? '#ffd050' : '#fff4d8', { l: 30, vx: dir * 0.5, sc: big === 3 ? 2 : 1 }); break; }
			case 'ko': W.burst(10, x, y, z, 3, { k: 'line', c: ['#fff', '#ffd050'], l: 20 }); W.ring(x, y, z, 34, '#ffffff'); W.burst(4, x, y, z, 2.4, { k: 'paper', g: 0.1, l: 60, stay: 1 }); break;
			case 'parry': W.word('PARRY!', x, y + 26, z, '#80f0ff', { sc: 2 }); W.ring(x, y, z, 44, '#80f0ff', 16); W.burst(12, x, y, z, 3.4, { k: 'line', c: ['#fff', '#80f0ff'], l: 18 }); W.hit(3); if (!W.calm) W.flash = 2; break;
			case 'block': W.burst(5, x, y, z, 2, { k: 'line', c: '#a0d0f0', l: 9 }); W.ring(x, y, z, 14, '#a0d0f0', 7); break;
			case 'crush': W.word('GUARD BREAK', x, y + 20, z, '#ff9050'); W.burst(12, x, y, z, 3, { k: 'shard', c: ['#a0d0f0', '#fff'], g: 0.15, l: 30 }); W.hit(4); break;
			case 'nograb': W.word('NO', x, y + 6, z, '#ff9050'); break;
			case 'wall': W.crack(x, y, a); W.burst(12, x, y, z, 2.6, { k: 'dust', c: ['#d8c8b0', '#fff', '#a89888'], g: 0.06, l: 30 }, a ? -2 : 2); W.hit(6, 1); W.word('WALL!', x + (a ? -30 : 10), y + 30, z, '#ffd050'); break;
			case 'land': W.burst(4, x, 1, z, 1.2, { k: 'dust', c: '#e0d4c4', l: 14 }); break;
			case 'step': case 'skid': W.burst(2, x, 1, z, 0.8, { k: 'dust', c: '#e0d4c4', l: 12 }); break;
			case 'jump': W.burst(4, x, 1, z, 1, { k: 'dust', c: '#e0d4c4', l: 12 }); break;
			case 'dodge': W.burst(5, x, 3, z, 1.2, { k: 'dust', c: '#f4ecd8', l: 15 }); break;
			case 'thud': W.burst(7, x, 1, z, 1.8, { k: 'dust', c: ['#e0d4c4', '#b8a898'], l: 20 }); W.hit(1.5); break;
			case 'bounce': W.burst(9, x, 1, z, 2.2, { k: 'dust', c: ['#fff4d8', '#b8a898'], l: 20 }); W.ring(x, 2, z, 26, '#fff4d8', 10); W.hit(2.5); break;
			case 'slam': W.burst(14, x, 1, z, 3, { k: 'dust', c: ['#fff4d8', '#b8a898'], l: 24 }); W.ring(x, 2, z, 46, '#ffd050'); W.hit(6, 1); W.decal('crack', x, z); break;
			case 'boom': { const r = b || a || 40; W.burst(16, x, y, z, r / 16, { k: 'fire', l: 24, s: 1 + r / 40 }); W.burst(8, x, y, z, r / 12, { k: 'line', c: ['#fff', '#ffd050'], l: 16 }); W.ring(x, y, z, r, '#fff0a0', 14); W.hit(5, 1); W.decal('burn', x, z); break; }
			case 'break': { const q = PROPS[a]; if (!q) break; const c = { chair: ['#c04a50', '#8a8694'], cooler: ['#70b8e0', '#e4e8ee'], printer: ['#c8ccd4', '#f8f8f4', '#26222e'], plant: ['#5fa848', '#b86a48'], monitor: ['#34303e', '#70c8e0'], box: ['#c8985a', '#e8d8a0'], vase: ['#4a80c0', '#f4ecd8'], desk: ['#c8946a', '#9a6a48'], vending: ['#c83848', '#f0c040', '#60c080'], bin: ['#4a80b8', '#f4ecd8'], buffet: ['#b8bcc8', '#c86038'] }[q.id] || ['#a0a8b8', '#d8dce8']; W.burst(12, x, y, z, 3, { k: 'shard', c, g: 0.17, l: 46, stay: 1, s: 1.6 }, (b || 0) * 1.4); if (['desk', 'cabinet', 'printer', 'box', 'bin'].includes(q.id)) W.burst(9, x, y + 10, z, 2.6, { k: 'paper', g: 0.05, l: 90, stay: 1 }); W.hit(3); break; }
			case 'glass': W.burst(44, x, 60, z, 4.4, { k: 'shard', c: ['#d8f4fc', '#a0d8f0', '#fff'], g: 0.18, l: 60, stay: 1, s: 1.6 }, (b || 0) * 3); W.hit(6, 1); W.word('CRASH!', x, 90, z, '#d8f4fc', { sc: 2 }); break;
			case 'thunk': W.burst(5, x, y, z, 2, { k: 'shard', c: ['#d8c8b0', '#a89888'], g: 0.15, l: 20 }); break;
			case 'shatter': W.burst(20, x, y, z, 3.6, { k: 'shard', c: ['#c0f0ff', '#fff', '#80c8f0'], g: 0.16, l: 40, s: 1.6 }); W.word('SHATTER!', x, y + 34, z, '#a0e8ff', { sc: 2 }); W.hit(4); break;
			case 'arc': { const v = eb(b), o = eb(a); W.arcs.push({ x, y, z, x2: s[(x === s[v + E.x] >> 8 ? o : v) + E.x] >> 8, y2: 34, z2: s[(x === s[v + E.x] >> 8 ? o : v) + E.z] >> 8, t: 0 }); break; }
			case 'shock': case 'zap': W.burst(7, x, y, z, 2.4, { k: 'line', c: ['#fff', '#70e8f8'], l: 12 }); break;
			case 'steam': W.burst(14, x, y, z, 2, { k: 'puff', c: '#f0f4f8', l: 34, vy2: 0.05 }); W.word('STEAM!', x, y + 40, z, '#f0f4f8'); break;
			case 'wave': if (a >= 0) { W.ring(x, 3, z, a, b > 10 ? '#ffd050' : '#fff4d8', 14); W.burst(8, x, 2, z, 2.6, { k: 'dust', c: '#e8dcc8', l: 18 }); } break;
			case 'heal': W.word('+' + a, x, y + 6, z, '#80f080'); W.burst(5, x, y - 20, z, 1, { k: 'plus', c: '#80f080', l: 30, up: 0.6 }); break;
			case 'puff': W.burst(12, x, y, z, 1.8, { k: 'puff', c: ['#e8e4f0', '#c8c0d4'], l: 24 }); break;
			case 'pick': { const q = PICKS[a]; if (a > 1) W.word(q.name, x, y + 26, z, a === 5 ? '#ffd050' : '#fff4d8', { l: 60 }); W.burst(5, x, y, z, 1.6, { k: 'line', c: '#ffe080', l: 12 }); if (a === 5) W.toast(who(b) + ' has the envelope. Management has noticed.', '#ffd050'); break; }
			case 'steal': W.word('STOLEN!', x, y + 34, z, '#ffd050', { sc: 2 }); W.burst(10, x, y, z, 2.4, { k: 'paper', g: 0.08, l: 50 }); if (b < 4) W.toast((a < 4 ? who(a) : ENEMIES[s[eb(a) + E.k]]?.name || 'Somebody') + ' took it from ' + who(b) + '.', '#ffd050'); break;
			case 'escape': W.word('GOT AWAY', x, y + 20, z, '#ff9050'); break;
			case 'envdrop': W.burst(6, x, 30, z, 2, { k: 'paper', g: 0.08, l: 40 }); break;
			case 'secret': W.word('SECRET!', x, y + 40, z, '#c0a0ff', { sc: 2 }); break;
			case 'friendthrow': W.word(['WHEEE', 'SORRY', 'INCOMING', 'TEAMWORK'][s[G.tick] & 3], x, y + 70, z, '#ff9ad0', { sc: 2 }); break;
			case 'double': W.word('DOUBLE GRAB!', x, y + 40, z, '#ff9ad0'); break;
			case 'doublethrow': W.word('DOUBLE THROW!', x, y + 50, z, '#ffd050', { sc: 2 }); W.hit(5); break;
			case 'bowl': W.word('STRIKE!', x, y + 40, z, '#ffd050'); break;
			case 'teamj': W.word('TEAM JUGGLE x' + a, x, y + 30, z, '#ff9ad0', { l: 60 }); break;
			case 'tech': W.word('TECH', x, y + 50, z, '#a0e8ff'); break;
			case 'wrap': W.word('RED TAPE', x, y + 30, z, '#ff7080'); break;
			case 'skill': case 'skilldo': { const id = ENEMIES[b]?.id; if (e.type === 'skill') W.word({ manager: 'TEAM MEETING!', hr: 'WELLNESS CHECK', exec: 'CALLING BACKUP' }[id] || '!', x, y + 8, z, '#ffd050', { l: 60 }); break; }
			case 'flee': W.word('NOPE', x, y + 30, z, '#fff4d8', { l: 60 }); break;
			case 'phase': W.word('ENOUGH!', x, y + 10, z, '#ff6050', { sc: 2, l: 70 }); W.hit(6, 1); W.ring(x, 30, z, 100, '#ff6050', 20); break;
			case 'crash': W.word('CRUNCH!', x, y + 50, z, '#ffd050', { sc: 2 }); W.hit(8, 1); W.burst(20, x, y, z, 3.6, { k: 'shard', c: ['#a0a8b8', '#fff'], g: 0.16, l: 40, stay: 1 }); break;
			case 'eat': W.word('NOM', x, y + 30, z, '#80f080', { sc: 2 }); break;
			case 'twin': W.word('TOGETHER!', x, y + 40, z, '#ff9ad0', { sc: 2 }); break;
			case 'motion': W.say(['MOTION: STAMPS', 'MOTION: MORE SHAREHOLDERS', 'MOTION: LASERS'][a], 'All in favour? Carried.', 70, '#ffb0c0'); break;
			case 'clockup': W.word('HIT THE CLOCK!', x, y + 30, z, '#ffd050', { sc: 2, l: 110 }); break;
			case 'clockstop': W.word('CLOCK STOPPED', x, y + 30, z, '#80f0ff', { sc: 2 }); W.hit(5, 1); break;
			case 'rewind': W.word('5:00 PM AGAIN', x, y + 30, z, '#ff6050', { sc: 2, l: 80 }); W.hit(5, 1); break;
			case 'stamp': W.word('FIRED', x, 8, z, '#ff4050', { sc: 2, vy: 0, l: 40 }); W.decal('stamp', x, z); W.hit(4); W.ring(x, 2, z, a, '#ff4050'); break;
			case 'tile': W.burst(14, x, 6, z, 2.6, { k: 'shard', c: ['#e8e4dc', '#b8b4ac'], g: 0.15, l: 40, stay: 1, s: 1.6 }); W.hit(3); break;
			case 'splash': W.burst(12, x, 4, z, 2.4, { k: 'sweat', g: 0.15, l: 24, c: SHOTS[a]?.id === 'soup' ? '#e87830' : '#80c8f0' }); break;
			case 'fizz': W.burst(4, x, y, z, 1.4, { k: 'line', c: '#fff4d8', l: 9 }); break;
			case 'boing': W.burst(3, x, 1, z, 1, { k: 'dust', c: '#f4ecd8', l: 10 }); break;
			case 'hiss': W.burst(6, x, 4, z, 1, { k: 'puff', c: '#f0f4f8', l: 26 }); break;
			case 'super': { const mv = MOVES[b]; W.cut = { i: a, n: mv.n, t: 0 }; W.ring(x, y, z, 90, PCOL[a], 20); W.hit(4, 1); break; }
			case 'duo': { const q = DUOS[DUOKEYS[a]]; W.cut = { i: b & 15, j: b >> 4, n: q.n, t: 0, duo: 1 }; W.hit(6, 1); break; }
			case 'duobeat': W.hit(b === 99 ? 9 : 4, b === 99); W.ring(x, 20, z, b === 99 ? 320 : 170, b & 1 ? PCOL[2] : '#fff', 16); break;
			case 'pko': W.word('DOWN!', x, y + 40, z, PCOL[a], { sc: 2, l: 80 }); W.hit(6, 1); break;
			case 'revive': W.ring(x, 30, z, 46, '#80f080', 18); W.burst(10, x, y, z, 2, { k: 'plus', c: '#80f080', l: 34 }); break;
			case 'sickday': W.word('SICK DAY USED', x, 60, z, '#a0e8ff', { l: 80 }); W.toast(who(a) + ' came back on a sick day. ' + s[G.lives] + ' left.', '#a0e8ff'); break;
			case 'search': W.word('YOINK', x, y + 40, z, '#ffd050', { sc: 2 }); W.toast(who(a) + " went through " + who(b) + "'s pockets.", '#ffd050'); break;
			case 'wind': W.word('SECOND WIND', x, y + 40, z, '#80f080', { sc: 2 }); break;
			case 'nopow': W.nopow[a] = 34; W.word('NO POWER', x, y + 10, z, '#ff7060', { l: 26 }); break;
			case 'busy': W.word('...', x, y + 10, z, '#a0a0b0', { l: 20 }); break;
			case 'spend': W.ring(x, y, z, 40, '#ffb030', 12); W.burst(8, x, y, z, 2.4, { k: 'line', c: ['#fff', '#ffb030'], l: 14 }); break;
			case 'special': { const m = MOVES[b]; if (m.str > 1) W.ring(x, y, z, m.str === 3 ? 34 : 20, PCOL[a], 10); break; }
			case 'rule': { const t = ['HOTFIX', '', 'BOING', '', 'CHAIN REACTION', 'APPEAL', '', 'FULL SPEED', ''][b]; if (t) W.word(t, x, y + 14, z, PCOL[a], { l: 34 }); break; }
			case 'trap': W.ring(x, y, z, 26, '#a0e8ff', 14); break;
			case 'taunt': W.word(['"PER MY LAST EMAIL"', '"LET\'S CIRCLE BACK"', '"QUICK QUESTION"', '"GOT A SEC?"'][(s[G.tick] >> 3) & 3], x, y + 20, z, '#fff4d8', { l: 60 }); break;
			case 'wave0': break;
			case 'clear': W.say('CLEAR', '', 50); break;
			case 'bossdown': W.say('CLOCKED OUT', '', 150, '#ff9050'); W.hit(10, 1); break;
			case 'round': W.say(s[G.t4] ? 'SETTLE IT' : 'ROUND ' + a, '', 90, '#ffd050'); break;
			case 'fight': W.say('FIGHT!', '', 40, '#ff6050'); break;
			case 'roundend': W.say(a ? who(a - 1).toUpperCase() + ' WINS' : 'DRAW', '', 150); break;
			case 'tutok': W.word(['', 'GOOD', 'SMOOTH', 'THAT COST YOU'][a] || 'GOOD', x, y + 20, z, '#80f080', { sc: 2, l: 60 }); break;
			case 'tutdone': W.say("THAT'S IT", 'You are fully trained. Good luck.', 110, '#80f080'); break;
			case 'perk': W.toast(who(b) + ' took ' + PERKS[a].name + '.', PCOL[b]); break;
			case 'buy': W.toast(who(b) + ' bought ' + SHOP[a].name + ' for ' + SHOP[a].cost + '.', PCOL[b]); break;
			case 'sizzle': case 'burn': W.burst(4, x, 14, z, 1, { k: 'fire', l: 16, s: 0.7 }); break;
			case 'slip': W.word('WHOOPS', x, 50, z, '#fff4d8'); break;
			case 'horn': W.word('!', x < 0 ? 0 : x - 20, 50, z, '#ffd050', { sc: 3, l: 50, vy: 0 }); break;
			case 'swing': case 'shoot': case 'tell': default: break;
		}
	}
	// Marks on the floor and wall that stay until you leave the room.
	decal(k, x, z) {
		const R = this.room; if (!R || R.scroll) return; const g = R.decals[1], y = 40 + z - 0; g.globalAlpha = 0.6;
		if (k === 'crack') { g.fillStyle = INK; for (let i = 0; i < 7; i++) { let a = (i / 7) * 6.28 + Math.random(), px = x, py = y; for (let n = 0; n < 8 + Math.random() * 8; n++) { px += Math.cos(a) * 2; py += Math.sin(a); a += Math.random() - 0.5; g.fillRect(px | 0, py | 0, 2, 1); } } }
		if (k === 'burn') { g.globalAlpha = 0.28; g.fillStyle = INK; for (let i = 0; i < 60; i++) { const a = Math.random() * 6.28, r = Math.random() * 22; g.fillRect((x + Math.cos(a) * r) | 0, (y + Math.sin(a) * r * 0.4) | 0, 4, 1); } }
		if (k === 'stamp') { g.globalAlpha = 0.5; g.fillStyle = '#c82838'; g.fillRect(x - 20, y - 6, 40, 1); g.fillRect(x - 20, y + 5, 40, 1); g.fillRect(x - 20, y - 6, 1, 12); g.fillRect(x + 19, y - 6, 1, 12); drawText(g, 'FIRED', x - 14, y - 3, '#c82838'); }
		g.globalAlpha = 1;
	}
	crack(x, y, right) { const R = this.room; if (!R || R.scroll) return; const g = R.wall.getContext('2d'), wx = right ? x + 10 : x - 10; g.fillStyle = INK; for (let i = 0; i < 9; i++) { let a = Math.random() * 6.28, px = wx, py = FLOOR0 - 34 - y; for (let n = 0; n < 6 + Math.random() * 12; n++) { px += Math.cos(a) * 2; py += Math.sin(a) * 2; a += Math.random() - 0.5; g.fillRect(px | 0, py | 0, 2, 1); } } }

	tick() { for (let i = 0; i < 4; i++) if (this.nopow[i] > 0) this.nopow[i]--;
		this.shake *= 0.84; if (this.shake < 0.3) this.shake = 0; if (this.flash > 0) this.flash--; this.kick *= 0.7;
		for (const q of this.p) { q.t++; q.x += q.vx; q.y += q.vy; q.vy -= q.g; if (q.up) q.y += q.up; if (!q.g) { q.vx *= 0.9; q.vy *= 0.9; } else q.vx *= 0.985; if (q.y < 0) { q.y = 0; if (q.stay) { this.settle(q); q.t = 999; } else { q.vy *= -0.4; q.vx *= 0.6; } } }
		this.p = this.p.filter((q) => q.t < q.l); for (const l of [this.txt, this.rings, this.arcs, this.toasts]) for (const q of l) q.t++; this.txt = this.txt.filter((q) => q.t < q.l); this.rings = this.rings.filter((q) => q.t < q.l); this.arcs = this.arcs.filter((q) => q.t < 9); this.toasts = this.toasts.filter((q) => q.t < 150); if (this.banner && ++this.banner.t > this.banner.l) this.banner = null; if (this.cut && ++this.cut.t > 58) this.cut = null;
	}
	settle(q) { const R = this.room; if (!R || R.scroll) return; const g = R.decals[1], x = q.x | 0, y = (40 + q.z + (Math.random() * 8 - 4)) | 0; if (q.k === 'paper') { g.fillStyle = '#00000040'; g.fillRect(x - 3, y + 1, 8, 3); g.fillStyle = Math.random() < 0.8 ? '#f4eee0' : '#f0d890'; g.fillRect(x - 3, y, 7, 3); g.fillStyle = '#a8a498'; g.fillRect(x - 1, y + 1, 4, 1); } else { g.fillStyle = '#00000040'; g.fillRect(x, y + 1, 3, 1); g.fillStyle = q.c; g.fillRect(x, y, 2, 1 + (Math.random() * 2) | 0); } }
	draw(g, cam) {
		for (const r of this.rings) { const t = r.t / r.l, rad = r.r * (0.25 + 0.75 * Math.sqrt(t)), n = Math.max(12, rad * 1.6) | 0; g.fillStyle = r.c; g.globalAlpha = 1 - t; const cx = r.x - cam, cy = FLOOR0 + r.z - r.y, th = t < 0.5 ? 2 : 1, fl = r.y < 8 ? 0.34 : 0.9; for (let i = 0; i < n * 2; i++) { const a = (i / n) * 3.1416; g.fillRect(Math.round(cx + Math.cos(a) * rad), Math.round(cy + Math.sin(a) * rad * fl), th, th); } } g.globalAlpha = 1;
		for (const q of this.p) { const x = Math.round(q.x - cam), y = Math.round(FLOOR0 + q.z - q.y), t = q.t / q.l; if (x < -20 || x > 660) continue; g.fillStyle = q.c; switch (q.k) {
			case 'line': { const L = 3 * (1 - t) + 1, n = Math.hypot(q.vx, q.vy) || 1; for (let i = 0; i < L * 2; i++) g.fillRect(Math.round(x - (q.vx / n) * i), Math.round(y + (q.vy / n) * i), 2, t < 0.4 ? 2 : 1); break; }
			case 'star': { const r = q.s * (t < 0.3 ? 0.7 + t : 1.1 - t * 0.5); for (let i = 0; i < 8; i++) { const a = q.a + i * 0.785, L = i & 1 ? r : r * 0.5; g.fillStyle = q.c2; for (let k = r * t; k < L; k++) { const w = Math.max(1, Math.round((1 - k / L) * 4)); g.fillRect(Math.round(x + Math.cos(a) * k - w / 2), Math.round(y + Math.sin(a) * k - w / 2), w, w); } } if (t < 0.5) { g.fillStyle = q.c; const w = Math.round(r * 0.7); g.fillRect(x - (w >> 1), y - (w >> 2), w, w >> 1); g.fillRect(x - (w >> 2), y - (w >> 1), w >> 1, w); } break; }
			case 'dust': case 'puff': { const w = Math.round((q.k === 'puff' ? 8 : 5) * (0.5 + t)); g.globalAlpha = (1 - t) * 0.8; g.fillRect(x - (w >> 1) + 1, y - w, w - 2, w); g.fillRect(x - (w >> 1), y - w + 1, w, w - 2); g.globalAlpha = 1; break; }
			case 'fire': { const w = Math.round(9 * q.s * (1 - t)) + 1; g.fillStyle = t < 0.2 ? '#fffbe0' : t < 0.45 ? '#ffd050' : t < 0.7 ? '#f07030' : '#6a3a48'; g.fillRect(x - (w >> 1), y - w - t * 10, w, w); break; }
			case 'shard': { const f = (q.t >> 2) & 1; g.fillRect(x, y, f ? 3 : 2, f ? 2 : 3); break; }
			case 'paper': { q.vx += Math.sin(q.t / 7 + q.z) * 0.06; const f = (q.t >> 3) & 1; g.fillStyle = INK; g.fillRect(x - 1, y - 1, f ? 9 : 6, f ? 5 : 8); g.fillStyle = '#fcf6e8'; g.fillRect(x, y, f ? 7 : 4, f ? 3 : 6); break; }
			case 'sweat': g.fillRect(x, y, 2, 3); break;
			case 'plus': g.fillRect(x - 2, y, 5, 1); g.fillRect(x, y - 2, 1, 5); break;
			default: g.fillRect(x, y, 2, 2);
		} }
		for (const a of this.arcs) { let x = a.x - cam, y = FLOOR0 + a.z - a.y; const n = 9, dx = (a.x2 - a.x) / n, dy = (FLOOR0 + a.z2 - a.y2 - y) / n; g.fillStyle = a.t & 2 ? '#ffffff' : '#70e8f8'; for (let i = 0; i < n; i++) { const nx = x + dx, ny = y + dy + (i < n - 1 ? Math.random() * 14 - 7 : 0); for (let k = 0; k < 6; k++) g.fillRect(Math.round(x + ((nx - x) * k) / 6), Math.round(y + ((ny - y) * k) / 6), 2, 2); x = nx; y = ny; } }
	}
	words(g, cam) { for (const q of this.txt) { const t = q.t, y = FLOOR0 + q.z - q.y - Math.min(t, 24) * q.vy, w = textW(q.s, q.sc), x = Math.max(4, Math.min(636 - w, q.x - cam + (q.vx || 0) * Math.min(t, 20) - w / 2)); if (q.l - t < 8 && t & 1) continue; drawText(g, q.s, x, Math.max(48, y - (t < 4 ? 2 : 0)), q.c, q.sc, INK); } }
}
