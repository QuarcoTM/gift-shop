import test from "node:test";
import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {readFile,mkdtemp,rm} from "node:fs/promises";
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {tmpdir} from "node:os";
import {join} from "node:path";
test("real Chromium converts an uploaded JPEG into a proportional 1800px WebP",async()=>{
 const browser=["/usr/bin/google-chrome","/usr/bin/google-chrome-stable","/usr/bin/chromium"].find(existsSync);assert.ok(browser);
 const profile=await mkdtemp(join(tmpdir(),"gift-photo-"));
 let resolveResult;
 const result=new Promise(r=>resolveResult=r);
 const html=`<!doctype html><meta charset="utf-8"><script type="module">
 import {compressPhoto} from "/operations-ui.js";
 try{
  const c=document.createElement("canvas");c.width=2400;c.height=1200;const ctx=c.getContext("2d");ctx.fillStyle="#a7b3ac";ctx.fillRect(0,0,2400,1200);ctx.fillStyle="#6a5a38";ctx.fillRect(300,100,1700,800);
  const original=await new Promise(r=>c.toBlob(r,"image/jpeg",.96));const compressed=await compressPhoto(new File([original],"test.jpg",{type:"image/jpeg"}));
  const image=await createImageBitmap(compressed);
  const passed=compressed.type==="image/webp"&&image.width===1800&&image.height===900;
  image.close();await fetch("/result?value="+encodeURIComponent(passed?"PASS":"Wrong size or format"));
 }catch(e){await fetch("/result?value="+encodeURIComponent(String(e)));}
 </script>`;
 const server=createServer(async(req,res)=>{try{
 const u=new URL(req.url,"http://localhost");
 if(u.pathname==="/result"){res.writeHead(200);res.end("ok");resolveResult(u.searchParams.get("value"));return;}
 if(u.pathname==="/operations-ui.js"){res.writeHead(200,{"Content-Type":"text/javascript"});res.end(await readFile("operations-ui.js"));return;}
 if(u.pathname==="/"){res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});res.end(html);return;}
 res.writeHead(404);res.end();
 }catch{res.writeHead(500);res.end();}});
 await new Promise((ok,fail)=>{server.once("error",fail);server.listen(0,"127.0.0.1",ok)});
 const proc=spawn(browser,["--headless","--no-sandbox","--disable-dev-shm-usage","--disable-gpu","--disable-background-networking","--user-data-dir="+profile,"--remote-debugging-port=0","http://127.0.0.1:"+server.address().port+"/"],{stdio:"ignore"});
 let timeout;
 try{
  const response=await Promise.race([result,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error("Image conversion timed out")),20000)})]);
  assert.equal(response,"PASS");
 }finally{clearTimeout(timeout);proc.kill("SIGTERM");server.closeAllConnections();server.close();await new Promise(r=>{if(proc.exitCode!==null||proc.signalCode!==null)r();else proc.once("exit",r)});await rm(profile,{recursive:true,force:true,maxRetries:3});}
});
