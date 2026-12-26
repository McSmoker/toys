// The night behind the lobby's train: stars, a moon, hills and the town with its casino lit up.
// Drawn small and scaled up by CSS, so it's as pixelated as the sprites. The same town every time.

const W = 960; // canvas pixels: 4 CSS px each, wide enough for any window
const H = 400;
const SCALE = 4;

export function drawTown(canvas) {
	canvas.width = W;
	canvas.height = H;
	canvas.style.width = W * SCALE + 'px';
	canvas.style.height = H * SCALE + 'px';
	const c = canvas.getContext('2d');
	if (!c) return;
	let seed = 11;
	const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
	const int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
	const box = (color, x, y, w, h) => { c.fillStyle = color; c.fillRect(Math.round(x), Math.round(y), w, h); };

	for (let i = 0; i < 900; i++) box(['#ffffff', '#b9b4e0', '#7d76ad'][int(0, 2)], int(0, W), int(0, H - 70), 1, 1);

	// The moon, right of the sign.
	const mx = W / 2 + 112, my = H - 91;
	for (let y = -11; y <= 11; y++) {
		const half = Math.floor(Math.sqrt(11.5 * 11.5 - y * y));
		box('#f6ecc9', mx - half, my + y, half * 2 + 1, 1);
	}
	for (const [x, y, s] of [[-5, -4, 4], [3, 2, 3], [-3, 5, 2], [4, -6, 2]]) box('#d9cba4', mx + x, my + y, s, s);

	for (const [color, base, a, b] of [['#2a1f47', 74, 9, 41], ['#1f1838', 62, 6, 23]]) {
		for (let x = 0; x < W; x++) {
			const h = Math.round(base + Math.sin(x / b) * a + Math.sin(x / (b * 0.37)) * a * 0.3);
			box(color, x, H - h, 1, h);
		}
	}

	// The houses: the train hides about their lowest 48 pixels. No lights behind the sign and its line.
	for (let x = 0; x < W;) {
		const w = int(16, 32), h = int(54, 74);
		const wall = ['#17122b', '#1b1430', '#141027'][int(0, 2)];
		box(wall, x, H - h, w, h);
		if (rnd() < 0.5) for (let i = 1; i < w / 2 && i < 9; i++) box(wall, x + i, H - h - i, w - i * 2, 1);
		else box(wall, x + int(3, w - 7), H - h - 5, 4, 5);
		for (let wy = H - h + 4; wy < H - 44; wy += 7) {
			for (let wx = x + 3; wx < x + w - 4; wx += 6) if (rnd() < 0.45 && Math.abs(wx - W / 2) > 64) box(['#ffce6b', '#f2a24e', '#ffe3a0'][int(0, 2)], wx, wy, 3, 4);
		}
		x += w + int(0, 5);
	}
}
