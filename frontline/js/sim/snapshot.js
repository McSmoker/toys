// The whole state as text and back. load(save(s)) goes on exactly like s would have, at any tick.
import { derive } from './sim.js';
export const save = (s) => JSON.stringify(s, (k, v) => (k[0] === '_' || k === 'ev' ? undefined : v));
export function load(text) {
	const s = JSON.parse(text);
	if (s.v !== 1) throw new Error('This match is from another version.');
	s.ev = [];
	derive(s);
	return s;
}
