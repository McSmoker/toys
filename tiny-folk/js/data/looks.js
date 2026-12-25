// The four peoples. Colour and head shape stay the same all game; hats and clothes follow the coins.
export const PEOPLES = [
	{ id: 'rose', color: '#ff6f9c', skin: '#ffc2d4', dark: '#a83560', css: '#ff6f9c' },
	{ id: 'mint', color: '#33c98a', skin: '#b9f3cf', dark: '#1c7a55', css: '#33c98a' },
	{ id: 'sun', color: '#ffc928', skin: '#ffecb0', dark: '#a87a0c', css: '#ffc928' },
	{ id: 'sky', color: '#3fb6f0', skin: '#bfe8ff', dark: '#1b6b9c', css: '#3fb6f0' },
];
// The four spots of a village, seen from its own god: u is right, v is towards the god.
export const SPOTS = [[-6.6, 1.2], [-2.2, 2.2], [2.2, 2.2], [6.6, 1.2]];
export const PILE = [0, 6.6];
export const VILLAGE_R = 19;
// The hand, after piece-of-me-studio: how fast it follows, how high it carries, how it leans, how a flick is read.
export const HAND = { follow: 28, height: 12, hover: 2.1, press: 0.7, hold: 2.6, lean: 0.03, leanMax: 0.45, window: 0.1, flick: 5, cone: 0.75, snap: 2.5, near: 3.4, scoop: 0.2 };
