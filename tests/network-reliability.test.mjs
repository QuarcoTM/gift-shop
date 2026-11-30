import test from "node:test";
import assert from "node:assert/strict";
import { boundedFetch,pagedRows,singleFlight } from "../network.js";
test("connection timeout and slow response body both recover",async()=>{
 const original=globalThis.fetch;
 try{
  globalThis.fetch=()=>new Promise(()=>{});
  await assert.rejects(boundedFetch("https://example.invalid",{},20),/забави/);
  globalThis.fetch=async()=>({ok:true,status:200,json:()=>new Promise(()=>{})});
  const response=await boundedFetch("https://example.invalid",{},20);
  await assert.rejects(response.json(),/забави/);
  let calls=0;
  globalThis.fetch=async()=>{calls++;return {ok:true,status:200,json:async()=>({ok:true})}};
  assert.deepEqual(await (await boundedFetch("https://example.invalid",{method:"POST"},30)).json(),{ok:true});
  assert.equal(calls,1,"writes are never retried automatically");
 }finally{globalThis.fetch=original}
});
test("pagination does not silently lose orders after 500",async()=>{
 const data=Array.from({length:751},(_,i)=>({id:i}));
 const rows=await pagedRows(async query=>{const p=new URLSearchParams(query.split("?")[1]);const start=Number(p.get("offset"));return data.slice(start,start+Number(p.get("limit")))}, "orders?order=id");
 assert.equal(rows.length,751);assert.equal(rows.at(-1).id,750);
 await assert.rejects(pagedRows(async()=>null,"orders"),/Невалиден/);
});
test("concurrent token renewals share one request and recover after errors",async()=>{
 let calls=0;
 const fn=singleFlight(async()=>{calls++;await new Promise(r=>setTimeout(r,5));return calls});
 assert.deepEqual(await Promise.all(Array.from({length:16},()=>fn())),Array(16).fill(1));
 assert.equal(await fn(),2);
 let fails=0;const retry=singleFlight(async()=>{if(!fails++)throw Error("offline");return true});
 await assert.rejects(retry(),/offline/);assert.equal(await retry(),true);
});
