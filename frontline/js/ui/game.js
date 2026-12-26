// Playing a match: mouse, keys, orders, badges over the squads, cards, scores.
import { el, set, css, cls, clock } from './dom.js';
import { plan, facing, layout, held, strength, full, boxCells, atHome, canSet, anchor, midX, midY } from '../sim/sim.js';
import { atan2, hyp } from '../sim/math.js';
import { coverAt } from '../sim/cover.js';
import { RULES, SQUADS, SHELLS, SETUPS, WEAPONS, DEPTS, TEAMS } from '../data/rules.js';
import { MAPS } from '../data/map.js';
import { teamRGB, COVER } from '../view/scene.js';
import { Hints } from './hints.js';

const C = 1024, K = 1 / C, WHITE = [1, 1, 1], HOT = [1, 0.36, 0.03];
const SAY = {
	select: { temps: ['Is this billable?', 'Ready, I think.', 'First day.'], closers: ['Talk to me.', 'Always be closing.', 'What\'s the target?'], baristas: ['Name for the cup?', 'It\'s hot.', 'Next!'], labelers: ['Loaded. Label side out.', 'Where do you want it?'], handymen: ['What\'s broken?', 'Got my drill.'], cart: ['Mail!', 'Wheels are straight. Mostly.'], mortar: ['Tubes are clear.', 'Mind your heads.'] },
	move: { temps: ['On our way.', 'Cutting through accounting.'], closers: ['Moving in.', 'Already there.'], baristas: ['Coming through, hot!', 'On it.'], labelers: ['Heavy. Give us a minute.', 'Packing up.'], handymen: ['Right then.', 'Bring the ladder.'], cart: ['Beep beep.'], mortar: ['Moving the plumbing.'] },
	attack: { temps: ['Stapling!', 'Per my last email!'], closers: ['Close them!', 'Sign here!'], baristas: ['Order up!'], labelers: ['Labelling them.'], handymen: ['This will need fixing after.'], cart: ['Special delivery!'], mortar: ['Paperweight away.'] },
	set: { closers: ['Act natural.', 'Nobody breathe.', 'Wait for it.'], baristas: ['Fresh pot!', 'Free refills!'], labelers: ['Loaded and pointed.', 'Nobody gets past.'], mortar: ['Tubes are up.'], handymen: ['That will hold.'] },
	flee: ['Nope! Nope!', 'Lunch break!', 'Working from home!', 'I have a thing!'],
};

export class Game {
	constructor(app, ss, room) {
		this.app = app; this.ss = ss; this.room = room; this.view = app.view; this.audio = app.audio; this.prefs = app.prefs; this.me = ss.me;
		this.sel = new Set(); this.keys = new Set(); this.mouse = { x: innerWidth / 2, y: innerHeight / 2, in: false }; this.marks = []; this.words = []; this.pend = new Map(); this.bubbles = []; this.alerts = []; this.off = []; this.mode = null; this.last = performance.now(); this.said = {};
		this.view.open(this.s); const p = this.P, L = this.view.look; L.d = 27; if (p) { L.x = p.home.x * K + (p.t ? -7 : 7); L.z = p.home.y * K; } else { L.x = 42; L.z = 26; L.d = 45; }
		this.team = p ? p.t : 0; this.build(); this.listen(); this.audio.playing = true;
		this.audio.near = (x, z) => { const l = this.view.look, d = Math.hypot(x - l.x, (z - l.z) * 1.2) / (l.d * 0.9); return [Math.max(0, Math.min(1, 1.25 - d * 0.85)) * Math.min(1, 26 / l.d + 0.25), (x - l.x) / l.d]; };
		ss.on('step', (s) => this.stepped(s)); ss.on('over', () => setTimeout(() => !this.dead && this.finish(), 2200));
		if (this.s.over) this.finish();
		if (p && (app.forceHints || (!app.store.hinted && this.s.tick < 300))) this.hints = new Hints(this);
		this.loop = this.loop.bind(this); this.raf = requestAnimationFrame(this.loop);
	}
	get s() { return this.ss.sim; }
	get P() { return this.me >= 0 ? this.s.players[this.me] : null; }
	order(o) { this.ss.order(o); }

