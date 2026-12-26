// Every menu outside the fight: title, lift lobby, locker, settings, move list, pause, training and debug.
// Each screen is a function that returns HTML. data-do names what a button does, data-a carries one value along.
import { FULL, G, E, NP, pb, eb, P, MODE } from '../sim/core.js';
import { FIGHTERS, ALTS, MOVES } from '../sim/moves.js';
import { FLOORS, ARENAS, DIFFS, DAILYMODS } from '../sim/floors.js';
import { ENEMIES, SHOTS, SK } from '../sim/things.js';
import { warp, debugSpawn, newGame } from '../sim/flow.js';
import { FIGHTER_LOOKS, SKINCOST } from '../view/looks.js';
import { sprite } from '../view/sprites.js';
import { flook } from '../view/hud.js';
import { PCOL } from '../view/fx.js';
import { clean, dayOf } from '../net/room.js';
import { cleanCode, fake } from '../net/net.js';
import { ACTIONS, ACTNAME, DEFAULTS, LAYOUT } from './input.js';
import { saveSettings, saveMe, has, buy, FIGHTCOST, MODELOCK, loadRun, best } from './store.js';

let app, ui, tab = 'fighters', look = 0, bindTab = 'solo', capture = null, stopPad = null;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const btn = (act, text, o = {}) => `<button data-do="${act}"${o.a !== undefined ? ` data-a="${esc(o.a)}"` : ''} class="${o.c || ''}"${o.off ? ' disabled' : ''}${o.t ? ` title="${esc(o.t)}" aria-label="${esc(o.t)}"` : ''}>${text}</button>`;
const MODENAME = { story: ['Story', 'Nine floors to the bonus. 40 to 60 minutes.'], endless: ['Endless', 'The tower never stops. Neither do you.'], rush: ['Boss rush', 'Nine bosses, one after another.'], daily: ['Daily', ''], versus: ['Versus', 'Settle it. Two to four players.'], train: ['Training', 'A patient dummy and all the numbers.'] };
const FF = [['Off', 'You cannot touch each other.'], ['Funny', 'Friends fly, but nobody gets hurt.'], ['Full', 'You asked for this.']];
const SLOTHOW = { W1: 'weak', W2: 'weak weak', W3: 'weak x3', W4: 'weak x4', WE: 'keep pressing weak', M1: 'medium', M2: 'medium medium', H1: 'heavy', HU: 'up + heavy', BK: 'away + hit, somebody behind', RW: 'run + weak', RH: 'run + medium or heavy', AW1: 'air weak', AW2: 'air weak weak', AW3: 'air weak x3', AW4: 'air weak x4', AM: 'air medium', AH: 'air heavy', AT: 'air grab', GR: 'grab', PM: 'holding: weak', CL: 'holding: medium', TF: 'holding: grab', TB: 'holding: away + grab', TS: 'holding: jump', SU: 'super (full bar)', DA: 'dodge, then hit', WK: 'getting up, hit', C1: 'the answer', C2: 'the answer', C3: 'the answer', X1: 'follows by itself', X2: 'follows by itself', X3: 'follows by itself' };
const ARR = { F: '↓↘→', B: '↓↙←', D: '↓↓' };

// ---- pieces
const setrow = (label, html) => `<span class="dim">${label}</span><div class="row">${html}</div>`;
const pic = (ch, skin, o = '') => `<canvas class="px" width="96" height="84" data-ch="${ch}" data-skin="${skin}" ${o}></canvas>`;
const foot = () => btn('open', 'Locker', { a: 'locker', c: 'quiet' }) + btn('open', 'Move lists', { a: 'moves', c: 'quiet' }) + btn('open', 'Settings', { a: 'settings', c: 'quiet' });

function title() {
	const run = loadRun(), inv = app.code;
	return `<div class="title"><div class="logo"><b>Unpaid</b><b>Overtime</b><span>One tower. Four coworkers. One bonus envelope.</span></div>
	<div class="menu"><label class="field"><span>Your name</span><input type="text" data-in="name" maxlength="12" value="${esc(app.me.name)}" placeholder="Temp" autocomplete="off" spellcheck="false"></label>
	${inv ? btn('join', 'Join room ' + esc(inv), { c: 'main big' }) + btn('host', 'Host your own instead') : btn('host', 'Play with friends', { c: 'main big' })}
	${btn('solo', 'Play on this computer', { c: inv ? '' : 'big' })}
	${run ? btn('resume', `Carry on from floor ${run.floor}: ${esc(run.seats.filter(Boolean).map((q) => q.name).join(', '))}`) : ''}
	${inv ? '' : `<div class="field"><span>Got a code?</span><div class="row"><input type="text" data-in="code" maxlength="4" size="6" style="width:64px;text-transform:uppercase" autocomplete="off" spellcheck="false" placeholder="ABCD">${btn('join', 'Join')}</div></div>`}
	<div class="row">${btn('train', 'Training room')}${btn('versus', 'Versus')}</div><div class="msg" id="msg">${esc(app.msg)}</div></div>
	<div class="foot">${foot()}</div></div>`;
}

