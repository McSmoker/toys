// When to run a tick. Screens don't report perfectly even times, and taking those times literally gives some pictures
// no tick and others two, which looks like stutter at a full 60 a second. So: find out how fast the screen really is,
// round every wait to whole pictures, and on faster screens draw the fighters part of the way between two ticks.
export const TICK = 1000 / 60;
export class Pacer {
	constructor() { this.last = 0; this.owed = 0; this.period = TICK; this.locked = 1; this.waits = []; this.gaps = []; this.fps = 0; this.worst = 0; this.missed = 0; }
	// -> { n: ticks to run now, alpha: how far between the last two ticks to draw, 1 is the newest }
	next(now) {
		if (!this.last) { this.last = now; return { n: 0, alpha: 1 }; }
		const real = now - this.last; this.last = now; this.stats(now, real); if (real > 250) { this.owed = 0; return { n: 1, alpha: 1 }; } // the tab was away
		this.waits.push(real); if (this.waits.length > 90) this.waits.shift(); if (this.waits.length >= 8) this.measure();
		const k = Math.max(1, Math.round(real / this.period)); let dt = Math.abs(real - k * this.period) < this.period * 0.3 ? k * this.period : real; dt = Math.min(dt, 100);
		this.owed += dt; const n = Math.floor(this.owed / TICK + 1e-4); this.owed = Math.max(0, this.owed - n * TICK);
		return { n, alpha: this.locked ? Math.min(1, this.owed / TICK + 1 / this.locked) : this.owed / TICK };
	}
	measure() {
		const l = [...this.waits].sort((a, b) => a - b), mid = l[l.length >> 1], was = this.locked; let sum = 0, k = 0; for (const w of l) { sum += w; k += Math.max(1, Math.round(w / mid)); } // the errors cancel out over many pictures
		const per = sum / k, r = Math.round(TICK / per);
		this.locked = r >= 1 && Math.abs(TICK / per / r - 1) < (was === r ? 0.03 : 0.012) ? r : 0; this.period = this.locked ? TICK / this.locked : per; if (was !== this.locked && this.locked) this.owed = 0;
	}
	stats(now, real) { this.gaps.push([now, real]); while (this.gaps.length && this.gaps[0][0] <= now - 1000) this.gaps.shift(); this.fps = this.gaps.length; this.worst = Math.max(...this.gaps.map((g) => g[1])); this.missed = this.gaps.filter((g) => g[1] > this.period * 1.5).length; }
}
