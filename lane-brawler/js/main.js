// Ties it together: 60 fixed ticks a second, input in, picture and sound out, and the few menus there are.
import { G, F, ST, PH, B, fb, MODE, DUMMY } from './sim/core.js';
import { newFight, step } from './sim/flow.js';
import { FIGHTERS, MOVES } from './sim/moves.js';
import { View } from './view/draw.js';
import { installFont } from './view/font.js';
import { Input } from './ui/input.js';
import { Audio } from './audio/audio.js';
import { Pacer, TICK } from './ui/pace.js';
import { SIGNS, signPic } from './view/signs.js';
import { Room } from './net/room.js';
import { ticker, cleanCode, fake } from './net/net.js';

const ui = document.querySelector('#ui'), view = new View(document.querySelector('#game')), input = new Input(), audio = new Audio();
const game = (window.game = { s: null, show: null, view, input, audio, o: null, paused: false, one: false, menu: 'title', from: null, ch: 0, hist: [], lastC: null, boxes: false, room: null, session: null, fake });
const linked = cleanCode(new URLSearchParams(location.search).get('room'));
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const NAME = { v: 'down+', F: 'circle forward+', B: 'circle back+', D: 'down down+' }, nice = (seq) => esc(seq.split(' ').map((t) => t.replace(/^([vFBD])([JKL])$/, (_, a, b) => NAME[a] + b)).join(', '));

function resize() { const k = Math.min(innerWidth / view.c.width, innerHeight / view.c.height), d = devicePixelRatio || 1, z = k * d >= 2 ? Math.floor(k * d) / d : k; view.c.style.width = view.c.width * z + 'px'; view.c.style.height = view.c.height * z + 'px'; }
addEventListener('resize', resize); view.onSize = resize; resize();

function begin(o) {
	view.mine = 0; view.both = o.mode === 'coop' && !o.cpu; game.o = o; game.s = newFight({ seed: (Date.now() & 0xffffff) | 1, ...o }); game.paused = false; game.hist = []; game.lastC = null; view.boxes = o.mode === 'train' && game.boxes; view.begin(game.s); open(null);
	if (o.mode === 'lane') view.fx.say('YOUR LANE', 'One at a time. Hold back to block.', '#ffe08a', 64); if (o.mode === 'versus') view.fx.say('ROUND 1', 'First to two', '#ffe08a', 64);
}
// ---- two lanes with a friend
const pid = (() => { const n = Math.random().toString(36).slice(2, 14); try { return (sessionStorage.lanePid ||= n); } catch { return n; } })();
let sayT = 0;
function say(t) { document.querySelector('#say').textContent = t; clearTimeout(sayT); if (t && game.session) sayT = setTimeout(() => say(''), 5000); }
function hangUp() { game.room?.close(); game.room = null; game.session = null; say(''); }
function makeRoom() {
	hangUp(); return (game.room = new Room({ say, change: () => { if (game.menu === 'lobby') open('lobby'); }, closed: (t) => { ACT.title(); say(t); }, started }, pid));
}
function started(s) {
	game.session = s; game.o = { mode: 'coop', online: true }; game.s = s.state; game.paused = false; view.mine = game.room.mine; view.both = false; view.boxes = false;
	s.read = () => (game.auto ? game.auto(s.state)[0] : game.menu ? 0 : input.read(false)[0]); s.onEvents = (l) => { view.events(l); for (const e of l) audio.event(e); }; view.begin(game.s); open(null);
}
function demo() { game.show = newFight({ mode: 'versus', ch: [0, 1], seed: 3 }); view.begin(game.show); }

