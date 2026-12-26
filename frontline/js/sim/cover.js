// Cover, lines of fire, and which spot each person takes.
import { hyp, turn, sin, cos } from './math.js';
import { DX, DY, open } from './path.js';

// Cover quality (0 none, 1 light, 2 heavy) in a cell against somebody in direction `ang`.
// Only furniture on that side counts: from the side or behind it does nothing.
export function coverAt(s, cx, cy, ang) {
	let best = 0;
	for (let e = 0; e < 8; e++) {
		const x = cx + DX[e], y = cy + DY[e];
		if (x < 0 || y < 0 || x >= s.w || y >= s.h) continue;
		const c = s._cov[y * s.w + x];
		if (c > best && Math.abs(turn(ang, e * 32)) <= (e & 1 ? 15 : 29)) best = c;
	}
	return best;
}
// The furniture that gives that cover (index into props, or -1).
export function coverProp(s, cx, cy, ang) {
	let best = -1, bd = 99;
	for (let e = 0; e < 8; e++) {
		const p = s._pid[(cy + DY[e]) * s.w + cx + DX[e]] | 0, d = Math.abs(turn(ang, e * 32));
		if (p && d <= (e & 1 ? 15 : 29) && d < bd) { bd = d; best = p - 1; }
	}
	return best;
}

// Can they see each other? Walls and tall things are in the way; people see and shoot over the rest, and see through glass.
export function los(s, x1, y1, x2, y2) {
	const dx = x2 - x1, dy = y2 - y1, n = (Math.max(Math.abs(dx), Math.abs(dy)) >> 8) + 1, w = s.w, see = s._see;
	for (let k = 1; k < n; k++) if (see[((y1 + Math.trunc((dy * k) / n)) >> 10) * w + ((x1 + Math.trunc((dx * k) / n)) >> 10)] === 1) return false;
	return true;
}
// The first unbroken pane of glass on the way (index into props), or -1. It takes the shot.
export function pane(s, x1, y1, x2, y2) {
	const dx = x2 - x1, dy = y2 - y1, n = (Math.max(Math.abs(dx), Math.abs(dy)) >> 8) + 1;
	for (let k = 1; k < n; k++) { const c = ((y1 + Math.trunc((dy * k) / n)) >> 10) * s.w + ((x1 + Math.trunc((dx * k) / n)) >> 10); if (s._see[c] === 2) return s._pid[c] - 1; }
	return -1;
}

const VAL = [0, 9, 17];
let mark = new Int32Array(0), stamp = 0;
// Where n people stand around a place, looking in direction f. taken(cell) = somebody else has it.
// The interface calls this for the preview and the simulation for the order, so what you see is what they do.
export function spots(s, team, n, x, y, f, taken, start) {
	const { w, h } = s;
	if (mark.length < w * h) mark = new Int32Array(w * h);
	stamp++;
	const cx = start % w, cy = (start / w) | 0, q = [start], list = [], foes = [];
	for (const e of s.squads) if (e.t !== team && hyp(e.x - x, e.y - y) < 9216) for (const m of e.m) foes.push(m);
	mark[start] = stamp;
	for (let k = 0; k < q.length; k++) {
		const a = q[k], ax = a % w, ay = (a / w) | 0;
		if (!taken(a)) {
			const px = (ax << 10) + 512, py = (ay << 10) + 512, d = hyp(px - x, py - y);
			const c = coverAt(s, ax, ay, f);
			let v = VAL[c] * 2 + VAL[coverAt(s, ax, ay, (f - 18) & 255)] + VAL[coverAt(s, ax, ay, (f + 18) & 255)] - ((5 * ((d * d) >> 10)) >> 10);
			const ahead = ((px - x) * cos(f) + (py - y) * sin(f)) >> 20;
			if (ahead > 0) v -= ahead * 9; // not further forward than you were sent
			for (const m of foes) if (hyp(m.x - px, m.y - py) < 2300) { v -= 40; break; } // nor on the other side of their desk
			if (!los(s, px, py, px + cos(f) * 4, py + sin(f) * 4)) v -= 45; // nothing to see from here but a wall
			list.push({ c: a, q: c, v });
		}
		for (let e = 0; e < 8; e += 2) {
			const nx = ax + DX[e], ny = ay + DY[e], j = ny * w + nx;
			if (nx < 0 || ny < 0 || nx >= w || ny >= h || mark[j] === stamp || Math.abs(nx - cx) > 5 || Math.abs(ny - cy) > 5 || !open(s, team, j)) continue;
			mark[j] = stamp; q.push(j);
		}
	}
	const out = [];
	while (out.length < n && list.length) {
		let b = 0;
		for (let i = 1; i < list.length; i++) if (list[i].v > list[b].v) b = i;
		const g = list.splice(b, 1)[0];
		out.push(g);
		const gx = g.c % w, gy = (g.c / w) | 0;
		for (const o of list) { const d = Math.max(Math.abs((o.c % w) - gx), Math.abs(((o.c / w) | 0) - gy)); if (d === 1) o.v -= 15; } // spread out
	}
	return out;
}
