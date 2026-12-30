// The page: menus, the day's buttons, and one frame loop that draws everything.
import { Room } from './net/room.js';
import { cleanCode } from './net/net.js';
import { World } from './view/world.js';
import { Audio } from './audio/audio.js';
import { el, esc, Labels } from './ui/dom.js';
import { story } from './sim/story.js';
import { winners, extra } from './sim/night.js';
import { levels } from './sim/crowd.js';
import { VALUES, S, T as T_ } from './data/values.js';
import { DAYS, COINS, BONUS_KEPT, UP, NOSE, TABLE } from './data/numbers.js';
import { STYLES } from './data/bots.js';
import { OPEN, PURSE } from './data/show.js';
import { TITLE, HINTS, LIVE, BET, SAVED, PURSE_WORDS, KEEP, VOWS, ALONE, SPARE, CLOCK, UPS, UP_WORDS, SEND, why } from './data/texts.js';

const q = new URLSearchParams(location.search), ui = document.getElementById('ui');
const store = {
	get(k, d) { try { return JSON.parse(localStorage.getItem('smallpromises.' + k)) ?? d; } catch { return d; } },
	set(k, v) { try { localStorage.setItem('smallpromises.' + k, JSON.stringify(v)); } catch {} },
};
const key = store.get('key') || Math.random().toString(36).slice(2) + Date.now().toString(36); store.set('key', key);
const vol = store.get('vol', { level: 70, music: 60, mute: false }), sound = new Audio(vol), low = q.has('low') ? +q.get('low') || 1 : 0;
const world = new World(document.getElementById('view'), { low }, sound), labels = new Labels(document.getElementById('labels'));
const app = (window.app = { world, sound, room: null, frames: 0 }), dev = ['peer', 'low', 'fast', 'day'].filter((k) => q.has(k)).map((k) => `&${k}=${q.get(k)}`).join('');
let room = null, hud = {}, hint = 0, toastT = 0, morning = false, orders = [NOSE, NOSE];
const icon = (v) => `<i title="${VALUES[v].name}">${VALUES[v].icon}</i>`, name = (i) => esc(room.seats[i]?.name || '?');
const tag = (i) => `<b class="p${i}">${name(i)}</b>`;
addEventListener('pointerdown', () => sound.wake()); addEventListener('keydown', () => sound.wake());

// ------------------------------------------------ small pieces
function show(...parts) { ui.replaceChildren(...parts.filter(Boolean), corner()); }
function corner() {
	const c = el('div', 'corner'), s = el('input'), save = () => { sound.volume(); store.set('vol', vol); };
	s.type = 'range'; s.min = 0; s.max = 100; s.value = vol.level; s.title = 'Volume'; s.setAttribute('aria-label', 'Volume');
	const m = el('button', '', vol.mute ? '🔇' : '🔊', () => { vol.mute = !vol.mute; m.textContent = vol.mute ? '🔇' : '🔊'; save(); });
	const t = el('button', '', vol.music ? '🎵' : '<s>🎵</s>', () => { vol.music = vol.music ? 0 : 60; t.innerHTML = vol.music ? '🎵' : '<s>🎵</s>'; save(); });
	s.oninput = () => { vol.level = +s.value; vol.mute = false; m.textContent = '🔊'; save(); };
	m.title = 'Sound on or off'; t.title = 'Music on or off'; c.append(s, t, m); return c;
}
function say(text) { document.querySelector('.toast')?.remove(); const t = el('div', 'toast', esc(text)); ui.append(t); clearTimeout(toastT); toastT = setTimeout(() => t.remove(), 4200); }

