// Ties it together: one canvas, one room, one session, and the menus on top.
import { G, P, SC, MODE, NP, B, pb } from './sim/core.js';
import { newGame } from './sim/flow.js';
import { View } from './view/draw.js';
import { installFont } from './view/font.js';
import { Audio } from './audio/audio.js';
import { Input, touchPad } from './ui/input.js';
import { Room, to64, pub } from './net/room.js';
import { Session } from './net/session.js';
import { ticker, cleanCode } from './net/net.js';
import { settings, locker, saveLocker, me, saveMe, loadRun, saveRun, best, saveBest } from './ui/store.js';
import * as screens from './ui/screens.js';

const $ = (s) => document.querySelector(s), canvas = $('#game'), ui = $('#ui');
export const app = { phase: 'title', room: null, session: null, menu: null, settings, locker, me, msg: '', earned: 0, lastMove: 0, dmg: 0, inputs: [], boxes: false, query: new URLSearchParams(location.search), step: 0 };
const view = (app.view = new View(canvas)), audio = (app.audio = new Audio(settings)), input = (app.input = new Input(settings.binds));

function fit() { // whole device pixels, always
	const d = devicePixelRatio || 1, s = Math.max(1, Math.floor(Math.min((innerWidth * d) / 640, (innerHeight * d) / 360))), k = s / d, x = Math.round(((innerWidth - 640 * k) / 2) * d) / d, y = Math.round(((innerHeight - 360 * k) / 2) * d) / d;
	Object.assign(canvas.style, { width: 640 * k + 'px', height: 360 * k + 'px', left: x + 'px', top: y + 'px' }); Object.assign(ui.style, { left: x + 'px', top: y + 'px', transform: `scale(${k})` });
}
addEventListener('resize', fit); fit();
const wake = () => { audio.start(); }; for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, wake, { passive: true });
app.audioOn = () => { audio.vol = settings; audio.apply(); };

// ---- touch
const touch = $('#touch'); touchPad(input, touch); const rot = document.createElement('div'); rot.id = 'rotate'; rot.textContent = 'Turn your phone sideways. The office is wider than it is tall.'; document.body.append(rot);
app.touchSync = () => { const on = settings.touch === 'on' || (settings.touch === 'auto' && matchMedia('(pointer: coarse)').matches); input.touchOn = on; touch.classList.toggle('show', on && app.phase === 'game' && !app.menu); };
input.onStart = () => app.toggleMenu();

// ---- rooms and sessions
const hooks = {
	change() { if (app.phase === 'lobby' || app.menu || app.waiting()) screens.render(); }, say(t) { app.say(t); },
	started(s) { attach(s); if (app.phase !== 'game') { app.phase = 'game'; app.menu = null; app.msg = ''; app.earned = 0; app.saved = ''; app.paid = new Set(); app.lastScene = -1; view.key = ''; me.played = 1; me.fresh = false; saveMe(); } screens.render(); },
	stopped() { app.session = null; app.phase = 'lobby'; app.menu = null; view.fx.clear(); screens.render(); },
	closed(t) { app.leave(t); } };
