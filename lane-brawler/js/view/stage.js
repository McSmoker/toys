// One flat stage: a covered market lane by the harbour, after closing time. Painted once onto three layers that scroll.
import { drawText, textW } from './font.js';
export const W = 480, H = 270, FLOOR = 226, WIDE = 800, UP = 130; // UP: how much there is to see above the picture
const cnv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const rng = (s) => () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
const TALL = H + UP;

const SKIES = [['#0e1026', '#141534', '#1d1b44', '#2c2354', '#432b60', '#643765', '#8a4664', '#a85a5e'], ['#0a0c20', '#0d122c', '#121b3a', '#182648', '#1f3454', '#28445e', '#345668', '#426a70'], ['#08081a', '#0c0a22', '#140e2c', '#1e1236', '#2a163e', '#381a42', '#482044', '#582846'], ['#1a0c1a', '#2a1024', '#40162c', '#5c2032', '#7c3036', '#a0483a', '#c46a42', '#e09450']];
function sky(k) { // dusk, night, late, and the first light for the boss
	const [c, g] = cnv(720, TALL), r = rng(5 + k), cols = SKIES[k], h = 300 / cols.length;
	g.fillStyle = cols[7]; g.fillRect(0, 0, c.width, TALL);
	cols.forEach((q, i) => { g.fillStyle = q; g.fillRect(0, Math.floor(i * h), c.width, Math.ceil(h)); if (i) { g.fillStyle = cols[i - 1]; for (let x = 0; x < c.width; x += 2) g.fillRect(x, Math.floor(i * h), 1, 1); } });
	g.fillStyle = '#f4ecd8'; for (let i = 0; i < 70; i++) g.fillRect((r() * c.width) | 0, (r() * 150) | 0, 1, 1);
	for (const [col, base, tall, wide, lit] of [['#2a2150', 300, 120, 26, 0.18], ['#1b1738', 320, 90, 34, 0.32]]) for (let x = -8; x < c.width;) {
		const w = 14 + ((r() * wide) | 0), y = base - 40 - ((r() * tall) | 0); g.fillStyle = col; g.fillRect(x, y, w, TALL - y); if (r() < 0.3) g.fillRect(x + (w >> 1), y - 9, 1, 9);
		for (let yy = y + 4; yy < base; yy += 5) for (let xx = x + 3; xx < x + w - 2; xx += 4) if (r() < lit) { g.fillStyle = r() < 0.8 ? '#f0bc62' : '#e07860'; g.fillRect(xx, yy, 1, 2); }
		x += w + ((r() * 5) | 0);
	}
	return c;
}

