// Shared by all five template previews: sample wardrobe, dressing logic, drag and drop.
// Layout, type, colour and motion live in each template.
const A = new URL('../assets/garments/', import.meta.url).href;
export const src = (n, map) => `${A}${n}${map ? '.' + map : ''}.webp`;

// box: where the piece sits on the studio form, in the form's own 1000 x 2000 frame.
export const FRAME = [150, 40, 700, 1740];
export const FORM_BOX = [215, 50, 570, 1720];
const T = (id, name, slot, kind, group, colour, hex, fabric, fit, season, wears, last, box, z, more = {}) => ({ id, name, slot, kind, group, colour, hex, fabric, fit, season, wears, last, box, z, worn: id, ...more });
export const ITEMS = [
  T('coat', 'Camel overcoat', 'outer', 'Coat', 'Outerwear', 'Camel', '#b0885a', 'Wool', 'Relaxed', 'Winter', 14, 'Yesterday', [240, 280, 520, 980], 60, { worn: 'coat_front' }),
  T('leather', 'Leather jacket', 'outer', 'Leather jacket', 'Outerwear', 'Black', '#1f1e21', 'Lambskin', 'Regular', 'Autumn', 31, '3 days ago', [245, 280, 510, 590], 60, { worn: 'leather_front' }),
  T('blazer', 'Navy blazer', 'outer', 'Blazer', 'Outerwear', 'Navy', '#2a3043', 'Wool suiting', 'Regular', 'All year', 9, '12 Oct', [245, 280, 510, 640], 60, { worn: 'blazer_front' }),
  T('hoodie', 'Grey marl hoodie', 'mid', 'Hoodie', 'Tops', 'Grey', '#8f9093', 'Fleece', 'Oversized', 'Winter', 42, 'Monday', [235, 215, 530, 675], 50),
  T('knit', 'Cream crew knit', 'mid', 'Sweater', 'Tops', 'Cream', '#ddd2bd', 'Lambswool', 'Relaxed', 'Winter', 18, 'Last week', [240, 290, 520, 600], 50),
  T('shirt', 'Blue Oxford shirt', 'shirt', 'Shirt', 'Tops', 'Pale blue', '#a9c0dc', 'Cotton Oxford', 'Regular', 'All year', 27, 'Tuesday', [245, 285, 510, 640], 40),
  T('tee', 'White heavy tee', 'base', 'T-shirt', 'Tops', 'White', '#ece9e2', 'Cotton jersey', 'Regular', 'Summer', 55, 'Today', [275, 300, 450, 590], 30),
  T('teeblack', 'Black heavy tee', 'base', 'T-shirt', 'Tops', 'Black', '#26262a', 'Cotton jersey', 'Regular', 'Summer', 48, 'Sunday', [275, 300, 450, 590], 30),
  T('jeans', 'Wide indigo jeans', 'bottom', 'Baggy jeans', 'Bottoms', 'Indigo', '#3f587f', 'Selvedge denim', 'Baggy', 'All year', 61, 'Today', [325, 770, 350, 940], 20),
  T('trousers', 'Charcoal trousers', 'bottom', 'Trousers', 'Bottoms', 'Charcoal', '#4a4a4e', 'Wool suiting', 'Relaxed', 'All year', 12, '12 Oct', [330, 770, 340, 940], 20),
  T('cargo', 'Olive cargos', 'bottom', 'Cargo pants', 'Bottoms', 'Olive', '#6b6a4c', 'Cotton twill', 'Baggy', 'Autumn', 23, 'Friday', [310, 770, 380, 940], 20),
  T('sneakers', 'White sneakers', 'shoes', 'Sneakers', 'Footwear', 'White', '#e8e6e1', 'Leather', 'Regular', 'All year', 74, 'Today', [385, 1600, 230, 175], 10, { worn: 'sneakers_front' }),
  T('boots', 'Brown lace boots', 'shoes', 'Boots', 'Footwear', 'Brown', '#5a3a26', 'Leather', 'Regular', 'Winter', 20, 'Yesterday', [385, 1600, 230, 175], 10, { worn: 'boots_front' }),
  T('loafers', 'Black loafers', 'shoes', 'Loafers', 'Footwear', 'Black', '#1d1a19', 'Polished leather', 'Regular', 'All year', 8, '12 Oct', [385, 1600, 230, 175], 10, { worn: 'loafers_front' }),
  T('scarf', 'Sage wool scarf', 'neck', 'Scarf', 'Accessories', 'Sage', '#8b8f86', 'Wool', 'One size', 'Winter', 11, 'Yesterday', [395, 270, 210, 560], 65),
  T('beanie', 'Oxblood beanie', 'head', 'Beanie', 'Accessories', 'Oxblood', '#7c2f2c', 'Rib knit', 'One size', 'Winter', 16, 'Monday', [410, 40, 180, 130], 70),
  T('sunglasses', 'Black sunglasses', 'eyes', 'Sunglasses', 'Accessories', 'Black', '#1b1513', 'Acetate', 'One size', 'Summer', 33, 'Sunday', [425, 125, 150, 60], 72),
  T('watch', 'Steel dress watch', 'wrist', 'Watch', 'Accessories', 'Steel', '#c3c4c7', 'Steel, leather', 'One size', 'All year', 88, 'Today', [675, 772, 38, 76], 28),
  T('bag', 'Tan leather tote', 'hand', 'Bag', 'Accessories', 'Tan', '#8a5a37', 'Leather', 'One size', 'All year', 37, 'Yesterday', [196, 884, 180, 196], 75),
];
export const byId = Object.fromEntries(ITEMS.map(i => [i.id, i]));
export const GROUPS = ['Outerwear', 'Tops', 'Bottoms', 'Footwear', 'Accessories'];
export const LOOKS = [
  { name: 'Gallery opening', tags: ['Date', 'Winter'], ids: ['coat', 'knit', 'trousers', 'boots', 'scarf'], why: 'Camel and cream sit close together, so the charcoal does the contrast work.' },
  { name: 'Friday lecture', tags: ['College', 'Casual'], ids: ['leather', 'hoodie', 'jeans', 'sneakers'], why: 'Grey marl softens the leather, and the wide denim balances a short jacket.' },
  { name: 'Quiet office', tags: ['Formal', 'Minimalist'], ids: ['blazer', 'shirt', 'trousers', 'loafers', 'watch'], why: 'Pale blue under navy, one dark trouser, and the steel watch as the only shine.' },
  { name: 'Weekend walk', tags: ['Streetwear', 'Winter'], ids: ['hoodie', 'cargo', 'sneakers', 'beanie'], why: 'Olive and oxblood are near-opposites, both muted, so neither shouts.' },
];
export const el = (tag, props = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k === 'class' ? e.className = v : k === 'style' ? e.style.cssText = v : k.startsWith('on') ? e.addEventListener(k.slice(2), v) : k in e && typeof v !== 'string' ? e[k] = v : e.setAttribute(k, v); e.append(...kids.flat().filter(x => x != null)); return e; };
export const img = (it, extra = {}) => el('img', { src: src(it.id), alt: it.name, draggable: 'false', decoding: 'async', ...extra });
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const embedded = new URLSearchParams(location.search).has('embed');

