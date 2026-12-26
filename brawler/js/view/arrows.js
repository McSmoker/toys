// Motions as little arrows, drawn by hand so diagonals look right. Used by the lesson and the training room.
import { G, P, B, pb, MOT0, NMOT } from '../sim/core.js';
import { INK } from './stage.js';
import { drawText, textW } from './font.js';

export const PATH = { F: [B.D, B.D | B.R, B.R], B: [B.D, B.D | B.L, B.L], D: [B.D, B.D] };
export const mirror = (d) => (d & 12) | (d & 1 ? 2 : 0) | (d & 2 ? 1 : 0);
// Nine pixels square at scale 1.
const RIGHT = ['....#....', '....##...', '....###..', '########.', '#########', '########.', '....###..', '....##...', '....#....'];
const DOWNRIGHT = ['##.......', '###......', '.###...#.', '..###..##', '...###.##', '....#####', '.....####', '..#######', '...######'];
const DOT = ['.........', '.........', '.........', '...###...', '...###...', '...###...', '.........', '.........', '.........'];
export function arrow(g, x, y, d, col, sc = 1) {
	const dx = (d & B.R ? 1 : 0) - (d & B.L ? 1 : 0), dy = (d & B.D ? 1 : 0) - (d & B.U ? 1 : 0), m = !dx && !dy ? DOT : dx && dy ? DOWNRIGHT : RIGHT;
	const on = (i, j) => { if (dx && dy) { if (dx < 0) i = 8 - i; if (dy < 0) j = 8 - j; } else if (dy) { const t = i; i = dy > 0 ? j : 8 - j; j = t; } else if (dx < 0) i = 8 - i; return m[j]?.[i] === '#'; };
	g.fillStyle = INK; for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) if (on(i, j)) g.fillRect(x + (i - 1) * sc, y + (j - 1) * sc, sc * 3, sc * 3);
	g.fillStyle = col; for (let j = 0; j < 9; j++) for (let i = 0; i < 9; i++) if (on(i, j)) g.fillRect(x + i * sc, y + j * sc, sc, sc);
}
// How far into a motion are this player's hands right now? 0 to its length. Lights the arrows up.
export function progress(s, i, kind, fc) {
	const p = pb(i), path = PATH[kind].map((d) => (fc < 0 ? mirror(d) : d)), n = NMOT / 2, now = s[G.tick], l = [];
	for (let k = n - 1; k >= 0; k--) { const e = p + MOT0 + ((s[p + P.mi] - k + n * 1024) % n) * 2; if (s[e + 1] && now - s[e + 1] < 34) l.push(s[e] & 15); }
	let best = 0; for (let a = 0; a < l.length; a++) { let k = 0; for (let j = a; j < l.length && k < path.length; j++) { if (l[j] === path[k]) k++; else if (kind !== 'D' && k === 1 && l[j] === path[2]) k = 3; } best = Math.max(best, k); }
	return best;
}
// 'F W' becomes arrows and a key. lit: how many arrows are done, dry: only measure. Returns the width.
export function keys(g, x, y, str, o = {}) {
	const sc = o.sc || 1, x0 = x; let n = 0;
	for (const t of str.split(' ')) {
		if (PATH[t]) { for (const d of PATH[t]) { if (!o.dry) arrow(g, x, y, o.fc < 0 ? mirror(d) : d, n < (o.lit || 0) ? '#80f080' : '#fff4d8', sc); x += 11 * sc; n++; } x += 3 * sc; continue; }
		const w = o.label ? o.label(t) : t, tw = textW(w, sc);
		if (!o.dry) { g.fillStyle = INK; g.fillRect(x - sc, y - sc, tw + 5 * sc, 11 * sc); g.fillStyle = (o.lit || 0) > 0 && (o.lit || 0) >= n ? '#80f080' : '#ffd050'; g.fillRect(x, y, tw + 3 * sc, 9 * sc); drawText(g, w, x + 2 * sc, y + sc, INK, sc); }
		x += tw + 8 * sc;
	}
	return x - x0;
}