// ---- menus
const btn = (d, t, on) => `<button data-do="${d}" class="${on ? 'on' : ''}">${t}</button>`;
const PAGES = {
	title: () => `<div class="menu"><h1>LANE BRAWLER</h1><h2>Fighter</h2><div class="row">${[0, 1].map((i) => btn('ch' + i, FIGHTERS[i].name, game.ch === i)).join('')}</div><p><b>${FIGHTERS[game.ch].rule}.</b> ${FIGHTERS[game.ch].how}</p>
		<h2>With a friend: win your fight, then drop into theirs</h2><div class="row">${btn('solo', 'Play with the computer')}${btn('host', 'Invite a friend')}${btn('couch', 'Two on this computer')}<span class="code"><input id="code" maxlength="4" size="5" placeholder="CODE" aria-label="Room code" value="${linked}">${btn('join', 'Join')}</span></div>
		<h2>One lane</h2><div class="row">${btn('lane', 'Fight the lane')}${btn('versus', 'Versus')}${btn('train', 'Training')}${btn('moves', 'Moves and signs')}</div>
		<table><tr><td>WASD or arrows</td><td>Move, jump, crouch. Hold away from the other one to block.</td></tr><tr><td>J K L</td><td>Weak, medium, heavy. Roll J K L, then down + L sends them up, then jump and J K L again.</td></tr><tr><td>I, O</td><td>Throw, super. O with a direction is the weak special.</td></tr><tr><td>Space, Shift</td><td>Jump, dash. Tapping a direction twice also dashes. When your lane is won, jump hops over to your friend.</td></tr><tr><td>Esc, 0, 9</td><td>Pause, sound on or off, frame counter.</td></tr></table>
		<p class="dim">Versus on one keyboard. Left: WASD, F G H, R throw, T super, Space jumps, left Shift dashes. Right: arrows, J K L, I throw, O super, M jumps, right Shift dashes. A gamepad takes player two.</p></div>`,
	moves: () => {
		const f = FIGHTERS[game.ch], g = { F: 'Circle forward', B: 'Circle back', ...(f.pot ? { D: 'Down down, in a combo', N: 'Down down, on its own' } : f.moves.N ? { N: 'Down down' } : { D: 'Down down' }) };
		return `<div class="menu"><h1>${f.name}</h1><p><b>${f.rule}.</b> ${f.how}</p><h2>Specials with weak, medium and heavy. Heavy costs one part of the bar.</h2><table>${Object.keys(g).filter((k) => f.moves[k]).map((k) => `<tr><td>${g[k]}</td><td>${f.moves[k].map((m) => esc(m.n)).join(', ')}</td></tr>`).join('')}<tr><td>Super</td><td>${esc(f.moves.SU.n)}</td></tr><tr><td>Launcher</td><td>Down + heavy, also straight after a heavy. Then jump when it hits.</td></tr><tr><td>Overhead</td><td>Forward + heavy.</td></tr></table>
			<h2>Combos</h2><table>${f.combos.map((c) => `<tr><td>${esc(c.n)}</td><td>${nice(c.seq)}</td></tr>`).join('')}</table><h2>Signs above an opponent. They blink when the attack is on its way.</h2><table>${SIGNS.map((q, i) => (q ? `<tr><td><img src="${signPic(i)}" alt=""> ${q.n}</td><td>${q.how}</td></tr>` : '')).join('')}</table><div class="row">${btn('back', 'Back')}</div></div>`;
	},
	lobby: () => {
		const r = game.room; if (!r) return ''; const who = (i) => `<b>${FIGHTERS[r.ch[i]].name}</b>`;
		return `<div class="menu"><h1>${r.isHost ? 'YOUR ROOM' : 'ROOM ' + esc(r.code)}</h1>${r.isHost ? (r.online ? `<p>Send this link, or say the code: <b class="big">${esc(r.code)}</b></p><div class="row"><input id="link" readonly size="44" aria-label="Link" value="${esc(r.link)}">${btn('copy', 'Copy link')}</div>` : '<p>Opening the room...</p>') : r.online ? '<p>You are in. The host starts the game.</p>' : '<p>Looking for the room...</p>'}
			<h2>Your fighter</h2><div class="row">${[0, 1].map((i) => btn('ch' + i, FIGHTERS[i].name, r.ch[r.mine] === i)).join('')}</div><p>Your own lane is always the front one. Host: ${who(0)}. Friend: ${who(1)}${r.isHost && !r.friend ? ', played by the computer until your friend is here. They can also come in later' : ''}.</p><div class="row">${r.isHost ? btn('start', r.friend ? 'Start' : 'Start without a friend') : ''}${btn('title', 'Leave')}</div></div>`;
	},
	pause: () => game.session ? `<div class="menu"><h1>THE FIGHT GOES ON</h1><p>There is no pause while the room is open.</p><div class="row">${btn('resume', 'Back to it')}${btn('calm', 'Less shaking and flashing', view.calm)}${btn('title', 'Leave')}</div></div>` : `<div class="menu"><h1>PAUSED</h1><div class="row">${btn('resume', 'Go on')}${btn('again', 'Start again')}${btn('calm', 'Less shaking and flashing', view.calm)}${btn('title', 'Menu')}</div></div>`,
	over: () => {
		const s = game.s, t = Math.round((s[G.tick] - 1000) / 60), l = [0, 1].map((i) => `<tr><td>${FIGHTERS[s[fb(i) + F.ch]].name}</td><td>Longest combo ${s[fb(i) + F.best]} hits, most damage in one ${s[fb(i) + F.bestd]}</td></tr>`).join('');
		return `<div class="menu"><h1>THE MARKET IS YOURS</h1><p>${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')} minutes. ${s[G.falls] ? 'Both down: ' + s[G.falls] + (s[G.falls] > 1 ? ' times' : ' time') : 'Never both down'}.</p><table>${l}</table><div class="row">${!game.room || game.room.isHost ? btn('again', 'Again') : '<span>The host can start another one.</span>'}${btn('title', 'Menu')}</div></div>`;
	},
	end: () => { if (game.o.mode === 'coop') return PAGES.over(); const s = game.s, lane = s[G.mode] === MODE.lane, a = fb(0), b = fb(1); return `<div class="menu"><h1>${lane ? s[G.beaten] + ' BEATEN' : FIGHTERS[s[fb(s[G.winner]) + F.ch]].name.toUpperCase() + ' WINS'}</h1><p>Longest combo: ${s[a + F.best]} hits${lane ? '' : `. ${FIGHTERS[s[b + F.ch]].name}: ${s[b + F.best]} hits`}. Most damage in one: ${s[a + F.bestd]}${lane ? '' : ` and ${s[b + F.bestd]}`}.</p><div class="row">${btn('again', 'Again')}${btn('title', 'Menu')}</div></div>`; },
};
function open(m) { game.menu = m; ui.innerHTML = m ? PAGES[m]() : ''; if (m) (ui.querySelector(linked && !game.room ? '[data-do=join]' : '[data-do=solo]') || ui.querySelector('[data-do=start]') || ui.querySelector('button'))?.focus({ preventScroll: true }); else if (game.o?.mode === 'train') trainer(); }
const ACT = {
	ch0() { pickCh(0); }, ch1() { pickCh(1); },
	solo() { begin({ mode: 'coop', ch: [game.ch, 1 - game.ch], cpu: true }); }, couch() { begin({ mode: 'coop', ch: [game.ch, 1 - game.ch] }); },
	host() { const r = makeRoom(); open('lobby'); r.host(game.ch); }, start() { game.room.start(); },
	join() { const c = cleanCode(document.querySelector('#code').value); if (c.length < 4) { say('A code has four letters.'); return; } const r = makeRoom(); open('lobby'); r.join(c, game.ch); },
	copy() { const l = document.querySelector('#link'), no = () => say('Press Ctrl+C to copy.'); l.select(); if (navigator.clipboard) navigator.clipboard.writeText(l.value).then(() => say('Copied.'), no); else no(); },
	lane() { begin({ mode: 'lane', ch: [game.ch, 2] }); }, versus() { begin({ mode: 'versus', ch: [0, 1] }); }, train() { begin({ mode: 'train', ch: [game.ch, 2], dummy: 'stand' }); },
	moves() { open('moves'); }, back() { open('title'); }, resume() { game.paused = false; open(null); }, again() { if (game.room) game.room.start(); else begin(game.o); }, title() { hangUp(); game.s = null; game.o = null; view.boxes = false; open('title'); demo(); }, calm() { view.calm = !view.calm; open('pause'); },
	dummy() { const l = Object.keys(DUMMY); game.s[G.dummy] = (game.s[G.dummy] + 1) % l.length; game.o.dummy = l[game.s[G.dummy]]; trainer(); },
	foe() { begin({ ...game.o, ch: [game.o.ch[0], (game.o.ch[1] + 1) % 3] }); }, me() { game.ch = 1 - game.o.ch[0]; begin({ ...game.o, ch: [game.ch, game.o.ch[1]] }); },
	boxes() { game.boxes = view.boxes = !view.boxes; trainer(); }, freeze() { game.paused = !game.paused; trainer(); }, step() { game.paused = true; game.one = true; trainer(); }, reset() { begin(game.o); },
};
const pickCh = (i) => { game.ch = i; if (game.room) game.room.choose(i); else open('title'); };
ui.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; audio.start(); ACT[b.dataset.do](); if (!game.menu) document.activeElement?.blur(); });