const live = el('div', { 'aria-live': 'polite', style: 'position:fixed;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)' }); document.body.append(live);
export const say = t => { live.textContent = t; };

/** Outfit state: one piece per slot, per-piece adjustments, undo and redo. */
export class Outfit extends EventTarget {
  constructor(ids = []) { super(); this.worn = {}; this.adj = {}; this.past = []; this.future = []; ids.forEach(i => this.worn[byId[i].slot] = i); this.first = this.snap(); }
  snap() { return JSON.stringify([this.worn, this.adj]); }
  load(s) { [this.worn, this.adj] = JSON.parse(s); this.emit(); }
  emit(detail) { this.dispatchEvent(new CustomEvent('change', { detail })); }
  commit(fn, detail) { const b = this.snap(); fn(); if (this.snap() === b) return; this.past.push(b); this.future = []; this.emit(detail); }
  get items() { return Object.values(this.worn).map(i => byId[i]).sort((a, b) => this.z(b) - this.z(a)); }
  z(it) { return it.z + (this.adj[it.id]?.z || 0); }
  has(id) { return this.worn[byId[id].slot] === id; }
  wear(id) { const it = byId[id]; if (this.has(id)) return; const old = this.worn[it.slot]; this.commit(() => { this.worn[it.slot] = id; }, { on: id }); say(old ? `${it.name} on, ${byId[old].name} off` : `${it.name} on`); }
  remove(id) { this.commit(() => { delete this.worn[byId[id].slot]; delete this.adj[id]; }, { off: id }); say(`${byId[id].name} off`); }
  toggle(id) { this.has(id) ? this.remove(id) : this.wear(id); }
  wearAll(ids) { this.commit(() => { this.worn = {}; this.adj = {}; ids.forEach(i => this.worn[byId[i].slot] = i); }); }
  adjust(id, patch, live) { const f = () => { this.adj[id] = { x: 0, y: 0, s: 1, r: 0, z: 0, ...this.adj[id], ...patch }; }; live ? (f(), this.emit()) : this.commit(f); }
  shift(id, dir) { const L = this.items, i = L.findIndex(x => x.id === id), o = L[i - dir]; if (!o) return; this.adjust(id, { z: this.z(o) + dir * .5 - byId[id].z }); say(`${byId[id].name} moved ${dir > 0 ? 'above' : 'below'} ${o.name}`); }
  undo() { if (!this.past.length) return; this.future.push(this.snap()); this.load(this.past.pop()); say('Undone'); }
  redo() { if (!this.future.length) return; this.past.push(this.snap()); this.load(this.future.pop()); say('Redone'); }
  reset() { this.commit(() => { [this.worn, this.adj] = JSON.parse(this.first); }); say('Outfit reset'); }
}
/** Draws an outfit on the studio form with plain images. */
export class Figure {
  constructor(host, outfit, { frame = FRAME, movable = false, onpick } = {}) {
    this.host = host; this.outfit = outfit; this.frame = frame; this.nodes = {}; host.classList.add('figure'); host.style.aspectRatio = `${frame[2]} / ${frame[3]}`; host.style.position ||= 'relative';
    host.append(this.place(el('img', { src: src('form'), alt: 'Studio form', draggable: 'false' }), FORM_BOX, 0)); this.movable = movable; this.onpick = onpick;
    outfit.addEventListener('change', e => this.draw(e.detail)); this.draw();
  }
  place(n, b, z, a = {}) { const [fx, fy, fw, fh] = this.frame; n.style.cssText = `position:absolute;left:${(b[0] - fx + (a.x || 0)) / fw * 100}%;top:${(b[1] - fy + (a.y || 0)) / fh * 100}%;width:${b[2] / fw * 100}%;height:${b[3] / fh * 100}%;z-index:${Math.round(z * 10)};transform:rotate(${a.r || 0}deg) scale(${a.s || 1});max-width:none;pointer-events:none;user-select:none`; return n; }
  draw(d = {}) {
    const keep = new Set(); for (const it of this.outfit.items) { keep.add(it.id); let n = this.nodes[it.id]; if (!n) { n = this.nodes[it.id] = el('img', { src: src(it.worn), alt: it.name, draggable: 'false' }); this.host.append(n); if (d?.on === it.id && !reduced) n.animate([{ opacity: 0, translate: '0 -14px' }, { opacity: 1, translate: '0 0' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' }); } this.place(n, it.box, this.outfit.z(it), this.outfit.adj[it.id]); }
    for (const id in this.nodes) if (!keep.has(id)) { this.nodes[id].remove(); delete this.nodes[id]; }
  }
}
/** Pointer drag with a ghost image. A plain click or Enter does the same job. */
export function draggable(node, id, { target, drop, tap, axis }) {
  node.style.touchAction = axis === 'x' ? 'pan-x' : axis === 'y' ? 'pan-y' : 'none'; let moved = false;
  node.addEventListener('dragstart', e => e.preventDefault());
  node.addEventListener('pointerdown', e => {
    if (e.button) return; const sx = e.clientX, sy = e.clientY, im = node.querySelector('img') || node, r = im.getBoundingClientRect(); let g; moved = false;
    const mv = ev => { if (!g && Math.hypot(ev.clientX - sx, ev.clientY - sy) > 8) { moved = true; g = el('img', { src: src(id), alt: '', style: `position:fixed;left:0;top:0;height:${Math.min(320, Math.max(150, r.height))}px;z-index:9999;pointer-events:none;filter:drop-shadow(0 18px 22px rgba(0,0,0,.28))` }); document.body.append(g); document.documentElement.classList.add('dragging'); } if (g) { ev.preventDefault(); g.style.transform = `translate(${ev.clientX}px,${ev.clientY}px) translate(-50%,-40%) rotate(${Math.max(-8, Math.min(8, ev.movementX))}deg)`; target?.classList.toggle('drop', over(ev)); } };
    const over = ev => { const t = target?.getBoundingClientRect(); return t && ev.clientX > t.left && ev.clientX < t.right && ev.clientY > t.top && ev.clientY < t.bottom; };
    const up = ev => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); document.documentElement.classList.remove('dragging'); target?.classList.remove('drop'); if (g) { g.remove(); if (ev.type === 'pointerup' && (!target || over(ev))) drop(id, ev); setTimeout(() => moved = false); } };
    addEventListener('pointermove', mv, { passive: false }); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
  node.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); return; } (tap || drop)(id, e); });
}
/** Simple view router: buttons with data-go, sections with data-view. */
export function router(onchange) {
  const views = [...document.querySelectorAll('[data-view]')], names = views.map(v => v.dataset.view);
  const go = (n, push = true) => { if (!names.includes(n)) n = names[0]; const swap = () => { views.forEach(v => v.hidden = v.dataset.view !== n); document.querySelectorAll('[data-go]').forEach(b => b.dataset.go === n ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')); document.body.dataset.at = n; scrollTo(0, 0); onchange?.(n); }; if (push) history.replaceState(null, '', '#' + n); swap(); };
  document.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) { e.preventDefault(); go(b.dataset.go); } }); addEventListener('hashchange', () => go(location.hash.slice(1), false));
  go(location.hash.slice(1) || names[0], false); return go;
}
export function note(text) { document.querySelector('.kit-note')?.remove(); const n = el('div', { class: 'kit-note', role: 'status' }, text); document.body.append(n); setTimeout(() => n.remove(), 4200); }
export const laterRender = () => note('Realistic AI render arrives in Phase 4. What you see now is a placement preview.');
const ic = d => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('width', 18); s.setAttribute('height', 18); s.setAttribute('aria-hidden', 'true'); s.innerHTML = `<path d="${d}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"/>`; return s; };
export const icons = { up: () => ic('M10 16V4M5 9l5-5 5 5'), down: () => ic('M10 4v12M5 11l5 5 5-5'), off: () => ic('M5 5l10 10M15 5L5 15'), undo: () => ic('M7 4L3 8l4 4M3 8h9a5 5 0 010 9H8'), redo: () => ic('M13 4l4 4-4 4M17 8H8a5 5 0 000 9h4'), reset: () => ic('M16 10a6 6 0 11-2-4.500M16 3v4h-4') };
export const iconBtn = (name, label, fn) => el('button', { class: 'ib', type: 'button', 'aria-label': label, title: label, onclick: fn }, icons[name]());
export const historyBar = (o, host) => { const u = iconBtn('undo', 'Undo', () => o.undo()), r = iconBtn('redo', 'Redo', () => o.redo()), x = iconBtn('reset', 'Reset outfit', () => o.reset()); const f = () => { u.disabled = !o.past.length; r.disabled = !o.future.length; }; o.addEventListener('change', f); f(); host.append(u, r, x); };
/** Layer list with order, removal and placement sliders. */
export function layerPanel(host, o, { sliders = true } = {}) {
  let sel = null; const list = el('ol', { class: 'layers' }), adj = el('div', { class: 'adjust' }); host.append(list, adj);
  const draw = () => {
    if (!sel || !o.has(sel)) sel = o.items[0]?.id; const focus = document.activeElement?.dataset?.k;
    list.replaceChildren(...o.items.map(it => { const b = (n, l, f, k) => { const x = iconBtn(n, `${l} ${it.name}`, f); x.dataset.k = it.id + k; return x; }; return el('li', { class: it.id === sel ? 'on' : '' }, el('button', { class: 'pick', type: 'button', 'aria-pressed': String(it.id === sel), onclick: () => { sel = it.id; draw(); sliderDraw(); } }, el('span', { class: 'th' }, img(it, { alt: '' })), el('span', {}, it.name)), b('up', 'Move up', () => o.shift(it.id, 1), 'u'), b('down', 'Move down', () => o.shift(it.id, -1), 'd'), b('off', 'Take off', () => o.remove(it.id), 'x')); }));
    if (!o.items.length) list.append(el('li', { class: 'none' }, 'Nothing on yet. Drag a piece onto the form, or click it.')); if (focus) list.querySelector(`[data-k="${focus}"]`)?.focus();
  };
  const sliderDraw = () => { if (!sliders || !sel || !o.has(sel)) return adj.replaceChildren(); const a = { x: 0, y: 0, s: 1, r: 0, ...o.adj[sel] }; adj.replaceChildren(el('p', { class: 'adj-t' }, `Adjust ${byId[sel].name.toLowerCase()}`), ...[['Left and right', 'x', -60, 60, 1], ['Up and down', 'y', -80, 80, 1], ['Size', 's', .8, 1.25, .01], ['Turn', 'r', -15, 15, .5]].map(([l, k, mn, mx, st]) => el('label', {}, el('span', {}, l), el('input', { type: 'range', min: String(mn), max: String(mx), step: String(st), value: String(a[k]), onpointerdown: () => { o.past.push(o.snap()); o.future = []; }, oninput: e => o.adjust(sel, { [k]: +e.target.value }, true) })))); };
  let last; o.addEventListener('change', () => { draw(); const k = sel + o.has(sel || 'coat'); if (k !== last) { last = k; sliderDraw(); } }); draw(); sliderDraw();
}
/** Body landmarks of the studio form. With a real photo these come from pose detection. */
export const POINTS = { 'Left shoulder': [362, 372], 'Right shoulder': [638, 372], 'Left elbow': [336, 600], 'Right elbow': [664, 600], 'Left wrist': [304, 800], 'Right wrist': [696, 800], 'Left hip': [402, 810], 'Right hip': [598, 810], 'Left knee': [440, 1200], 'Right knee': [560, 1200], 'Left ankle': [450, 1650], 'Right ankle': [550, 1650] };
export const pct = ([x, y], f = FRAME) => [(x - f[0]) / f[2] * 100, (y - f[1]) / f[3] * 100];
/** Colour share of an outfit, largest first. */
export const palette = o => o.items.map(i => [i.hex, i.colour, i.box[2] * i.box[3]]).sort((a, b) => b[2] - a[2]);