	// ---------------------------------------------------------------- the page
	build() {
		const s = this.s, side = (t) => el('div.side.t' + t, {}, el('div.who', {}, s.players.filter((p) => p.t === t).map((p) => el('span' + (p.i === this.me ? '.me' : ''), {}, el('b', {}, p.name), ' ' + DEPTS[p.dep].name))), el('div.score', {}, el('i'), el('b')), el('div.drain'));
		this.sides = [side(0), side(1)]; this.pts = s.points.map((P) => el('button.pt', { title: 'Point ' + P.name, onclick: () => this.jump(P.x, P.y) }, el('i'), P.name)); this.clock = el('div.clock');
		this.cards = el('div.cards'); this.track = el('div.track'); this.msgs = el('div.msgs'); this.big = el('div.big'); this.hint = el('div.hint'); this.tip = el('div.modetip');
		this.mini = el('canvas.mini', { width: 252, height: 156 }); this.over = el('canvas.over');
		this.chatIn = el('input.chat', { maxLength: 160, placeholder: 'Say something', onkeydown: (e) => { e.stopPropagation(); if (e.key === 'Enter') this.room && this.room.chat(this.chatIn.value); if (e.key === 'Enter' || e.key === 'Escape') { this.chatIn.value = ''; this.chatIn.blur(); cls(this.chatIn, 'on', false); } } });
		this.panel = el('div.panel');
		this.root = el('div#game', {}, this.over, el('div.top', {}, this.sides[0], el('div.mid', {}, el('div.pts', {}, this.pts), this.clock), this.sides[1]), this.msgs, this.big, this.hint, this.tip, el('div.bottom', {}, el('div.left', {}, this.track, this.cards)), this.mini, el('button.menu', { onclick: () => this.menu() }, 'Menu'), this.chatIn, this.panel);
		document.body.append(this.root); this.miniBase(); this.drawCards();
	}
	miniBase() { const s = this.s, M = MAPS[s.map], c = (this.mb = document.createElement('canvas')); c.width = s.w * 3; c.height = s.h * 3; const g = c.getContext('2d'); g.fillStyle = '#39445a'; g.fillRect(0, 0, c.width, c.height); for (let i = 0; i < s.w * s.h; i++) { const x = (i % s.w) * 3, y = Math.floor(i / s.w) * 3; if (M.home[i]) { g.fillStyle = TEAMS[M.home[i] - 1].color + '55'; g.fillRect(x, y, 3, 3); } if (M.wall[i]) { g.fillStyle = '#e9e2d2'; g.fillRect(x, y, 3, 3); } else if (s._cov[i]) { g.fillStyle = '#5d6a83'; g.fillRect(x, y, 3, 3); } } }
	mySquads() { const p = this.P; return p ? p.slots.map((l) => (l.id ? this.s._by.get(l.id) || null : null)) : []; }
	drawCards() {
		const p = this.P; if (!p) return;
		const key = p.slots.map((l) => l.k).join() + p.stage; if (key === this._ck) return; this._ck = key;
		this.card = p.slots.map((l, i) => { const c = el('button.card', { onclick: (e) => this.pickSlot(i, e.shiftKey), title: `${SQUADS[l.k].name}. ${SQUADS[l.k].blurb}` }, el('kbd', {}, String(i + 1)), el('img', { src: this.view.icon(l.k, p.t), alt: '' }), el('span.stars'), el('div.pips'), el('div.sup', {}, el('i')), el('small', {}, SQUADS[l.k].name), el('em')); c.pips = c.children[3]; return c; });
		this.cards.replaceChildren(...this.card);
		const T = DEPTS[p.dep].track; this.steps = T.map((t, i) => el('div.step' + (i <= p.stage ? '.on' : ''), { title: i ? 'Adds ' + t.adds.map((k) => SQUADS[k].name).join(', ') : '' }, el('i'), el('span', {}, t.name)));
		this.track.replaceChildren(el('b', {}, 'Your office'), ...this.steps);
	}
	refresh() {
		const s = this.s, p = this.P, h = [held(s, 0), held(s, 1)];
		for (const t of [0, 1]) { const [, sc, dr] = this.sides[t].children, v = Math.ceil(s.teams[t].score / 10); css(sc.firstChild, 'width', (100 * s.teams[t].score) / RULES.score + '%'); set(sc.lastChild, String(v)); const d = h[1 - t] - h[t]; set(dr, d > 0 ? '▼'.repeat(Math.min(3, d)) + ' losing ' + (RULES.drain[d] / 10).toFixed(1) + ' a second' : d < 0 ? 'holding' : 'even'); cls(this.sides[t], 'bleed', d > 0); }
		s.points.forEach((P, i) => { const e = this.pts[i], c = P.own < 0 ? '' : 't' + P.own; if (e._o !== c) { e.classList.remove('t0', 't1'); if (c) e.classList.add(c); e._o = c; } css(e.firstChild, 'width', (100 * P.cap) / RULES.capture.need + '%'); css(e.firstChild, 'background', P.by >= 0 ? TEAMS[P.by].color : 'transparent'); cls(e, 'war', P.war); });
		set(this.clock, clock(s.tick / 10));
		if (!p) return;
		this.drawCards();
		p.slots.forEach((l, i) => {
			const c = this.card[i], q = l.id && s._by.get(l.id), Q = SQUADS[l.k]; cls(c, 'none', !q); cls(c, 'on', q && this.sel.has(q.id));
			if (!q) { set(c.lastChild, l.t > 0 ? 'back in ' + Math.ceil(l.t / 10) + ' s' : ''); css(c.children[4].firstChild, 'width', '0%'); if (c._n) { c._n = ''; c.pips.replaceChildren(); } return; }
			const n = Q.wheels ? `w${Math.ceil(strength(q) / 20)}` : q.m.map((m) => (m.hp > 45 ? 2 : 1)).join('') + '/' + full(q);
			if (c._n !== n) { c._n = n; c.pips.replaceChildren(...(Q.wheels ? Array.from({ length: 5 }, (_, k) => el('i' + (k < Math.ceil(strength(q) / 20) ? '.a' : ''))) : Array.from({ length: full(q) }, (_, k) => el('i' + (q.m[k] ? (q.m[k].hp > 45 ? '.a' : '.b') : ''))))); }
			css(c.children[4].firstChild, 'width', q.sup / 10 + '%'); cls(c, 'pin', q.pin === 2); cls(c, 'slow', q.pin === 1); set(c.children[2], '★'.repeat(q.rank));
			set(c.lastChild, q.st === 'flee' ? 'Running home' : q.pin === 2 ? 'PINNED' : atHome(s, q) && strength(q) < 98 ? 'Recovering' : q.pin ? 'Under fire' : q.mend ? 'Resting' : (q.gun && q.gun.st === 1) || (q.set && q.set.st === 1) ? 'Setting up' : q.set ? (q.set.k === 'urn' ? 'Urn is on' : 'In ambush') : q.gun && q.gun.st === 3 ? 'Turning' : (Q.toss || Q.build) && q.cd > 0 ? `${Q.toss ? 'Coffee' : 'Boxes'} in ${Math.ceil(q.cd / 10)}` : Q.set && q.scd > 0 ? 'E in ' + Math.ceil(q.scd / 10) : Q.toss ? 'G and E' : canSet(q) ? 'E to set up' : '');
		});
		const T = DEPTS[p.dep].track; this.steps.forEach((e, i) => css(e.firstChild, 'width', i <= p.stage ? '100%' : i === p.stage + 1 ? Math.min(100, (100 * (p.g - T[i - 1].at)) / (T[i].at - T[i - 1].at)) + '%' : '0%'));
	}

