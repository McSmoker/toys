// One way of lighting everything: dusk above, blue below, four torches, one warm lamp, and water that swallows it all.
// Every material here shares the uniforms in U, so terrain, divers, dust and blood always agree about the light.
import * as THREE from 'three';
import { N } from '../data/numbers.js';

const four = (f) => [0, 1, 2, 3].map(f);
export const U = {
	uTime: { value: 0 }, uLate: { value: 0 }, uUnder: { value: 0 }, uBright: { value: 0 }, uCamY: { value: 0 }, uHush: { value: 0 }, uReach: { value: 1 },
	uTP: { value: four(() => new THREE.Vector3()) }, uTD: { value: four(() => new THREE.Vector3(0, 0, -1)) }, uTI: { value: [0, 0, 0, 0] },
	uLamp: { value: new THREE.Vector3() }, uLampI: { value: 1 }, uSun: { value: new THREE.Vector3(-0.62, 0.075, -0.78).normalize() },
};
const CONE = Math.cos(N.torchCone), CORE = Math.cos(N.torchCone * 0.42);
export const COMMON = /* glsl */ `
uniform float uTime, uLate, uUnder, uBright, uCamY, uLampI, uReach; uniform vec3 uTP[4], uTD[4], uLamp, uSun; uniform float uTI[4];
float hash1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash1(i), hash1(i+vec2(1,0)), f.x), mix(hash1(i+vec2(0,1)), hash1(i+vec2(1,1)), f.x), f.y); }
float daylight(float y){ return max(uBright * .75, exp(min(y, 0.) / 15.) * (1. - .8 * uLate)); }
// the colour of the water itself, looking along d from depth y
vec3 waterCol(vec3 d, float y){
	float b = daylight(y); vec3 abyss = vec3(.0011, .0034, .0068), sea = mix(vec3(.02, .15, .25), vec3(.05, .42, .5), smoothstep(.12, .7, b));
	float up = d.y * .5 + .5; vec3 c = mix(abyss, sea, b * (.3 + 1.25 * up * up));
	c += vec3(.55, .42, .24) * pow(max(d.y, 0.), 3.) * b * b * .8; c += vec3(.5, .2, .06) * pow(max(dot(normalize(d + vec3(0, .55, 0)), uSun), 0.), 6.) * b * b * .35; return c;
}
vec3 skyCol(vec3 d){
	float h = max(d.y, 0.), s = max(dot(d, uSun), 0.); vec3 low = mix(vec3(1.0, .36, .1), vec3(.05, .07, .13), smoothstep(.15, .95, uLate)), mid = mix(vec3(.42, .2, .26), vec3(.02, .03, .07), smoothstep(.1, .9, uLate)), top = mix(vec3(.05, .07, .17), vec3(.006, .009, .024), uLate);
	float noon = 1. - smoothstep(0., .3, uLate); low = mix(low, vec3(1., .66, .36), noon * .7); mid = mix(mid, vec3(.52, .5, .54), noon * .8); top = mix(top, vec3(.13, .27, .46), noon * .85); // it is still afternoon when you leave
	vec3 c = mix(low, mid, smoothstep(0., .2, h)); c = mix(c, top, smoothstep(.12, .75, h)); c += vec3(1., .42, .12) * (pow(s, 7.) * .55 + pow(s, 90.) * 1.6) * (1. - smoothstep(.2, .8, uLate)); return c;
}
float beam(int i, vec3 p, out vec3 L){ if (uTI[i] < .004) { L = vec3(0.); return 0.; } vec3 v = p - uTP[i]; float d = length(v); L = -v / max(d, .001); if (i == 0) d /= uReach; float c = dot(-L, uTD[i]); return uTI[i] * (smoothstep(${CONE.toFixed(4)}, ${CORE.toFixed(4)}, c) + .035 * smoothstep(.2, 1., c)) * exp(-d * .085) / (.35 + d * .16); }
vec3 torchCol = vec3(1., .93, .78);
float torches(vec3 p){ float a = 0.; vec3 L; for (int i = 0; i < 4; i++) a += beam(i, p, L); return a; }
// light hanging in your own beam
vec3 haze(vec3 d, float dist){ float c = dot(d, uTD[0]); return (1. - .93 * smoothstep(.02, .3, daylight(uCamY))) * torchCol * vec3(.45, .85, 1.) * uTI[0] * .021 * pow(smoothstep(${(CONE - 0.05).toFixed(4)}, 1., c), 1.5) * (1. - exp(-dist * .3)) * uUnder; }
vec3 veil(vec3 c, vec3 p, vec3 cam){
	vec3 v = p - cam; float d = length(v); v /= max(d, .001);
	if (uUnder > .5) { vec3 keep = exp(-d * vec3(.115, .062, .055) * (1. - .4 * uBright)); return c * keep + waterCol(v, cam.y) * (1. - keep.b) + haze(v, d); }
	return mix(c, skyCol(normalize(vec3(v.x, .03, v.z))) * .75, 1. - exp(-d * .0032));
}
vec3 finish(vec3 c, vec2 px){ c = c / (1. + max(c.r, max(c.g, c.b)) * .22); return c + (hash1(px + fract(uTime) * 61.) - .5) * .0011; }
`;
const VERT = /* glsl */ `
#include <common>
attribute vec3 color; attribute float glow; varying vec3 vW, vN, vC; varying float vG;
#ifdef FISHY
attribute vec4 swim; // phase, strength, scale, light
#endif
#ifdef SWAY
uniform float uTime;
#endif
void main(){ vec3 p = position, n = normal; vC = color; vG = glow;
#ifdef FISHY
	float back = smoothstep(-.35, .6, p.z); p.x += sin(swim.x - p.z * 3.6) * swim.y * back * .3; vG *= swim.w;
#endif
#ifdef USE_INSTANCING
	#ifdef SWAY
	p.x += sin(uTime * .9 + instanceMatrix[3].x + instanceMatrix[3].z) * p.y * p.y * SWAY;
	#endif
	#ifdef USE_INSTANCING_COLOR
	vC *= instanceColor;
	#endif
	mat4 m = modelMatrix * instanceMatrix;
#else
	mat4 m = modelMatrix;
#endif
	vec4 w = m * vec4(p, 1.); vW = w.xyz; vN = mat3(m) * n; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG = /* glsl */ `