function seat(i) {
	const r = app.room, q = r.seats[i], lob = r.phase === 'lobby'; if (!q) return `<div class="seat empty" style="--c:${PCOL[i]}"><span class="dim">Seat ${i + 1}</span>${r.isHost ? btn('local', 'Add player here', { t: 'Somebody on this computer' }) + btn('bot', 'Add computer') : r.mine.length ? btn('local', 'Add player here') : ''}</div>`;
	const mine = r.mine.includes(i), edit = lob && !r.save && (mine || (r.isHost && q.bot)), F = FIGHTERS[q.ch], pk = (k, text) => `<div class="pick">${edit ? btn(k + '-', '←', { a: i, t: 'Previous' }) : ''}<span>${text}</span>${edit ? btn(k + '+', '→', { a: i, t: 'Next' }) : ''}</div>`, k = r.mine.indexOf(i);
	return `<div class="seat" style="--c:${PCOL[i]}"><div class="who"><span>${'▼■◆●'[i]} ${esc(q.name)}</span>${(r.isHost && !(mine && k === 0)) || (mine && k > 0) ? btn('kick', '×', { a: i, c: 'quiet', t: 'Take out' }) : ''}</div>${pic(q.ch, q.skin)}${pk('ch', `<span class="fname">${F.name}</span> ${F.job}`)}<div class="note dim">${esc(F.rule)}</div>${pk('skin', FIGHTER_LOOKS[q.ch].skins[q.skin % FIGHTER_LOOKS[q.ch].skins.length].name)}${pk('alt', q.alt ? ALTS[q.alt].name : MOVES[F.mv.D[0]].n)}
	<div class="row">${r.set.mode === 'versus' && r.set.teams ? btn('team', 'Team ' + 'AB'[(q.team || (i & 1) + 1) - 1], { a: i, off: !edit }) : ''}${mine && r.mine.length > 1 ? btn('dev', devName(i), { a: k, t: 'Change controls' }) : ''}${mine && !r.isHost ? btn('ready', q.ready ? 'Not ready' : 'Ready', { a: i, c: q.ready ? '' : 'main' }) : ''}</div>${q.ready && !q.bot ? '<div class="ready">READY</div>' : ''}</div>`;
}
const devName = (i) => { const d = app.dev(i); return d.startsWith('pad') ? 'Gamepad ' + (+d.slice(3) + 1) : { solo: 'Keyboard', left: 'Keys: left', right: 'Keys: right', all: 'Keys or pad' }[d]; };