// ---- training
const ARROW = ['', '←', '→', '', '↑', '↑←', '↑→', '', '↓', '↓←', '↓→'], LET = [[B.W, 'J'], [B.M, 'K'], [B.H, 'L'], [B.T, 'I'], [B.S, 'O'], [B.J, 'jump'], [B.A, 'dash']];
const LEVEL = { H: 'High: any block stops it', L: 'Low: crouch to block', O: 'Overhead: stand to block' }, DO = { stand: 'stand', crouch: 'crouch', jump: 'jump', block: 'block', fight: 'fight back' };
function trainer() {
	const o = game.o; ui.innerHTML = `<div class="inputs"></div><div class="train"><div class="row">${btn('me', 'You: ' + FIGHTERS[o.ch[0]].name)}${btn('foe', 'Them: ' + FIGHTERS[o.ch[1]].name)}${btn('dummy', '1 They ' + DO[o.dummy])}${btn('boxes', '2 Boxes', view.boxes)}${btn('freeze', '3 Freeze', game.paused)}${btn('step', '4 One tick')}${btn('reset', '5 Reset')}</div><div class="data"></div></div>`; info();
}
function remember(v) { const h = game.hist; if (h[0]?.v === v) h[0].n = Math.min(99, h[0].n + 1); else { h.unshift({ v, n: 1 }); if (h.length > 14) h.pop(); } }
function info() {
	const s = game.s, a = ui.querySelector('.inputs'), d = ui.querySelector('.data'); if (!s || !a) return; const e = fb(0), x = fb(1), m = MOVES[s[e + F.mv]], f = s[e + F.st] === ST.attack ? s[e + F.f] : 0;
	a.textContent = game.hist.map((q) => String(q.n).padStart(2) + ' ' + (ARROW[q.v & 15] || '') + ' ' + LET.filter(([b]) => q.v & b).map((l) => l[1]).join('+')).join('\n'); if (s[x + F.cc]) game.lastC = [s[x + F.cc], s[x + F.cd]];
	d.innerHTML = (m ? `<b>${esc(m.n)}</b><br>Ticks: ${m.su} before, ${m.ac} hitting, ${m.rc} after<br>${m.box && !m.grab && m.rank < 6 ? LEVEL[m.lv] + '<br>' : ''}` : '') + `Tick ${f} of the move. Gap ${Math.abs(s[x + F.x] - s[e + F.x]) >> 8}<br>Combo: ${game.lastC ? game.lastC[0] + ' hits, ' + game.lastC[1] + ' damage' : 'none yet'}<br>Stun left ${Math.max(0, s[x + F.stun])}, worn ${s[x + F.wear]} of 60`;
}