varying vec3 vW, vN, vC; varying float vG; uniform vec3 uTint; uniform float uAlpha, uGlow; ${COMMON}
float ripple(vec2 p){ p *= .55; float a = 0., t = uTime * .55; a += sin(p.x * 2.1 + t + 1.7 * sin(p.y * 1.3 - t * .7)); a += sin(p.y * 2.4 - t * 1.1 + 1.5 * sin(p.x * 1.7 + t * .6)); return pow(1. - abs(a) * .5, 5.); }
void main(){
#ifdef SMOOTH
	vec3 n = normalize(vN);
#else
	vec3 n = normalize(cross(dFdx(vW), dFdy(vW)));
#endif
	if (dot(n, cameraPosition - vW) < 0.) n = -n;
	vec3 base = vC * uTint, light;
	if (vW.y < 0.) { float b = daylight(vW.y); light = mix(vec3(.0035, .009, .015), mix(vec3(.06, .34, .46), vec3(1.15, 1.3, 1.05), smoothstep(.16, .62, b)), b) * (.42 + .58 * (n.y * .5 + .5)) * 1.9; light += vec3(.9, .75, .45) * ripple(vW.xz + vW.y * .3) * max(n.y, 0.) * smoothstep(.25, .8, b) * 1.1; }
	else { float s = 1. - smoothstep(.2, .85, uLate); light = mix(mix(vec3(.05, .06, .11), vec3(.34, .24, .27), s), vec3(.55, .52, .52), .7 * (1. - smoothstep(0., .3, uLate))) * (.5 + .5 * n.y) + vec3(1.5, .62, .24) * max(dot(n, uSun), 0.) * s + vec3(.012, .016, .03) + uBright * .5; }
	vec3 q = uLamp - vW; float ld = length(q); light += vec3(1., .58, .25) * uLampI * (max(dot(n, q / ld), 0.) * .8 + .2) / (.6 + ld * ld * .22) * (vW.y < 0. ? .35 : 1.) * 2.2;
	for (int i = 0; i < 4; i++) { vec3 L; float a = beam(i, vW, L); light += torchCol * a * (max(dot(n, L), 0.) * .85 + .15) * 3.1; }
	vec3 c = base * light + base * vG * uGlow;
	c = veil(c, vW, cameraPosition); gl_FragColor = vec4(finish(c, gl_FragCoord.xy), uAlpha);
	#include <colorspace_fragment>
}`;
// o: { fishy, sway, smooth, alpha, tint, glow, side }
export function lit(o = {}) {
	const defines = {}; if (o.fishy) defines.FISHY = 1; if (o.sway) defines.SWAY = o.sway.toFixed(3); if (o.smooth) defines.SMOOTH = 1;
	return new THREE.ShaderMaterial({ defines, vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...U, uTint: { value: new THREE.Color(o.tint ?? 0xffffff) }, uAlpha: { value: o.alpha ?? 1 }, uGlow: { value: o.glow ?? 1 } }, transparent: (o.alpha ?? 1) < 1, side: o.side ?? THREE.DoubleSide });
}
// ---- putting shapes together: every piece gets a colour and a glow, then becomes one geometry
const col = new THREE.Color();
export function piece(g, c, { at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], glow = 0, c2 = null, paint = null } = {}) {
	g = g.index ? g.toNonIndexed() : g; g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(...(typeof scale === 'number' ? [scale, scale, scale] : scale)))); const p = g.attributes.position, n = p.count, C = new Float32Array(n * 3), G = new Float32Array(n).fill(glow), a = new THREE.Color(c), b = new THREE.Color(c2 ?? c); g.computeBoundingBox(); const lo = g.boundingBox.min.y, hi = g.boundingBox.max.y;
	for (let i = 0; i < n; i++) { if (paint) col.set(paint(p.getX(i), p.getY(i), p.getZ(i))); else col.copy(b).lerp(a, hi > lo ? (p.getY(i) - lo) / (hi - lo) : 1); C[i * 3] = col.r; C[i * 3 + 1] = col.g; C[i * 3 + 2] = col.b; }
	g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('glow', new THREE.BufferAttribute(G, 1)); if (!g.attributes.normal) g.computeVertexNormals(); return g;
}
export function join(list) {
	const out = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['normal', 3], ['color', 3], ['glow', 1]]) { const n = list.reduce((a, g) => a + g.attributes[k].array.length, 0), arr = new Float32Array(n); let at = 0; for (const g of list) { arr.set(g.attributes[k].array, at); at += g.attributes[k].array.length; } out.setAttribute(k, new THREE.BufferAttribute(arr, s)); } return out;
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n), ball = (r, a = 9, b = 7) => new THREE.SphereGeometry(r, a, b), cone = (r, h, n = 7) => new THREE.ConeGeometry(r, h, n);
export function tri(...pts) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts.flat()), 3)); g.computeVertexNormals(); return g; }
