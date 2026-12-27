// Puts the fighters together: every move gets a number, a slot, a rank and the box it needs, so the engine only reads tables.
import { RANK, GROUPS } from './make.js';
import { SHOT } from './shots.js';
import anne from './fighters/anne.js';
import vivian from './fighters/vivian.js';
import doorman from './fighters/doorman.js';
import manager from './fighters/manager.js';

export const FIGHTERS = [anne, vivian, doorman, manager];
export const MOVES = [null];
const px = (v) => Math.round(v * 25.6); // tenths of a pixel to state units
const GRP = { F: 1, B: 2, D: 3, N: 3 };
for (const f of FIGHTERS) {
	f.id2 = {};
	const add = (slot, q, more) => {
		const k = { ...q, slot, ch: FIGHTERS.indexOf(f), rank: RANK[slot] || 4, len: q.su + q.ac + q.rc, ...more };
		if (k.pr) k.pr = k.pr.map(([t, id, x, y, vx, vy]) => [t, SHOT[id], x, y, px(vx), px(vy)]);
		if (k.v) k.v = k.v.map((r) => r.map((x, i) => (i ? px(x) : x)));
		k.hang = px(k.hang || 0); k.n0 = MOVES.length; MOVES.push(k); f.id2[slot] = k.n0;
	};
	for (const s in f.moves) {
		if (!GROUPS.includes(s)) { add(s, f.moves[s], { grp: 0, str: 0, inAir: s[0] === 'a' }); continue; }
		const air = s.length > 1;
		f.moves[s].forEach((q, i) => add(s + (i + 1), q, { grp: GRP[s[air ? 1 : 0]], str: i + 1, inAir: air }));
	}
}
export const slotOf = (ch, slot) => FIGHTERS[ch].id2[slot] || 0;
