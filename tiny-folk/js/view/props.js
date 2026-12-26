// Things on the meadow stage.
import { THREE, Builder } from './kit.js';
import { table } from './village.js';
const made = {};
const MAKE = {
	table: (b) => { table(b, 5); for (const z of [-0.75, 0.75]) b.put('box', '#8d5c34', 0, 0.22, z, 2, 0.12, 0.3); for (const s of [-1, 1]) { table(b, 0); b.put('ball', '#c96a2a', s * 0.35, 0.8, 0, 0.6, 0.4, 0.42); } },
	pot: (b) => { b.put('cup', '#c96a3a', 0, 0.22, 0, 0.6, 0.44, 0.6).put('ring', '#e08850', 0, 0.44, 0, 0.62, 0.9, 0.62).put('ball', '#4fae57', 0, 0.55, 0, 0.44, 0.3, 0.44).put('ball', '#ffb347', 0.08, 0.68, 0, 0.2); },
	bush: (b) => { b.put('ball', '#4fae57', 0, 0.75, 0, 2, 1.7, 1.7).put('ball', '#6cc765', 0.6, 1.1, 0.3, 1.2).put('ball', '#3f9a5d', -0.6, 0.9, 0.1, 1.3); for (const s of [-1, 1]) b.put('ball', '#fff', s * 0.24, 1, 0.82, 0.34, 0.38, 0.2).put('ball', '#2b2233', s * 0.24 + 0.05, 1, 0.92, 0.16, 0.18, 0.1); for (let i = 0; i < 5; i++) b.put('ball', '#ff5f6d', Math.cos(i * 1.4) * 0.85, 0.6 + (i % 3) * 0.4, 0.55, 0.17); },
	link: (b) => { b.put('cyl', '#fff6c8', 0, 0.02, 0, 1, 0.04, 1); }, // the light patch under two who work together
	weed: (b) => { for (let i = 0; i < 7; i++) b.put('ring', ['#c9a35e', '#a9854f', '#d9b978'][i % 3], 0, 0.6, 0, 1.1, 0.7, 1.1, i * 0.9, i * 0.5, i * 1.3); },
};
export function prop(type) { made[type] ??= new Builder(); if (!made[type].geo) { MAKE[type](made[type]); made[type] = { geo: made[type].geometry() }; } const m = new THREE.Mesh(made[type].geo, new THREE.MeshLambertMaterial({ vertexColors: true })); m.castShadow = m.receiveShadow = true; return m; }
