// h('div.card.on', { onclick }, child, 'text', ...)
export function h(sel, ...kids) {
	const [tag, ...cls] = sel.split('.'), el = document.createElement(tag || 'div'); if (cls.length) el.className = cls.join(' ');
	for (const k of kids.flat()) { if (k === null || k === undefined || k === false) continue; if (typeof k === 'object' && !(k instanceof Node)) for (const [a, v] of Object.entries(k)) { if (a.startsWith('on') || a in el) el[a] = v; else el.setAttribute(a, v); } else el.append(k); }
	return el;
}
