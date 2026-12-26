// Micros (Quick Hands, 12-21): tiny timing games in the spirit of WarioWare. Each one shouts a word,
// gives you a few seconds and takes one input: a click (or Space), a hold, or a pick. Every job is a
// burst of them (jobs.js says which, burst.js puts them on the screen). Everyone plays at the same
// speed: a crime level adds micros to a job, never speed.
//
// `playMicro(id, done)` plays one (`who`: the face in it, for `punch`): it returns its element and calls done(hit) once, at the end.
// No network, no host state.
import { el } from './ui.js';
import { play } from './sound.js';

// On the shelf since jobs became break-ins (Fists and guns, 12-24): only test/micros.html plays these now.
// The micros each crime had, by their names below.
export const SETS = {
	shoplift: ['grab', 'catch', 'slide'],
	barburg: ['pour', 'pins', 'slide'],
	bankburg: ['dial', 'stamp', 'sort'],
	cage: ['cut', 'deal', 'spin'],
	evidence: ['spot', 'cuff', 'run'],
	crack: ['pins', 'dial', 'grab'],
};

const rnd = (n) => Math.floor(Math.random() * n);
const pick = (a) => a[rnd(a.length)];
const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
function styled(cls, style = {}, text = '') {
	const d = el('div', cls, text);
	Object.assign(d.style, style);
	return d;
}
// A 0..1..0 wave with period ms.
const wave = (t, ms) => {
	const f = (t % ms) / ms;
	return f < 0.5 ? f * 2 : 2 - f * 2;
};