// ---- keys and pad buttons that are not fighting
const focusBy = (d) => { const l = [...ui.querySelectorAll('button')], i = l.indexOf(document.activeElement); l[(i + d + l.length) % l.length]?.focus(); };
input.onKey = (e) => {
	audio.start(); const c = e.code, once = !e.repeat; if (c === 'Digit0') { if (once) audio.toggle(); return true; }
	if (c === 'Digit9') { if (once) { meter.hidden = !meter.hidden; } return true; }
	if (c === 'Escape') { if (!once) return true; if (game.menu === 'moves') ACT.back(); else if (game.menu === 'pause') ACT.resume(); else if (!game.menu && game.s) { game.paused = !game.session; open('pause'); } return true; }
	if (game.menu) { const d = { ArrowRight: 1, ArrowDown: 1, KeyD: 1, KeyS: 1, ArrowLeft: -1, ArrowUp: -1, KeyA: -1, KeyW: -1 }[c]; if (d) { focusBy(d); return true; } if (c === 'KeyJ') { if (once) document.activeElement?.click(); return true; } return false; }
	const d = game.o?.mode === 'train' && { Digit1: 'dummy', Digit2: 'boxes', Digit3: 'freeze', Digit4: 'step', Digit5: 'reset' }[c]; if (d) { if (once || d === 'step') ACT[d](); return true; } return false;
};
let padWas = 0, startWas = false;
function padMenu() {
	const p = input.pad(0), n = p & ~padWas, st = input.start(), press = st && !startWas; padWas = p; startWas = st;
	if (press && !game.menu && game.s) { game.paused = !game.session; open('pause'); return; } if (!game.menu || !n) return;
	if (n & (B.R | B.D)) focusBy(1); if (n & (B.L | B.U)) focusBy(-1); if (n & (B.J | B.W)) { audio.start(); document.activeElement?.click(); }
}

