// Pages of the world of differences (#/diff/<page>). The overview is a map (diff-home.js); the other pages are hidden portals defined in diff-portals.js.
import * as P from './portals.js?v=4.5';
import * as Home from './diff-home.js?v=4.5.2';
let home = false;
export async function render(el, arg, params = {}) {
  if (!arg || arg === 'overview') { P.cleanup(); home = true; return Home.render(el); }
  Home.cleanup(); home = false;
  return P.render(el, 'diff-' + arg, params);
}
export function cleanup() { Home.cleanup(); P.cleanup(); }
