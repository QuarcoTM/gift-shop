import nodemailer from "npm:nodemailer@10.6.0";
// "За усмивка." — secure guest order management; bearer = unpredictable checkout UUID.
// Never expose server keys in the browser. Public endpoint does not return contact details.
// Transactional emails use Jump.bg SMTP over TLS/465 when configured; Resend is optional fallback.
// Checkout must remain disabled until email configuration and legal merchant data are complete.
const BASE = String(Deno.env.get("SUPABASE_URL") || "").replace(/\/+$/,"");
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
  (()=>{try{return JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")||"{}").default||""}catch{return ""}})();
const EMAIL_KEY = Deno.env.get("RESEND_API_KEY") || "";
const EMAIL_FROM = Deno.env.get("ORDER_MAIL_FROM") || "";
const SMTP_HOST = Deno.env.get("SMTP_HOSTNAME") || "";
const SMTP_PORT = Number(Deno.env.get("SMTP_PORT") || "465");
const SMTP_USERNAME = Deno.env.get("SMTP_USERNAME") || "";
const SMTP_PASSWORD = Deno.env.get("SMTP_PASSWORD") || "";
const SMTP_FROM = Deno.env.get("SMTP_FROM") || "";
const smtpConfigured=()=>Boolean(SMTP_HOST&&SMTP_PORT===465&&SMTP_USERNAME&&SMTP_PASSWORD&&SMTP_FROM.includes("@"));

const SHOP_URL = "https://quarcotm.github.io/gift-shop/";
const emailConfigured=()=>smtpConfigured()||Boolean(EMAIL_KEY&&EMAIL_FROM.includes("@"));
async function email(to:string,subject:string,html:string):Promise<boolean>{
  if(!emailConfigured()||!to)return false;
  if(smtpConfigured()){
    try{
      const transport=nodemailer.createTransport({
        host:SMTP_HOST,port:SMTP_PORT,secure:true,
        auth:{user:SMTP_USERNAME,pass:SMTP_PASSWORD},
        connectionTimeout:10000,greetingTimeout:10000,socketTimeout:14000,
        disableFileAccess:true,disableUrlAccess:true,
        tls:{minVersion:"TLSv1.2"}
      });
      const result=await transport.sendMail({
        from:SMTP_FROM,to,subject,html
      });
      return Array.isArray(result.accepted)&&result.accepted.length>0;
    }catch(error){console.error("SMTP mail delivery failed",String(error));return false}
  }
  const response=await fetch("https://api.resend.com/emails",{
    method:"POST",
    headers:{"Authorization":"Bearer "+EMAIL_KEY,"Content-Type":"application/json"},
    body:JSON.stringify({from:EMAIL_FROM,to:[to],subject,html}),
    signal:AbortSignal.timeout(12000)
  });
  if(!response.ok){console.error("Email delivery failed",response.status);return false}
  return true;
}

function safe(s:unknown){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]||c))}
async function rpc(name:string,body:unknown){
 const r=await fetch(BASE+"/rest/v1/rpc/"+name,{method:"POST",headers:{apikey:SERVICE_KEY,Authorization:"Bearer "+SERVICE_KEY,"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error("Worker RPC failed: "+r.status);
 const raw=await r.text();return raw?JSON.parse(raw):null;
}
const response=(status:number)=>new Response(null,{status,headers:{"Cache-Control":"no-store"}});
Deno.serve(async req=>{
 if(req.method!=="POST")return response(405);
 const token=req.headers.get("x-gift-worker-token")||"";
 if(!/^[a-f0-9]{64}$/.test(token))return response(403);
 if(!emailConfigured())return response(503);
 try{
  const e=await rpc("gift_claim_mail_event",{p_token:token});
  if(!e)return response(204);
  const number="ZU-"+String(e.order_number).padStart(6,"0");
  let sent=false;
  try{
   if(e.kind==="new_order"){
    sent=await email(e.recipient,"Нова поръчка "+number,"<h2>Нова поръчка "+safe(number)+"</h2><p>Стойност на продуктите: "+Number(e.subtotal_eur).toFixed(2)+" €.</p><p>Виж подробностите в <a href='"+SHOP_URL+"admin/'>админ панела</a>.</p>");
   }else if(e.kind==="shipped"&&["shipped","delivered"].includes(e.status)&&e.waybill){
    const courier=e.courier==="speedy"?"Спиди":"Еконт";
    const tracking=e.courier==="speedy"?"https://www.speedy.bg/bg/track-shipment":"https://ee.econt.com/load_direct.php?target=EeActivityTraceParcell";
    sent=await email(e.recipient,"Изпратихме поръчка "+number,"<h2>Подаръкът ти е на път!</h2><p>Поръчка "+safe(number)+" · "+courier+"</p><p>Товарителница: <strong>"+safe(e.waybill)+"</strong></p><p><a href='"+tracking+"'>Проследи при куриера</a></p><p><a href='"+SHOP_URL+"order/#token="+encodeURIComponent(e.request_key)+"'>Моята поръчка</a></p>");
   }
  }catch{sent=false}
  await rpc("gift_finish_mail_event",{p_id:e.id,p_lease:e.lease,p_sent:sent});
  return response(sent?204:502);
 }catch{return response(403)}
});