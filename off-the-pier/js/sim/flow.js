// Which way to the nearest person: one flow field for the whole crowd. The bucket search comes from one-shot-frontline (js/sim/path.js).
import { ROOM } from '../data/room.js';
import { ZOMBIE } from '../data/numbers.js';
import { ground } from './geo.js';
import { clamp } from './math.js';
const C = 0.5, W = (ROOM.x * 2) / C, H = (ROOM.z * 2) / C, N = W * H, DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1], B = 512, buckets = Array.from({ length: B }, () => []);
const high = new Float32Array(N); for (let i = 0; i < N; i++) { const x = ((i % W) + 0.5) * C - ROOM.x, z = (((i / W) | 0) + 0.5) * C - ROOM.z; high[i] = ground(x, z, 20, 0.24); }
export const cell = (x, z) => clamp(((z + ROOM.z) / C) | 0, 0, H - 1) * W + clamp(((x + ROOM.x) / C) | 0, 0, W - 1);
export class Flow {
	constructor() { this.dist = new Int32Array(N); this.dir = new Int8Array(N).fill(-1); }
	build(goals) {
		const { dist, dir } = this; dist.fill(0x7fffffff); dir.fill(-1); let left = 0; for (const g of goals) { const c = cell(g.x, g.z); if (dist[c]) { dist[c] = 0; buckets[0].push(c); left++; } }
		for (let d = 0; left > 0; d++) { const q = buckets[d & (B - 1)]; for (let k = 0; k < q.length; k++) { const a = q[k]; left--; if (dist[a] !== d) continue; const x = a % W, y = (a / W) | 0;
			for (let e = 0; e < 8; e++) { const nx = x + DX[e], ny = y + DY[e]; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx, up = high[a] - high[j]; if (up > ZOMBIE.high) continue; // from j up to a
				if (e & 1 && (Math.abs(high[a + DX[e]] - high[a]) > 0.5 || Math.abs(high[a + DY[e] * W] - high[a]) > 0.5)) continue;
				const c = (e & 1 ? 14 : 10) + (up > 0.5 ? 25 + ((up * 40) | 0) : up < -0.5 ? 8 : 0) + (ny >= H - 2 ? 30 : 0); if (d + c < dist[j]) { dist[j] = d + c; dir[j] = (e + 4) & 7; buckets[(d + c) & (B - 1)].push(j); left++; } } } q.length = 0; }
	}
	at(x, z) { const d = this.dir[cell(x, z)]; if (d < 0) return null; const l = d & 1 ? Math.SQRT1_2 : 1; return [DX[d] * l, DY[d] * l]; }
}