// ------------------------------------------------ menu and lobby
const handlers = {
	change: () => { if (room.phase === 'lobby') lobby(); }, lobby: () => lobby(), day: () => day(), pub: () => pub(), night: (n) => night(n), end: () => ending(), say,
	busy: (i) => { world.busy[i] = world.t; }, coins: () => (world.toss ? world.toss.split : [0, 0, 0, 0]), aims: () => orders, closed: (text) => { room.close(); room = app.room = null; menu(text); },
};
const make = () => { if (room) room.close(); room = app.room = new Room(handlers, { fast: +q.get('fast') || 1, day: +q.get('day') || undefined, dev }); return room; };
const table = () => { const me = Math.max(0, room.me); if (world.n === room.seats.length && world.me === me) return false; world.table(room.seats.length, me); return true; };
// Behind the menus: four villages that each went all the way
const DEMO = { old: [[24, 2, 4, 3], [2, 26, 4, 3], [3, 2, 28, 2], [2, 4, 3, 25]], pop: [14, 13, 12, 13], friend: [[0, 0, 1, 0], [0, 0, 0, 0], [1, 0, 0, 0], [0, 0, 0, 0]], grudge: [[0, 1, 0, 0], [0, 0, 0, 1], [0, 0, 0, 0], [0, 0, 0, 0]] };
function backdrop() { if (world.mode === 'menu' && world.v.length) return; world.table(4, 0); world.state(DEMO); world.show.end(); world.stage.nightTo = 0; world.mode = 'menu'; }
function menu(err = '') {
	const code = cleanCode(q.get('room')), p = el('div', 'page menu'), box = el('div'), pan = el('div', 'panel'), inp = el('input'), er = el('div', 'err', esc(err));
	inp.placeholder = 'Your name'; inp.maxLength = 14; inp.value = store.get('name', ''); inp.setAttribute('aria-label', 'Your name');
	const nm = () => { const n = inp.value.trim() || 'Someone'; store.set('name', n); return n; };
	const busy = async (b, f) => { b.disabled = true; er.textContent = ''; try { await f(); } catch (e) { er.textContent = e.message; b.disabled = false; } };
	const join = (c, b) => busy(b, async () => { er.textContent = 'Knocking…'; await make().join(c, nm(), key); });
	pan.append(el('label', '', 'Your name'), inp);
	if (code.length === 4) {
		const b = el('button', 'go', `Join your friends (${code})`, () => join(code, b));
		pan.append(b, el('button', '', 'Start my own table instead', () => { history.replaceState(null, '', location.pathname + (dev ? '?' + dev.slice(1) : '')); q.delete('room'); menu(); }));
		inp.onkeydown = (e) => { if (e.key === 'Enter') b.click(); };
	} else {
		const host = el('button', 'go', 'Play with friends', () => busy(host, async () => { er.textContent = 'Setting the table…'; const r = make(); r.quiet = true; r.setup(nm(), 4); await r.open(); lobby(); }));
		const solo = el('button', '', 'Play against computers', () => { make().setup(nm(), 4); lobby(); });
		const two = el('div', 'two'), ci = el('input'), jb = el('button', '', 'Join', () => { const c = cleanCode(ci.value); if (c.length === 4) join(c, jb); else er.textContent = 'A room code has 4 letters.'; });
		ci.placeholder = 'Room code'; ci.maxLength = 4; ci.setAttribute('aria-label', 'Room code'); two.append(ci, jb); pan.append(host, solo, two);
	}
	pan.append(er); box.append(el('h1', '', TITLE), el('div', 'lead', 'Raise a tiny people. Promise things. Mean some of them.'), pan); p.append(box); backdrop(); show(p);
}
function lobby() {
	if (!room || room.phase !== 'lobby' || room.me < 0) return;
	const p = el('div', 'page menu'), box = el('div'), pan = el('div', 'panel');
	room.seats.forEach((s, i) => {
		const cpu = s.type === 'cpu', r = el('div', `seat p${i}`, `<span>${esc(s.name)}${i === room.me ? ' (you)' : ''}<small>${cpu ? 'computer: ' + STYLES[s.style].name : 'ready to promise things'}</small></span>`);
		if (cpu && room.isHost) r.append(el('button', '', 'Swap', () => room.style(i))); pan.append(r);
	});
	if (room.isHost) { const z = el('div', 'sizes', 'Peoples: '); for (const n of [2, 3, 4]) z.append(el('button', room.seats.length === n ? 'on' : '', n, () => room.size(n))); pan.append(z); }
	if (room.online && room.isHost) {
		const l = el('div', 'link', `<code>${esc(room.link)}</code>`), b = el('button', '', 'Copy link', async () => { try { await navigator.clipboard.writeText(room.link); b.textContent = 'Copied'; } catch { b.textContent = 'Select it'; } }); l.append(b);
		pan.append(l, el('small', '', `Room code ${room.code}. Friends take the computers’ places. Keep this tab open: the game runs in it.`));
	}
	if (room.isHost) pan.append(el('button', 'go', 'Begin day 1', () => { sound.play('click'); room.start(q.has('seed') ? +q.get('seed') : undefined); })); else pan.append(el('div', '', 'Waiting for the host to begin…'));
	pan.append(el('button', '', 'Leave', () => { room.close(); room = app.room = null; menu(); }));
	box.append(el('h1', '', TITLE), el('div', 'lead', 'Five days. The biggest people wins.'), pan); p.append(box); backdrop(); show(p);
}