	// ---------------------------------------------------------------- what happens
	say(text, kind = '', at) { const d = el('div' + (kind ? '.' + kind : ''), { onclick: at ? () => this.jump(...at) : null }, text); this.msgs.append(d); while (this.msgs.children.length > 5) this.msgs.firstChild.remove(); setTimeout(() => { d.classList.add('gone'); setTimeout(() => d.remove(), 600); }, 5000); }
	shout(text, c = '') { this.big.replaceChildren(el('span' + (c ? '.' + c : ''), {}, text)); clearTimeout(this.bigT); this.bigT = setTimeout(() => this.big.replaceChildren(), 2600); }
	chatMsg(name, text) { this.say(`${name}: ${text}`, 'chatline'); this.audio.ui('select'); }
	stepped(s) {
		if (this.dead || (document.hidden && this.ss.role !== 'solo')) return;
		const me = this.me, A = this.audio;
		this.view.events(s, (n, x, z, k) => A.world(n, x, z, k), (t, x, z, kind, id) => this.word(t, x, z, kind, id));
		for (const e of s.ev) switch (e.t) {
			case 'taken': { const n = s.points[e.i].name; if (e.tm === this.team) { A.ui('taken'); this.say(`We hold ${n}.`, 'good', [e.x, e.y]); } else { A.ui('gone'); this.say(`They took ${n}.`, 'bad', [e.x, e.y]); } break; }
			case 'pinned': if (e.o === me) { this.alert(e.x, e.y); this.say('Pinned! Flank it, or press R to run.', 'bad', [e.x, e.y]); } break;
			case 'lost': if (e.o === me) { A.ui('lost'); this.alert(e.x, e.y); this.say(`${SQUADS[e.k].name} are gone. New people are being hired.`, 'bad', [e.x, e.y]); } break;
			case 'ready': if (e.o === me) { const q = s._by.get(e.id); if (q) this.reply('set', q); } break;
			case 'sprung': if (e.o === me) this.say('Ambush!', 'good', [e.x, e.y]); else { const v = s._by.get(e.fo); if (v && v.o === me) this.say('Walked into an ambush!', 'bad', [e.x, e.y]); } break;
			case 'spilled': if (e.o === me) this.say('They broke the coffee urn.', 'bad', [e.x, e.y]); break;
			case 'made': if (e.o === me && s.tick > 30) { A.ui('made'); this.say(`${SQUADS[e.k].name} ready.`); } break;
			case 'grown': if (e.p === me && s.tick > 5) { A.ui('grown'); const t = DEPTS[this.P.dep].track[e.stage]; this.shout(`${t.name}!`, 'grow'); this.say(`Your office grew: ${t.name}.`, 'good'); } break;
			case 'rank': if (e.o === me) A.ui('made'); break;
			case 'joined': if (e.o === me && e.full) { A.ui('made'); this.say(`${SQUADS[s._by.get(e.id).k].name} are back at full strength.`, 'good'); } break;
			case 'ping': if (s.players[e.p].t === this.team) { this.marks.push({ x: e.x, y: e.y, k: 'ping', t: 0 }); this.alert(e.x, e.y); A.ui('alert'); } break;
			case 'over': this.shout(me < 0 ? `${TEAMS[e.w].name} wins` : e.w === this.team ? 'We keep the office!' : 'We are being relocated.', e.w === this.team ? 'grow' : 'bad'); A.ui(me < 0 || e.w === this.team ? 'win' : 'lose'); break;
		}
		for (const id of this.sel) if (!s._by.has(id)) this.sel.delete(id);
		if (this.hints) this.hints.step(s);
	}
	alert(x, y) { this.alerts.push([x, y]); if (this.alerts.length > 8) this.alerts.shift(); this.marks.push({ x, y, k: 'alert', t: 0 }); }
	word(text, x, z, kind, id) { const k = kind + id, now = this.view.time; if (now - (this.said[k] ?? -9) < (kind === 'flank' ? 2.5 : 1.2)) return; this.said[k] = now; if (this.view.inView(x, z)) this.words.push({ text, x, z, kind, t: 0 }); }

