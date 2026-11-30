import {config} from "./site-config.js";
export function monitorErrors(area){
 const last=new Map();
 function report(kind){
  if(Date.now()-(last.get(kind)||0)<60000)return;last.set(kind,Date.now());
  fetch(config.supabaseUrl.replace(/\/+$/,"")+"/rest/v1/rpc/gift_report_client_error",{method:"POST",headers:{apikey:config.supabasePublishableKey,"Content-Type":"application/json"},body:JSON.stringify({p_area:area,p_kind:kind}),keepalive:true,referrerPolicy:"no-referrer"}).catch(()=>{});
 }
 window.addEventListener("error",event=>report(event.target===window?"script":"resource"),true);
 window.addEventListener("unhandledrejection",()=>report("promise"));
 window.addEventListener("gift:network-error",()=>report("network"));
}
