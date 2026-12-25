// Finding the way. Adapted from Low Tide's flow fields: the same bucket search from the goal, but the result is kept in each
// person's own list of corners, so a snapshot holds everything and nothing has to be rebuilt in the right order.
export const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1];
const BUCKETS = 1024, buckets = Array.from({ length: BUCKETS }, () => []);
let dist = new Int32Array(0), dir = new Uint8Array(0);

// Can people of this team stand here? Walls and furniture block; the other team's office needs a badge.
export const open = (s, team, i) => !s._blk[i] && (!s._home[i] || s._home[i] === team + 1);

function costs(s, team) {
	if (s._cost[team]) return s._cost[team];
	const { w, h } = s, n = w * h, out = new Uint8Array(n);
	for (let i = 0; i < n; i++) {
		if (!open(s, team, i)) continue;
		const x = i % w, y = (i / w) | 0;
		out[i] = x === 0 || y === 0 || x === w - 1 || y === h - 1 || s._blk[i - 1] || s._blk[i + 1] || s._blk[i - w] || s._blk[i + w] ? 13 : 10;
	}
	return (s._cost[team] = out);
}

// A straight walk between two points without cutting through anything.
export function clear(s, team, x1, y1, x2, y2) {
	const cost = costs(s, team), w = s.w, dx = x2 - x1, dy = y2 - y1, ax = Math.abs(dx), ay = Math.abs(dy), n = Math.max(1, (Math.max(ax, ay) >> 8) + 1);
	const sx = ay >= ax ? 330 : 0, sy = sx ? 0 : 330;
	for (let k = 0; k <= n; k++) {
		const x = x1 + Math.trunc((dx * k) / n), y = y1 + Math.trunc((dy * k) / n);
		if (!cost[((y + sy) >> 10) * w + ((x + sx) >> 10)] || !cost[((y - sy) >> 10) * w + ((x - sx) >> 10)]) return false;
	}
	return true;
}

// Corners from cell `from` to cell `to`, or null. danger: extra cost for each cell (enemy gun arcs), or null.
export function path(s, team, from, to, danger) {
	const { w, h } = s, n = w * h, cost = costs(s, team);
	if (from === to) return [to];
	if (!cost[to]) return null;
	if (dist.length < n) { dist = new Int32Array(n); dir = new Uint8Array(n); }
	dist.fill(0x7fffffff, 0, n);
	dist[to] = 0; buckets[0].push(to);
	let left = 1, found = false;
	for (let d = 0; left > 0; d++) {
		const q = buckets[d & (BUCKETS - 1)];
		for (let k = 0; k < q.length; k++) {
			const a = q[k]; left--;
			if (dist[a] !== d || found) continue;
			if (a === from) { found = true; continue; }
			const x = a % w, y = (a / w) | 0;
			for (let e = 0; e < 8; e++) {
				const nx = x + DX[e], ny = y + DY[e];
				if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
				const j = ny * w + nx;
				// somebody can be standing in a cell that has just been closed: let them out
				if (!cost[j] && j !== from) continue;
				if (e & 1 && (!cost[a + DX[e]] || !cost[a + DY[e] * w])) continue;
				let c = (cost[j] || 10) + (danger ? danger[j] : 0);
				if (e & 1) c = Math.trunc((c * 14) / 10);
				if (d + c < dist[j]) { dist[j] = d + c; dir[j] = (e + 4) & 7; buckets[(d + c) & (BUCKETS - 1)].push(j); left++; }
			}
		}
		q.length = 0;
	}
	if (!found) return null;
	const cells = [from];
	for (let a = from; a !== to;) { a += DX[dir[a]] + DY[dir[a]] * w; cells.push(a); }
	path.len = dist[from];
	// keep only the corners. With danger the detour is the point, so only straight runs are joined.
	const out = [], mid = (c) => [((c % w) << 10) + 512, (((c / w) | 0) << 10) + 512];
	if (danger) { for (let k = 1; k < cells.length; k++) if (k === cells.length - 1 || cells[k + 1] - cells[k] !== cells[k] - cells[k - 1]) out.push(cells[k]); return out; }
	for (let a = 0; a < cells.length - 1;) {
		let b = a + 1;
		const [x, y] = mid(cells[a]);
		for (let step = Math.min(cells.length - 1 - a, 24); step > 1; step = step > 6 ? step - 4 : step - 1) { const [p, q] = mid(cells[a + step]); if (clear(s, team, x, y, p, q)) { b = a + step; break; } }
		out.push(cells[b]); a = b;
	}
	return out;
}

// How far everything is from one cell, in the same costs. Read it before the next search: the list is reused.
export function distances(s, team, from, danger) {
	const { w, h } = s, n = w * h, cost = costs(s, team);
	if (dist.length < n) { dist = new Int32Array(n); dir = new Uint8Array(n); }
	dist.fill(0x7fffffff, 0, n);
	dist[from] = 0; buckets[0].push(from);
	for (let d = 0, left = 1; left > 0; d++) {
		const q = buckets[d & (BUCKETS - 1)];
		for (let k = 0; k < q.length; k++) {
			const a = q[k]; left--;
			if (dist[a] !== d) continue;
			for (let e = 0; e < 8; e++) { // the edge of the floor is always wall, so no cell here is on it
				const j = a + DX[e] + DY[e] * w; if (!cost[j]) continue;
				if (e & 1 && (!cost[a + DX[e]] || !cost[a + DY[e] * w])) continue;
				let c = cost[j] + (danger ? danger[j] : 0); if (e & 1) c = Math.trunc((c * 14) / 10);
				if (d + c < dist[j]) { dist[j] = d + c; buckets[(d + c) & (BUCKETS - 1)].push(j); left++; }
			}
		}
		q.length = 0;
	}
	return dist;
}

// The nearest cell to (cx, cy) this team can stand on, within a few cells.
export function nearest(s, team, cx, cy, max = 12) {
	const { w, h } = s;
	cx = Math.max(0, Math.min(w - 1, cx)); cy = Math.max(0, Math.min(h - 1, cy));
	if (open(s, team, cy * w + cx)) return cy * w + cx;
	let best = -1, bd = 1e9;
	for (let r = 1; r <= max && (best < 0 || r * r <= bd); r++) for (let k = -r; k <= r; k++) for (const [x, y] of [[cx + k, cy - r], [cx + k, cy + r], [cx - r, cy + k], [cx + r, cy + k]]) {
		if (x < 0 || y < 0 || x >= w || y >= h || !open(s, team, y * w + x)) continue;
		const d = (x - cx) * (x - cx) + (y - cy) * (y - cy);
		if (d < bd) { bd = d; best = y * w + x; }
	}
	return best;
}
