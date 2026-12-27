// How a move is written down: m(name, animation, startup, active, recovery, [x0, x1, y0, y1], damage, options)
// The box is pixels in front of the feet. The first tick that can hit is startup + 1. Speeds are pixels a tick * 10.
// Every option works for everybody:
//   lv    'H' high (default), 'L' low (crouch to block), 'O' overhead (stand to block)
//   st bs stun on hit and on block. kx ky push; ky sends a standing victim into the air. pop: ky for somebody already in the air.
//   hs    hit-stop. sh: shake, 0 to 3
//   rh n  hits again every n ticks, at most n times. fin: {what the last hit changes}
//   kd    ends in a knockdown. gb: bounces off the floor first (once a combo). spike: downwards speed
//   v     [[frame, speedX, speedY?], ...] own movement. land: lasts until the floor. hang: upward speed at the start in the air
//   inv   [from, to] can't be hit. low: the body is as low as a crouch
//   pr    [[frame, shot, x, y, vx, vy], ...] things thrown
//   jc    a hit can be cancelled into a jump. go n: from tick n, in a combo, anything may follow
//   both  the same move works in the air. fall: after a miss nothing works until the floor
//   grab  reaches for a throw; then / back: the slot that follows. air 1: only catches people in the air
//   ctr   [from, to] catches a hit, ans: the slot that answers
//   duo n  a hold that a friend breaks with n hits. pair: only blocked if everybody standing blocks at once.
//   shell [from, to] nothing gets through from the front, one hit from behind breaks it
//   pot   opens the pot (see 'pot' in a fighter), stake: puts this much in. cash: a hit pays the pot out
export const m = (n, an, su, ac, rc, box, dmg, o = {}) => ({ n, an, su, ac, rc, box, dmg, lv: 'H', st: 18, bs: 13, kx: 20, ky: 0, pop: 34, hs: 7, sh: 0, ...o });

// Slots. W1-W3 weak in a row, M, H, O forward + heavy, c.. crouching (cH the launcher), a.. in the air, T throw,
// TF TB forward and back, aT air throw, aTF what follows, SU super, aSU in the air, X what a counter answers.
export const RANK = { W1: 1, W2: 1, W3: 1, M: 2, H: 3, O: 3, cW: 1, cM: 2, cH: 3, aW: 1, aM: 2, aH: 3, T: 4, TF: 6, TB: 6, aT: 4, aTF: 6, SU: 5, aSU: 5, X: 4 };
// Specials: F circle forward, B circle back, D twice down, N twice down when nobody is in a combo; a..: in the air.
export const GROUPS = ['F', 'B', 'D', 'N', 'aF', 'aB', 'aD'];
