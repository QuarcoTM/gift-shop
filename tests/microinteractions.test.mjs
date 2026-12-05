import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
test("microinteractions respect reduced motion and do not hide initial content",()=>{
 const css=read("styles.css"),app=read("app.js");
 const rules=css.slice(css.indexOf("/* Storefront microinteractions:"));
 assert.match(rules,/hover:hover.*pointer:fine.*prefers-reduced-motion:no-preference/);
 assert.match(rules,/prefers-reduced-motion:reduce/);
 assert.doesNotMatch(rules,/infinite|will-change:transform/);
 assert.match(app,/prefers-reduced-motion: reduce/);
 assert.match(app,/if\(scrolled\)shopMotion/);
 assert.match(app,/observer\.unobserve\(entry\.target\)/);
 for(const path of ["index.html","products/index.html","product/index.html","cart/index.html"]){
  const html=read(path);
  assert.match(html,/styles\.css\?[^"]+motion=20261205-1/);
  assert.match(html,/app\.js\?[^"]+motion=20261205-1/);
 }
});
