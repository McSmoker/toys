// A little help with the page, and the labels that float over the world.
export function el(tag, cls, html, on) { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; if (on) e.onclick = on; return e; }
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export class Labels { // put() every frame what should be there; what is not put goes away
	constructor(root) { this.root = root; this.m = new Map(); this.n = 0; }
	begin() { this.n++; }
	put(id, cls, x, y, html, s = 1) {
		let l = this.m.get(id);
		if (!l) { l = { e: el('div') }; this.m.set(id, l); this.root.append(l.e); }
		l.n = this.n; html = String(html);
		if (l.cls !== cls) { l.e.className = cls; l.cls = cls; }
		if (l.html !== html) { l.e.innerHTML = html; l.html = html; }
		const tr = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) scale(${Math.max(0, s).toFixed(3)})`;
		if (l.tr !== tr) { l.e.style.transform = tr; l.tr = tr; }
	}
	end() { for (const [id, l] of this.m) if (l.n !== this.n) { l.e.remove(); this.m.delete(id); } }
}
