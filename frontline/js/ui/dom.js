// Tiny helper for building the page: el('div.card#id', { onclick }, child, 'text')
export function el(spec, attrs, ...kids) {
	const [, tag, rest] = /^([a-z0-9]*)(.*)$/.exec(spec), e = document.createElement(tag || 'div');
	for (const m of rest.matchAll(/([.#])([\w-]+)/g)) m[1] === '.' ? e.classList.add(m[2]) : (e.id = m[2]);
	if (attrs) for (const k in attrs) { const v = attrs[k]; if (v === undefined || v === null || v === false) continue; if (k === 'style') e.style.cssText = v; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
	e.append(...kids.flat(9).filter((k) => k !== null && k !== undefined && k !== false && k !== ''));
	return e;
}
export const clock = (sec) => { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'); };
export function set(node, text) { if (node._v !== text) { node._v = text; node.textContent = text; } }
export function css(node, k, v) { const q = '_s' + k; if (node[q] !== v) { node[q] = v; node.style.setProperty(k, v); } }
export function cls(node, k, on) { const q = '_c' + k; on = !!on; if (node[q] !== on) { node[q] = on; node.classList.toggle(k, on); } }
