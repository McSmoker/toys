// Instanced drawing: one draw call per kind of thing, however many there are. From Low Tide, without its fog and night.
import * as THREE from '../../vendor/three.module.js';

export function toyMaterial(o = {}) {
	const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
	m.onBeforeCompile = (s) => {
		s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec2 aExtra; attribute vec3 aTint; attribute vec2 aFx; varying vec2 vX; varying vec3 vTint; varying vec2 vFx;`)
			.replace('#include <begin_vertex>', `#include <begin_vertex>
vX = aExtra; vTint = aTint; vFx = aFx;`);
		s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vX; varying vec3 vTint; varying vec2 vFx;`)
			.replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.rgb = mix(diffuseColor.rgb, vTint, vX.x) * (1.0 - vFx.x * 0.8);`)
			.replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * vX.y * (1.0 - vFx.x);
outgoingLight = mix(outgoingLight, vec3(1.0, 0.97, 0.9), clamp(vFx.y, 0.0, 1.0) * 0.6); // never fully white: the team colour has to survive the flash
#include <opaque_fragment>`);
	};
	m.customProgramCacheKey = () => 'toy';
	return m;
}

export class Batch {
	constructor(scene, geo, mat, { max = 32, shadow = true, order = 0 } = {}) {
		this.scene = scene; this.src = geo; this.mat = mat; this.shadow = shadow; this.order = order; this.n = 0;
		this.make(max);
	}
	make(max) {
		const g = new THREE.BufferGeometry(), old = this.mesh;
		for (const k in this.src.attributes) g.setAttribute(k, this.src.attributes[k]);
		if (this.src.index) g.setIndex(this.src.index);
		this.tint = new Float32Array(max * 3); this.fx = new Float32Array(max * 2);
		const a = new THREE.InstancedBufferAttribute(this.tint, 3), b = new THREE.InstancedBufferAttribute(this.fx, 2);
		a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage);
		g.setAttribute('aTint', a); g.setAttribute('aFx', b);
		const m = new THREE.InstancedMesh(g, this.mat, max);
		m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
		m.frustumCulled = false; m.castShadow = this.shadow; m.receiveShadow = this.shadow; m.renderOrder = this.order; m.count = 0;
		if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array); this.tint.set(old.geometry.attributes.aTint.array); this.fx.set(old.geometry.attributes.aFx.array); this.scene.remove(old); old.dispose(); old.geometry.dispose(); }
		this.mesh = m; this.max = max; this.mtx = m.instanceMatrix.array; this.a = a; this.b = b;
		this.scene.add(m);
	}
	begin() { this.n = 0; }
	// forward (fx, fy, fz), up (ux, uy, uz), both unit length and at right angles
	put(x, y, z, fx, fy, fz, ux, uy, uz, sx, sy, sz, tint, dark, flash) {
		if (this.n >= this.max) this.make(this.max * 2);
		const i = this.n++, m = this.mtx, k = i * 16;
		m[k] = fx * sx; m[k + 1] = fy * sx; m[k + 2] = fz * sx; m[k + 3] = 0;
		m[k + 4] = ux * sy; m[k + 5] = uy * sy; m[k + 6] = uz * sy; m[k + 7] = 0;
		m[k + 8] = (fy * uz - fz * uy) * sz; m[k + 9] = (fz * ux - fx * uz) * sz; m[k + 10] = (fx * uy - fy * ux) * sz; m[k + 11] = 0;
		m[k + 12] = x; m[k + 13] = y; m[k + 14] = z; m[k + 15] = 1;
		if (tint) { this.tint[i * 3] = tint[0]; this.tint[i * 3 + 1] = tint[1]; this.tint[i * 3 + 2] = tint[2]; }
		this.fx[i * 2] = dark || 0; this.fx[i * 2 + 1] = flash || 0;
	}
	yaw(x, y, z, a, s, tint, dark, flash, sy) { this.put(x, y, z, Math.cos(a), 0, Math.sin(a), 0, 1, 0, s, sy ?? s, s, tint, dark, flash); }
	end() {
		this.mesh.count = this.n; this.mesh.visible = this.n > 0;
		if (!this.n) return;
		const im = this.mesh.instanceMatrix;
		im.clearUpdateRanges(); im.addUpdateRange(0, this.n * 16); im.needsUpdate = true;
		this.a.clearUpdateRanges(); this.a.addUpdateRange(0, this.n * 3); this.a.needsUpdate = true;
		this.b.clearUpdateRanges(); this.b.addUpdateRange(0, this.n * 2); this.b.needsUpdate = true;
	}
	dispose() { this.scene.remove(this.mesh); this.mesh.dispose(); this.mesh.geometry.dispose(); }
}
