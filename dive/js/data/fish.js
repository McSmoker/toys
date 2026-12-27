// Twelve kinds. Deeper is worth more. way = how it moves, flee = what it does when you come close.
// band = depth it lives in, near = how close it lets you, pull = how hard it pulls you (m/s2), stam = seconds of fight.
// eats = what it hunts when it is hungry; scav = it comes to blood, and cleans up what lies about.
export const FISH = [
	{ id: 'pip', name: 'Pip', value: 3, band: [4, 9], n: 35, group: 5, size: 0.28, speed: 1.1, dash: 4.6, near: 2.6, way: 'school', flee: 'scatter', pull: 0.1, stam: 0.4, bleed: 0.12, look: { l: 1, h: 0.5, c: '#ffd36b', b: '#ff7a59' } },
	{ id: 'saltwing', name: 'Saltwing', value: 5, band: [2.5, 7], n: 20, group: 5, size: 0.4, speed: 2, dash: 5.4, near: 4, way: 'circle', flee: 'away', pull: 0.25, stam: 0.8, bleed: 0.18, look: { l: 1.2, h: 0.32, wing: 1, c: '#cfe7ee', b: '#6fa6c4' } },
	{ id: 'bumbler', name: 'Bumbler', value: 6, band: [5, 11], n: 14, size: 0.5, speed: 0.45, dash: 1.6, near: 1.8, way: 'drift', flee: 'away', pull: 0.3, stam: 1, bleed: 0.25, look: { l: 0.8, h: 0.85, c: '#e98fb0', b: '#fff0d0' } },
	{ id: 'mosscheek', name: 'Mosscheek', value: 9, band: [7, 13], n: 18, size: 0.6, speed: 0.7, dash: 4.2, near: 3.4, way: 'lurk', flee: 'rock', pull: 0.7, stam: 1.6, bleed: 0.32, look: { l: 1.1, h: 0.55, c: '#5da06a', b: '#d8c14b' } },
	{ id: 'slatejack', name: 'Slate jack', value: 14, band: [12, 24], n: 30, group: 3, size: 0.8, speed: 2.3, dash: 5.6, near: 5.5, way: 'circle', flee: 'away', pull: 1.2, stam: 2.6, bleed: 0.42, eats: ['pip', 'saltwing', 'mosscheek'], scav: 1, look: { l: 1.35, h: 0.42, c: '#8ea2b8', b: '#dfe8ee' } },
	{ id: 'tatterfin', name: 'Tatterfin', value: 25, band: [15, 32], n: 18, size: 1, speed: 0.9, dash: 3.6, near: 4, way: 'climb', flee: 'down', pull: 1.1, stam: 3, bleed: 0.45, look: { l: 2.1, h: 0.24, frill: 1, c: '#b26ad0', b: '#f3a0c8' } },
	{ id: 'oldbrown', name: 'Old brown', value: 58, band: [23, 37], n: 16, size: 1.35, speed: 0.5, dash: 3.4, near: 3.6, way: 'lurk', flee: 'rock', pull: 2.1, stam: 4.6, bleed: 0.75, eats: ['slatejack', 'tatterfin'], scav: 1, look: { l: 1, h: 0.62, jaw: 1, c: '#8a5f3c', b: '#c99b62' } },
	{ id: 'glassback', name: 'Glassback', value: 72, band: [28, 41], n: 12, size: 0.75, speed: 1.2, dash: 5.2, near: 6.5, way: 'drift', flee: 'dark', pull: 0.9, stam: 2.2, bleed: 0.4, look: { l: 1.5, h: 0.4, glass: 1, c: '#a8d8d8', b: '#e6ffff' } },
	{ id: 'wickling', name: 'Wickling', value: 170, band: [43, 55], n: 8, size: 0.7, speed: 1, dash: 5.8, near: 5, way: 'jet', flee: 'away', pull: 0.8, stam: 2.4, bleed: 0.45, look: { l: 1.4, h: 0.4, squid: 1, glow: '#ff9a4a', c: '#c44f3a', b: '#ffb46a' } },
	{ id: 'anvil', name: 'Anvil', value: 250, band: [48, 64], n: 6, size: 1.6, speed: 0.8, dash: 3.8, near: 4, way: 'drift', flee: 'down', pull: 2.9, stam: 6, bleed: 1, eats: ['glassback', 'wickling'], scav: 1, look: { l: 0.9, h: 0.75, jaw: 1, c: '#4d5a70', b: '#93a3b8' } },
	{ id: 'palemouth', name: 'Palemouth', value: 320, band: [56, 69], n: 5, size: 1.5, speed: 0.7, dash: 4.6, near: 2.4, way: 'light', flee: 'away', pull: 3.1, stam: 6.5, bleed: 1.05, eats: ['wickling'], look: { l: 1.7, h: 0.4, jaw: 1, c: '#d9cfc0', b: '#fff6e6' } },
	{ id: 'verger', name: 'The Verger', value: 600, band: [70, 71], n: 1, size: 1.9, speed: 0.25, dash: 2.4, near: 0, way: 'stand', flee: 'none', pull: 3.3, stam: 8, bleed: 1.4, look: { l: 0.35, h: 1, stand: 1, glow: '#9fe8d8', c: '#e8e4da', b: '#7f9c98' } },
];
export const KIND = Object.fromEntries(FISH.map((k, i) => [k.id, ((k.i = i), k)]));