// Each micro: its shouted word, the hint under it, how long it gives you, and make(stage, end),
// which draws it and returns { press(down, side), tick(ms) }. end(true | false) finishes it.
const MICROS = {
	// Hold to fill the glass, let go on the line.
	pour: {
		word: 'POUR!', hint: 'Hold, let go on the line', ms: 4000,
		make(stage, end) {
			const glass = styled('mc-glass');
			const fill = styled('mc-fill');
			const line = 0.62 + Math.random() * 0.22;
			glass.append(fill, styled('mc-line', { bottom: `${line * 100}%` }));
			stage.append(glass);
			let h = 0;
			let holding = false;
			let last = null;
			return {
				press(down) {
					if (down) holding = true;
					else if (holding) end(Math.abs(h - line) <= 0.07);
				},
				tick(t) {
					const dt = last == null ? 0 : t - last;
					last = t;
					if (holding) h += dt / 1500;
					fill.style.height = `${Math.min(1, h) * 100}%`;
					if (h > 1.02) end(false);
				},
			};
		},
	},
	// A power bar swings; stop it and the glass slides that far: it has to stop by the customer.
	slide: {
		word: 'SLIDE!', hint: 'Stop it by the customer', ms: 4000,
		make(stage, end) {
			const at = 0.55 + Math.random() * 0.3;
			const bar = styled('mc-track');
			const zone = styled('mc-zone', { left: `${(at - 0.08) * 100}%`, width: '16%' });
			const who = styled('mc-who', { left: `${at * 100}%` }, '☺');
			const mug = styled('mc-mug', { left: '4%' }, '🍺');
			bar.append(zone, who, mug);
			const meter = styled('mc-meter');
			const needle = styled('mc-needle');
			meter.append(needle);
			stage.append(bar, meter);
			let x = 0;
			let gone = false;
			return {
				press(down) {
					if (!down || gone) return;
					gone = true;
					mug.style.transition = 'left .35s ease-out';
					mug.style.left = `${x * 100}%`;
					setTimeout(() => end(Math.abs(x - at) <= 0.08), 380);
				},
				tick(t) {
					if (gone) return;
					x = 0.04 + wave(t, 1300) * 0.92;
					needle.style.left = `${x * 100}%`;
				},
			};
		},
	},
	// A bottle rocks along the shelf; drop it when it's over your hand.
	catch: {
		word: 'CATCH!', hint: 'Drop it over your hand', ms: 4000,
		make(stage, end) {
			const hx = 0.25 + Math.random() * 0.5;
			const shelf = styled('mc-shelf');
			const bottle = styled('mc-bottle', {}, '🍾');
			const hand = styled('mc-hand', { left: `${hx * 100}%` }, '✋');
			stage.append(shelf, bottle, hand);
			let x = 0;
			let gone = false;
			return {
				press(down) {
					if (!down || gone) return;
					gone = true;
					bottle.style.transition = 'top .3s ease-in';
					bottle.style.top = '68%';
					setTimeout(() => end(Math.abs(x - hx) <= 0.07), 320);
				},
				tick(t) {
					if (gone) return;
					x = 0.06 + wave(t + 400, 1400) * 0.88;
					bottle.style.left = `${x * 100}%`;
				},
			};
		},
	},
	// Forms slide under the stamp: hit each one as it passes.
	stamp: {
		word: 'STAMP!', hint: 'Hit each form under the stamp', ms: 4500,
		make(stage, end) {
			const forms = [0, 1, 2].map((k) => ({ x: 1.15 + k * 0.45, el: styled('mc-form'), done: false }));
			const stamp = styled('mc-stamp');
			stage.append(...forms.map((f) => f.el), stamp);
			const SPEED = 0.42; // stage widths a second
			return {
				press(down) {
					if (!down) return;
					stamp.classList.remove('hit');
					void stamp.offsetWidth;
					stamp.classList.add('hit');
					const f = forms.find((q) => !q.done && Math.abs(q.x - 0.5) <= 0.09);
					if (!f) return end(false);
					f.done = true;
					f.el.classList.add('done');
					if (forms.every((q) => q.done)) setTimeout(() => end(true), 150);
				},
				tick(t) {
					for (const [k, f] of forms.entries()) {
						f.x = 1.15 + k * 0.45 - (t / 1000) * SPEED;
						f.el.style.left = `${f.x * 100}%`;
						if (!f.done && f.x < 0.38) return end(false);
					}
				},
			};
		},
	},
	// Real bills left, fakes right: four of them against the one clock.
	sort: {
		word: 'SORT!', hint: '$ is real: click left · COPY is fake: click right', ms: 6500,
		make(stage, end) {
			const bills = [0, 1, 2, 3].map(() => Math.random() < 0.5);
			const left = styled('mc-side l', {}, '← real');
			const right = styled('mc-side r', {}, 'fake →');
			const bill = styled('mc-bill');
			const tally = styled('mc-tally');
			stage.append(left, right, bill, tally);
			let k = 0;
			let sliding = false; // the last bill is on its way out: the next isn't up yet, so clicks wait
			const show = () => {
				sliding = false;
				bill.className = 'mc-bill' + (bills[k] ? ' fake' : '');
				bill.textContent = bills[k] ? 'COPY' : '$';
				tally.textContent = `${k + 1} of 4`;
			};
			show();
			return {
				press(down, side) {
					if (!down || !side || sliding) return;
					if ((side === 'right') !== bills[k]) return end(false);
					bill.classList.add(side === 'right' ? 'go-r' : 'go-l');
					if (++k === bills.length) return end(true);
					sliding = true;
					setTimeout(show, 120);
				},
				tick() {},
			};
		},
	},
	// A chip changes colour: stop it on the colour asked for.
	spin: {
		word: 'SPIN!', hint: 'Stop it on its colour', ms: 4000,
		make(stage, end) {
			const COLS = [['#e0462e', 'red'], ['#3a8ee8', 'blue'], ['#5cc46a', 'green'], ['#f3ece0', 'white'], ['#16130f', 'black']];
			const want = rnd(COLS.length);
			const say = styled('mc-want', {}, `on ${COLS[want][1]}`);
			const chip = styled('mc-chip');
			stage.append(say, chip);
			let k = 0;
			return {
				press(down) {
					if (down) end(k === want);
				},
				tick(t) {
					k = Math.floor(t / 330) % COLS.length;
					chip.style.background = COLS[k][0];
					chip.style.transform = `rotate(${t / 4}deg)`;
				},
			};
		},
	},
	// The deck fans past: cut at the marked card.
	cut: {
		word: 'CUT!', hint: 'Cut at the ★ card', ms: 4500,
		make(stage, end) {
			const mark = 3 + rnd(4);
			const cards = [...Array(10).keys()].map((k) => styled('mc-card' + (k === mark ? ' star' : ''), {}, k === mark ? '★' : ''));
			const win = styled('mc-window');
			stage.append(...cards, win);
			let xs = [];
			return {
				press(down) {
					if (down) end(Math.abs(xs[mark] - 0.5) <= 0.06);
				},
				tick(t) {
					xs = cards.map((c, k) => 1.1 + k * 0.13 - (t / 1000) * 0.32);
					cards.forEach((c, k) => (c.style.left = `${xs[k] * 100}%`));
					if (xs[mark] < 0.38) end(false);
				},
			};
		},
	},
	// A seat lights up: deal it the card.
	deal: {
		word: 'DEAL!', hint: 'Click the seat that lights up', ms: 3500,
		make(stage, end) {
			const seats = [...Array(5).keys()].map((k) => {
				const b = el('button', 'mc-seat');
				b.type = 'button';
				const a = Math.PI * (0.1 + 0.2 * k);
				Object.assign(b.style, { left: `${50 - Math.cos(a) * 40}%`, top: `${20 + Math.sin(a) * 55}%` });
				b.addEventListener('pointerdown', (e) => {
					e.stopPropagation();
					end(lit === k);
				});
				return b;
			});
			stage.append(styled('mc-felt'), ...seats);
			const at = 500 + rnd(1200);
			let lit = -1;
			return {
				press() {},
				tick(t) {
					if (lit < 0 && t >= at) {
						lit = rnd(5);
						seats[lit].classList.add('lit');
					}
				},
			};
		},
	},
	// The wanted face, in a crowd of four: click it.
	spot: {
		word: 'SPOT!', hint: 'Click the face on the poster', ms: 4500,
		make(stage, end) {
			const crook = look();
			const others = [];
			while (others.length < 3) {
				const o = look();
				if (!same(o, crook) && !others.some((x) => same(x, o))) others.push(o);
			}
			const poster = styled('mc-poster');
			poster.innerHTML = figure(crook, '#f1c9a5');
			const row = styled('mc-crowd');
			for (const p of shuffle([crook, ...others])) {
				const b = el('button', 'mc-face');
				b.type = 'button';
				b.innerHTML = figure(p, pick(SKINS));
				b.addEventListener('pointerdown', (e) => {
					e.stopPropagation();
					end(p === crook);
				});
				row.append(b);
			}
			stage.append(poster, row);
			return { press() {}, tick() {} };
		},
	},
	// A suspect runs across: stop them in front of you.
	run: {
		word: 'STOP!', hint: 'Grab them as they pass you', ms: 4000,
		make(stage, end) {
			const you = styled('mc-you', {}, '👮');
			const zone = styled('mc-zone low', { left: '42%', width: '16%' });
			const perp = styled('mc-perp', {}, '🏃');
			stage.append(zone, you, perp);
			const ms = 1300 + rnd(600);
			const delay = 300 + rnd(700);
			let x = -1;
			return {
				press(down) {
					if (down) end(Math.abs(x - 0.5) <= 0.08);
				},
				tick(t) {
					x = t < delay ? -0.2 : -0.1 + ((t - delay) / ms) * 1.2;
					perp.style.left = `${x * 100}%`;
					if (x > 0.62) end(false);
				},
			};
		},
	},
	// Two rings: press when the closing one lines up with the other.
	cuff: {
		word: 'CUFF!', hint: 'Press when the rings line up', ms: 4000,
		make(stage, end) {
			const fixed = styled('mc-ring fixed');
			const moving = styled('mc-ring');
			stage.append(fixed, moving);
			const ms = 1700 + rnd(500);
			let r = 1;
			return {
				press(down) {
					if (down) end(Math.abs(r - 0.42) <= 0.06);
				},
				tick(t) {
					r = 1 - (t / ms) * 0.85;
					moving.style.width = moving.style.height = `${Math.max(0, r) * 140}px`;
					if (r < 0.3) end(false);
				},
			};
		},
	},
	// Shoplifting: the clerk watches you, then turns to the shelf behind; click while their back is
	// turned. Playtest 12-22: a mirrored face read as the same face, so the stage says which it is.
	grab: {
		word: 'GRAB!', hint: 'Wait for the green, then click', ms: 5000,
		make(stage, end) {
			const clerk = styled('mc-clerk', {}, '👀');
			const sign = styled('mc-sign', {}, 'WATCHING');
			const loot = styled('mc-loot', {}, '🥫');
			stage.append(styled('mc-shelf low'), loot, clerk, sign);
			const turn = 1100 + rnd(1600);
			const back = 1000;
			let away = false;
			return {
				press(down) {
					if (down) end(away);
				},
				tick(t) {
					const now = t >= turn && t < turn + back;
					if (now !== away) {
						away = now;
						stage.classList.toggle('go', away);
						clerk.textContent = away ? '🧍' : '👀';
						sign.textContent = away ? 'NOW!' : t >= turn ? 'TOO LATE' : 'WATCHING';
					}
					if (t >= turn + back + 50) end(false);
				},
			};
		},
	},
	// Fighting off a goon (gang.js fight): it ducks from side to side; land two punches, miss none.
	punch: {
		word: 'PUNCH!', hint: 'Click when it is in front of your fist: two hits', ms: 5000,
		make(stage, end, who) {
			const goon = styled('mc-goon');
			goon.append(who || '🦝');
			const fist = styled('mc-fist', {}, '✊');
			stage.append(styled('mc-zone', { left: '39%', width: '22%' }), goon, fist);
			let at = Math.random();
			let x = 0.5;
			let last = 0;
			let hits = 0;
			let still = 0; // it reels until then
			return {
				press(down) {
					if (!down || last < still) return;
					fist.classList.remove('go');
					void fist.offsetWidth;
					fist.classList.add('go');
					if (Math.abs(x - 0.5) > 0.11) return end(false);
					goon.classList.add('ouch');
					still = last + 450;
					if (++hits === 2) return end(true);
					play('hit');
				},
				tick(t) {
					const dt = t - last;
					last = t;
					if (t < still) return;
					goon.classList.remove('ouch');
					at += dt / (hits ? 1150 : 1500);
					x = 0.12 + wave(at * 1000, 1000) * 0.76;
					goon.style.left = `${x * 100}%`;
				},
			};
		},
	},
	// A burglary: three pins, each bobbing; stop each one in the sweet spot.
	pins: {
		word: 'PICK!', hint: 'Click as each pin crosses the gold, three times', ms: 6500,
		make(stage, end) {
			const pins = [0, 1, 2].map((k) => {
				const col = styled('mc-pin', { left: `${22 + k * 28}%` });
				const pin = styled('mc-pinhead');
				col.append(styled('mc-sweet'), pin);
				stage.append(col);
				return { col, pin, set: false };
			});
			let k = 0;
			let y = 0;
			return {
				press(down) {
					if (!down) return;
					if (Math.abs(y - 0.5) > 0.12) return end(false);
					pins[k].set = true;
					pins[k].col.classList.add('set');
					if (++k === pins.length) end(true);
				},
				tick(t) {
					if (k >= pins.length) return;
					y = wave(t + k * 300, 1500 - k * 150);
					pins[k].pin.style.bottom = `${y * 80}%`;
				},
			};
		},
	},
	// A lockbox: the pointer goes round; click as it passes the gold mark. Playtest 12-22: forty
	// numbers at speed was a coin toss, so twenty, slower, and the mark is on the dial itself.
	dial: {
		word: 'DIAL!', hint: 'Click when the pointer is on the gold', ms: 5000,
		make(stage, end) {
			const N = 20;
			const want = 4 + rnd(N - 8);
			const dial = styled('mc-dial');
			const mark = styled('mc-mark', { transform: `rotate(${(want / N) * 360}deg)` });
			const hand = styled('mc-tick');
			dial.append(mark, hand);
			stage.append(dial);
			let v = 0;
			return {
				press(down) {
					if (down) end(Math.min(Math.abs(v - want), N - Math.abs(v - want)) <= 0.75);
				},
				tick(t) {
					v = ((t / 3600) % 1) * N;
					hand.style.transform = `rotate(${(v / N) * 360}deg)`;
				},
			};
		},
	},
};
export const MICRO_IDS = Object.keys(MICROS);
export const WORDS = Object.fromEntries(Object.entries(MICROS).map(([k, m]) => [k, m.word]));