function lobby() {
	const r = app.room, t = r.set, H = r.isHost, opt = (key, list, off) => list.map(([v, n, tip]) => btn('set', n, { a: key + '=' + v, c: t[key] === v ? 'on' : '', off: !H || off, t: tip })).join('');
	if (!H && !r.seats.some(Boolean) && !r.wait.length) return `<div class="lift"><div class="sheet" style="inset:120px 170px;align-items:center;justify-content:center"><h2>Calling the lift</h2><span class="dim">Room ${esc(r.code)}</span>${btn('leave', 'Cancel')}<div class="msg" id="msg"></div></div></div>`;
	const n = r.seats.filter(Boolean).length, late = r.seats.filter((q, i) => q && !q.ready && !q.bot && !r.mine.includes(i)), m = t.mode, needs = m === 'versus' && n < 2 && !r.save;
	const sets = r.save ? `<span class="dim">Saved run</span><span>Floor ${r.save.floor} of ${FLOORS.length}: ${esc(FLOORS[r.save.floor - 1]?.name)} is done</span><span class="dim">Crew</span><span>${r.save.seats.filter(Boolean).map((q) => esc(q.name) + ' (' + FIGHTERS[q.ch].name + ')').join(', ')}</span><span></span><span class="dim">Everybody gets their old fighter back. The computer covers for who is missing.</span>`
		: setrow('Shift', Object.keys(MODENAME).map((k) => btn('set', MODENAME[k][0], { a: 'mode=' + k, c: m === k ? 'on' : '', off: !H || !has.mode(k), t: has.mode(k) ? MODENAME[k][1] : 'Unlock it in the locker' })).join(''))
		+ (m === 'versus' ? setrow('Arena', opt('arena', ARENAS.map((a, i) => [i, a.name]))) + setrow('Rounds', opt('goal', [[1, 'First to 1'], [2, 'First to 2'], [3, 'First to 3']])) + setrow('Sides', opt('teams', [[0, 'Everybody for themselves'], [1, 'Teams']]))
			: m === 'train' ? '<span></span><span class="dim">Try things out. Pause for the move list, hitboxes and the dummy.</span>'
			: (m === 'daily' ? `<span class="dim">Today</span><span>${esc(dailyText())}</span>` : setrow('Difficulty', opt('diff', DIFFS.map((d, i) => [i, d.name, d.desc]))) + `<span></span><span class="dim">${esc(DIFFS[t.diff].desc)}</span>`) + setrow('Friendly fire', opt('ff', FF.map((f, i) => [i, f[0], f[1]])) + `<span class="dim">${FF[t.ff][1]}</span>`) + (m === 'story' ? setrow('First minute', opt('tut', [[1, 'Teach us'], [0, 'Skip it']])) : ''));
	return `<div class="lift"><div class="top">${H && !r.net ? '<span class="gold">This computer</span>' + btn('online', 'Open a room for friends') : r.online ? `<span class="code"><small>ROOM</small> ${esc(r.code)}</span>${btn('copy', 'Copy join link')}` : '<span class="dim">Opening the room…</span>'}<span class="sp"></span>${foot()}${btn('leave', 'Leave')}</div>
	<div class="seats">${[0, 1, 2, 3].map(seat).join('')}</div><div class="panel opts"><div class="set">${sets}</div><div class="go"><div class="msg" id="msg">${esc(app.msg)}</div>${H ? `<span class="dim">${needs ? 'Versus needs two fighters.' : late.length ? 'Waiting for ' + late.map((q) => esc(q.name)).join(', ') : ''}</span>${btn('start', late.length ? 'Go anyway' : r.save ? 'Carry on' : 'Going up', { c: 'main big', off: needs })}` : '<span class="dim">The host picks the shift and presses the button.</span>'}</div></div></div>`;
}
let dayKept = 0, dayMod = 0; // the same seed the game will use
const dailyText = () => { if (dayKept !== dayOf()) { dayKept = dayOf(); dayMod = newGame({ seed: dayKept, mode: 'daily', diff: 1, players: [{ ch: 0 }, null, null, null] })[G.dmod]; } const d = DAILYMODS[dayMod]; return `${d.name}. ${d.desc} Same tower for everyone today.`; };