	// ---------------------------------------------------------------- frame
	loop(now) {
		if (this.dead) return; this.raf = requestAnimationFrame(this.loop);
		const dt = Math.max(0, Math.min(0.1, (now - this.last) / 1000)); this.last = now;
		this.scroll(dt); this.ss.pump(); this.preview();
		const s = this.s, p = this.P;
		this.view.frame(s, this.ss.alpha(), this.ss.paused ? 0 : dt, { sel: this.sel, me: this.me, plan: this.pl, planF: this.pf, planAt: this.pa, rally: p ? [{ x: p.rally.x, y: p.rally.y, c: teamRGB[p.t] }] : null, draw: (M, T) => this.floorMarks(M, T, dt) });
		this.overlay(dt); this.rt = (this.rt || 0) + dt; if (this.rt > 0.12) { this.rt = 0; this.refresh(); this.minimap(); }
	}
	scroll(dt) {
		const L = this.view.look, k = this.keys, m = this.mouse, v = (5 + L.d * 0.75) * dt; let x = 0, z = 0;
		if (document.activeElement !== this.chatIn) { if (k.has('ArrowLeft')) x--; if (k.has('ArrowRight')) x++; if (k.has('ArrowUp')) z--; if (k.has('ArrowDown')) z++; }
		if (this.prefs.edge && m.in && document.hasFocus() && !this.pan && !this.panelOn) { if (m.x <= 4) x--; if (m.x >= innerWidth - 5) x++; if (m.y <= 4) z--; if (m.y >= innerHeight - 5) z++; }
		if (x || z) { const l = Math.hypot(x, z); L.x += (x / l) * v; L.z += (z / l) * v; }
		if (this.zoomTo) { L.d += (this.zoomTo - L.d) * Math.min(1, dt * 12); if (Math.abs(L.d - this.zoomTo) < 0.05) this.zoomTo = 0; }
	}
	jump(x, y) { this.view.look.x = x * K; this.view.look.z = y * K + 1; }
	mine(f) { const out = []; for (const id of this.sel) { const q = this.s._by.get(id); if (q && q.o === this.me && q.st !== 'flee' && (!f || f(q))) out.push(q); } return out; }
	at(px, py) { const p = this.view.pick(px, py); return p ? [Math.max(0, Math.min(this.s.w * C - 1, Math.round(p.x * C))), Math.max(0, Math.min(this.s.h * C - 1, Math.round(p.z * C)))] : null; }
	// where everybody would stand, from the same function the match uses
	preview() {
		this.pl = this.pa = this.gh = null; if (this.mode === 'setup') return this.placing();
		const s = this.s, r = this.rdrag, us = this.mine(); if (!us.length || (this.mode && this.mode !== 'amove') || this.panelOn || this.drag || !(this.mouse.in || r)) return;
		if (!r && !this.mode && this.squadAt(this.mouse.x, this.mouse.y)) return;
		const at = r ? r.at : this.at(this.mouse.x, this.mouse.y); if (!at) return; const f = this.dragF() ?? facing(s, this.team, ...at), key = `${at[0] >> 10},${at[1] >> 10},${f},${s.tick >> 2},${us.map((q) => q.id + '.' + q.m.length)}`;
		if (key !== this._pk) { this._pk = key; const no = new Set(); this._pl = []; for (const [id, x, y] of layout(us.map((q) => q.id), ...at, f)) for (const o of plan(s, s._by.get(id), Math.trunc(x), Math.trunc(y), f, no)) { no.add(o.c); this._pl.push(o); } }
		this.pl = this._pl; this.pf = f; this.pa = at;
	}
	// Setting something up: press where, drag to aim, let go. How far you drag chooses how wide a label gun's arc is.
	setter() { const l = this.mine(canSet); return l.find((q) => !(q.scd > 0) && !(SQUADS[q.k].build && q.cd > 0)) || l[0]; }
	aim() { // { q, x, y, f, w }
		const q = this.setter(), p = this.place, to = this.at(this.mouse.x, this.mouse.y), at = p ? p.at : to; if (!q || !at) return null;
		const pulled = p && Math.hypot(this.mouse.x - p.x, this.mouse.y - p.y) > 14 && to, d = pulled ? hyp(to[0] - at[0], to[1] - at[1]) * K : 0;
		return { q, x: at[0], y: at[1], f: pulled ? atan2(to[1] - at[1], to[0] - at[0]) : SQUADS[q.k].build ? atan2(at[1] - q.y, at[0] - q.x) : facing(this.s, this.team, ...at), w: d && d < 3.5 ? 1 : d > 8 ? 2 : 0 };
	}
	placing() {
		if (this.panelOn || !this.mouse.in) return; const a = this.aim(), s = this.s; if (!a) return; const Q = SQUADS[a.q.k]; this.gh = a; if (Q.build) return;
		const key = `s${a.x >> 10},${a.y >> 10},${a.f},${s.tick >> 2},${a.q.id}`; if (key !== this._pk) { this._pk = key; this._pl = plan(s, a.q, a.x, a.y, a.f); }
		this.pl = this._pl; this.pf = a.f; this.pa = [a.x, a.y];
	}
	ghost(M) {
		const a = this.gh, s = this.s; if (!a) return; const Q = SQUADS[a.q.k], g = this.pl && this.pl[0], x = g && Q.gun ? midX(s, g.c) : a.x, y = g && Q.gun ? midY(s, g.c) : a.y;
		if (Q.build) { for (const c of boxCells(s, a.x, a.y, a.f)) { const cx = (c % s.w) + 0.5, cz = Math.floor(c / s.w) + 0.5; M.quad(cx - 0.45, cz - 0.45, cx + 0.45, cz - 0.45, cx + 0.45, cz + 0.45, cx - 0.45, cz + 0.45, 0.05, COVER[1], 0.8); } const f = (a.f * Math.PI) / 128, c = Math.cos(f), w = Math.sin(f); M.line(x * K + c * 0.7, y * K + w * 0.7, x * K + c * 2, y * K + w * 2, 0.16, WHITE, 0.9); return; }
		if (a.q.k === 'labelers') this.view.ghost(s, 'gun', x, y, a.f, WEAPONS.label.modes[a.w]); else if (Q.gun) this.view.ghost(s, 'tube', x, y, a.f, WEAPONS[Q.w]); else this.view.ghost(s, Q.set, ...anchor(s, a.q.t, x, y), a.f, SETUPS[Q.set]);
	}
	put() {
		const a = this.aim(); this.place = null; this.setMode(null); if (!a) return;
		if (SQUADS[a.q.k].set && a.q.scd > 0) { this.audio.ui('no'); return this.say(`Not yet: ${Math.ceil(a.q.scd / 10)} seconds.`); }
		this.order({ k: 'setup', u: [a.q.id], x: a.x, y: a.y, f: a.f, w: a.w }); this.mark(a.x, a.y, 'move'); this.audio.ui('place'); this.reply('move', a.q); if (this.hints) this.hints.did('setup');
	}
	dragF() { const r = this.rdrag; if (!r || Math.hypot(this.mouse.x - r.x, this.mouse.y - r.y) < 16) return null; const to = this.at(this.mouse.x, this.mouse.y); return to ? atan2(to[1] - r.at[1], to[0] - r.at[0]) : null; }
	floorMarks(M, T, dt) {
		const s = this.s;
		this.ghost(M);
		if (this.mode === 'special') { const q = this.special(), at = this.at(this.mouse.x, this.mouse.y); if (q && at) { const Q = SQUADS[q.k], x = at[0] * K, z = at[1] * K; if (Q.toss) { const S = SHELLS[Q.toss]; M.ring(q.x * K, q.y * K, S.range - 0.08, S.range, WHITE, 0.6, 0, 6.2832, 0.05, 60); M.ring(x, z, S.r * K - 0.12, S.r * K, HOT, 0.95); M.disc(x, z, S.r * K, HOT, 0.12, 0.25); } } }
		let n = 0; for (const m of this.marks) { m.t += dt; const L = m.k === 'ping' || m.k === 'alert' ? 2.4 : 0.55; if (m.t > L) continue; this.marks[n++] = m; const q = m.t / L, x = m.x * K, z = m.y * K, c = m.k === 'attack' ? [1, 0.12, 0.08] : m.k === 'move' ? COVER[2] : m.k === 'ping' ? COVER[1] : HOT; for (const o of [0, 0.35]) { const r = L > 1 ? ((q * 3 + o) % 1) * 2.6 : (1 - q) * (1.1 + o); M.ring(x, z, Math.max(0, r - 0.13), r, c, 1 - q); } }
		this.marks.length = n;
	}

