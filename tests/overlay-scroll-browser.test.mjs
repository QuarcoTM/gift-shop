import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { resolve, extname } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
const run=promisify(execFile);
function mock(){window.fetch=async()=>new Response("[]",{headers:{"Content-Type":"application/json"}});}
async function checks(){
 const $=s=>document.querySelector(s), root=document.documentElement;
 const delay=()=>new Promise(r=>setTimeout(r,40));
 const check=(v,m)=>{if(!v)throw Error(m)};
 const locked=()=>root.classList.contains("overlay-scroll-locked");
 const wheel=(el,dy)=>el.dispatchEvent(new WheelEvent("wheel",{deltaY:dy,bubbles:true,cancelable:true}));
 function touch(el,start,end){
  const emit=(type,y)=>{const event=new Event(type,{bubbles:true,cancelable:true});Object.defineProperty(event,"touches",{value:type==="touchend"?[]:[{clientX:20,clientY:y}]});return el.dispatchEvent(event);};
  emit("touchstart",start);const result=emit("touchmove",end);emit("touchend",end);return result;
 }
 const admin=Boolean($("#admin-root"));
 try{
  if(admin){$("#login-screen").hidden=true;$("#admin-root").hidden=false;}
  const target=admin?$("#workspace-content"):document.querySelector("main");
  const spacer=document.createElement("div");spacer.style.height="1800px";target.append(spacer);
  const menu=admin?$("#sidebar"):$("#mobile-nav");
  const button=admin?$("#mobile-menu-button"):$(".menu-trigger");
  const before=admin?180:30;
  window.scrollTo(0,before);await delay();check(window.scrollY===before,"initial scroll");
  if(menu&&button){
   const filler=document.createElement("div");filler.style.cssText="height:1400px;min-height:1400px;flex-shrink:0";menu.append(filler);
   button.click();await delay();
   check(locked()&&getComputedStyle(document.body).position==="fixed","menu lock");
   check(!wheel(spacer,100)&&!touch(spacer,150,50),"background wheel/touch blocked");
   check(wheel(menu,100)&&touch(menu,150,50),"menu scroll allowed");
   menu.scrollTop=menu.scrollHeight;
   check(!wheel(menu,100)&&!touch(menu,150,50),"menu boundary locked");
   menu.scrollTop=0;
   const nested=document.createElement("dialog");nested.innerHTML="<button>Close</button>";document.body.append(nested);nested.showModal();await delay();
   nested.close();await delay();check(locked(),"nested dialog closing must not unlock menu");nested.remove();
   if(admin)$("#sidebar-shade").click();else {
    check(button.querySelectorAll("svg path").length===3,"three independently animated icon lines");
    button.click();
    check(locked()&&!menu.hidden&&menu.classList.contains("menu-collapsed"),"lock remains during animated close");
   }
   await new Promise(r=>setTimeout(r,admin?40:280));check(!locked()&&window.scrollY===before,"menu close restores position: y="+window.scrollY+", expected="+before+", locked="+locked());
   button.click();await delay();document.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}));
   await new Promise(r=>setTimeout(r,admin?40:280));check(!locked(),"Escape unlocks menu");
   if(!admin){
    button.click();await delay();button.click();await delay();button.click();
    await new Promise(r=>setTimeout(r,280));
    check(locked()&&!menu.hidden&&button.getAttribute("aria-expanded")==="true","rapid reversal stays open");
    const shade=$(".mobile-menu-shade");check(shade&&!shade.hidden&&shade.classList.contains("is-visible"),"visible backdrop");shade.click();await new Promise(r=>setTimeout(r,280));check(!locked()&&menu.hidden,"rapid reversal closes cleanly");
   }
  }
  const selectors=admin?["#editor-dialog"]:["#cookie-preferences-dialog","#checkout-office-dialog","#order-cancel-dialog"];
  for(const selector of selectors){
   const dialog=$(selector);if(!dialog)continue;
   dialog.showModal();await delay();check(locked(),selector+" lock");
   check(!wheel(spacer,100)&&!touch(spacer,150,50),selector+" background blocked");
   dialog.close();await delay();check(!locked(),selector+" close unlocks");
  }
  // The added-to-cart and gallery dialogs are created dynamically after user actions.
  const d=document.createElement("dialog");d.className="gift-lightbox";d.style.cssText="height:160px;overflow:auto";d.innerHTML='<div style="height:1000px">Tall dialog</div>';document.body.append(d);
  window.scrollTo(0,before);await delay();d.showModal();await delay();
  check(locked(),"dynamic dialog lock");check(wheel(d,100)&&touch(d,150,50),"dialog scroll allowed");
  d.scrollTop=d.scrollHeight;check(!wheel(d,100),"dialog boundary blocked");
  d.remove();await delay();check(!locked()&&window.scrollY===before,"removed dialog unlocks and restores");
  $("#scroll-result").textContent="PASS";
 }catch(e){$("#scroll-result").textContent="FAIL "+e.message;}
}
test("mobile admin and storefront overlay scroll locks, nested dialogs and restoration",async()=>{
 const browser=["/usr/bin/google-chrome","/usr/bin/google-chrome-stable","/usr/bin/chromium"].find(existsSync);assert.ok(browser);
 const root=process.cwd();
 const server=createServer(async(req,res)=>{
  try{
   let path=decodeURIComponent(new URL(req.url,"http://localhost").pathname);if(path.endsWith("/"))path+="index.html";
   const file=resolve(root,"."+path);if(!file.startsWith(root+"/"))throw Error();
   let body=await readFile(file);
   if(path.endsWith(".html"))body=body.toString().replace("</head>","<script>("+mock.toString()+")()</script></head>").replace("</body>",'<output id="scroll-result"></output><script>addEventListener("load",()=>setTimeout(()=>('+checks.toString()+')(),100))</script></body>');
   res.writeHead(200,{"Content-Type":({".html":"text/html; charset=utf-8",".js":"text/javascript",".css":"text/css",".webp":"image/webp",".avif":"image/avif"})[extname(path)]||"application/octet-stream"});res.end(body);
  }catch{res.writeHead(404);res.end();}
 });
 await new Promise((ok,fail)=>{server.once("error",fail);server.listen(0,"127.0.0.1",ok)});
 try{
  const base="http://127.0.0.1:"+server.address().port;
  for(const path of ["/admin/","/","/cart/","/order/"]){
   const {stdout}=await run(browser,["--headless","--no-sandbox","--disable-dev-shm-usage","--disable-gpu","--window-size=390,650","--virtual-time-budget=3500","--dump-dom",base+path],{timeout:25000,maxBuffer:2e6});
   assert.equal(stdout.match(/<output id="scroll-result">([^<]*)</)?.[1],"PASS",path);
  }
 }finally{server.close();}
});