// One micro. `ready`: ms to read the word before it starts.
export function playMicro(id, done, { ready = 700, who = null } = {}) {
	const m = MICROS[id];
	const root = el('div', 'mc-burst');
	const word = el('div', 'mc-word', m.word);
	const hint = el('div', 'mc-hint', m.hint);
	const stage = el('div', `mc-stage is-${id}`);
	const clock = el('div', 'mc-clock');
	const fill = el('i');
	clock.append(fill);
	root.append(word, hint, stage, clock);

	let api = null;
	let t0 = 0;
	let raf = 0;
	let over = false;
	const end = (hit) => {
		if (over) return;
		over = true;
		cleanup();
		play(hit ? 'hit' : 'miss');
		stage.classList.add(hit ? 'won' : 'lost');
		word.textContent = hit ? 'NICE' : 'MISS';
		setTimeout(() => done(hit), 520);
	};
	const frame = () => {
		raf = requestAnimationFrame(frame);
		if (!root.isConnected) return cleanup();
		const t = performance.now() - t0;
		fill.style.width = `${Math.max(0, 1 - t / m.ms) * 100}%`;
		api.tick(t);
		if (!over && t >= m.ms) end(false);
	};
	const live = () => api && !over;
	const sideOf = (e) => {
		const r = stage.getBoundingClientRect();
		return e.clientX < r.left + r.width / 2 ? 'left' : 'right';
	};
	stage.addEventListener('pointerdown', (e) => {
		if (!live()) return;
		e.preventDefault();
		api.press(true, sideOf(e));
	});
	const up = () => live() && api.press(false);
	const keydown = (e) => {
		if (!live() || e.repeat) return;
		if (e.code === 'Space') api.press(true, null);
		else if (e.code === 'ArrowLeft') api.press(true, 'left');
		else if (e.code === 'ArrowRight') api.press(true, 'right');
		else return;
		e.preventDefault();
	};
	const keyup = (e) => e.code === 'Space' && up();
	addEventListener('pointerup', up);
	addEventListener('keydown', keydown);
	addEventListener('keyup', keyup);
	function cleanup() {
		cancelAnimationFrame(raf);
		removeEventListener('pointerup', up);
		removeEventListener('keydown', keydown);
		removeEventListener('keyup', keyup);
	}
	word.classList.add('pop');
	setTimeout(() => {
		if (!root.isConnected) return cleanup();
		api = m.make(stage, end, who);
		t0 = performance.now();
		raf = requestAnimationFrame(frame);
	}, ready);
	return root;
}