// ------------------------------------------------ the day
function day() {
	const g = room.g, fresh = table(), last = g.log.at(-1);
	if (fresh || !morning) world.state(g, last && last.after.map((x, i) => x - last.before[i]));
	orders = [NOSE, NOSE]; morning = false; sound.night = false; world.day(g.coins[room.me]); hint = 0; tick = -1;
	hud = { top: el('div', 'top'), clock: el('div', 'clock'), hint: el('div', 'hint'), banner: el('div', 'panel banner'), lock: el('div', 'lock'), news: el('div', 'news'), vows: el('div', 'vows'), send: el('div', 'panel send'), left: el('div', 'left') };
	hud.top.append(hud.clock); hud.send.hidden = true;
	if (g.day === 1) { hud.tip = hud.hint; hud.hint.title = 'Next hint'; hud.hint.onclick = () => { hint = (hint + 1) % HINTS.length; hints(true); }; hints(true); }
	const up = rises(g).filter((x) => x.i === room.me); if (up.length) { hud.tip = hud.hint; hud.hint.innerHTML = up.map((x) => UP_WORDS.got(x.v, x.n, UP.coins)).join('<br>'); hud.hint.onclick = () => hud.hint.remove(); }
	if (last) { const pan = el('div', 'panel'); pan.hidden = true; pan.innerHTML = rises(g).map((x) => `<div class="m">${tag(x.i)} ${icon(x.v)} ${'★'.repeat(x.n)} ${UPS[x.v].name}: ${UPS[x.v].what(x.n)}</div>`).join('') + report(last); hud.news.append(el('button', '', '📜 What happened last night', () => { pan.hidden = !pan.hidden; }), pan); }
	world.toss.change = (thrown) => { if (thrown) room.busy(); pub(); if (g.day === 1) hints(); };
	hud.left.append(...[hud.tip, hud.send, hud.banner].filter(Boolean)); show(hud.top, hud.left, hud.lock, hud.news, hud.vows); pub(); if (room.locked[room.me]) world.toss.stop();
}
// Upgrades that are new today
const rises = (g) => { const l = g.log.at(-1), out = []; if (l) g.old.forEach((o, i) => { const now = levels(o), was = levels(o.map((c, v) => c - l.splits[i][v])); now.forEach((n, v) => { if (n > was[v]) out.push({ i, v, n }); }); }); return out; };
const where = (a) => (a === TABLE ? '🍲' : tag(a));
// Where to send raiders and sneaks. Only shown with coins on them, and only to me.
function sending(locked) {
	const s = world.toss.split, n = room.g.n, rows = [[S, 0, [NOSE, TABLE]], [T_, 1, [NOSE]]].filter(([v]) => s[v] && !(v === T_ && n === 2)), k = `${rows.map((r) => r[0])}|${orders}|${locked}`; if (hud.k3 === k) return; hud.k3 = k;
	hud.send.hidden = !rows.length || locked; hud.send.replaceChildren(el('h3', '', SEND.title));
	for (const [v, q, list] of rows) {
		const r = el('div', 'row', icon(v)); hud.send.append(r); for (const a of [...list, ...room.seats.map((_, i) => i).filter((i) => i !== room.me)]) { const b = el('button', `${orders[q] === a ? 'on' : ''} ${a >= 0 && a < TABLE ? 'p' + a : ''}`, a === NOSE ? SEND.nose : a === TABLE ? SEND.table : name(a) + (room.g.friend[room.me][a] ? ' 💛' : ''), () => { orders[q] = a; sound.play('tap'); room.busy(); pub(); }); b.title = b.ariaLabel = a === NOSE ? SEND.noseTip : a === TABLE ? SEND.tableTip : name(a); r.append(b); }
	}
	for (const [v, q] of [[S, 0], [T_, 1]]) world.aim(v, s[v] && !(v === T_ && n === 2) ? orders[q] : NOSE);
}
function hints(force) {
	if (!force) { const n = world.toss.left === 0 ? (room.banners[room.me] >= 0 ? 5 : 4) : world.toss.left <= 1 ? 3 : world.toss.left <= 3 ? 2 : world.toss.left <= 6 ? 1 : 0; if (n <= hint) return; hint = n; }
	hud.hint.innerHTML = `${HINTS[hint]} <small style="opacity:.6">${hint + 1}/${HINTS.length}</small>`;
}
// Why a people changed: the biggest reasons first.
const reasons = (l, i, most = 9) => l.deeds.filter((d) => d.to === i || d.from === i).sort((p, q) => q.n - p.n).slice(0, most).map((d) => why(d, i, tag)), signed = (d) => (d < 0 ? '−' : '+') + Math.abs(d);
const sent = (l, i) => { const s = [[S, 0], [T_, 1]].filter(([, q]) => l.aims[i][q] >= 0).map(([v, q]) => SEND.to(icon(v), where(l.aims[i][q]))); return s.length ? `<br><small>${s.join(' · ')}</small>` : ''; };
function report(l) {
	const order = l.after.map((x, i) => [x - l.before[i], i]).sort((p, q) => q[0] - p[0] || p[1] - q[1]), pals = l.friends[Math.max(0, room.me)].map((f, i) => (f ? tag(i) : '')).filter(Boolean).join(' and ');
	return order.map(([d, i]) => `<div class="m">${tag(i)} ${l.before[i]} → ${l.after[i]} <b class="${d < 0 ? 'down' : 'up'}">${signed(d)}</b><br>${[...reasons(l, i), l.saved[i] ? SAVED(l.saved[i]) : ''].filter(Boolean).join('<br>') || 'A quiet night.'}${sent(l, i)}</div>`).join('') + l.bets.map((b) => `<div class="m">${BET(tag(b.a), tag(b.b), b.n)}</div>`).join('') + (pals ? `<div class="m">💛 You and ${pals} are friends today: your gates are open to each other tonight, and you each got an extra coin.</div>` : '');
}
// Everybody's banner in one list. At night it also says who meant it (kept: one for each people, once the coins are open).
function vows(banners, none, kept) {
	const h = `<h3>${VOWS.title}</h3>` + banners.map((b, i) => `<div class="p${i} ${kept && b >= 0 ? (kept[i] ? 'good' : 'bad') : ''}">${tag(i)}<span>${b >= 0 ? `${icon(b)} ${VALUES[b].name}` : `<small>${none(i)}</small>`}${kept && b >= 0 ? ` <em>${kept[i] ? VOWS.kept : VOWS.broken}</em>` : ''}</span></div>`).join('');
	if (hud.v1 !== h) { hud.v1 = h; hud.vows.innerHTML = h; }
}
function pub() {
	if (!room.g || !hud.lock || (room.phase !== 'day' && room.phase !== 'open')) return;
	const me = room.me, locked = room.locked[me], mine = room.banners[me], left = world.toss.left, keep = el('small', '', KEEP(room.g.day < DAYS ? BONUS_KEPT[room.g.n] : 0));
	room.banners.forEach((b, i) => { if (world.v[i].pole.v !== b) { world.banner(i, b); if (b >= 0) sound.play('banner'); } });
	vows(room.banners, (i) => (room.locked[i] ? VOWS.none : VOWS.wait));
	sending(locked); const k1 = `${mine}|${locked}`;
	if (hud.k1 !== k1) {
		hud.k1 = k1; hud.banner.replaceChildren();
		if (mine >= 0) hud.banner.append(el('div', 'up', `You promised ${icon(mine)} ${VALUES[mine].name}`), keep); else if (locked) hud.banner.append(el('div', 'up', 'No banner today'));
		else {
			const r = el('div', 'row'); hud.banner.append(el('h3', '', 'Raise a banner (lying is allowed)'), r, keep);
			VALUES.forEach((v, i) => { const b = el('button', '', v.icon, () => { room.raise(i); if (room.g.day === 1) hints(); }); b.style.setProperty('--v', v.color); b.title = b.ariaLabel = 'Promise ' + v.name; r.append(b); });
		}
	}
	const wait = room.locked.filter((x) => !x).length, text = locked ? (wait ? `Locked in. Waiting for ${wait}…` : 'Night is falling…') : left ? `${left} coin${left > 1 ? 's' : ''} left to throw` : 'Lock in';
	if (hud.k2 !== text) { hud.k2 = text; const b = el('button', left || locked ? '' : 'go ready', text, () => { sound.play('lock'); world.toss.stop(); room.lock(world.toss.split, orders); }); b.disabled = !!left || locked; hud.lock.replaceChildren(b); }
	if (locked && world.toss.on) world.toss.stop();
}

