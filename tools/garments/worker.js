import * as P from './pieces.js';
onmessage = async ({ data: { name, maps } }) => { try { const c = P[name](), out = {}; for (const k of maps) out[k] = await c.canvas(k).convertToBlob({ type: 'image/webp', quality: k === 'lit' ? .9 : .86 }); postMessage({ name, box: [c.ox, c.oy, c.w / c.S, c.h / c.S], out }); } catch (e) { postMessage({ name, error: e.stack }); } };
