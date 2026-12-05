export function phoneFormat(raw){
 const value=String(raw||"").trim();if(!value||!/^[+\d\s().-]+$/.test(value))return value;
 let d=value.replace(/\D/g,"");if(d.startsWith("00359"))d="0"+d.slice(5);else if(d.startsWith("359")&&d.length>=11)d="0"+d.slice(3);
 if(/^08\d{8}$/.test(d))return d.slice(0,4)+" "+d.slice(4,7)+" "+d.slice(7);
 if(value.startsWith("+")&&!value.startsWith("+359"))return "+"+d;
 return d;
}
export function normalizePhone(raw){return phoneFormat(raw).replace(/\s/g,"")}
export const SOCIALS={facebook_url:"Facebook",instagram_url:"Instagram",tiktok_url:"TikTok"};
export function socialUrl(key,value){
 if(!Object.hasOwn(SOCIALS,key))return "";
 const str=String(value||"").trim();
 const rules={facebook_url:/^https:\/\/(?:www\.|m\.)?facebook\.com\/[A-Za-z0-9._/%?=&-]+$/,instagram_url:/^https:\/\/(?:www\.)?instagram\.com\/[A-Za-z0-9._/%?=&-]+$/,tiktok_url:/^https:\/\/(?:www\.)?tiktok\.com\/@[A-Za-z0-9._-]+\/?$/};
 return str.length<=300&&rules[key].test(str)?str:"";
}
export function skeleton(count=4){
 return '<div class="shop-skeleton-note" role="status">Зареждаме подаръците…</div>'+Array.from({length:count},()=>'<div class="shop-skeleton" aria-hidden="true"><div class="skeleton-photo"></div><div class="skeleton-line"></div><div class="skeleton-line short"></div><div class="skeleton-line small"></div></div>').join("");
}
export function orderSteps(status,withdrawal=false){
 if(status==="cancelled")return [{label:"Отказана поръчка",state:"stopped"}];
 const steps=[["pending","Получена"],["confirmed","Потвърдена"],["preparing","Подготовка"],["shipped","Изпратена"],["delivered","Доставена"]];
 const index=steps.findIndex(s=>s[0]===status);
 if(index<0)return [];
 const result=steps.map(([key,label],i)=>({label,state:i<index?"done":i===index?"current":"next"}));
 if(withdrawal)result.push({label:"Заявено връщане",state:"stopped"});
 return result;
}
export function stepsMarkup(steps){return '<ol class="shop-steps" aria-label="Етапи">'+steps.map((s,i)=>'<li class="step-'+s.state+'" '+(s.state==="current"?'aria-current="step"':'')+'><span aria-hidden="true">'+(s.state==="done"?"✓":i+1)+'</span><strong>'+s.label+'</strong></li>').join("")+'</ol>'}
export function confirmDialog(message,title="Потвърди действието"){
 return new Promise(resolve=>{
 const d=document.createElement("dialog");d.className="shop-confirm";d.setAttribute("aria-label",title);
 const h=document.createElement("h2");h.textContent=title;const p=document.createElement("p");p.textContent=message;
 const actions=document.createElement("div");actions.className="shop-confirm-actions";
 const cancel=document.createElement("button"),yes=document.createElement("button");cancel.type=yes.type="button";cancel.className="secondary-button button button-outline";yes.className="primary-button button button-dark";cancel.textContent="Назад";yes.textContent="Потвърди";
 actions.append(cancel,yes);d.append(h,p,actions);document.body.append(d);
 let ok=false,settled=false;
 const finish=()=>{if(settled)return;settled=true;d.remove();resolve(ok)};
 const choose=value=>{ok=value;if(d.open)d.close();finish()};
 cancel.onclick=()=>choose(false);yes.onclick=()=>choose(true);
 d.addEventListener("close",finish,{once:true});d.showModal();cancel.focus();
 });
}
let stopSticky=null;
export function stickyPurchase(button,price,id){
 stopSticky?.();stopSticky=null;document.querySelector("#sticky-purchase")?.remove();
 if(!button||button.disabled)return;
 const bar=document.createElement("aside");bar.id="sticky-purchase";bar.className="sticky-purchase";bar.hidden=true;
 const amount=document.createElement("strong");amount.textContent=price;const buy=document.createElement("button");buy.type="button";buy.className="button button-dark";buy.dataset.add=id;buy.textContent="Добави в количката";bar.append(amount,buy);document.body.append(bar);
 const update=()=>{if(!bar.isConnected)return;const rect=button.getBoundingClientRect(),menu=document.querySelector("#mobile-nav"),cookie=document.querySelector("#cookie-consent-banner");const hidden=!(innerWidth<=767&&rect.bottom<0)||Boolean(document.querySelector("dialog[open]"))||Boolean(menu&&!menu.hidden)||Boolean(cookie&&!cookie.hidden);if(bar.hidden!==hidden)bar.hidden=hidden;};
 const relevant="dialog,#mobile-nav,#cookie-consent-banner";
 const relevantNode=node=>node.nodeType===1&&(node.matches(relevant)||node.querySelector(relevant));
 const observer=new MutationObserver(records=>{
  if(records.some(r=>r.type==="attributes"?r.target.matches(relevant):[...r.addedNodes,...r.removedNodes].some(relevantNode)))update();
 });
 observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["hidden","open"]});
 const change=()=>{if(!bar.isConnected){observer.disconnect();window.removeEventListener("scroll",change);window.removeEventListener("resize",change);return}update();};
 window.addEventListener("scroll",change,{passive:true});window.addEventListener("resize",change);stopSticky=()=>{observer.disconnect();window.removeEventListener("scroll",change);window.removeEventListener("resize",change);bar.remove()};update();
}
