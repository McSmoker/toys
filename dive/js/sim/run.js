// A run: five days with the same four people. Money and gear stay, whatever happened to you out there. A night reads the run
// when it starts and settles into it when the crates are open; between days, buying and being ready are actions like any other.
import { DAYS, GEAR } from '../data/gear.js';

export const createRun = (n = 4) => ({ day: 1, days: DAYS, bank: Array(n).fill(0), earned: Array(n).fill(0), gear: Array.from({ length: n }, () => ({})), ready: Array(n).fill(false), wins: Array(n).fill(0) });
// The money of one day. What you spend later does not count against you: earned only goes up.
export function settle(run, end) { end.sums.forEach((v, i) => { run.bank[i] += v; run.earned[i] += v; }); if (end.home.length) for (const i of end.winners) run.wins[i]++; run.ready.fill(false); }
export const lastDay = (run) => run.day >= run.days;
export const priceOf = (run, i, id) => { const g = GEAR.find((x) => x.id === id); return g ? g.price[run.gear[i][id] || 0] ?? null : null; }; // null: nothing better to be had
export function buy(run, i, id) { const p = priceOf(run, i, id); if (p === null || lastDay(run) || run.ready[i] || run.bank[i] < p) return false; run.bank[i] -= p; run.gear[i][id] = (run.gear[i][id] || 0) + 1; return true; }
export const allReady = (run) => run.ready.every(Boolean);
export const nextDay = (run) => ({ ...structuredClone(run), day: run.day + 1, ready: run.ready.map(() => false) });
export const leaders = (run) => { const top = Math.max(...run.earned); return top > 0 ? run.earned.flatMap((v, i) => (v === top ? [i] : [])) : []; };