	// badges: who it is, how many are left, how frightened they are, what covers them
	overlay(dt) {
		const c = this.over, k = this.ok, g = c.getContext('2d'), s = this.s, V = this.view; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
		const slot = new Map(); if (this.P) this.P.slots.forEach((l, i) => l.id && slot.set(l.id, i + 1));
		const text = (t, x, y, size, fill, w = 800) => { g.font = `${w} ${size}px system-ui,sans-serif`; g.lineWidth = size * 0.28; g.strokeStyle = '#10141fe6'; g.strokeText(t, x, y); g.fillStyle = fill; g.fillText(t, x, y); };
		for (const q of s.squads) {
			let ax = 0, az = 0, n = 0, top = 1e9; for (const m of q.m) { const a = V.anim.get(m.id), al = V.lastA ?? 1, x = a ? (a.qx + (a.px - a.qx) * al) * K : m.x * K, z = a ? (a.qy + (a.py - a.qy) * al) * K : m.y * K; ax += x; az += z; n++; } if (!n) continue; ax /= n; az /= n;
			const [x, y0, w] = V.project(ax, 1.75, az); if (w <= 0 || x < -60 || x > innerWidth + 60 || y0 < -40 || y0 > innerHeight + 40) continue;
			top = y0; const Q = SQUADS[q.k], sel = this.sel.has(q.id), pin = q.pin, W = 46, y = top - 8, col = TEAMS[q.t].color, blink = Math.sin(V.time * 11) > 0;
			g.fillStyle = sel ? '#fff' : '#10141fd9'; round(g, x - W / 2 - 2, y - 7, W + 4, 15, 4); g.fillStyle = col; round(g, x - W / 2, y - 5, W, 6, 2);
			g.fillStyle = '#10141f'; const f = full(q); if (Q.wheels) { const h = strength(q) / 100; g.fillRect(x - W / 2 + W * h, y - 5, W * (1 - h), 6); } else for (let i = 0; i < f; i++) { const pw = W / f, h = q.m[i] ? q.m[i].hp / RULES.hp : 0; if (i) g.fillRect(x - W / 2 + pw * i - 0.7, y - 5, 1.4, 6); g.fillRect(x - W / 2 + pw * (i + h), y - 5, pw * (1 - h), 6); }
			if (!Q.wheels) { g.fillStyle = '#2b3245'; g.fillRect(x - W / 2, y + 2.5, W, 3.5); g.fillStyle = pin === 2 ? '#ff5a20' : pin ? '#ffc21a' : '#e9dfb0'; g.fillRect(x - W / 2, y + 2.5, (W * q.sup) / 1000, 3.5); }
			if (q.mend) { g.fillStyle = '#58e070'; g.fillRect(x + W / 2 - 9, y - 3.6, 8, 3); g.fillRect(x + W / 2 - 6.5, y - 6, 3, 8); }
			const no = slot.get(q.id); if (no) { g.fillStyle = sel ? '#fff' : '#10141fd9'; round(g, x - W / 2 - 17, y - 7, 14, 15, 4); g.font = '800 11px system-ui,sans-serif'; g.fillStyle = sel ? '#10141f' : '#fff'; g.fillText(no, x - W / 2 - 10, y + 1); }
			const cv = this.coverOf(s, q); if (cv) shield(g, x + W / 2 + 10, y, cv === 2 ? '#58e070' : '#ffd23a');
			if (q.rank) text('★'.repeat(q.rank), x, y - 14, 11, '#ffd84a');
			if (pin === 2) { g.fillStyle = blink ? '#ff5a20' : '#c93a0c'; round(g, x - 27, y + 10, 54, 15, 4); g.font = '900 11px system-ui,sans-serif'; g.fillStyle = '#fff'; g.fillText('PINNED', x, y + 18); } else if (q.st === 'flee') text('» RUNNING »', x, y + 16, 11, '#fff'); else if (q.gun && (q.gun.st === 1 || q.gun.st === 3)) text(q.gun.st === 1 ? 'setting up' : 'turning', x, y + 16, 11, '#d9e4ff', 700); else if (q.set) text(q.set.st === 1 ? 'setting up' : q.set.k === 'urn' ? 'coffee' : 'in ambush', x, y + 16, 11, q.set.st === 1 ? '#d9e4ff' : '#ffe27a', 700);
			const b = this.bubbles.find((o) => o.id === q.id); if (b) { const a = Math.min(1, (1.7 - b.t) * 4), tw = (g.font = '600 12px system-ui,sans-serif', g.measureText(b.m).width); g.globalAlpha = Math.max(0, a); g.fillStyle = '#fffdf4'; round(g, x - tw / 2 - 8, y - 38, tw + 16, 20, 7); g.fillStyle = '#1b2030'; g.fillText(b.m, x, y - 27); g.globalAlpha = 1; }
		}
		this.bubbles = this.bubbles.filter((b) => (b.t += dt) < 1.7); this.words = this.words.filter((w) => (w.t += dt) < 1);
		for (const w of this.words) { const [x, y] = V.project(w.x, 1.4 + w.t * 1.3, w.z), pop = w.t < 0.1 ? 1.5 - w.t * 5 : 1; g.globalAlpha = Math.min(1, (1 - w.t) * 3); text(w.text, x, y - (w.kind === 'set' ? 52 : 26), 16 * pop, { flank: '#ff7be0', pin: '#ff8a30', run: '#ffffff', set: '#9dffb0', rank: '#ffd84a' }[w.kind] || '#fff', 900); g.globalAlpha = 1; }
		if (this.gh && this.gh.q.k === 'labelers' && this.place) text(['Normal', 'Wide and short', 'Narrow and long'][this.gh.w], this.mouse.x, this.mouse.y - 22, 14, '#ffe27a');
		if (this.drag && Math.hypot(this.mouse.x - this.drag.x, this.mouse.y - this.drag.y) > 6) { g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.fillStyle = '#ffffff22'; const a = [this.drag.x, this.drag.y, this.mouse.x - this.drag.x, this.mouse.y - this.drag.y]; g.fillRect(...a); g.strokeRect(...a); }
	}
	coverOf(s, q) { // against the nearest enemy who could shoot; 0 when nobody is near
		if (SQUADS[q.k].wheels || q.st === 'flee' || q.m.some((m) => m.p.length)) return 0; let e = null, bd = 14 * C; for (const o of s.squads) if (o.t !== q.t && !atHome(s, o)) { const d = hyp(o.x - q.x, o.y - q.y); if (d < bd) { bd = d; e = o; } }
		let n = 0; for (const m of q.m) n += coverAt(s, m.x >> 10, m.y >> 10, e ? atan2(e.y - m.y, e.x - m.x) : q.f); return n >= q.m.length * 1.4 ? 2 : n >= q.m.length * 0.6 ? 1 : 0;
	}
	minimap() {
		const c = this.mini, g = c.getContext('2d'), s = this.s, k = c.width / s.w / C; g.drawImage(this.mb, 0, 0, c.width, c.height); const R = MAPS[s.map].rects, z = c.width / s.w;
		s.points.forEach((P, i) => { const r = R[i]; if (P.own >= 0 && r) { g.fillStyle = TEAMS[P.own].color + '55'; g.fillRect(r[0] * z, r[1] * z, r[2] * z, r[3] * z); } });
		for (const P of s.points) { g.beginPath(); g.arc(P.x * k, P.y * k, 9, 0, 7); g.fillStyle = P.own < 0 ? '#c8cfdb66' : TEAMS[P.own].color + 'aa'; g.fill(); g.font = '800 11px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(P.name, P.x * k, P.y * k + 0.5); }
		for (const q of s.squads) { g.fillStyle = TEAMS[q.t].color; g.strokeStyle = q.o === this.me ? '#fff' : '#10141f'; g.lineWidth = 1.5; g.beginPath(); g.arc(q.x * k, q.y * k, 3.6, 0, 7); g.fill(); g.stroke(); }
		for (const m of this.marks) if (m.k === 'ping' || m.k === 'alert') { g.strokeStyle = '#ffd23a'; g.lineWidth = 2; g.beginPath(); g.arc(m.x * k, m.y * k, 5 + ((m.t * 14) % 12), 0, 7); g.stroke(); }
		const q = this.view.corners(); g.strokeStyle = '#ffffffcc'; g.lineWidth = 1.2; g.beginPath(); q.forEach((p, i) => (i ? g.lineTo : g.moveTo).call(g, p.x * C * k, p.z * C * k)); g.closePath(); g.stroke();
	}

	// ---------------------------------------------------------------- mouse and keys
	listen() {
		const on = (t, e, f, o) => { t.addEventListener(e, f, o); this.off.push(() => t.removeEventListener(e, f, o)); }, c = this.over, m = this.mouse;
		on(window, 'resize', () => this.size()); this.size(); on(c, 'contextmenu', (e) => e.preventDefault());
		on(document, 'mousemove', (e) => { m.x = e.clientX; m.y = e.clientY; m.in = true; m.free = e.target === c; if (this.pan) { const L = this.view.look, k = L.d / 620; L.x -= e.movementX * k; L.z -= e.movementY * k * 1.25; } });
		on(document, 'mouseleave', () => { m.in = false; }); on(window, 'blur', () => { this.keys.clear(); this.drag = this.rdrag = this.pan = this.place = null; });
		on(c, 'mousedown', (e) => {
			m.x = e.clientX; m.y = e.clientY; m.in = true; if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur(); if (this.panelOn) return this.closePanel();
			if (e.button === 1) { e.preventDefault(); this.pan = true; } else if (e.button === 0) { if (this.mode === 'setup') { const at = this.at(e.clientX, e.clientY); if (at) this.place = { at, x: e.clientX, y: e.clientY }; } else if (this.mode) this.modeClick(e); else this.drag = { x: e.clientX, y: e.clientY }; } else if (e.button === 2) { if (this.mode && this.mode !== 'amove') { this.place = null; return this.setMode(null); } const at = this.at(e.clientX, e.clientY); if (at) this.rdrag = { x: e.clientX, y: e.clientY, at }; }
		});
		on(window, 'mouseup', (e) => {
			m.x = e.clientX; m.y = e.clientY; if (e.button === 1) this.pan = null;
			if (e.button === 0 && this.place) this.put();
			if (e.button === 0 && this.drag) { const d = this.drag; this.drag = null; if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) this.boxSelect(d.x, d.y, e.clientX, e.clientY, e.shiftKey); else this.click(e); }
			if (e.button === 2 && this.rdrag) { const r = this.rdrag, f = this.dragF(); this.rdrag = null; this.command(r, f); }
		});
		on(c, 'wheel', (e) => { e.preventDefault(); this.zoomTo = Math.max(12, Math.min(54, (this.zoomTo || this.view.look.d) + Math.sign(e.deltaY) * (2 + this.view.look.d * 0.08))); }, { passive: false });
		on(window, 'keydown', (e) => this.key(e)); on(window, 'keyup', (e) => this.keys.delete(e.code));
		const M = this.mini, at = (e) => { const r = M.getBoundingClientRect(); return [Math.round(((e.clientX - r.left) / r.width) * this.s.w * C), Math.round(((e.clientY - r.top) / r.height) * this.s.h * C)]; };
		on(M, 'contextmenu', (e) => e.preventDefault()); on(M, 'mousedown', (e) => { if (e.altKey) return this.order({ k: 'ping', x: at(e)[0], y: at(e)[1] }); if (e.button === 2) this.command({ x: -99, y: -99, at: at(e) }, null); else { this.jump(...at(e)); this.mdrag = true; } }); on(window, 'mousemove', (e) => { if (this.mdrag) { if (e.buttons & 1) this.jump(...at(e)); else this.mdrag = false; } });
	}
	size() { const c = this.over; this.ok = Math.min(2, devicePixelRatio || 1); c.width = innerWidth * this.ok; c.height = innerHeight * this.ok; this.view.resize(); }
	squadAt(px, py) { let best = null, bd = 1e9; for (const q of this.s.squads) { const b = this.view.project(q.x * K, 1.75, q.y * K); if (Math.abs(b[0] - px) < 32 && Math.abs(b[1] - 8 - py) < 11) return q; for (const m of q.m) { const [x, y, w] = this.view.project(m.x * K, 0.5, m.y * K), d = Math.hypot(x - px, y - py), r = Math.max(13, (0.62 * this.view.h) / (w * 0.65)); if (d < r && d < bd) { bd = d; best = q; } } } return best; }
	select(l, add, quiet) { if (!add) this.sel.clear(); for (const q of l) this.sel.add(q.id); if (l.length && !quiet) this.reply('select', l[0]); this.refresh(); }
	click(e) { const q = this.squadAt(e.clientX, e.clientY), now = performance.now(), dbl = this.lc && now - this.lc < 320; this.lc = now; if (!q || q.o !== this.me) { if (!e.shiftKey) this.select([]); return; } if (dbl) return this.select(this.s.squads.filter((o) => o.o === this.me && o.k === q.k)); if (e.shiftKey && this.sel.has(q.id)) { this.sel.delete(q.id); return; } this.select([q], e.shiftKey); }
	boxSelect(x1, y1, x2, y2, add) { const a = Math.min(x1, x2), b = Math.max(x1, x2), c = Math.min(y1, y2), d = Math.max(y1, y2); this.select(this.s.squads.filter((q) => q.o === this.me && q.m.some((m) => { const [x, y] = this.view.project(m.x * K, 0.4, m.y * K); return x >= a && x <= b && y >= c && y <= d; })), add); }
	pickSlot(i, add) { const q = this.mySquads()[i]; if (!q) return this.audio.ui('no'); const now = performance.now(); if (this.ls === i && now - this.lst < 380) this.jump(q.x, q.y); this.ls = i; this.lst = now; this.select([q], add); }
	reply(kind, q) { this.audio.voice(kind, q.k); const now = performance.now(); if (now - (this.spoke || 0) < 900) return; this.spoke = now; const L = kind === 'flee' ? SAY.flee : SAY[kind][q.k] || SAY.move[q.k]; this.bubbles = this.bubbles.filter((b) => b.id !== q.id); this.bubbles.push({ id: q.id, m: L[Math.floor(Math.random() * L.length)], t: 0 }); }
	mark(x, y, k) { this.marks.push({ x, y, k, t: 0 }); }
	command(r, f) {
		const us = this.mine(); if (!us.length) return; const [x, y] = r.at, u = us.map((q) => q.id), t = this.squadAt(r.x, r.y), kind = this.mode === 'amove' ? 'amove' : 'move';
		if (t && t.t !== this.team && !this.mode) { this.order({ k: 'attack', u, id: t.id }); this.mark(t.x, t.y, 'attack'); this.audio.ui('attack'); this.reply('attack', us[0]); return; }
		const own = f !== null && us.length === 1 && (us[0].gun || (us[0].set && us[0].set.k === 'ambush')) && hyp(us[0].x - x, us[0].y - y) < 2200;
		if (own) this.order({ k: 'face', u, f }); else this.order({ k: kind, u, x, y, f: f ?? facing(this.s, this.team, x, y) });
		this.mark(x, y, kind === 'amove' ? 'attack' : 'move'); this.audio.ui(kind === 'amove' ? 'attack' : 'move'); this.reply(kind === 'amove' ? 'attack' : 'move', us[0]); this.setMode(null); if (this.hints) this.hints.did(own ? 'face' : 'move');
	}
	special() { return this.mine((q) => SQUADS[q.k].toss).sort((a, b) => a.cd - b.cd)[0]; }
	setMode(m) { this.mode = m; set(this.tip, m === 'amove' ? 'Click where to advance. They stop and fight what they meet.' : m === 'special' ? 'Click where to throw the coffee.' : m === 'setup' ? { labelers: 'Press where the gun goes and drag to aim. A short drag makes a wide arc, a long drag a narrow one.', mortar: 'Press where the mortar goes and drag to face.', closers: 'Press where they hide and drag to aim. They hold fire until somebody is close.', baristas: 'Press where the urn goes. It heals friends close by.', handymen: 'Press where the boxes go and drag towards the enemy.' }[this.setter().k] : m === 'flag' ? 'Click where new squads should gather.' : ''); cls(this.tip, 'on', !!m); this.over.style.cursor = m ? 'crosshair' : ''; }
	modeClick(e) {
		const at = this.at(e.clientX, e.clientY), m = this.mode; if (!at) return; const [x, y] = at;
		if (m === 'amove') return this.command({ x: -99, y: -99, at }, null);
		if (m === 'flag') { this.order({ k: 'rally', x, y }); this.audio.ui('move'); } else if (m === 'special') { const q = this.special(); if (q) { this.order({ k: 'toss', u: [q.id], x, y, f: atan2(y - q.y, x - q.x) }); this.audio.ui('attack'); this.reply('attack', q); } }
		this.mark(x, y, m === 'flag' ? 'move' : 'attack'); this.setMode(null);
	}
	key(e) {
		if (document.activeElement === this.chatIn || (e.target && e.target.tagName === 'INPUT')) return; const k = e.code; this.keys.add(k); if (e.repeat || e.ctrlKey || e.metaKey) return;
		if (/^Digit[1-9]$/.test(k)) return this.pickSlot(+k[5] - 1, e.shiftKey); if (['Space', 'Tab', 'ArrowUp', 'ArrowDown'].includes(k)) e.preventDefault();
		const us = this.mine(), u = us.map((q) => q.id);
		switch (k) {
			case 'KeyR': { const l = us.filter((q) => !atHome(this.s, q)); if (!l.length) return this.audio.ui('no'); this.order({ k: 'flee', u: l.map((q) => q.id) }); this.audio.ui('flee'); this.reply('flee', l[0]); for (const q of l) this.mark(q.x, q.y, 'alert'); if (this.hints) this.hints.did('flee'); break; }
			case 'KeyA': if (u.length) this.setMode('amove'); break; case 'KeyS': if (u.length) { this.order({ k: 'stop', u }); this.audio.ui('click'); } break;
			case 'KeyE': if (this.setter()) { this.place = null; this.setMode('setup'); } else this.audio.ui('no'); break;
			case 'KeyG': { const q = this.special(); if (!q) { if (this.setter()) this.setMode('setup'); else this.audio.ui('no'); } else if (q.set) { this.audio.ui('no'); this.say('Not while they run the urn. Move them first.'); } else this.setMode('special'); break; }
			case 'KeyF': if (this.P) this.setMode('flag'); break; case 'KeyQ': this.select(this.s.squads.filter((q) => q.o === this.me)); break;
			case 'Space': { const a = this.alerts.pop(); if (a) this.jump(...a); else if (us[0]) this.jump(us[0].x, us[0].y); break; }
			case 'KeyM': this.prefs.mute = !this.prefs.mute; this.audio.volumes(); this.app.store.save(); this.say(this.prefs.mute ? 'Sound off.' : 'Sound on.'); break;
			case 'KeyP': if (this.room && this.room.isHost) this.room.pause(!this.ss.paused); break;
			case 'KeyV': { const at = this.at(this.mouse.x, this.mouse.y); if (at) this.order({ k: 'ping', x: at[0], y: at[1] }); break; }
			case 'Enter': cls(this.chatIn, 'on', true); this.chatIn.focus(); break;
			case 'Escape': if (this.panelOn) this.closePanel(); else if (this.mode) { this.place = null; this.setMode(null); } else if (this.sel.size) this.select([]); else this.menu(); break;
		}
	}
	menu() { this.openPanel(el('h2', {}, 'Menu'), this.app.settingsBox(), this.app.keysBox(), el('div.row', {}, this.app.btn('Back to the match', () => this.closePanel(), '.go'), this.app.btn('Leave the match', () => this.app.leave()))); }
	openPanel(...k) { this.panelOn = true; this.panel.replaceChildren(...k); cls(this.panel, 'on', true); }
	closePanel() { this.panelOn = false; cls(this.panel, 'on', false); }
	finish() {
		if (this.done) return; this.done = true; const s = this.s, w = s.winner, H = !this.room || this.room.isHost;
		if (this.hints) this.hints.end();
		this.openPanel(el('h2', {}, this.me < 0 ? `${TEAMS[w].name} wins` : w === this.team ? 'We keep the office' : 'Relocated to the basement'), el('p', {}, `${clock(s.tick / 10)}. Final score ${s.teams.map((t) => Math.ceil(t.score / 10)).join(' to ')}.`),
			el('table', {}, el('tr', {}, ['', 'Department', 'Sent home', 'Squads lost', 'Retreats', 'Captures'].map((t) => el('th', {}, t))), s.players.map((p) => el('tr.t' + p.t, {}, [p.name, DEPTS[p.dep].name, p.st.ko, p.st.lost, p.st.runs, p.st.caps].map((v) => el('td', {}, String(v)))))),
			el('div.row', {}, H ? this.app.btn('Rematch', () => this.room.rematch(), '.go') : el('span', {}, 'The host can start a rematch.'), this.app.btn('Look around', () => this.closePanel()), this.app.btn('Main menu', () => this.app.leave())));
	}
	close() { this.dead = true; cancelAnimationFrame(this.raf); for (const f of this.off) f(); this.root.remove(); this.view.close(); this.audio.playing = false; clearTimeout(this.bigT); }
}
function round(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }
function shield(g, x, y, c) { g.beginPath(); g.moveTo(x, y - 7); g.lineTo(x + 6, y - 5); g.lineTo(x + 6, y + 1); g.quadraticCurveTo(x + 5, y + 6, x, y + 8); g.quadraticCurveTo(x - 5, y + 6, x - 6, y + 1); g.lineTo(x - 6, y - 5); g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#10141f'; g.stroke(); }