// ------------------------------------------------ the night
function night(n) {
	if (table() || world.g !== n.was) world.state(n.was);
	world.night(n, room.seats); sound.night = true; morning = false;
	hud = { top: el('div', 'top'), moon: el('div', 'moon', '<div><b>🌙</b><i>🔔</i><i>🚪</i></div><span></span>'), title: el('div', 'title'), live: el('div', 'live'), vows: el('div', 'vows') }; hud.live.hidden = true; hud.top.append(hud.moon, hud.title, hud.live); hud.moon.querySelector('i').style.left = `${(n.show.bell / n.show.close) * 100}%`;
	const c = el('div', 'lock'), b = el('button', '', 'Skip ahead', () => { room.skip(); b.disabled = true; b.textContent = 'Waiting for the others'; }); b.style.fontSize = '.85rem'; c.append(b); show(hud.top, hud.vows, c);
}
Object.assign(labels, {
	name: (i) => name(i), icon,
	title(a) { if (hud.a !== a) hud.title.innerHTML = hud.a = a; },
	live(l) { hud.said = labels.n; if (hud.l === l) return; hud.l = l; const list = LIVE[l.k === 'robbed' && l.c === l.a ? 'back' : l.k]; hud.live.className = `live ${l.k}`; hud.live.innerHTML = list[Math.floor(l.t * 10) % list.length].replace(/\{([abnmg])\}/g, (_, k) => (k < 'c' ? tag(l[k]) : l[k])); hud.live.hidden = false; hud.title.hidden = true; }, // one or the other, never both
});