// ---- the faces for SPOT (the guard's old lineup, drawn in pixels) ----
const LOOKS = {
	hat: ['no hat', 'a red cap', 'a black hat', 'a beanie'],
	coat: ['a grey coat', 'a green jacket', 'a leather jacket', 'a yellow raincoat'],
	face: ['glasses', 'a moustache', 'a scar', 'nothing special'],
	build: ['tall', 'short', 'stocky'],
};
const look = () => Object.fromEntries(Object.entries(LOOKS).map(([k, v]) => [k, pick(v)]));
const same = (a, b) => Object.keys(LOOKS).every((k) => a[k] === b[k]);
const COAT = { 'a grey coat': '#8d8d8d', 'a green jacket': '#3f8a4a', 'a leather jacket': '#5a3a22', 'a yellow raincoat': '#e8c84a' };
const SKINS = ['#f1c9a5', '#d9a273', '#a86b42', '#7a4a2a', '#f5d8c0'];
function figure(p, skin) {
	const w = p.build === 'stocky' ? 10 : 8;
	const legs = p.build === 'tall' ? 9 : p.build === 'short' ? 5 : 7;
	const coatH = p.build === 'short' ? 8 : 10;
	const x0 = (16 - w) / 2;
	const top = 30 - legs - coatH - 6;
	const r = (x, y, ww, hh, c) => `<rect x="${x}" y="${y}" width="${ww}" height="${hh}" fill="${c}"/>`;
	const ring = (x, y) => `<rect x="${x}" y="${y}" width="1.8" height="1.6" fill="none" stroke="#111" stroke-width=".5"/>`;
	let g = '';
	g += r(x0 + 1, 30 - legs, 2.5, legs, '#2a2a33') + r(x0 + w - 3.5, 30 - legs, 2.5, legs, '#2a2a33');
	g += r(x0, 30 - legs - coatH, w, coatH, COAT[p.coat]);
	g += r(x0 - 1.5, 30 - legs - coatH + 1, 1.5, coatH - 3, COAT[p.coat]) + r(x0 + w, 30 - legs - coatH + 1, 1.5, coatH - 3, COAT[p.coat]);
	g += r(5, top, 6, 6, skin);
	g += r(6.3, top + 2.2, 1, 1, '#1a1a1a') + r(8.7, top + 2.2, 1, 1, '#1a1a1a');
	if (p.face === 'glasses') g += ring(5.8, top + 1.8) + ring(8.3, top + 1.8) + r(7.6, top + 2.4, 0.7, 0.4, '#111');
	if (p.face === 'a moustache') g += r(6.2, top + 4, 3.6, 0.9, '#3a2412');
	if (p.face === 'a scar') g += `<path d="M9.2 ${top + 2.9} L10.6 ${top + 4.9}" stroke="#d22" stroke-width="1"/>`;
	if (p.hat === 'a red cap') g += r(5, top - 1.4, 6, 2, '#c8333a') + r(9, top + 0.3, 3.4, 0.9, '#c8333a');
	if (p.hat === 'a black hat') g += r(3.6, top - 0.2, 8.8, 1, '#151515') + r(5.4, top - 3.4, 5.2, 3.3, '#151515');
	if (p.hat === 'a beanie') g += r(5, top - 1.6, 6, 2.4, '#3a6ad0') + r(7.4, top - 2.4, 1.2, 0.9, '#3a6ad0');
	return `<svg viewBox="0 0 16 31" shape-rendering="crispEdges" aria-hidden="true">${g}</svg>`;
}
