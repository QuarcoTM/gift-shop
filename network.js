// Bound both connection and response body. Never silently retry a write.
const networkError=()=>{if(typeof window!=="undefined"&&typeof window.dispatchEvent==="function")window.dispatchEvent(new Event("gift:network-error"));};
export async function boundedFetch(url, options={}, milliseconds=15000) {
  const controller=new AbortController();
  const upstream=options.signal;
  const abort=()=>controller.abort();
  if(upstream?.aborted)abort();else upstream?.addEventListener("abort",abort,{once:true});
  let timer;
  const failure=()=>new Error("Връзката със сървъра се забави. Опитай отново.");
  const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(failure());},milliseconds)});
  const cleanup=()=>{clearTimeout(timer);upstream?.removeEventListener("abort",abort)};
  try{
    const response=await Promise.race([fetch(url,{...options,signal:controller.signal}),deadline]);
    if(response.status>=500)networkError();
    const consume=async method=>{
      try{return await Promise.race([response[method](),deadline]);}
      catch(e){networkError();if(controller.signal.aborted)throw failure();throw e;}
      finally{cleanup();}
    };
    return {ok:response.ok,status:response.status,headers:response.headers,json:()=>consume("json"),text:()=>consume("text"),blob:()=>consume("blob")};
  }catch(e){cleanup();networkError();if(controller.signal.aborted)throw failure();throw e;}
}
export async function pagedRows(read,query,pageSize=250){
  const separator=query.includes("?")?"&":"?";
  const all=[];
  for(let offset=0;;offset+=pageSize){
    const rows=await read(query+separator+"limit="+pageSize+"&offset="+offset);
    if(!Array.isArray(rows))throw Error("Невалиден отговор от сървъра.");
    all.push(...rows);
    if(rows.length<pageSize)return all;
    if(all.length>=100000)throw Error("Прекалено голям отчет. Избери по-малък период.");
  }
}
export function singleFlight(run){
  let pending=null;
  return (...args)=>{
    if(!pending)pending=Promise.resolve().then(()=>run(...args)).finally(()=>{pending=null});
    return pending;
  };
}
