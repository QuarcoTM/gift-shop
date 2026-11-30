import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { spawn, execFileSync } from "node:child_process";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("legacy admin redirects to the canonical route, and both documents have all required login controls",()=>{
 for(const path of ["admin.html","admin/index.html"]){
  const html=read(path);
  for(const id of ["login-form","mfa-form","mfa-code","mfa-cancel","boot-screen","boot-message","boot-retry"])assert.ok(html.includes('id="'+id+'"'),path+" missing "+id);
  assert.match(html,/za-usmivka-main\.avif/);
 }
 assert.match(read("admin.html"),/location\.replace\("\.\/admin\/"/);
});
test("approved brand is used even on legacy pages and cookie settings",()=>{
 for(const path of ["admin.html","admin/index.html","about.html","bulk.html","cart.html","collection.html","collections.html","contact.html","product.html","products.html","cookie-consent.js","styles.css"])assert.doesNotMatch(read(path),/събрано/i,path);
});
test("both admin URLs open the login in real mobile Chromium",async()=>{
 const browser=["/usr/bin/google-chrome","/usr/bin/google-chrome-stable","/usr/bin/chromium","/usr/bin/chromium-browser"].find(existsSync);
 assert.ok(browser,"Chromium required");
 const server=spawn("python3",["-m","http.server","8797","--bind","127.0.0.1"],{stdio:"ignore"});
 try{
  await new Promise(resolve=>setTimeout(resolve,700));
  for(const path of ["admin/","admin.html"]){
   const output=execFileSync(browser,["--headless","--no-sandbox","--disable-gpu","--disable-dev-shm-usage","--disable-background-networking","--window-size=390,844","--virtual-time-budget=3000","--dump-dom","http://127.0.0.1:8797/"+path],{encoding:"utf8",timeout:25000,stdio:["ignore","pipe","ignore"]});
   assert.match(output,/<div class="boot-screen" id="boot-screen"[^>]*hidden/,"boot must be hidden: "+path);
   const main=output.match(/<main id="login-screen"[^>]*>/)?.[0];
   assert.ok(main&&!main.includes("hidden"),"login must be visible: "+path);
   assert.doesNotMatch(output,/събрано/i);
  }
 }finally{server.kill("SIGTERM")}
});
