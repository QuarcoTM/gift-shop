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
// All transactional messages share the approved store logo and accessible table layout.
function brandMail(content:string):string{
 const logo=SHOP_URL+"assets/brand/za-usmivka-main.png";
 // Preserve existing message body, links and security notices; replace only the outer visual frame.
 const body=content.replace(/^[\s\S]*?<body[^>]*>/i,"").replace(/<\/body>[\s\S]*$/i,"").replace(/<h1[^>]*>За усмивка\.<\/h1>/i,"");
 return '<!doctype html><html lang="bg"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#f7f2e9;color:#243c33;font-family:Arial,sans-serif;line-height:1.6"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f7f2e9"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#fffdf8;border:1px solid #e1d8cc;border-radius:8px"><tr><td align="center" style="padding:30px 24px;border-bottom:1px solid #e1d8cc"><a href="'+SHOP_URL+'" style="color:#243c33;text-decoration:none"><img src="'+logo+'" width="240" alt="За усмивка." style="width:240px;max-width:100%;height:auto;display:block;border:0"></a></td></tr><tr><td style="padding:28px 24px;font-size:15px;overflow-wrap:anywhere">'+body+'</td></tr><tr><td align="center" style="background:#243c33;color:#fffdf8;padding:22px;font-size:12px">За усмивка. · Подаръци с отношение<br><a href="'+SHOP_URL+'contact/" style="color:#fffdf8">Обслужване на клиенти</a> · <a href="'+SHOP_URL+'" style="color:#fffdf8">Към магазина</a><p style="font-size:11px;margin:12px 0 0">Автоматично съобщение относно поръчката.</p></td></tr></table></td></tr></table></body></html>';
}
async function email(to:string,subject:string,html:string):Promise<boolean>{
  html=brandMail(html);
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