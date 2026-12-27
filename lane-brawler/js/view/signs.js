// The signs above an opponent's head. Shape and colour both say how to answer, so neither is needed alone.
import { drawText, textW } from './font.js';
const ART = { // 11 by 9
	1: ['....###....', '..#######..', '.#########.', '.#.#.#.###.', '.#.#.#.###.', '.#########.', '..########.', '...######..', '...........'], // a fist
	2: ['...........', '....###....', '....###....', '....###....', '.#########.', '..#######..', '...#####...', '....###....', '###########'], // down to the floor
	3: ['.....#.....', '....###....', '...#####...', '..#######..', '.#########.', '....###....', '....###....', '....###....', '....###....'], // stand up
	4: ['...#.#.....', '.#.#.#.#...', '.#.#.#.#...', '.#.#.#.#.#.', '.#######.#.', '.#########.', '..#######..', '...#####...', '...........'], // an open hand
	5: ['..##...##..', '.####.####.', '.####.####.', '..##...##..', '.####.####.', '#####.#####', '#####.#####', '#####.#####', '...........'], // two people
	6: ['....###....', '....###....', '.##.###.##.', '..##...##..', '###.....###', '..##...##..', '.##.###.##.', '....###....', '....###....'], // hit here
	7: ['.#########.', '.#.......#.', '.#.#####.#.', '.#.#####.#.', '.#.###.#.#.', '.#.#####.#.', '.#.#####.#.', '.#.#####.#.', '.#########.'], // a door
};
export const SIGNS = [null, { c: '#ff5a48', n: 'Hit', how: 'Hold away to block.' }, { c: '#ff9a30', n: 'Low', how: 'Hold away and down.' }, { c: '#ffe040', n: 'Overhead', how: 'Hold away, standing up.' }, { c: '#c878ff', n: 'Throw', how: 'Jump or back off. A block does not help.' },
	{ c: '#50e0ff', n: 'Both', how: 'Boss: both of you hold away when it lands.', w: 'BOTH BLOCK' }, { c: '#ff78b0', n: 'Help', how: 'Boss: your friend is caught. Hit until the boss lets go.', w: 'HIT NOW' }, { c: '#8ad05c', n: 'Door', how: 'Boss: nothing gets through in front. One stays there, the other hits from behind.', w: 'HIT THE BACK' }];
export function drawSign(g, k, x, y, t, now, plain) {
	const q = SIGNS[k], z = t < 8 && !plain ? 2 : 1, up = t < 8 ? 0 : Math.round(Math.sin(t * 0.3)), blink = now && t & 4, w = 15 * z, h = 13 * z, X = Math.round(x - w / 2), Y = Math.round(y - h / 2) - up;
	g.fillStyle = '#120a14'; g.fillRect(X - 2, Y - 1, w + 4, h + 2); g.fillRect(X - 1, Y - 2, w + 2, h + 4); g.fillStyle = blink ? '#ffffff' : q.c; g.fillRect(X - 1, Y, w + 2, h); g.fillRect(X, Y - 1, w, h + 2); g.fillStyle = '#120a14';
	ART[k].forEach((r, j) => [...r].forEach((c, i) => { if (c === '#') g.fillRect(X + (2 + i) * z, Y + (2 + j) * z, z, z); })); g.fillRect(Math.round(x) - 3, Y + h + 2, 6, 2); g.fillRect(Math.round(x) - 1, Y + h + 4, 2, 1);
	if (q.w && !plain) drawText(g, q.w, x - textW(q.w) / 2, Y - 13, q.c, 1, '#120a14');
}
export const signPic = (k) => { const c = document.createElement('canvas'); c.width = 24; c.height = 24; drawSign(c.getContext('2d'), k, 12, 11, 8, false, true); return c.toDataURL(); };