// ---- sheets
const sheet = (h, body, extra = '') => `<div class="sheet"><div class="head"><h2>${h}</h2><span class="sp"></span>${extra}${btn('back', 'Back')}</div><div class="body">${body}</div><div class="msg" id="msg">${esc(app.msg)}</div></div>`;
function settingsSheet() {
	const s = app.settings, sl = (k, n) => `<div class="line"><span>${n}</span><input type="range" min="0" max="100" step="5" value="${s[k]}" data-in="${k}" aria-label="${n}"></div>`, tog = (k, n) => `<div class="line"><span>${n}</span>${btn('toggle', s[k] ? 'On' : 'Off', { a: k, c: s[k] ? 'on' : '' })}</div>`, m = app.input.binds[bindTab];
	return sheet('Settings', `<div class="cols"><div><h3>Sound</h3>${sl('master', 'Everything')}${sl('music', 'Music')}${sl('sfx', 'Hits and grunts')}${sl('crowd', 'Crowd')}${tog('mute', 'Mute')}</div><div><h3>Picture</h3>${sl('shake', 'Screen shake')}${tog('calm', 'Less flashing')}${tog('numbers', 'Damage numbers')}<div class="line"><span>Touch buttons</span>${btn('touch', { auto: 'Automatic', on: 'Always', off: 'Never' }[s.touch])}</div><div class="line"><span>Full screen</span>${btn('full', document.fullscreenElement ? 'Leave' : 'Go')}</div></div></div>
	<div class="row" style="margin:8px 0 5px"><h3>Controls</h3>${Object.keys(LAYOUT).map((k) => btn('btab', LAYOUT[k], { a: k, c: bindTab === k ? 'on' : '' })).join('')}<span class="sp"></span>${btn('unbind', 'Reset these')}</div>
	<div class="keys">${ACTIONS.map((a) => `<div class="line"><span>${ACTNAME[a]}</span>${btn('bind', capture === a ? (bindTab === 'pad' ? 'Press…' : 'Press a key') : esc(app.input.name(m[a])), { a, c: capture === a ? 'wait' : '' })}</div>`).join('')}</div><p class="dim" style="margin-top:6px">Double-tap left or right to run. ${bindTab === 'pad' ? 'The left stick always moves too.' : bindTab === 'solo' ? 'The arrow keys always move too.' : 'The two halves are for two players on one keyboard.'}</p>`);
}
function lockerSheet() {
	const tabs = [['fighters', 'Coworkers'], ['alts', 'Specials'], ['skins', 'Outfits'], ['modes', 'Shifts']], tk = app.locker.tokens, card = (img, name, text, owned, kind, key, cost) => `<div class="card">${img}<span class="gold">${esc(name)}</span><p>${esc(text)}</p>${owned ? '<span class="dim">Yours</span>' : btn('buy', cost + ' tokens', { a: [kind, key, cost].join('|'), off: tk < cost, c: tk >= cost ? 'main' : '' })}</div>`; let h = '';
	if (tab === 'fighters') h = FIGHTERS.map((f, i) => card(pic(i, 0), f.name + ', ' + f.job, f.rule, has.fighter(i), 'fighter', i, FIGHTCOST[i])).join('');
	else if (tab === 'alts') h = ALTS.map((a, i) => (a ? card('', a.name, a.desc + ' Replaces ↓↓ for any fighter.', has.alt(i), 'alt', i, a.cost) : '')).join('');
	else if (tab === 'skins') h = FIGHTERS.map((f, c) => FIGHTER_LOOKS[c].skins.map((s, k) => (k ? card(pic(c, k), s.name, f.name, has.skin(c, k), 'skin', c + '.' + k, SKINCOST) : '')).join('')).join('');
	else h = Object.keys(MODELOCK).map((m) => card('', MODENAME[m][0], MODENAME[m][1], has.mode(m), 'mode', m, MODELOCK[m])).join('') + `<div class="card"><span class="gold">Your record</span><p>Runs finished: ${best.runs || 0}<br>Endings seen: ${[1, 2, 3, 4, 5, 6].filter((n) => best['end' + n]).length} of 6<br>Endless floors: ${best.endless || 0}</p></div>`;
	return sheet('Locker', `<div class="shop">${h}</div>`, `<span class="gold">${tk} tokens</span>` + tabs.map(([k, n]) => btn('tab', n, { a: k, c: tab === k ? 'on' : '' })).join(''));
}
function movesSheet() {
	const F = FIGHTERS[look], dev = app.room?.mine.length ? app.dev(app.room.mine[0]) : 'all', L = (a) => `<i>${esc(app.input.label(dev, a))}</i>`, lab = (h) => h.replace(/\b(weak|medium|heavy|grab|super|jump)\b/g, L), key = { J: 'weak', K: 'medium', L: 'heavy', I: 'grab', O: 'super' };
	const stats = (m) => `${m.d || (m.pr && SHOTS[SK[m.kind]].d) || '-'} ${m.su}/${m.ac}/${m.rc}`, row = (g, l, air) => `<b>${ARR[g]}${air ? ' in the air' : ''}</b>` + l.map((id, k) => `<div>${L(['weak', 'medium', 'heavy'][k])} ${esc(MOVES[id].n)}<small>${stats(MOVES[id])}${k === 2 ? ', costs power' : ''}</small></div>`).join('');
	const seq = (q) => q.split(' ').map((t) => { const last = key[t[t.length - 1]]; if (last && t.length < 3) return (ARR[t.length > 1 ? t[0] : ''] || { '^': '↑', '>': '→', '<': '←' }[t.length > 1 ? t[0] : ''] || '') + L(last); return t === 'dash' ? L('dodge') : t.startsWith('jump') ? L('jump') + (t === 'jump>' ? ' →' : '') : { run: 'run', head: 'land on a head', guard: 'block a hit', counter: 'get hit' }[t] || ''; }).filter(Boolean).join(' ');
	return sheet(F.name, `<p class="gold">${esc(F.rule)}</p><p class="dim">${esc(F.how)}</p><div class="sp">${['F', 'B', 'D'].map((g) => row(g, F.mv[g]) + (F.mv['a' + g] && F.mv['a' + g] !== F.mv[g] ? row(g, F.mv['a' + g], 1) : '')).join('')}</div><p class="dim">Arrows are for facing right. ${L('super')} with a direction does the weak one without the motion.</p><div class="mv" style="display:block">${F.combos.map((c) => `<p>${esc(c.n)}: ${seq(c.seq)}</p>`).join('')}</div><p class="dim" style="margin:3px 0 5px">Numbers are damage, then frames to come out, stay out and recover.</p><div class="moves">${Object.entries(SLOTHOW).filter(([k]) => F.mv[k]).map(([k, h]) => `<div class="mv"><span>${esc(MOVES[F.mv[k]].n)}</span><small>${lab(h)}</small><small>${stats(MOVES[F.mv[k]])}</small></div>`).join('')}</div><p class="dim" style="margin-top:6px">Block just before a hit lands to parry. Throw a friend: grab them, then grab again. Two full bars: press super together.</p>`, FIGHTERS.map((f, i) => btn('look', f.name, { a: i, c: look === i ? 'on' : 'quiet' })).join(''));
}
function pauseMenu() {
	const r = app.room, st = app.session?.state, tr = st && st[G.mode] === MODE.train, gone = r.isHost ? r.seats.map((q, i) => (q && q.away ? btn('letgo', 'Stop waiting for ' + esc(q.name), { a: i }) : '')).join('') : '';
	return `<div class="sheet" style="inset:${tr ? 40 : 74}px 200px auto"><h2>${app.alone() ? 'Paused' : 'Menu'}</h2>${app.alone() ? '' : '<span class="dim">The fight goes on without you.</span>'}${btn('resume2', 'Back to work', { c: 'main big' })}${tr ? `<div class="row"><span class="dim">Dummy</span>${['Stands', 'Jumps', 'Blocks', 'Hits back'].map((n, i) => btn('dummy', n, { a: i, c: st[G.dmod] === i ? 'on' : '' })).join('')}</div><div class="row">${btn('boxes', 'Hitboxes', { c: app.boxes ? 'on' : '' })}${btn('meter', 'Endless power', { c: st[G.t1] ? 'on' : '' })}</div>` : ''}${btn('open', 'Move list', { a: 'moves' })}${btn('open', 'Settings', { a: 'settings' })}${gone}${r.net ? btn('copy', 'Copy join link') : ''}${r.isHost ? btn('tolobby', 'Everybody back to the lift') : ''}${btn('leave', 'Leave')}<div class="msg" id="msg">${esc(app.msg)}</div></div>`;
}
function waiting() { const w = app.room.wait.find((q) => q.me); if (!w) return ''; return `<div class="banner"><span>${w.ready ? 'You get out at the next break room.' : 'Who are you?'}</span>${btn('ch-', '←', { a: -1, t: 'Previous' })}<span class="gold">${FIGHTERS[w.ch].name}</span>${btn('ch+', '→', { a: -1, t: 'Next' })}${btn('ready', w.ready ? 'Wait' : 'Join in', { a: -1, c: w.ready ? '' : 'main' })}${btn('leave', 'Leave')}</div>`; }
function debug() {
	const s = app.session; return `<div class="debug"><span id="dbg" class="dim" style="width:100%"></span>${btn('boxes', 'Boxes', { c: app.boxes ? 'on' : '' })}${btn('step', app.stepping ? 'Step' : 'Freeze', { c: app.stepping ? 'on' : '' })}${app.stepping ? btn('unstep', 'Run') : ''}${btn('slow', 'Speed ' + (s?.slowmo || 1))}${btn('dmeter', 'Fill meters')}${btn('dheal', 'Heal')}
	<select data-in="dspawn" aria-label="Spawn"><option value="">Spawn…</option>${ENEMIES.map((e, i) => `<option value="${i}">${esc(e.name || e.id)}</option>`).join('')}</select><select data-in="dfloor" aria-label="Jump"><option value="">Jump to…</option>${FLOORS.map((f, i) => `<option value="${i}:0">${i + 1} ${esc(f.name)}</option><option value="${i}:9">${i + 1} boss</option>`).join('')}<option value="8:0:1">The choice</option></select>
	<select data-in="dlag" aria-label="Fake lag"><option value="0:0:0">No fake lag</option>${[[25, 5, 0], [50, 15, 0.01], [75, 25, 0.03], [150, 40, 0.1]].map((l) => `<option value="${l.join(':')}"${fake.ms === l[0] ? ' selected' : ''}>${l[0]} ms, ${l[2] * 100}% loss</option>`).join('')}</select></div>`;
}

