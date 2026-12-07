import { boundedFetch } from "./network.js?v=20261130-audit";
export function gallery(images, name, escape, photo) {
  if (!images.length) return '<div class="product-page-photo">' + photo("", name) + '</div>';
  const slides = images.map((im,i) => '<button type="button" class="gift-slide" data-enlarge="'+i+'" aria-label="Увеличи снимка '+(i+1)+'">'+photo(im.image_url,im.alt_text||name,i ? "lazy":"eager")+'</button>').join("");
  const thumbs = images.length < 2 ? "" : '<div class="gift-thumbs" aria-label="Снимки на комплекта">'+images.map((im,i) =>
    '<button type="button" data-slide="'+i+'" aria-label="Покажи снимка '+(i+1)+'" aria-pressed="'+(i===0)+'">'+photo(im.image_url,im.alt_text||name)+'</button>').join("")+'</div>';
  const dots=images.length<2?"":'<div class="gift-dots" aria-label="Позиция в галерията">'+images.map((_,i)=>'<button type="button" data-dot="'+i+'" aria-label="Снимка '+(i+1)+' от '+images.length+'" aria-pressed="'+(i===0)+'"></button>').join("")+'</div>';
  return '<div class="gift-gallery"><div class="gift-slides">'+slides+'</div>'+dots+thumbs+
    '<dialog class="gift-lightbox" aria-label="'+escape(name)+'"><button type="button" data-lightbox-close autofocus>Затвори ×</button><div class="gift-zoom-stage"><img alt="" draggable="false" /></div><div class="gift-zoom-controls"><button type="button" data-zoom="-1" aria-label="Намали снимката">−</button><button type="button" data-zoom="1" aria-label="Увеличи снимката">+</button></div></dialog></div>';
}
export function wireGallery(root,initialIndex=0) {
  const track=root.querySelector(".gift-slides");
  if (!track) return;
  const dialog=root.querySelector("dialog"), buttons=[...root.querySelectorAll("[data-slide],[data-dot]")];
  const selected=()=>Math.round(track.scrollLeft / Math.max(1,track.clientWidth));
  const refresh=()=>buttons.forEach(b=>b.setAttribute("aria-pressed",String(Number(b.dataset.slide??b.dataset.dot)===selected())));
  track.addEventListener("scroll",refresh,{passive:true});
  let navigationTimer;
  const cancelNavigation=()=>clearTimeout(navigationTimer);
  for(const name of ["pointerdown","touchstart","wheel"])track.addEventListener(name,cancelNavigation,{passive:true});
  const goTo=(index,smooth=true)=>{
    cancelNavigation();
    const target=Math.max(0,Math.min(track.children.length-1,index))*track.clientWidth;
    const start=track.scrollLeft;
    const animate=smooth&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&Math.abs(start-target)>1;
    track.scrollTo({left:target,behavior:animate?"smooth":"instant"});
    // A few browsers suspend native smooth scrolling; never leave the old slide selected.
    if(animate)navigationTimer=setTimeout(()=>{if(track.isConnected&&Math.abs(track.scrollLeft-start)<1)track.scrollTo({left:target,behavior:"instant"});refresh()},180);
    else refresh();
  };
  if(initialIndex>0)goTo(initialIndex,false);
  buttons.forEach(b=>b.addEventListener("click",()=>goTo(Number(b.dataset.slide??b.dataset.dot))));
  const large=dialog.querySelector("img"),stage=dialog.querySelector(".gift-zoom-stage");
  let scale=1,x=0,y=0,previous=null;
  const points=new Map();
  const paint=()=>{
    const maxX=Math.max(0,(large.offsetWidth*scale-stage.clientWidth)/2);
    const maxY=Math.max(0,(large.offsetHeight*scale-stage.clientHeight)/2);
    x=Math.max(-maxX,Math.min(maxX,x));y=Math.max(-maxY,Math.min(maxY,y));
    large.style.transform="translate("+x+"px,"+y+"px) scale("+scale+")";
    dialog.querySelector('[data-zoom="-1"]').disabled=scale<=1;
    dialog.querySelector('[data-zoom="1"]').disabled=scale>=4;
  };
  const zoom=value=>{scale=Math.max(1,Math.min(4,value));if(scale===1)x=y=0;paint()};
  const reset=()=>{points.clear();previous=null;scale=1;x=y=0;paint()};
  const snapshot=()=>{
    const p=[...points.values()];
    return p.length>=2?{x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2,d:Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y)}:p[0]?{...p[0],d:0}:null;
  };
  stage.addEventListener("pointerdown",e=>{points.set(e.pointerId,{x:e.clientX,y:e.clientY});try{stage.setPointerCapture(e.pointerId)}catch{}previous=snapshot()});
  stage.addEventListener("pointermove",e=>{
    if(!points.has(e.pointerId))return;points.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const next=snapshot();if(previous&&next){if(previous.d&&next.d)scale=Math.max(1,Math.min(4,scale*next.d/previous.d));if(scale>1){x+=next.x-previous.x;y+=next.y-previous.y}else{x=y=0}paint()}previous=next;
  });
  const release=e=>{points.delete(e.pointerId);previous=snapshot()};
  for(const name of ["pointerup","pointercancel","lostpointercapture"])stage.addEventListener(name,release);
  dialog.querySelectorAll("[data-zoom]").forEach(b=>b.addEventListener("click",()=>zoom(scale+Number(b.dataset.zoom)*.5)));
  stage.addEventListener("dblclick",()=>zoom(scale>1?1:2));
  large.addEventListener("load",paint);
  track.addEventListener("click",event=>{
    const img=event.target.closest("button")?.querySelector("img");
    if (!img) return;
    large.src=img.src;large.alt=img.alt;dialog.showModal();reset();
  });
  dialog.addEventListener("click",e=>{if(e.target===dialog || e.target.closest("[data-lightbox-close]")) dialog.close()});
  dialog.addEventListener("close",reset);
}
export function initOffer(config) {
  const form=document.querySelector("#offer-form");
  if(!form)return;
  const status=form.querySelector("[role=status]"),submit=form.querySelector("[type=submit]");
  const date=form.elements.needed_on;
  date.min = new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Sofia"}).format(new Date());
  let requestKey=null;
  const trap=document.createElement("input");trap.name="company_website";trap.tabIndex=-1;trap.autocomplete="off";trap.hidden=true;trap.setAttribute("aria-hidden","true");form.append(trap);
  form.addEventListener("input",()=>{requestKey=null;status.textContent=""});
  form.addEventListener("submit",async e=>{
    e.preventDefault();
    if(submit.disabled || !form.reportValidity())return;
    const fields=new FormData(form);
    if(String(fields.get("company_website")||"").trim()){status.textContent="Запитването не може да бъде изпратено.";return;}
    requestKey ||= crypto.randomUUID();
    submit.disabled=true; status.textContent="Изпращане…";
    try {
      const response=await boundedFetch(config.supabaseUrl+"/rest/v1/rpc/gift_ask_offer",{
        method:"POST",headers:{apikey:config.supabasePublishableKey,"Content-Type":"application/json"},
        body:JSON.stringify({p_id:requestKey,p_quantity:Number(fields.get("quantity")),p_budget:Number(fields.get("budget")),
          p_date:fields.get("needed_on"),p_occasion:fields.get("occasion"),p_contact:fields.get("contact")})});
      if(!response.ok)throw Error((await response.json()).message);
      form.reset(); requestKey=null;status.textContent="Получихме запитването. Ще се свържем с теб за предложението.";
    }catch(error){status.textContent=/[а-я]/i.test(error.message)?error.message:"Запитването не е потвърдено. Опитай отново."}
    finally{submit.disabled=false}
  });
}