const SHOPS = [['NOODLES', '#d8483c', '#ffd98a'], ['KEYS CUT', '#2f7f86', '#d8fff0'], ['FISH', '#2f5fa8', '#d8ecff'], ['LUCKY DRY CLEANING', '#a83468', '#ffd8e8'], ['PHONES', '#3c8a4c', '#e0ffd8'], ['TEA', '#b8762c', '#fff0c8'], ['24H', '#5a48a8', '#e8e0ff']];
function shops(k) {
	const [c, g] = cnv(WIDE + 80, TALL), r = rng(31 + k * 7), fl = UP + FLOOR - 8; let x = -20 - ((k * 37) % 60), n = k * 2;
	while (x < c.width) {
		const [name, col, ink] = SHOPS[n % SHOPS.length], w = Math.max(96, textW(name) + 30) + ((r() * 18) | 0), y = UP + 84;
		g.fillStyle = '#241d36'; g.fillRect(x, y - 14, w, fl - y + 14); g.fillStyle = '#322845'; g.fillRect(x + 3, y - 12, w - 6, 10);
		g.fillStyle = '#17132a'; g.fillRect(x + 7, y + 26, w - 14, fl - y - 26); // the shutter
		for (let yy = y + 28; yy < fl - 2; yy += 5) { g.fillStyle = ['#4a4a66', '#3f5560', '#54445a'][n % 3]; g.fillRect(x + 9, yy, w - 18, 3); g.fillStyle = '#ffffff18'; g.fillRect(x + 9, yy, w - 18, 1); }
		if (n % 3 === 2) { // one is still open
			g.fillStyle = '#7c5236'; g.fillRect(x + 9, y + 28, w - 18, fl - y - 30); g.fillStyle = '#5c3a30';
			for (let xx = x + 14; xx < x + w - 14; xx += 11) { g.fillRect(xx, y + 58, 8, 6); g.fillRect(xx + 1, y + 78, 6, 9); }
			g.fillStyle = '#4a3038'; g.fillRect(x + 9, y + 64, w - 18, 2); g.fillRect(x + 9, y + 87, w - 18, 3);
		}
		g.fillStyle = '#120d1e'; g.fillRect(x + 4, y + 2, w - 8, 18); g.fillStyle = col; g.fillRect(x + 5, y + 3, w - 10, 16); g.fillStyle = '#ffffff30'; g.fillRect(x + 5, y + 3, w - 10, 2);
		drawText(g, name, x + (w - textW(name)) / 2, y + 8, ink);
		for (let k = 0; k * 8 < w; k++) { g.fillStyle = k & 1 ? '#b8ac9c' : col; g.fillRect(x + k * 8, y + 20, Math.min(8, w - k * 8), 6 + (k & 1)); }
		if (r() < 0.6) { g.fillStyle = '#2c2238'; g.fillRect(x + w - 24, fl - 14, 17, 14); g.fillStyle = '#7a5a40'; g.fillRect(x + w - 23, fl - 13, 15, 5); g.fillRect(x + w - 23, fl - 6, 15, 5); }
		x += w; n++;
	}
	g.fillStyle = '#0e0a18'; for (let i = 0; i < c.width; i++) g.fillRect(i, UP + 46 + Math.round(9 * Math.sin(((i % 110) / 110) * Math.PI)), 1, 1); // lamps on a line
	for (let i = 55; i < c.width; i += 110) {
		const y = UP + 55; g.fillStyle = '#ffb05018'; for (const q of [26, 18, 12]) { g.beginPath(); g.arc(i, y + 8, q, 0, 7); g.fill(); }
		g.fillStyle = '#7c1f24'; g.fillRect(i - 6, y + 2, 12, 12); g.fillStyle = '#e8503c'; g.fillRect(i - 5, y + 3, 10, 10); g.fillStyle = '#ffd070'; g.fillRect(i - 2, y + 4, 4, 8);
		g.fillStyle = '#f0c040'; g.fillRect(i - 3, y, 6, 2); g.fillRect(i - 3, y + 14, 6, 2); g.fillRect(i, y + 16, 1, 5);
	}
	return c;
}
function ground(deep = H - FLOOR + 20, long = WIDE + 80) {
	const [c, g] = cnv(long, deep), r = rng(9); g.fillStyle = '#6a5f7c'; g.fillRect(0, 0, c.width, 2); g.fillStyle = '#2e2842'; g.fillRect(0, 2, c.width, 1);
	for (let y = 3, k = 0; y < c.height; k++) { const h = 5 + k * 3; for (let x = (k & 1) * -20; x < c.width; x += 40) { g.fillStyle = ['#544b69', '#4c4460', '#574e6a'][(r() * 3) | 0]; g.fillRect(x, y, 39, h - 1); } g.fillStyle = '#3c3550'; g.fillRect(0, y + h - 1, c.width, 1); y += h; }
	for (let i = 55; i < c.width; i += 110) { g.fillStyle = '#ffb05014'; g.fillRect(i - 30, 6, 60, 30); g.fillRect(i - 18, 8, 36, 24); } // light from the lamps
	return c;
}
const skies = [], rows = []; let floor = null, wide = null;
// n: which stretch of the market. Two to an area, the last is the boss's.
export class Stage {
	constructor(n = 0) { const k = Math.min(3, n >> 1); this.sky = skies[k] ||= sky(k); this.shops = rows[n] ||= shops(n); this.floor = floor ||= ground(); }
	// Two lanes deep: the shops go with the far one, and the paving gets wider and faster towards you
	street(g, mid, cy, w, h, fl, deep, far) {
		const back = fl - deep, z0 = 1 - far, top = Math.round(back - 8 + cy * z0), d = top + 8 - FLOOR; wide ||= ground(130, WIDE + 320);
		g.drawImage(this.sky, -Math.round(Math.max(0, mid - w / 2 + 38) * 0.15), d - UP); g.drawImage(this.shops, Math.round(w / 2 - (WIDE + 80) / 2 - (mid - WIDE / 2) * z0), d - UP);
		for (let y = top, k = 0; y < h; y += 2, k += 2) { const z = z0 + (far * (k - 8)) / deep; g.drawImage(wide, 0, Math.min(k, 128), WIDE + 320, 2, w / 2 + (-160 - mid) * z, y, (WIDE + 320) * z, 2); }
	}
	draw(g, cx, cy, fl = FLOOR) {
		const d = fl - FLOOR; g.drawImage(this.sky, -Math.round(Math.max(0, cx + 38) * 0.18), d - UP + Math.round(cy * 0.35));
		g.drawImage(this.shops, -40 - Math.round(cx), d - UP + Math.round(cy)); g.drawImage(this.floor, -40 - Math.round(cx), fl - 8 + Math.round(cy));
	}
}