// ------------------------------------------------ the end
function ending() {
	const g = room.g, win = winners(g), st = story(g, room.seats.map((s) => esc(s.name)));
	table(); world.state(g); world.ending(win[0]); sound.night = false; sound.play('win');
	const p = el('div', 'page end'), box = el('div'), cards = el('div', 'cards'), b = el('div', 'btns');
	st.slice().sort((x, y) => y.pop - x.pop || x.i - y.i).forEach((s) => {
		const won = win.includes(s.i);
		cards.append(el('div', `panel card p${s.i} ${won ? 'won' : ''}`, `<div class="who"><span>${won ? '👑 ' : ''}${s.name}</span><span>${s.pop} people</span></div><h2>${s.title}</h2><p>${s.lines[0]}</p><p>${s.lines[1]}</p><div class="worst"><b>Biggest betrayal</b><br>${s.bet}</div><div class="aw">🏅 <b>${s.award.name}</b><br>${s.award.why}</div>`));
	});
	if (room.isHost) b.append(el('button', 'go', 'Play again', () => room.again())); else b.append(el('span', 'lead', 'The host can start another game.'));
	b.append(el('button', '', 'Leave', () => { room.close(); room = app.room = null; menu(); }));
	box.append(el('h1', '', win.length > 1 ? 'A tie!' : `${st[win[0]].title}<br><small style="font-size:.5em">are the biggest people</small>`), cards, b); p.append(box); show(p);
}

