// A tiny software painter for pixel sprites: no smoothing, every part gets a bold dark outline and three shades.
export const hex = (h) => parseInt(h, 16);
const mix = (a, b, t) => { const f = (s) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t); return (f(16) << 16) | (f(8) << 8) | f(0); };
export { mix };
// A ramp is [dark, mid, light]. Shadows lean towards plum and light towards cream, like the coworkers.
export const ramp = (h, k = 1) => { const c = typeof h === 'number' ? h : hex(h); return [mix(c, 0x2a1630, 0.42 * k), c, mix(c, 0xffe9c8, 0.28 * k)]; };
export const INK = 0x120a14;

export class Canvas {
	constructor(w, h, ox, oy) { this.w = w; this.h = h; this.ox = ox; this.oy = oy; this.c = new Int32Array(w * h).fill(-1); }
	clear() { this.c.fill(-1); }
	// Coordinates: x to the right, y up, from the origin (between the feet).
	set(x, y, c) { x = Math.round(x) + this.ox; y = this.oy - Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.c[y * this.w + x] = c; }
	get(x, y) { x = Math.round(x) + this.ox; y = this.oy - Math.round(y); return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.c[y * this.w + x] : -1; }
	// Fill where f(x, y) gives a colour, with an ink line around it.
	shape(x0, y0, x1, y1, f, ink = INK) {
		const { w, h, ox, oy, c } = this, ax = Math.max(1, Math.floor(x0) + ox - 1), bx = Math.min(w - 2, Math.ceil(x1) + ox + 1), ay = Math.max(1, oy - Math.ceil(y1) - 1), by = Math.min(h - 2, oy - Math.floor(y0) + 1);
		const W = bx - ax + 3, H = by - ay + 3; if (W < 3 || H < 3) return; const t = new Int32Array(W * H).fill(-1);
		for (let y = ay; y <= by; y++) for (let x = ax; x <= bx; x++) t[(y - ay + 1) * W + x - ax + 1] = f(x - ox, oy - y);
		for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
			const i = y * W + x, p = (y + ay - 1) * w + x + ax - 1; if (t[i] >= 0) { c[p] = t[i]; continue; }
			if (ink >= 0 && ((x > 0 && t[i - 1] >= 0) || (x < W - 1 && t[i + 1] >= 0) || (y > 0 && t[i - W] >= 0) || (y < H - 1 && t[i + W] >= 0))) c[p] = ink;
		}
	}
	// A tapered limb from a to b.
	limb(ax, ay, bx, by, ra, rb, R, ink) {
		const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1, m = Math.max(ra, rb);
		this.shape(Math.min(ax, bx) - m, Math.min(ay, by) - m, Math.max(ax, bx) + m, Math.max(ay, by) + m, (x, y) => {
			const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)), px = x - ax - dx * t, py = y - ay - dy * t, r = ra + (rb - ra) * t; if (px * px + py * py > r * r) return -1;
			const l = (py * 0.8 - px * 0.6) / r; return l > 0.42 ? R[2] : l < -0.3 ? R[0] : R[1];
		}, ink);
	}
	blob(cx, cy, rx, ry, rot, R, ink) {
		const cs = Math.cos(rot), sn = Math.sin(rot), m = Math.max(rx, ry);
		this.shape(cx - m, cy - m, cx + m, cy + m, (x, y) => { const dx = x - cx, dy = y - cy, u = dx * cs + dy * sn, v = -dx * sn + dy * cs, d = (u * u) / (rx * rx) + (v * v) / (ry * ry); if (d > 1) return -1; const l = (dy / ry) * 0.8 - (dx / rx) * 0.6; return l > 0.45 ? R[2] : l < -0.3 ? R[0] : R[1]; }, ink);
	}
	poly(pts, R, ink) {
		const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), flat = typeof R === 'number', H = y1 - y0 || 1, W = x1 - x0 || 1;
		this.shape(x0, y0, x1, y1, (x, y) => { let on = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [ax, ay] = pts[i], [bx, by] = pts[j]; if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) on = !on; } if (!on) return -1; if (flat) return R; const l = (y - y0) / H - (x - x0) / W * 0.5; return l > 0.62 ? R[2] : l < 0.06 ? R[0] : R[1]; }, ink);
	}
	rect(x, y, w, h, R, ink) { this.poly([[x - 0.5, y - 0.5], [x + w - 0.5, y - 0.5], [x + w - 0.5, y + h - 0.5], [x - 0.5, y + h - 0.5]], R, ink); }
	line(ax, ay, bx, by, c) { const n = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))) || 1; for (let i = 0; i <= n; i++) this.set(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n, c); }
	// Rows of colours, turned around (cx, cy), nearest pixel. The grid brings its own outline.
	stamp(grid, cx, cy, gx, gy, rot, sc = 1) {
		const cs = Math.cos(rot), sn = Math.sin(rot), H = grid.length, W = grid[0].length, m = Math.ceil((Math.max(W, H) + 4) * sc);
		for (let y = -m; y <= m; y++) for (let x = -m; x <= m; x++) { const u = Math.round((x * cs - y * sn) / sc + gx), v = Math.round(-(x * sn + y * cs) / sc + gy); if (v < 0 || u < 0 || v >= H || u >= W) continue; const c = grid[v][u]; if (c >= 0) this.set(Math.round(cx) + x, Math.round(cy) + y, c); }
	}
	// To a trimmed browser canvas, plus an all-white one for the flash when hit.
	bake(flip) {
		const { w, h, c } = this; let x0 = w, x1 = 0, y0 = h, y1 = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (c[y * w + x] >= 0) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
		if (x1 < x0) { x0 = y0 = 0; x1 = y1 = 0; } const W = x1 - x0 + 1, H = y1 - y0 + 1, d = new Uint8ClampedArray(W * H * 4), f = new Uint8ClampedArray(W * H * 4);
		for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = c[(y + y0) * w + (flip ? x1 - x : x + x0)], i = (y * W + x) * 4; if (v < 0) continue; d[i] = v >> 16; d[i + 1] = (v >> 8) & 255; d[i + 2] = v & 255; d[i + 3] = 255; f[i] = 255; f[i + 1] = 250; f[i + 2] = 230; f[i + 3] = 255; }
		return { w: W, h: H, ox: flip ? w - 1 - this.ox - (w - 1 - x1) : this.ox - x0, oy: this.oy - y0, data: d, white: f };
	}
}
export function toCanvas(data, w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(data, w, h), 0, 0); return c; }
