import test from "node:test";
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {existsSync} from "node:fs";
import {resolve,extname} from "node:path";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
const run=promisify(execFile);
const id="bca4b949-39c6-47cc-984d-4fa4c069e7ba";
function fixtures(id){
 const products=[1,2].map((n)=>({id:n===1?id:"6218b23b-2f4d-45cd-8fac-88c81c02dcbb",name:"Комплект "+n,category_id:"cat",extra_category_ids:n===1?["extra"]:[],description:n===2&&new URLSearchParams(location.search).has("search-extra-test")?"Комплект 1":"",contents:"Чаша × 1",stock_quantity:3,price_eur:n*10,featured_slot:n,packed_photo:location.origin+"/assets/images/bulk.webp"}));
 const images=["bulk","hero"].map((file,i)=>({product_id:id,image_url:location.origin+"/assets/images/"+file+".webp",sort_order:i}));
 if(new URLSearchParams(location.search).has("selection-refresh-test"))localStorage.setItem("zausmivka_cookie_preferences_v2",JSON.stringify({version:2,necessary:true,functional:true,analytics:false,marketing:false}));
 if(new URLSearchParams(location.search).has("sticky-test"))localStorage.setItem("zausmivka_cookie_preferences_v2",JSON.stringify({version:2,necessary:true,functional:false,analytics:false,marketing:false}));
 if(new URLSearchParams(location.search).has("recent-test")){localStorage.setItem("zausmivka_cookie_preferences_v2",JSON.stringify({version:2,necessary:true,functional:true,analytics:false,marketing:false}));localStorage.setItem("zausmivka_recent_v1",JSON.stringify(["6218b23b-2f4d-45cd-8fac-88c81c02dcbb"]));}
 window.fetch=async(url,options)=>{
   const u=String(url);let data=[];
   if(u.includes("gift_shop_settings?select=active_campaign"))data=[{active_campaign:"easter"}];
   if(u.includes("gift_shop_settings?select=contact_email")&&new URLSearchParams(location.search).has("social-retry-test")&&!window.networkRecovered)throw Error("settings offline fixture");
   if(u.includes("gift_shop_settings?select=contact_email"))data=[{contact_email:"test@example.invalid",facebook_url:"https://www.facebook.com/example",instagram_url:"https://www.instagram.com/example/",tiktok_url:""}];
   if(u.includes("gift_products?")){if(new URLSearchParams(location.search).has("offline-test")&&!window.networkRecovered)throw Error("offline fixture");if(new URLSearchParams(location.search).has("slow-test"))await new Promise(r=>setTimeout(r,500));data=products;}
   if(u.includes("gift_categories?"))data=[{id:"cat",name:"Коледа",slug:"koleda"},{id:"extra",name:"Допълнителна",slug:"extra-test"}];
   if(u.includes("gift_product_images?"))data=images;
   if(u.includes("store-publication.json"))data={ids:[id],campaign:"christmas"};
   if(u.includes("gift_ask_offer"))window.offer=JSON.parse(options.body);
   return {ok:true,json:async()=>data};
 };
}
async function checks(id){
 const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
 const check=(ok,why)=>{if(!ok)throw Error(why)};
 try{
   const page=document.body.dataset.page;
   for(const svg of all(".header-tools .icon-button svg"))check(parseFloat(getComputedStyle(svg).strokeWidth)===1.8,"consistent header icon stroke");
   if(new URLSearchParams(location.search).has("slow-test")){check($(".shop-skeleton")&&$("#product-grid").getAttribute("aria-busy")==="true","skeleton while pending");await new Promise(r=>setTimeout(r,600));check(!$(".shop-skeleton")&&all(".product-card").length===2,"skeleton replaced");$("#result").textContent="CHECK_OK";return;}
   if(new URLSearchParams(location.search).has("offline-test")){check($("[data-retry]"),"visible retry after failed catalog");window.networkRecovered=true;window.dispatchEvent(new Event("online"));await new Promise(r=>setTimeout(r,150));check(all(".product-card").length===2&&!$("[data-retry]"),"catalog restored on reconnect");$("#result").textContent="CHECK_OK";return;}
   if(new URLSearchParams(location.search).has("social-retry-test")){check($("[data-social-links]").hidden,"social settings initially unavailable");window.networkRecovered=true;window.dispatchEvent(new Event("online"));await new Promise(r=>setTimeout(r,150));check($("[data-social-links] a")?.textContent==="Facebook","social profiles recovered");$("#result").textContent="CHECK_OK";return;}
   if(new URLSearchParams(location.search).has("search-extra-test")){const search=$("#catalog-search");search.value="комплект 1";search.dispatchEvent(new Event("input"));check(all(".product-card").length===2,"title and description matches both retained");$("[data-filter=extra-test]").click();search.dispatchEvent(new Event("input"));check(all(".product-card").length===1&&$("#search-suggestions").children.length===1,"suggestions respect category");$("#result").textContent="CHECK_OK";return;}
   if(new URLSearchParams(location.search).has("transfer-favorites-test")){check(all(".product-card").length===1&&$(".favorite-button").getAttribute("aria-pressed")==="true","transferred favorites");check(localStorage.getItem("zausmivka_favorites_v1")===null&&!location.hash,"no unconsented storage");$("#result").textContent="CHECK_OK";return;}
   if(new URLSearchParams(location.search).has("selection-refresh-test")){
     localStorage.setItem("zausmivka_cart_v1",JSON.stringify([{id,qty:2}]));
     localStorage.setItem("zausmivka_favorites_v1",JSON.stringify([id]));
     window.dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true}));
     await new Promise(r=>setTimeout(r,150));
     check($("#cart-count").textContent==="2"&&$("#favorite-count").textContent==="1","cached page selection refreshed");
     localStorage.setItem("zausmivka_cart_v1","[]");
     localStorage.setItem("zausmivka_favorites_v1","[]");
     window.dispatchEvent(new StorageEvent("storage",{key:"zausmivka_cart_v1"}));
     await new Promise(r=>setTimeout(r,150));
     check($("#cart-count").hidden&&$("#favorite-count").hidden,"cross-tab selection cleared");
     $("#result").textContent="CHECK_OK";return;
   }
   if(new URLSearchParams(location.search).has("stale-selection-test")){check($("#cart-count").textContent==="3","stock clamped");check($("#toast").textContent.includes("Наличностите"),"stock change warning");check($("#favorite-count").hidden,"removed favorite pruned");$("#result").textContent="CHECK_OK";return;}
   if(new URLSearchParams(location.search).has("batch-test")){check(all(".cart-page-line").length===2,"two transferred gifts");for(const remove of all("[data-remove]")){const live=all("[data-remove]").find(x=>x.dataset.remove===remove.dataset.remove);live.click();}check(!$("#cart-page-items .cart-page-line"),"both removed");$("#toast button").click();check(all("#cart-page-items .cart-page-line").length===2,"batch undo");$("#result").textContent="CHECK_OK";return;}
   if(page==="collection"){const link=$(".desktop-nav a[aria-current=page]");check(link&&new URL(link.href).searchParams.get("category")==="deca","active category navigation");$("#result").textContent="CHECK_OK";return;}
   if(page==="product"){
     if(new URLSearchParams(location.search).has("unpublished-test")){check($(".product-page-buttons").textContent.includes("Сподели"),"share fallback for product without published page");$("#result").textContent="CHECK_OK";return;}
     check(all(".gift-slide").length===2,"gallery");
     check($(".gift-slide img").getAttribute("decoding")==="async","async product image decoding");
     check(all("[data-dot]").length===2,"gallery dots");check($(".product-breadcrumb [aria-current=page]")?.textContent==="Комплект 1","product breadcrumbs");
     $("[data-slide='1']").click();for(let attempt=0;attempt<12&&$(".gift-slides").scrollLeft===0;attempt++)await new Promise(r=>setTimeout(r,40));check($(".gift-slides").scrollLeft>0,"swipe track");
     $("[data-enlarge='1']").click();check($("dialog.gift-lightbox").open,"zoom");$("[data-zoom='1']").click();check($(".gift-zoom-stage img").style.transform.includes("scale(1.5)"),"zoom controls");
     $(".gift-lightbox button").click();check(!$(".gift-lightbox").open,"close");
     check($(".product-page-details li").textContent.includes("Чаша"),"contents");
     const galleryBefore=$(".gift-slides"),favoriteDetail=$(".detail-favorite");
     favoriteDetail.click();check($(".gift-slides")===galleryBefore&&favoriteDetail.getAttribute("aria-pressed")==="true","favorite keeps gallery DOM");
     favoriteDetail.click();check(favoriteDetail.getAttribute("aria-pressed")==="false","favorite toggles back");
     if(new URLSearchParams(location.search).has("gallery-refresh-test")){window.dispatchEvent(new CustomEvent("zausmivka:consentchange",{detail:{functional:true,necessary:false,previous:{functional:false}}}));check($(".gift-slides").scrollLeft>0,"gallery index retained on rerender");$("#result").textContent="CHECK_OK";return;}
     check($(".product-availability").textContent==="Наличен" && $(".purchase-details a[href='./delivery/']"),"availability and delivery information");
     check($(".product-page-buttons").textContent.includes("Сподели"),"share");check($("#sticky-purchase")&&$("#sticky-purchase").hidden,"sticky bar starts hidden");
     if(new URLSearchParams(location.search).has("sticky-test")){const extra=document.createElement("div");extra.style.height="1200px";document.body.append(extra);window.scrollTo(0,document.documentElement.scrollHeight);window.dispatchEvent(new Event("scroll"));await new Promise(r=>setTimeout(r,60));const bar=$("#sticky-purchase");check(bar.hidden===(innerWidth>767),"sticky visible only on mobile after scroll");if(innerWidth<=767){bar.querySelector("button").click();await new Promise(r=>setTimeout(r,60));check($("#added-gift").open&&bar.hidden,"sticky purchase and modal exclusion");$("#added-gift .added-continue").click();await new Promise(r=>setTimeout(r,60));check(!bar.hidden,"sticky restored after close");}$("#result").textContent="CHECK_OK";return;}
     if(new URLSearchParams(location.search).has("recent-test")){check(Array.from(document.querySelectorAll(".related-gifts")).some(x=>x.textContent.includes("Последно разглеждани")&&x.textContent.includes("Комплект 2")),"recent gifts visible");check(JSON.parse(localStorage.getItem("zausmivka_recent_v1"))[0]===id,"recent gift persisted");$("#result").textContent="CHECK_OK";return;}
     check(localStorage.getItem("zausmivka_recent_v1")===null,"no history without consent");
   } else if(page==="products"){
     check(all(".product-card").length===2,"catalog");
     const fav=$(".favorite-button");fav.click();check($(".favorite-button").getAttribute("aria-pressed")==="true","favorite selected");check(new URL($(".favorites-trigger").href).hash.includes("favorites="),"favorites link carries in-memory selection");check(parseFloat(getComputedStyle($(".favorite-button svg")).strokeWidth)===1.8,"consistent favorite icon stroke");$(".favorite-button").click();check($(".favorite-button").getAttribute("aria-pressed")==="false","favorite removed");
     for(const card of all(".product-card")){
       const title=card.querySelector(".product-title"),price=card.querySelector(".price"),buy=card.querySelector(".product-cta"),summary=card.querySelector(".gift-summary");
       check(parseFloat(getComputedStyle(title).fontSize)>=18,"readable product title");
       check(parseFloat(getComputedStyle(price).fontSize)>=18,"readable price");
       check(parseFloat(getComputedStyle(summary).fontSize)>=14,"readable product description");
       check(buy.getBoundingClientRect().height>=44,"purchase target at least 44px");
       check(buy.getBoundingClientRect().right<=card.getBoundingClientRect().right+1,"purchase control within card");
     }
     check(parseFloat(getComputedStyle($("#catalog-search")).fontSize)>=16,"readable search input");
     check(document.documentElement.scrollWidth<=innerWidth+1,"catalog has no page overflow");
check($("[data-social-links] a")?.textContent==="Facebook","social profiles visible");
     check($("[data-filter=extra-test]").textContent.includes("(1)"),"filter count");
     const search=$("#catalog-search");search.value="Комп";search.dispatchEvent(new Event("input"));check(!$("#search-suggestions").hidden&&$("#search-suggestions").children.length===2&&!$("#search-suggestions img"),"text-only autocomplete");check($("[data-clear-filter=search]"),"search chip");check(!$("#catalog-search-clear").hidden,"clear search button");$("#catalog-search-clear").click();check(search.value===""&&$("#search-suggestions").hidden,"clear search chip");search.value="komplekt 1";search.dispatchEvent(new Event("input"));check(all(".product-card").length===1,"transliterated multiword search");search.value="комплек 1";search.dispatchEvent(new Event("input"));check(all(".product-card").length===1,"partial search");$("#catalog-search-clear").click();
     $("[data-filter=extra-test]").click();check(all(".product-card").length===1&&$("#product-grid").textContent.includes("Комплект 1")&&$("[data-clear-filter=category]"),"additional collection");$("[data-filter=all]").click();check(all(".product-card").length===2,"return to all");
     const sort=$(".sort-control select");check(sort,"price sort exists");sort.value="asc";sort.dispatchEvent(new Event("change",{bubbles:true}));const asc=all(".product-card").map(x=>x.querySelector(".price").textContent).join("|");sort.value="desc";sort.dispatchEvent(new Event("change",{bubbles:true}));check(asc!==all(".product-card").map(x=>x.querySelector(".price").textContent).join("|"),"price order");sort.value="";sort.dispatchEvent(new Event("change",{bubbles:true}));
     const select=$("#budget-filter");select.selectedIndex=1;select.dispatchEvent(new Event("change"));
     check(all(".product-card").length===1,"budget");
     $("#catalog-search").value="xxxxx";$("#catalog-search").dispatchEvent(new Event("input"));
     check($("#product-grid").textContent.includes("Няма резултати"),"empty search");
     $("[data-clear]").click();check(all(".product-card").length===2,"clear");
   } else if(page==="home"){
     check(document.documentElement.dataset.campaign==="easter","saved campaign wins on opening");
     const headline=$(".hero-copy h1 [data-season-content='easter']");
     check(getComputedStyle(headline).display!=="none","saved holiday headline");
     check(getComputedStyle($(".hero-image .seasonal-photo")).backgroundImage.includes("easter.webp"),"saved holiday photo");
     check(all(".product-card").length===2,"featured");
     check(!$("#packed-story").hidden,"packaging");
     const frame=document.createElement("iframe");
     frame.style.cssText="width:320px;height:120px;border:0";
     document.body.append(frame);
     const layout=frame.contentDocument;
     const styles=layout.createElement("style");
     const sheet=$("link[href*='styles.css']").sheet;
     styles.textContent=Array.from(sheet.cssRules,rule=>rule.cssText).join("\n");
     layout.head.append(styles);
     layout.body.append(layout.importNode($("header"),true));
     for(const width of [320,390]){
       frame.style.width=width+"px";
       const header=frame.contentDocument.querySelector("header");
       const heart=header.querySelector(".favorites-trigger");
       check(new URL(heart.href).searchParams.get("favorites")==="1","favorites link");
       let previous=header.querySelector(".brand-image").getBoundingClientRect();
       for(const control of header.querySelectorAll(".header-tools .icon-button")){
         const rect=control.getBoundingClientRect();
         check(rect.width>=24 && rect.left>=previous.right-1 && rect.right<=width,"header at "+width+"px: "+control.getAttribute("aria-label"));
         previous=rect;
       }
     }
     frame.remove();
   } else if(page==="cart"){
     check($("#cart-page-items").textContent.includes("Комплект 1"),"transferred gift");
     check($("#cart-page-total").textContent.includes("20"),"transferred quantity");
     check($(".cart-delivery-note").textContent.includes("не е включена"),"shipping excluded before checkout");
     check($(".cart-unit-price").textContent.includes("10"),"unit price");
     const name=$(".cart-line-name");name.textContent="Подаръчен комплект с много дълго наименование за специален повод";
     check($(".cart-line-price").getBoundingClientRect().right<=$(".cart-page-line").getBoundingClientRect().right+1,"long product name and price fit");
     check(document.documentElement.scrollWidth<=innerWidth+1,"long cart name no page overflow");
     if(innerWidth<=767)for(const button of all(".qty-button")){check(button.getBoundingClientRect().width>=44 && button.getBoundingClientRect().height>=44,"mobile quantity target");}
     check(document.documentElement.scrollWidth<=innerWidth+1,"cart has no page overflow");const row=$(".cart-page-line");row.querySelector("[data-qty='-1']").click();check(row.isConnected&&row.querySelector(".cart-quantity").textContent==="1","quantity updates existing row");row.querySelector("[data-remove]").click();check(!$("#cart-page-items .cart-page-line")&&$("#toast button"),"remove and undo action");$("#toast button").click();check($("#cart-page-items .cart-quantity").textContent==="1","undo restores quantity");

     check(!location.hash.includes("selection"),"clean cart address");
   } else {
     const f=$("#offer-form");for(const [name,v] of Object.entries({quantity:"18",budget:"8",needed_on:"2099-01-01",contact:"example@example.invalid"}))f.elements[name].value=v;
     f.requestSubmit();await new Promise(r=>setTimeout(r,40));
     check(window.offer?.p_quantity===18 && f.innerText.includes("Получихме"),"offer");
   }
   if(["home","products","product"].includes(page)){
     const button=$("[data-add]");
     button.focus();button.click();
     check($("#cart-count").textContent==="1","live cart counter");button.click();check($("#cart-count").textContent==="1","repeated add ignored while confirmation open");
     const panel=$("#added-gift");
     check(panel.open && panel.querySelector("[data-added-name]").textContent==="Комплект 1","added dialog");
     check(panel.querySelector(".added-photo img") && panel.querySelector("[data-added-quantity]").textContent.startsWith("1 бр."),"quantity and photo");check(new URL($(".cart-trigger").href).hash.includes("selection="),"header cart carries in-memory selection");
     const cartLink=panel.querySelector("[data-open-cart]");
     check(new URL(cartLink.href).pathname==="/cart/" && decodeURIComponent(new URL(cartLink.href).hash).includes(id+":1"),"in-memory cart link");
     panel.querySelector(".added-continue").click();check(!panel.open && document.activeElement===button,"resume shopping");
     button.click();check(panel.querySelector("[data-added-total]").textContent.includes("20") && panel.querySelector("[data-added-quantity]").textContent.startsWith("2 бр."),"updated subtotal");
     panel.close();
   }
   document.querySelector("#result").textContent="CHECK_OK";
 }catch(e){document.querySelector("#result").textContent="FAIL "+e.message}
}
test("mobile and desktop storefront with a private fixture catalog",async()=>{
 const browser=["/usr/bin/google-chrome","/usr/bin/google-chrome-stable","/usr/bin/chromium"].find(existsSync);
 const root=process.cwd();
 const server=createServer(async(req,res)=>{
  try{
   let path=decodeURIComponent(new URL(req.url,"http://localhost").pathname);
   if(path.endsWith("/"))path+="index.html";
   const file=resolve(root,"."+path);
   if(!file.startsWith(root+"/"))throw Error();
   let body=await readFile(file);
   if(path.endsWith(".html")){
     body=body.toString().replace("</head>","<script>("+fixtures.toString()+")("+JSON.stringify(id)+");</script></head>").replace("</body>",'<output id="result"></output><script>addEventListener("load",()=>setTimeout(()=>('+checks.toString()+')('+JSON.stringify(id)+'),200))</script></body>');
   }
   res.writeHead(200,{"Content-Type":({".html":"text/html; charset=utf-8",".js":"text/javascript",".css":"text/css",".webp":"image/webp",".avif":"image/avif"})[extname(path)]||"application/octet-stream"});res.end(body);
  }catch{res.writeHead(404);res.end()}
 });
 await new Promise((done,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",done)});
 try{
  const base="http://127.0.0.1:"+server.address().port;
  for(const [width,path] of [[320,"/"],[390,"/"],[768,"/"],[1024,"/"],[1920,"/"],[390,"/?campaign=christmas"],[390,"/product/?id="+id],[1366,"/product/?id="+id],[390,"/product/?id="+id+"&recent-test=1"],[320,"/products/"],[390,"/products/"],[768,"/products/"],[1920,"/products/"],[1024,"/products/"],[1366,"/products/"],[390,"/products/?slow-test=1"],[390,"/products/?offline-test=1"],[390,"/products/?search-extra-test=1"],[390,"/collection/?category=deca"],[390,"/products/?social-retry-test=1"],[390,"/products/?favorites=1&transfer-favorites-test=1#favorites="+id],[390,"/product/?id="+id+"&gallery-refresh-test=1"],[390,"/product/?id=6218b23b-2f4d-45cd-8fac-88c81c02dcbb&unpublished-test=1"],[390,"/cart/?batch-test=1#selection="+id+"%3A1%2C6218b23b-2f4d-45cd-8fac-88c81c02dcbb%3A1"],[390,"/cart/?stale-selection-test=1#selection="+id+"%3A5&favorites=11111111-1111-4111-8111-111111111111"],[390,"/products/?selection-refresh-test=1"],[390,"/product/?id="+id+"&sticky-test=1"],[1366,"/product/?id="+id+"&sticky-test=1"],[390,"/cart/#selection="+id+"%3A2"],[1366,"/bulk/"]]){
    const {stdout}=await run(browser,["--headless","--no-sandbox","--disable-dev-shm-usage","--disable-gpu","--window-size="+width+",900","--virtual-time-budget=2000","--dump-dom",base+path],{timeout:25000,maxBuffer:2e6});
    assert.equal(stdout.match(/<output id="result">([^<]*)</)?.[1],"CHECK_OK",path);
  }
 }finally{server.close()}
});
