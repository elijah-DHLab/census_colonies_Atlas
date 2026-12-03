// The research charts, hosted inside the Research lab tab (#/research). The views and their explanations live in portals.js
// (portal 'research', hidden from the gateways index); this page only gives them their own address.
import * as P from './portals.js?v=4.5';
export async function render(el, arg, params = {}) { return P.render(el, 'research', params); }
export function cleanup() { P.cleanup(); }
