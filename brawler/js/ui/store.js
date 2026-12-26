// What this browser remembers: settings, the locker, who you are, and a run you could carry on with.
const get = (k, d) => { try { const v = JSON.parse(localStorage.getItem('overtime.' + k)); return v ?? d; } catch { return d; } };
const put = (k, v) => { try { if (v === null) localStorage.removeItem('overtime.' + k); else localStorage.setItem('overtime.' + k, JSON.stringify(v)); } catch { /* private window: just don't remember */ } };
const id = () => { const a = new Uint32Array(3); crypto.getRandomValues(a); return [...a].map((x) => x.toString(36)).join(''); };

export const settings = { master: 80, music: 60, sfx: 85, crowd: 60, mute: false, shake: 100, calm: false, numbers: true, touch: 'auto', binds: {}, devs: ['all', 'right', 'pad0', 'pad1'], ...get('settings', {}) };
// Keys saved before the buttons changed would leave gaps and doubles: start those over.
export const BINDV = 2; if (settings.bindv !== BINDV) { settings.binds = {}; settings.bindv = BINDV; }
export const saveSettings = () => put('settings', settings);
export const locker = { tokens: 0, fighters: [0, 1, 2, 3], alts: [0], skins: [], modes: [], ...get('locker', {}) };
export const saveLocker = () => put('locker', locker);
const w = get('me', null); export const me = { pid: w?.pid || id(), name: w?.name || '', fresh: !w?.played, played: w?.played || 0, ch: w?.ch || 0, alt: w?.alt || 0, skin: w?.skin || 0 };
export const saveMe = () => put('me', me);
// Two tabs of the same browser are two people, so one can play against itself while testing.
try { const t = sessionStorage.getItem('overtime.tab'); if (t) me.pid = t; else { const live = get('tabs', 0); if (Date.now() - live < 4000) me.pid = id(); sessionStorage.setItem('overtime.tab', me.pid); } setInterval(() => put('tabs', Date.now()), 2000); put('tabs', Date.now()); } catch { /* no storage */ }
export const loadRun = () => get('run', null);
export const saveRun = (r) => put('run', r);
export const best = get('best', {}); export const saveBest = () => put('best', best);

export const MODELOCK = { endless: 20, rush: 30 };
export const FIGHTCOST = [0, 0, 0, 0, 40, 40, 60, 60];
export const has = { fighter: (i) => locker.fighters.includes(i), alt: (i) => locker.alts.includes(i), skin: (ch, s) => s === 0 || locker.skins.includes(ch + '.' + s), mode: (m) => !MODELOCK[m] || locker.modes.includes(m) };
export function buy(kind, key, cost) { if (locker.tokens < cost) return false; const l = { fighter: locker.fighters, alt: locker.alts, skin: locker.skins, mode: locker.modes }[kind]; if (l.includes(key)) return false; locker.tokens -= cost; l.push(key); saveLocker(); return true; }
