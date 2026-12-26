// How a move is written down.
// m(name, anim, startup, active, recovery, [x0, x1, y0, y1], damage, reaction, pushX, pushY, options)
// Boxes are pixels in front of the feet. Pushes are pixels a tick * 10.
// Reactions: L flinch, H stagger, U launch, K knock away, S spike (floor bounce), W blast (wall bounce), D dizzy, T trapped in
//   a bubble, G grab, N nothing.
// Options, all of them for anybody:
//   v:[[frame, speedX*10, speedY*10?]] own movement, z depth reach, rh hits again every n ticks, i:[from,to] can't be hit,
//   ar:[from,to] doesn't flinch, pr:[[frame, shot, x, y, vx*10, vy*10]], fx status (wet shock burn cold), hs extra hit-stop,
//   air 1 only in the air, land goes on until the floor, wv shockwave radius, pull toward, heal, buff ticks,
//   ctr counter window and rip the answer, fin the last hit [reaction, dmg, x, y], bounce back up off whoever it hits,
//   bounceoff turns round at walls, float falls slowly, vd damage in versus in percent.
//   jc a hit can be cancelled into a jump. both: this special is the same in the air. hang: upward speed when it starts in the
//   air. fall: if it missed, nothing works until landing. cross: turn to face the nearest foe at the end. cmd: a grab that
//   can't be blocked, then: the throw that follows by itself. club: swings whoever is being held. setoff: own gadgets go
//   off. hop: bounces off the floor this many more times. soak: leaves puddles along the way. as: counts as a weak 1, medium 2 or heavy 3 hit for what may follow. drag: takes whoever it hits along, in percent of own speed.
//   thr: how a follow-up throws, as in TF TB TS.
export const m = (n, an, su, ac, rc, b, d, r, kx, ky, o) => ({ n, an, su, ac, rc, b, d, r, kx, ky, ...o });
// Everything but the specials. W weak (they chain in order), WE what mashing ends in, M medium, H heavy, HU up and heavy,
// BK somebody behind, RW RH running, AW AM AH in the air, AT air throw, GR grab, PM TF TB TS CL while holding, SU super,
// DA out of a dodge, WK getting up,
// X1 X2 X3 what a grab special goes on to, C1 C2 C3 what a counter answers with.
export const SLOTS = 'W1 W2 W3 W4 WE M1 M2 H1 HU BK RW RH AW1 AW2 AW3 AW4 AM AH AT GR PM CL TF TB TS SU DA WK X1 X2 X3 C1 C2 C3'.split(' ');
// Specials: circle forward, circle back, twice down, each [weak, medium, heavy]; a: the version in the air.
export const GROUPS = ['F', 'B', 'D', 'aF', 'aB', 'aD'];
