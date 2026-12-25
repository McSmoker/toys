// Turns a finished night into a timetable: reveal, meetings, going home. Pure sums; it never changes the result.
import { REVEAL, MEET, BEATS, HOME } from '../data/show.js';
import { SCENES } from '../data/scenes.js';
export function plan(res, g) {
	const B = BEATS[g.n], meets = []; let t = REVEAL.end;
	const seen = {};
	res.meets.forEach((m, i) => {
		const max = i === res.meets.length - 1 ? B.last : B.max, show = m.res.slice(-max), t0 = t; t += MEET.walk;
		// a different version each time while there are any left
		const beats = show.map((d) => { const list = SCENES[d.k], v = (d.v + (seen[d.k] = (seen[d.k] ?? -1) + 1)) % list.length, b = { d, v, t0: t, dur: B.sec }; t += B.sec; return b; });
		t += MEET.leave; meets.push({ m, i, t0, t1: t, beats });
	});
	return { reveal: REVEAL, meets, home: t, dur: t + HOME };
}