// ---- drawing it
export function render() {
	if (!ui) return; const sheets = { settings: settingsSheet, locker: lockerSheet, moves: movesSheet, pause: pauseMenu }, f = document.activeElement, keep = f && ui.contains(f) ? [f.dataset.do, f.dataset.a, f.dataset.in, f.value, f.selectionStart] : null, y = ui.querySelector('.body')?.scrollTop, inSheet = !!ui.querySelector('.sheet .body');
	const typed = ui.querySelector('[data-in=code]')?.value; let h = app.menu ? sheets[app.menu]() : app.phase === 'title' ? title() : app.phase === 'lobby' ? lobby() : app.waiting() ? waiting() : ''; if (app.phase === 'game' && !app.menu && app.msg) h += `<div class="toastline" id="msg">${esc(app.msg)}</div>`; if (app.query.has('debug') && app.phase === 'game') h += debug(); ui.innerHTML = h;
	app.input.on = app.phase === 'game' && !app.menu && !app.waiting(); if (!app.input.on) { app.input.held.clear(); app.input.tap.clear(); } app.touchSync(); if (inSheet && y && ui.querySelector('.body')) ui.querySelector('.body').scrollTop = y; const code = ui.querySelector('[data-in=code]'); if (code && typed) code.value = typed;
	if (keep) { const el = [...ui.querySelectorAll('[data-do],[data-in]')].find((e) => (keep[2] ? e.dataset.in === keep[2] : e.dataset.do === keep[0] && e.dataset.a === keep[1])); if (el) { if (keep[2] === 'name') el.value = keep[3]; el.focus({ preventScroll: true }); if (el.type === 'text') el.setSelectionRange(keep[4], keep[4]); } }
	else if (document.activeElement && app.input.on) document.activeElement.blur?.(); last = 0; animate(performance.now());
}
export function message() { const m = ui?.querySelector('#msg'); if (m && app.msg) m.textContent = app.msg; else if (app.phase === 'game' && !app.menu) render(); else if (m) m.textContent = ''; }
let last = 0;
export function animate(now) { // idling fighters on the menus
	if (now - last < 90) return; last = now; const f = Math.floor(now / 110) % 6; for (const c of ui.querySelectorAll('canvas[data-ch]')) { const sp = sprite(flook(+c.dataset.ch, +c.dataset.skin), 'idle:' + f + ':6'), g = c.getContext('2d'); g.clearRect(0, 0, 96, 84); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(30, 77, 36, 3); g.drawImage(sp.c, 48 - sp.ox, 79 - sp.oy); }
	const d = ui.querySelector('#dbg'); if (d && app.session) { const s = app.session; d.textContent = `${app.fps} fps ${app.cost.toFixed(1)} ms  t${s.cur}  rtt ${Math.round(s.rtt)}  back ${s.stats.deepest}  desync ${s.stats.desyncs}`; }
}