app.waiting = () => app.phase === 'game' && app.room && !app.room.mine.length;
app.say = (t) => { app.msg = t || ''; clearTimeout(app.msgT); if (t) app.msgT = setTimeout(() => { app.msg = ''; screens.message(); }, 6000); screens.message(); };
app.host = async (online, save) => { app.room = new Room(hooks, me); app.room.save = save || null; if (save) { app.room.set.mode = save.mode; } app.phase = 'lobby'; app.msg = ''; screens.render(); await app.room.host({ ch: me.ch, alt: me.alt, skin: me.skin }, online); };
app.join = async (code) => { code = cleanCode(code); if (code.length !== 4) return app.say('A room code is four letters.'); app.room = new Room(hooks, me); app.phase = 'lobby'; app.joining = true; app.say('Calling the lift…'); screens.render(); try { await app.room.join(code, { ch: me.ch, alt: me.alt, skin: me.skin }); } catch (e) { app.leave(e.message); } };
app.leave = (t) => { const r = app.room; app.room = null; r?.close(); app.session = null; app.phase = 'title'; app.menu = null; screens.render(); if (t) app.say(t); };
app.dev = (seat) => { const k = app.room ? app.room.mine.indexOf(seat) : 0; if (k < 0) return 'all'; const n = app.room.mine.length; const d = settings.devs[k] || 'pad' + (k - 1); return n > 1 && d === 'all' ? (settings.devs[1] === 'right' ? 'left' : 'solo') : d; };
function attach(s) {
	app.session = s; s.read = (seat) => { const mine = app.room.mine, held = app.menu ? 0 : input.read(app.dev(seat)), auto = app.auto ? app.auto(s, seat) : 0; if (seat === mine[mine.length - 1]) input.flush(); return held | auto; };
	s.onEvents = (list, st) => { for (const e of list) { audio.event(e, st); if (e.type === 'swing' && app.room?.mine.includes(e.b)) app.lastMove = e.a; if (e.type === 'hit' && (e.b & 255) >= NP) app.dmg += e.a >> 4; if (e.type === 'comboend') app.dmg = 0; if (e.type === 'horn' && e.x) e.x -= st[G.cam] >> 8; } view.events(list, st, app.names()); };
	s.onCorrect = (a, b) => view.nudge(a, b);
}
app.names = () => (app.room ? app.room.seats.map((q) => q && q.name) : []);
app.toggleMenu = () => { if (app.phase !== 'game') return; app.menu = app.menu ? null : 'pause'; screens.render(); };
app.alone = () => app.room?.isHost && !app.session?.clients.size;
// Change the running game from outside (training options, debug). Everybody gets the new state.
app.poke = (f) => { const s = app.session; if (!s || !app.room.isHost) return; const st = s.state.slice(); f(st); app.room.launch(st); };
addEventListener('keydown', (e) => { if (e.code !== 'Escape' || input.capture) return; if (app.menu && app.menu !== 'pause') { app.menu = app.phase === 'game' ? 'pause' : null; screens.render(); } else if (app.phase === 'game') app.toggleMenu(); });
let prevStart = 0;
function menuButton(st) { // Start and Enter open the menu, but only while fighting: elsewhere they mean yes
	let v = 0; for (const i of app.room.mine) v |= st[pb(i) + P.inp] & B.start; const sc = st[G.scene]; if (v && !prevStart && !app.menu && (sc === SC.fight || sc === SC.train) && st[G.room] !== -1) app.toggleMenu(); prevStart = v;
}

// ---- saving, tokens
function book(s, st) {
	const sc = st[G.scene]; if (sc !== app.lastScene) { app.lastScene = sc; app.sceneAt = st[G.tick]; }
	const mode = st[G.mode], key = st[G.floor] + '_' + st[G.endless] + '_' + sc;
	if (sc === SC.results && !app.paid.has(key)) { app.paid.add(key); const n = 4 + st[G.rank]; app.earned += n; locker.tokens += n; saveLocker(); }
	if (sc === SC.over && st[G.end] !== 9 && st[G.end] !== 20 && !app.paid.has('end')) { app.paid.add('end'); app.earned += 25; locker.tokens += 25; saveLocker(); saveRun(null); const t = st[G.floort]; best.runs = (best.runs || 0) + 1; best['end' + st[G.end]] = 1; best.time = t; saveBest(); }
	if (mode === MODE.endless && st[G.endless] > (best.endless || 0)) { best.endless = st[G.endless]; saveBest(); if (st[G.endless] > 2) { locker.tokens += 1; app.earned += 1; saveLocker(); } }
	if (mode === MODE.story && sc === SC.shop && app.saved !== key && st[G.tick] - app.sceneAt > 45) { app.saved = key; const f = s.snapshot(); saveRun({ v: 1, at: Date.now(), mode: 'story', floor: st[G.floor] + 1, data: to64(f.d), seats: app.room.seats.map((q) => q && { name: q.name, ch: q.ch, bot: !!q.bot, pub: q.pub || pub(q.pid) }) }); app.savedAt = st[G.tick]; }
	if (st[G.done] && app.room.isHost) { if (st[G.end] === 9) saveRun(null); app.room.toLobby(); }
}