// ------------------------------------------------ hand and keys
const cv = document.getElementById('view'), T = (e) => e.timeStamp / 1000, playing = () => room && room.phase === 'day' && world.mode === 'day' && !room.locked[room.me];
cv.addEventListener('pointerdown', (e) => { if (!playing() || e.button) return; cv.setPointerCapture(e.pointerId); world.toss.down(e.clientX, e.clientY, T(e)); });
cv.addEventListener('pointermove', (e) => { if (!playing()) return; const l = e.getCoalescedEvents?.() || []; for (const x of l.length ? l : [e]) world.toss.move(x.clientX, x.clientY, T(x)); });
cv.addEventListener('pointerup', (e) => { if (!playing()) return; world.toss.move(e.clientX, e.clientY, T(e)); world.toss.up(T(e)); });
cv.addEventListener('pointercancel', () => { if (world.toss?.pressed) { world.toss.pressed = false; world.toss.release(true); } });
addEventListener('keydown', (e) => { if (!playing() || e.repeat || e.target.tagName === 'INPUT') return; const k = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code); if (k >= 0) { if (e.shiftKey) world.toss.untoss(k); else world.toss.toss(k); } });

// ------------------------------------------------ one clock: the time the browser gives for this picture
const pt = { x: 0, y: 0 }; let tick = -1;
function star(old, v, now) { // my upgrade on this spot: what it is, or how far away
	const n = levels([old])[0]; if (!old) return ''; return n ? `<em class="${now < UP.coins ? 'dim' : 'up'}">${'★'.repeat(n)} ${now < UP.coins ? UP_WORDS.need(UP.coins) : UPS[v].name}</em>` : `<em class="dim">${old}/${UP.per} ★</em>`;
}
function dayLabels(g, ms) {
	const left = Math.max(0, Math.ceil((room.until - ms) / 1000));
	if (left !== tick) { tick = left; hud.clock.textContent = `Day ${g.day} of ${DAYS} · ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; hud.clock.classList.toggle('hurry', left <= 15); if (left <= 10 && left && !room.locked[room.me]) sound.play('tick'); }
	world.v.forEach((v, i) => {
		const me = i === room.me, old = g.old[i]; world.label(i, pt, me ? 3.4 : 6.2); if (!pt.ok) return;
		const st = me ? '' : `<span>${room.locked[i] ? '🔒 locked in' : '✋ tossing coins'}</span>`, was = old.some(Boolean) ? `<span>${old.map((c, k) => (c ? `${icon(k)}${c}<s>${'★'.repeat(levels(old)[k])}</s>` : '')).filter(Boolean).join(' ')}</span>` : '';
		const rel = me ? '' : g.friend[room.me][i] ? '<span>💛 friend</span>' : g.grudge[room.me][i] ? '<span>🔥 you hold a grudge</span>' : g.grudge[i][room.me] ? '<span>😠 holds a grudge</span>' : '';
		labels.put('v' + i, `vil p${i} ${me ? 'me' : ''}`, Math.min(world.stage.w - 95, Math.max(95, pt.x)), me ? pt.y : Math.max(92, pt.y), `<div class="n">${name(i)}<u>${g.pop[i]}</u></div><div class="m">${st}${rel}</div><div class="m">${was}</div>`);
	});
	const s = world.toss.split; VALUES.forEach((v, k) => { world.spotLabel(k, pt); labels.put('s' + k, `spot ${world.toss.target === k ? 'on' : ''}`, pt.x, pt.y, `<div class="k"><i>${v.icon}</i><span>${v.name}</span><u>${s[k]}</u></div>${star(g.old[room.me][k], k, s[k])}${(k === S || k === T_) && s[k] % 2 && !world.toss.left ? `<em>${k === S ? SPARE : ALONE}</em>` : ''}`); });
	purse(g);
}
// Where today's coins come from: a sum over the pile that grows as the extra ones fall
function purse(g) {
	const T = world.toss, age = T.t - T.since, last = g.log.at(-1), e = last ? extra(last, room.me) : { kept: 0, friend: 0 }; if (room.locked[room.me] || (age > PURSE.stay && T.left < T.coins.length) || age < 0.6) return;
	let k = 0; const rows = [`<span><b>${COINS}</b> ${PURSE_WORDS.base}</span>`]; for (const w of ['kept', 'friend']) if (e[w]) { if (age > PURSE.wait + k * PURSE.gap + 0.5) rows.push(`<span class="plus"><b>+${e[w]}</b> ${PURSE_WORDS[w]}</span>`); k += e[w]; }
	world.pileLabel(pt); labels.put('purse', 'purse', pt.x, pt.y, rows.join(''));
}
// How much of the night is left: the moon goes from dusk to the bell to the gates
function moon(at) {
	const s = room.last.show, m = hud.moon; if (!m) return; m.hidden = at > s.home;
	const w = `${(Math.min(1, at / s.close) * 100).toFixed(1)}%`, text = at < s.bell ? CLOCK.bell(Math.ceil(s.bell - at)) : at < s.close ? CLOCK.close(Math.ceil(s.close - at)) : CLOCK.shut;
	if (hud.m1 !== w) { hud.m1 = w; m.firstChild.style.setProperty('--at', w); } if (hud.m2 !== text) { hud.m2 = text; m.lastChild.textContent = text; m.classList.toggle('hurry', at >= s.bell && at < s.close); }
}
function nightLabels(at) {
	const W = world.show, N = room.last, res = N.res, c = W.counts(at), top = Math.max(...c), done = W.settled(at); moon(at); vows(res.banners, () => VOWS.none, at < OPEN.snap ? null : res.kept);
	world.v.forEach((v, i) => {
		world.label(i, pt, i === room.me ? 3.6 : 5.2); if (!pt.ok) return; const b = res.banners[i], [ago, way] = W.changed(i, at), lines = done ? reasons(res, i, 4) : [];
		const jobs = at > OPEN.snap && !done ? res.splits[i].map((n, k) => { const a = k === S ? res.aims[i][0] : k === T_ ? res.aims[i][1] : NOSE; return n ? icon(k) + n + (a >= 0 ? `→${where(a)}` : '') : ''; }).filter(Boolean).join(' ') : '', word = at > 7.5 || b < 0 ? '' : at < OPEN.snap ? `<div class="word">promised ${icon(b)}</div>` : `<div class="word ${res.kept[i] ? 'good' : 'bad'}">promised ${icon(b)}${res.kept[i] ? ', kept it' : ': BROKEN'}</div>`;
		const x = Math.min(world.stage.w - 100, Math.max(100, pt.x)), y = Math.min(world.stage.h - (done ? 75 : 40), Math.max(done ? 150 : 122, pt.y)), e = extra(res, i), more = done && N.next.day <= DAYS ? [e.kept && `<span>+${e.kept} 🪙 kept promise</span>`, e.friend && `<span>+${e.friend} 🪙 friend</span>`].filter(Boolean).join('') : '';
		labels.put('v' + i, `vil p${i}`, x, y, `<div class="n ${ago < 0.5 ? (way > 0 ? 'up' : 'down') : ''}">${c[i] === top && done ? '👑 ' : ''}${name(i)}<u>${c[i]}</u></div>${word}<div class="m">${jobs ? `<span>${jobs}</span>` : ''}${done ? `<span>${signed(c[i] - N.was.pop[i])} ${Math.abs(c[i] - N.was.pop[i]) === 1 ? "person" : "people"}</span>${more}` : ''}</div>${lines.length ? `<div class="why">${lines.map((l) => `<span>${l}</span>`).join('')}</div>` : ''}`);
	});
}
function frame(ms) {
	requestAnimationFrame(frame); if (app.paused) return;
	const now = ms / 1000, dark = world.mode === 'night' && room?.last, at = dark ? Math.max(0, ((ms - room.last.at) / 1000) * room.fast) : 0; labels.begin(); labels.locked = room?.locked;
	if (dark && !morning && at > room.last.show.home + 0.8) { morning = true; world.state(room.last.next, room.last.res.after.map((x, i) => x - room.last.res.before[i]), now); }
	try {
		world.frame(now, at, labels);
		if (room?.g && world.mode === 'day') dayLabels(room.g, ms); else if (dark) nightLabels(at);
	} catch (e) { if (!app.err) { app.err = e; console.error(e.stack || e); } }
	if (dark && hud.live && hud.said !== labels.n) { hud.live.hidden = true; hud.title.hidden = false; hud.l = null; }
	labels.end(); app.frames++;
}
menu(); requestAnimationFrame(frame);