// ---- what the buttons do
const cyc = (list, v, d) => list[(list.indexOf(v) + d + list.length) % list.length];
const mineAt = (i) => (i >= 0 ? app.room.seats[i] : app.room.wait.find((q) => q.me));
function choose(kind, i, d) {
	const q = mineAt(i); if (!q) return; const bot = q.bot, p = {}; if (kind === 'ch') { p.ch = cyc(FIGHTERS.map((_, k) => k).filter((k) => bot || has.fighter(k)), q.ch, d); p.skin = 0; } if (kind === 'skin') p.skin = cyc(FIGHTER_LOOKS[q.ch].skins.map((_, k) => k).filter((k) => bot || has.skin(q.ch, k)), q.skin, d); if (kind === 'alt') p.alt = cyc(ALTS.map((_, k) => k).filter((k) => bot || has.alt(k)), q.alt, d);
	if (i === app.room.mine[0] || i < 0) { Object.assign(app.me, p); saveMe(); } app.room.choose(i, p);
}
const named = () => { const v = clean(app.me.name); if (!v) { app.me.name = 'Temp'; } saveMe(); };
const DO = {
	host() { named(); app.code = ''; app.host(true); }, solo() { named(); app.host(false); }, resume() { named(); const r = loadRun(); app.host(true, r); }, online() { app.room.openUp(); render(); },
	train() { named(); app.host(false); app.room.set.mode = 'train'; app.room.start(); }, versus() { named(); app.host(false); app.room.settings({ mode: 'versus' }); if (!app.room.seats[1]) app.room.addBot(); },
	join() { named(); app.join(app.code || ui.querySelector('[data-in=code]')?.value); }, open(a) { if (a === 'moves') look = app.room?.mine.length ? app.room.seats[app.room.mine[0]].ch : app.me.ch; app.menu = a; render(); }, back() { stopCapture(); app.menu = app.phase === 'game' ? 'pause' : null; render(); }, resume2() { app.menu = null; render(); },
	async copy() { try { await navigator.clipboard.writeText(app.room.link); app.say('Link copied. Send it to your friends.'); } catch { app.say(app.room.link); } }, leave() { app.code = ''; history.replaceState(null, '', location.pathname + location.search.replace(/([?&])room=[^&]*&?/, '$1').replace(/[?&]$/, '')); app.leave(); }, start() { app.room.start(); }, tolobby() { app.room.toLobby(); },
	local() { app.room.addLocal({ ch: app.locker.fighters.find((c) => !app.room.seats.some((q) => q && q.ch === c)) ?? 0 }); }, bot() { app.room.addBot(); }, kick(a) { app.room.remove(+a); }, letgo(a) { app.room.letGo(+a); }, ready(a) { app.room.choose(+a, { ready: !mineAt(+a)?.ready }); }, team(a) { const q = mineAt(+a); app.room.choose(+a, { team: (q.team || (+a & 1) + 1) === 1 ? 2 : 1 }); },
	dev(a) { const L = ['left', 'solo', 'right', 'pad0', 'pad1', 'pad2', 'pad3']; app.settings.devs[+a] = cyc(L, app.dev(app.room.mine[+a]), 1); saveSettings(); render(); }, set(a) { const [k, v] = a.split('='); app.room.settings({ [k]: k === 'mode' ? v : +v }); },
	toggle(a) { app.settings[a] = !app.settings[a]; saveSettings(); app.audioOn(); render(); }, touch() { app.settings.touch = cyc(['auto', 'on', 'off'], app.settings.touch, 1); saveSettings(); render(); }, async full() { try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); } catch { app.say('This browser will not go full screen from here.'); } render(); },
	btab(a) { stopCapture(); bindTab = a; render(); }, unbind() { app.input.binds[bindTab] = { ...DEFAULTS[bindTab] }; app.settings.binds = app.input.binds; saveSettings(); render(); },
	bind(a) { stopCapture(); capture = a; const got = (c) => { stopCapture(); if (c) { const m = app.input.binds[bindTab], other = ACTIONS.find((x) => x !== a && m[x] === c); if (other) m[other] = m[a]; m[a] = c; app.settings.binds = app.input.binds; saveSettings(); } setTimeout(render, 0); }; if (bindTab === 'pad') { stopPad = app.input.waitPad((c) => { quietUntil = performance.now() + 400; got(c); }); app.input.capture = () => got(null); } else app.input.capture = got; render(); },
	tab(a) { tab = a; render(); ui.querySelector('.body').scrollTop = 0; }, buy(a) { const [k, key, cost] = a.split('|'); if (buy(k, k === 'skin' || k === 'mode' ? key : +key, +cost)) app.audio.ui(1); render(); }, look(a) { look = +a; render(); },
	dummy(a) { app.poke((s) => { s[G.dmod] = +a; }); render(); }, meter() { app.poke((s) => { s[G.t1] ^= 1; }); render(); }, boxes() { app.boxes = !app.boxes; render(); }, step() { if (app.stepping) app.step++; else { app.stepping = true; render(); } }, unstep() { app.stepping = false; render(); }, slow() { const s = app.session; s.slowmo = cyc([1, 0.5, 0.25, 0.1], s.slowmo || 1, 1); render(); },
	dmeter() { app.poke((s) => { for (let i = 0; i < NP; i++) if (s[pb(i)]) s[pb(i) + P.meter] = FULL; }); }, dheal() { app.poke((s) => { warpHeal(s); }); } };