// ---- the show behind the title
let demo = null; function demoTick(now) { if (!demo || demo.state[G.tick] > 60 * 70 || demo.state[G.scene] > SC.fight + 1) { const k = [0, 1, 2, 3, 4, 5, 6, 7].sort(() => Math.random() - 0.5), st = newGame({ seed: (Math.random() * 1e9) | 0, mode: 'story', diff: 0, players: [0, 1, 2, 3].map((i) => ({ ch: k[i], skin: 0 })) }); st[G.scene] = SC.fight; demo = new Session({ host: true }); demo.last = now; demo.load(st, 1); for (let i = 0; i < NP; i++) demo.seat(i, 'bot', -1, 2); demo.onEvents = (l, s) => view.events(l, s, []); view.key = ''; } if (demo.state[G.scene] === SC.story) demo.state[G.scene] = SC.fight; demo.pump(now); view.fx.toasts.length = 0; }

let frames = 0, fpsAt = 0; app.fps = 60; app.cost = 0;
function pump(now) { const s = app.session; if (!s) return; s.paused = !!app.menu && app.alone() && !app.stepping; if (app.stepping) { s.paused = true; if (app.step > 0) { app.step--; s.advance(); } } s.pump(now); if (app.room?.isHost && (app.tidy = (app.tidy || 0) + 1) % 20 === 0) app.room.usher(); if (app.session) book(app.session, app.session.state); }
// The training room shows what the hands did: how long, which way, which buttons.
function watchHands(st, i) { if (st[G.mode] !== MODE.train) return null; const v = st[pb(i) + P.inp], t = st[G.tick], l = app.inputs, q = l[l.length - 1]; if (q && t < q.t) { l.length = 0; app.lastMove = app.dmg = 0; } if (!l.length || q.v !== v) { if (l.length) q.n = t - q.t; l.push({ v, t, n: 1 }); if (l.length > 11) l.shift(); } else q.n = t - q.t + 1; return l; }
function frame(now) {
	requestAnimationFrame(frame); now = performance.now(); const a = now; let st = null, o;
	if (app.phase === 'game' && app.session) { pump(now); if (app.session) { st = app.session.state; const mine = app.room.mine.length ? app.room.mine : [0]; menuButton(st); o = { seats: mine, names: app.names(), label: (i, act) => input.label(app.dev(i), act), net: app.room.online ? app.session.q : null, calm: settings.calm, shake: settings.shake / 100, boxes: app.boxes, lastMove: app.lastMove, dmg: app.dmg, inputs: watchHands(st, mine[0]), earned: app.earned, bake: 3 }; } }
	else if (app.phase === 'title') { demoTick(now); st = demo.state; o = { seats: [], calm: true, shake: 0, hideTags: true, bake: 3 }; }
	view.fx.numbers = settings.numbers; const steps = st ? view.due(now) : 0; if (st && steps) { o.steps = steps; view.frame(st, o); if (app.phase === 'title') { view.g.fillStyle = 'rgba(18,10,20,0.25)'; view.g.fillRect(0, 0, 640, 360); } if (st[G.scene] === SC.story && st[G.wtime] % 5 === 1 && !app.menu) audio.talk(st[G.line]); }
	screens.animate(now); screens.padNav(); audio.mood(app.phase === 'game' ? st : null); app.cost = app.cost * 0.95 + (performance.now() - a) * 0.05; frames++; if (now - fpsAt > 1000) { app.fps = Math.round((frames * 1000) / (now - fpsAt)); frames = 0; fpsAt = now; }
}
// Another tab in front: no drawing, but the host's game must go on.
ticker(15, () => { if (document.hidden && app.phase === 'game') pump(performance.now()); });

await installFont().catch(() => {});
screens.init(app, ui); app.touchSync(); if (app.query.get('room')) app.code = cleanCode(app.query.get('room')); screens.render(); requestAnimationFrame(frame);
if (app.query.has('debug') || app.query.has('test')) window.game = app;