// ---- time
const pace = (game.pace = new Pacer()), meter = document.querySelector('#fps'); let shownAt = 0, work = 0, infoAt = 0;
function count(now, ms) { // pictures a second, the longest wait and how many came late in the last second, our own work
	work = Math.max(work, ms); if (now - shownAt < 500) return; shownAt = now; const bad = pace.missed > 0;
	if (!meter.hidden) { meter.textContent = `${pace.fps} FPS  longest ${pace.worst.toFixed(0)} ms  late ${pace.missed}  work ${work.toFixed(1)} ms`; meter.className = bad ? 'bad' : ''; } work = 0;
}
function tick() {
	view.before(game.s);
	const s = game.s, i = game.auto ? game.auto(s) : game.o.cpu ? [input.read(false)[0], B.C] : input.read(game.o.mode === 'versus' || game.o.mode === 'coop'), ev = []; input.flush(); step(s, i, ev); view.events(ev); for (const e of ev) audio.event(e);
	if (game.o.mode === 'train') remember(i[0]); if (s[G.phase] === PH.end && s[G.pt] === 20) open('end');
}
function online(now, due) { // the same clock, but the session decides how many ticks: it may have to wait for the friend, or catch up
	view.before(game.s); const n = game.session.pump(now, due.n * TICK); if (n) input.flush(); const s = (game.s = game.session.state);
	if (s[G.phase] === PH.end && s[G.pt] > 20 && !game.menu) open('end'); view.frame(s, { steps: n, alpha: due.alpha });
}
ticker(50, () => { if (document.hidden && game.session) { game.session.pump(performance.now()); game.s = game.session.state; } }); // a hidden tab draws nothing, but a friend is still waiting
function loop(now) {
	requestAnimationFrame(loop); const t0 = performance.now(), due = pace.next(now), run = () => game.s && !game.paused && (!game.menu || game.menu === 'end'); padMenu(); if (game.session) { online(now, due); count(now, performance.now() - t0); return; } let n = 0, alpha = 1;
	for (let k = 0; k < due.n; k++) if (run()) { tick(); n++; }
	if (run()) alpha = due.alpha; else if (!game.paused) input.flush(); if (game.one && game.s) { game.one = false; tick(); n = 1; alpha = 1; }
	view.frame(game.s || game.show, { steps: game.s ? n : due.n, alpha, note: game.paused && !game.menu ? 'FROZEN: 4 for one tick, 3 to go on' : '' });
	if (!game.menu && game.o?.mode === 'train' && n && (game.paused || (infoAt = (infoAt + n) % 1000) % 4 < n)) info();
	count(now, performance.now() - t0);
}
installFont('Lane').catch(() => {}); demo(); open('title'); if (linked) say('You are invited to room ' + linked + '. Pick a fighter and press Join.'); requestAnimationFrame(loop);