for (const k of ['ch', 'skin', 'alt']) { DO[k + '-'] = (a) => choose(k, +a, -1); DO[k + '+'] = (a) => choose(k, +a, 1); }
const warpHeal = (s) => { for (let i = 0; i < NP; i++) if (s[pb(i)]) s[eb(i) + E.hp] = s[eb(i) + E.mhp]; };
function stopCapture() { capture = null; stopPad?.(); stopPad = null; app.input.capture = null; }
const IN = {
	name(v) { app.me.name = clean(v); saveMe(); }, code(v, el) { const c = cleanCode(v); if (el.value.toUpperCase() !== c) el.value = c; },
	dspawn(v) { if (v !== '') app.poke((s) => { debugSpawn(s, +v); }); }, dfloor(v) { if (!v) return; const [f, r, e] = v.split(':').map(Number); app.poke((s) => { warp(s, f, r, e); }); }, dlag(v) { [fake.ms, fake.jitter, fake.loss] = v.split(':').map(Number); } };

export function init(a, root) {
	app = a; ui = root; ui.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (!b || b.disabled) return; app.audio.start(); app.audio.ui(['back', 'leave', 'kick'].includes(b.dataset.do) ? 2 : ['start', 'host', 'join', 'ready'].includes(b.dataset.do) ? 1 : 0); DO[b.dataset.do]?.(b.dataset.a); });
	ui.addEventListener('input', (e) => { const k = e.target.dataset.in; if (!k) return; if (IN[k]) IN[k](e.target.value, e.target); else { app.settings[k] = +e.target.value; saveSettings(); app.audioOn(); } });
	ui.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.dataset.in === 'code') DO.join(); else if (e.key === 'Enter' && e.target.dataset.in === 'name') e.target.blur(); });
	addEventListener('keydown', (e) => { if (app.input.on || app.input.capture || !e.key.startsWith('Arrow') || e.target.matches?.('input,select')) return; e.preventDefault(); move({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]); });
}
// Walk the menus with a gamepad or the arrow keys: go to the nearest button in that direction.
let padPrev = 0, padAt = 0, quietUntil = 0;
function move([dx, dy]) {
	const all = [...ui.querySelectorAll('button:not(:disabled),input')], cur = document.activeElement, r = all.includes(cur) ? cur.getBoundingClientRect() : null; if (!r) { (ui.querySelector('button.main:not(:disabled)') || all[0])?.focus(); return; }
	const cx = r.left + r.width / 2, cy = r.top + r.height / 2; let b = null, bd = 1e9; for (const el of all) { if (el === cur) continue; const q = el.getBoundingClientRect(), x = q.left + q.width / 2 - cx, y = q.top + q.height / 2 - cy, along = x * dx + y * dy, off = Math.abs(x * dy) + Math.abs(y * dx); if (along < 4) continue; const d = along + off * 2.5; if (d < bd) { bd = d; b = el; } } b?.focus(); b?.scrollIntoView({ block: 'nearest' });
}
export function padNav() {
	const p = app.input.pads()[0]; if (!p || app.input.on || app.input.capture || performance.now() < quietUntil) { padPrev = 255; return; } const on = (n) => p.buttons[n]?.pressed, x = p.axes[0], y = p.axes[1], v = (on(14) || x < -0.5 ? 1 : 0) | (on(15) || x > 0.5 ? 2 : 0) | (on(12) || y < -0.5 ? 4 : 0) | (on(13) || y > 0.5 ? 8 : 0) | (on(0) ? 16 : 0) | (on(1) ? 32 : 0) | (on(9) ? 64 : 0), now = performance.now(); let e = v & ~padPrev; if (v & 15 && now - padAt > 220) e |= v & 15; padPrev = v; if (!e) return; if (e & 15) padAt = now;
	const el = document.activeElement; if (e & 3 && el?.type === 'range') { el.value = +el.value + (e & 1 ? -5 : 5); el.dispatchEvent(new Event('input', { bubbles: true })); return; } if (e & 1) move([-1, 0]); else if (e & 2) move([1, 0]); else if (e & 4) move([0, -1]); else if (e & 8) move([0, 1]); if (e & 16) { if (ui.contains(el)) el.click(); else move([0, 1]); } if (e & 32) ui.querySelector('[data-do=back],[data-do=resume2]')?.click(); if (e & 64 && app.menu === 'pause') DO.resume2();
}
