export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const hyp = Math.hypot;
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const V = (x = 0, y = 0, z = 0) => ({ x, y, z });
export const add = (a, b, k = 1) => V(a.x + b.x * k, a.y + b.y * k, a.z + b.z * k);
export const sub = (a, b) => V(a.x - b.x, a.y - b.y, a.z - b.z);
export const len = (a) => Math.hypot(a.x, a.y, a.z);
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const qmul = (a, b) => ({ w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z, x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w });
export const qinv = (q) => ({ w: q.w, x: -q.x, y: -q.y, z: -q.z });
export const qyaw = (a) => ({ w: Math.cos(a / 2), x: 0, y: Math.sin(a / 2), z: 0 });
export const qaxis = (x, y, z, a) => { const s = Math.sin(a / 2); return { w: Math.cos(a / 2), x: x * s, y: y * s, z: z * s }; };
export function rot(q, v) { const tx = 2 * (q.y * v.z - q.z * v.y), ty = 2 * (q.z * v.x - q.x * v.z), tz = 2 * (q.x * v.y - q.y * v.x); return V(v.x + q.w * tx + q.y * tz - q.z * ty, v.y + q.w * ty + q.z * tx - q.x * tz, v.z + q.w * tz + q.x * ty - q.y * tx); }
export const upY = (q) => 1 - 2 * (q.x * q.x + q.z * q.z); // how upright: 1 standing, 0 on its side, -1 upside down
export const yawOf = (q) => Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x));
// yaw 0 looks to -z, like a Three.js camera
export const look = (yaw, pitch) => V(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
