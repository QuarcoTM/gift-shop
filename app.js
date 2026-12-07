import {phoneFormat,normalizePhone,SOCIALS,socialUrl,skeleton,stepsMarkup,stickyPurchase} from "./shop-polish.js?v=20261205-dialog&efficiency=20261205-1";
import { sortPrice } from "./operations-ui.js?v=20261130-ops";
import { monitorErrors } from "./health-client.js?v=20261130-ops";
import { boundedFetch } from "./network.js?v=20261130-audit";
import { initOverlayScroll, syncOverlayScroll } from "./overlay-scroll.js?v=20261130-2&efficiency=20261205-1";
import { discountedAmount, promoPayable, renderPromoDiscount, setupPromo } from "./cart-promo.js?v=checkout&audit=20261130&ops=3";
import { gallery, wireGallery, initOffer } from "./store-ui.js?audit=20261130&ops=1&ux=20261205&regression=20261207";
import { config } from "./site-config.js";
import { initSiteFeatures } from "./site-features.js?v=20261130-brand-fix&audit=20261130&ops=1&source=1&photos=20261204-photos2";
import { CAMPAIGNS } from "./campaigns.js?v=20261119-new-year&photos=20261204-photos2";
import { allowsStorage } from "./cookie-consent.js?v=20261130-brand-fix&audit=20261130&ops=1&source=1";
import { initOfficePicker } from "./office-picker.js?v=20261118-o&audit=20261130&regression=20261207";

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));
const page = document.body.dataset.page || "home";
const params = new URLSearchParams(window.location.search);
const priceFormatter = new Intl.NumberFormat("bg-BG", { style: "currency", currency: "EUR" });
const CART_KEY = "zausmivka_cart_v1";
const FAVORITES_KEY = "zausmivka_favorites_v1";
const RECENT_KEY="zausmivka_recent_v1";
const groups = {
  koleda: { label: "Коледа", title: "Коледа с <em>повече сърце.</em>", subtitle: "Празнични подаръци за незабравими моменти." },
  bebe: { label: "За бебе", title: "За най-малките <em>с обич.</em>", subtitle: "Нежни подаръци за първите специални моменти." },
  deca: { label: "За деца", title: "Големи усмивки <em>за малките.</em>", subtitle: "Подаръчни комплекти за детски празници и радостни поводи." },
  povodi: { label: "За поводи", title: "Понякога <em>просто така.</em>", subtitle: "Красиви жестове за специалните хора." }
};
const validFilter = (value) => typeof value === "string" && /^[a-z0-9-]{1,100}$/.test(value) ? value : "all";
const catalogPage=page==="products"||page==="collection";
const restoredCatalog=catalogPage&&history.state?.shopCatalog&&performance.getEntriesByType("navigation")[0]?.type==="back_forward"?history.state.shopCatalog:null;
let restorePosition=restoredCatalog&&Number.isFinite(restoredCatalog.y)?Math.max(0,restoredCatalog.y):null;
if(restorePosition!==null&&"scrollRestoration" in history)history.scrollRestoration="manual";
function rememberCatalog(){
 if(!catalogPage||data.catalogState!=="ready"||restorePosition!==null)return;
 try{history.replaceState({...history.state,shopCatalog:{filter:data.filter,search:data.search,budget:data.budget,sort:data.sort,y:scrollY}},"");}catch{}
}
function restoreCatalogPosition(){
 if(restorePosition===null||data.catalogState!=="ready")return;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  if(restorePosition===null)return;
  const y=restorePosition;restorePosition=null;
  window.scrollTo(0,y);
  if("scrollRestoration" in history)history.scrollRestoration="auto";
 }));
}
const data = {
  categories: [],
  products: [],
  filter: validFilter(restoredCatalog?.filter || params.get("category") || (params.get("favorites") === "1" ? "favorites" : "all")),
  budget: typeof restoredCatalog?.budget==="string"?restoredCatalog.budget:"", sort:["asc","desc"].includes(restoredCatalog?.sort)?restoredCatalog.sort:"", catalogState: "loading",
  search: typeof restoredCatalog?.search==="string"?restoredCatalog.search:(params.get("q") || ""),
  favorites: new Set((allowsStorage("functional") ? loadSaved(FAVORITES_KEY) : []).filter((x) => typeof x === "string")),
  cart: (allowsStorage("necessary") ? loadSaved(CART_KEY) : []).filter((x) => x && typeof x.id === "string" && Number.isInteger(x.qty) && x.qty > 0).slice(0, 100)
};

function loadSaved(key) {
  try { const value = JSON.parse(localStorage.getItem(key)); return Array.isArray(value) ? value : []; }
  catch { return []; }
}
function save(key, items) {
  const category = key === FAVORITES_KEY || key===RECENT_KEY ? "functional" : "necessary";
  if (!allowsStorage(category)) return; // Never persist before the visitor chooses.
  try { localStorage.setItem(key, JSON.stringify(items)); }
  catch { /* Browser storage may be disabled. */ }
}
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[c]);
}
function imageURL(url) {
  if (typeof url !== "string" || !url.trim()) return "";
  try {
    const value = new URL(url, location.href);
    return value.protocol === "https:" || value.origin === location.origin ? value.href : "";
  } catch { return ""; }
}
function photo(url, alt, loading = "lazy") {
  const src = imageURL(url);
  return src
    ? '<img data-shop-photo loading="' + loading + '" decoding="async" src="' + escapeHTML(src) + '" alt="' + escapeHTML(alt) + '" />'
    : '<div class="photo-unavailable" role="img" aria-label="Снимка предстои"><span>♡</span></div>';
}
function price(value) { return priceFormatter.format(Number(value)); }
function productById(id) { return data.products.find((product) => product.id === id); }
function productPhoto(product) { return product.images.find((item) => imageURL(item.image_url))?.image_url || ""; }
function productGroup(product) {
  if (product.category?.slug && !groups[product.category.slug]) return product.category.slug;
  const content = ((product.category?.slug || "") + " " + (product.category?.name || "") + " " + product.name).toLowerCase();
  if (/колед|koled|christmas|xmas/.test(content)) return "koleda";
  if (/беб|baby|bebe|newborn|погача/.test(content)) return "bebe";
  if (/дете|деца|детски|kids|child|deca/.test(content)) return "deca";
  return /^[a-z0-9-]+$/.test(product.category?.slug || "") ? product.category.slug : "povodi";
}
function groupInfo(slug) {
  if (groups[slug]) return groups[slug];
  const category = data.categories.find((item) => item.slug === slug);
  if (!category) return groups.povodi;
  return { label: category.name, title: escapeHTML(category.name), subtitle: category.description || "Подаръци за специални моменти." };
}
// Optional visual feedback, independent of commerce and overlay state.
function shopMotion(el,frames,duration=200){
 try{
  if(!el||el.hidden||window.matchMedia("(prefers-reduced-motion: reduce)").matches||typeof el.animate!=="function")return;
  el.animate(frames,{duration,easing:"ease-out"});
 }catch{/* Motion must never interrupt a storefront action. */}
}
function filterMotion(){
 shopMotion($("#active-filters"),[{opacity:.8,transform:"translateY(-3px)"},{opacity:1,transform:"translateY(0)"}],180);
}
function initSectionMotion(){
 try{
  if(window.matchMedia("(prefers-reduced-motion: reduce)").matches||!("IntersectionObserver" in window))return;
  let scrolled=false;
  window.addEventListener("scroll",()=>{scrolled=true},{once:true,passive:true});
  const observer=new IntersectionObserver(entries=>{
   for(const entry of entries){
    if(!entry.isIntersecting)continue;
    observer.unobserve(entry.target);
    if(scrolled)shopMotion(entry.target,[{opacity:.93,transform:"translateY(5px)"},{opacity:1,transform:"translateY(0)"}],220);
   }
  },{threshold:0.1});
  for(const el of $$(".section-heading-row,.home-more > h2,.home-season-copy,.packed-story > div")){
   if(el.getClientRects().length&&el.getBoundingClientRect().top>=window.innerHeight)observer.observe(el);
  }
 }catch{/* All content stays visible without motion. */}
}
function notify(message,type="info",action=null) {
  const el = $("#toast");
  if (!el) return;
  el.setAttribute("role","status");el.setAttribute("aria-live","polite");
  el.dataset.kind=type;
  el.replaceChildren(document.createTextNode(message));
  el.classList.toggle("has-action",!!action);
  if(action){
    const button=document.createElement("button");button.type="button";button.textContent=action.label;
    button.addEventListener("click",()=>{clearTimeout(notify.timer);el.classList.remove("is-visible","has-action");el.replaceChildren();action.run();},{once:true});el.append(button);
  }
  el.classList.add("is-visible");
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => {el.classList.remove("is-visible","has-action");el.querySelector("button")?.remove();}, action?6500:2600);
}
function updateCounters() {
  const count = data.cart.reduce((sum, item) => sum + item.qty, 0);
  const cart = $("#cart-count"), favorites = $("#favorite-count");
  if (cart) { cart.textContent = String(count); cart.hidden = count === 0; cart.setAttribute("aria-live","polite");cart.setAttribute("aria-label",count+" артикула в количката"); }
  if (favorites) { favorites.textContent = String(data.favorites.size); favorites.hidden = data.favorites.size === 0; }
  for(const link of $$(".cart-trigger,.favorites-trigger,[data-open-cart]"))link.setAttribute("href",selectionDestination(link.getAttribute("href")));
}
function syncCart() {
  const previous=data.cart.reduce((sum,entry)=>sum+entry.qty,0);
  data.cart = data.cart.filter((entry) => {
    const item = productById(entry.id);
    if (!item) return false;
    entry.qty = Math.min(entry.qty, item.stock_quantity);
    return entry.qty > 0;
  });
  const removed=previous-data.cart.reduce((sum,entry)=>sum+entry.qty,0);
  save(CART_KEY, data.cart);
  for(const id of data.favorites)if(!productById(id))data.favorites.delete(id);
  save(FAVORITES_KEY,[...data.favorites]);
  updateCounters();
  if(removed>0)notify("Наличностите се промениха. Количката е обновена; провери избраните подаръци.","warning");
}
// Transfer only product IDs and quantities during same-site navigation if storage is unavailable.
// No cookie or persistent storage is created without the visitor's preference.
const validSelectionId=id=>/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id);
function selectionDestination(href){
 if(!href||!href.startsWith("./"))return href;
 const [path,fragment=""]=href.split("#",2);
 if(fragment&&!/^(selection|favorites)=/.test(fragment))return href;
 const fields=new URLSearchParams();
 const cartSaved=allowsStorage("necessary")&&JSON.stringify(loadSaved(CART_KEY))===JSON.stringify(data.cart);
 const favoritesSaved=allowsStorage("functional")&&JSON.stringify(loadSaved(FAVORITES_KEY))===JSON.stringify([...data.favorites]);
 if(!cartSaved&&data.cart.length)fields.set("selection",data.cart.filter(e=>validSelectionId(e.id)).slice(0,100).map(e=>e.id+":"+e.qty).join(","));
 if(!favoritesSaved&&data.favorites.size)fields.set("favorites",[...data.favorites].filter(validSelectionId).slice(0,100).join(","));
 const hash=fields.toString();
 return path+(hash?"#"+hash:"");
}
function cartDestination(){return selectionDestination("./cart/")}
function readNavigationSelection(){
 const hash=location.hash.slice(1);
 if(!/^(selection|favorites)=/.test(hash))return;
 const fields=new URLSearchParams(hash);
 if(fields.has("selection")){
  const value=fields.get("selection")||"";
  if(value.length<=5800){
   const lines=new Map();
   for(const line of value.split(",").slice(0,100)){
    const [id,qty]=line.split(":");
    if(validSelectionId(id)&&/^[1-9]\d{0,9}$/.test(qty||""))lines.set(id,Number(qty));
   }
   data.cart=[...lines].map(([id,qty])=>({id,qty}));
  }
 }
 if(fields.has("favorites")){
  const value=fields.get("favorites")||"";
  if(value.length<=4000)data.favorites=new Set(value.split(",").filter(validSelectionId).slice(0,100));
 }
 history.replaceState(history.state,"",location.pathname+location.search);
}
readNavigationSelection();
function carrySelectionOnClick(event){
 const link=event.target.closest?.("a[href]");
 if(!link||link.hasAttribute("download")||link.target&&link.target!=="_self")return;
 const href=link.getAttribute("href");
 if(!href?.startsWith("./"))return;
 const url=new URL(href,document.baseURI),root=new URL("./",document.baseURI);
 if(url.origin!==root.origin||!url.pathname.startsWith(root.pathname))return;
 const route=url.pathname.slice(root.pathname.length).replace(/index\.html$/,"").replace(/\/$/,"");
 if(!/^(?:|products|collections|collection|product|cart|about|bulk|contact|delivery|privacy|cookies|terms|p\/[a-f0-9-]{36})$/i.test(route))return;
 link.setAttribute("href",selectionDestination(href));
}
function showAddedGift(item, quantity) {
  let panel = $("#added-gift");
  if (!panel) {
    panel = document.createElement("dialog");
    panel.id = "added-gift";
    panel.className = "added-gift";
    panel.setAttribute("aria-labelledby","added-title");
    panel.innerHTML = '<h2 id="added-title">Добавено в количката</h2>' +
      '<div class="added-line"><div class="added-photo"></div><div><strong data-added-name></strong><p data-added-quantity></p></div></div>' +
      '<p class="added-total"><span>Общо за продуктите</span><strong data-added-total></strong></p>' +
      '<p class="purchase-note">Доставката се уточнява отделно.</p>' +
      '<a class="button button-dark" data-open-cart href="./cart/">Към количката</a>' +
      '<button type="button" class="added-continue">Продължи с избора</button>';
    document.body.append(panel);
    panel.querySelector(".added-continue").addEventListener("click", () => panel.close());
    panel.addEventListener("click", event => {
      if (event.target !== panel) return;
      const rect=panel.getBoundingClientRect();
      if (event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom) panel.close();
    });
  }
  panel.querySelector(".added-photo").innerHTML=photo(productPhoto(item), "", "eager");
  panel.querySelector("[data-added-name]").textContent=item.name;
  panel.querySelector("[data-added-quantity]").textContent=quantity+" бр. × "+price(item.price_eur);
  panel.querySelector("[data-added-total]").textContent=price(cartSubtotal());
  panel.querySelector("[data-open-cart]").setAttribute("href",cartDestination());
  if (!panel.open) panel.showModal();
}
function addToCart(id) {
  if($("#added-gift")?.open || data.catalogState!=="ready")return;
  const item = productById(id);
  if (!item || item.stock_quantity <= 0) { notify("Продуктът не е наличен.","warning"); return; }
  const existing = data.cart.find((entry) => entry.id === id);
  if (existing && existing.qty >= item.stock_quantity) { notify("Няма повече налични бройки.","warning"); return; }
  if (existing) existing.qty++;
  else data.cart.push({ id, qty: 1 });
  save(CART_KEY, data.cart);
  updateCounters();
  shopMotion($("#cart-count"),[{transform:"scale(1)"},{transform:"scale(1.17)"},{transform:"scale(1)"}],230);
  showAddedGift(item, existing ? existing.qty : 1);
  if (page === "cart") renderCart();
}
function cartRow(id){return $$("[data-remove]").find(el=>el.dataset.remove===id)?.closest(".cart-page-line")}
function animateCartRemoval(id){
 try{
 const row=cartRow(id);
 if(!row||window.matchMedia("(prefers-reduced-motion: reduce)").matches||typeof row.animate!=="function")return;
 const rect=row.getBoundingClientRect();if(!rect.width||!rect.height)return;
 const ghost=row.cloneNode(true);ghost.classList.add("cart-removal-ghost");ghost.setAttribute("aria-hidden","true");ghost.inert=true;
 for(const el of ghost.querySelectorAll("[data-remove],[data-qty],[data-id]")){el.removeAttribute("data-remove");el.removeAttribute("data-qty");el.removeAttribute("data-id")}
 Object.assign(ghost.style,{position:"fixed",left:rect.left+"px",top:rect.top+"px",width:rect.width+"px",height:rect.height+"px"});
 document.body.append(ghost);setTimeout(()=>ghost.remove(),250);
 const animation=ghost.animate([{opacity:1,transform:"translateX(0)"},{opacity:0,transform:"translateX(12px)"}],{duration:180,easing:"ease-out"});
 animation.onfinish=animation.oncancel=()=>ghost.remove();
 }catch{}
}
let pendingRemovals=new Map(),undoUntil=0;
function undoRemoval(id,quantity){
  if(checkoutBusy||data.catalogState!=="ready"||page!=="cart"||!$("#checkout-success")?.hidden)return 0;
  const item=productById(id);const existing=data.cart.find(entry=>entry.id===id);
  const restored=Math.min(quantity,Math.max(0,(item?.stock_quantity||0)-(existing?.qty||0)));
  if(!restored)return 0;
  if(existing)existing.qty+=restored;else data.cart.push({id,qty:restored});
  return restored;
}
function restoreRemovals(){
 if(Date.now()>undoUntil||checkoutBusy)return;
 let restored=0,total=0;
 for(const [id,quantity] of pendingRemovals){total+=quantity;restored+=undoRemoval(id,quantity)||0;}
 pendingRemovals.clear();undoUntil=0;
 if(restored){save(CART_KEY,data.cart);updateCounters();renderCart();}
 notify(!restored?"Няма налични бройки за възстановяване.":restored===total?"Подаръците са възстановени.":"Възстановени са наличните бройки.",restored&&restored===total?"success":"warning");
}
function removalFeedback(id,quantity){
 if(Date.now()>undoUntil)pendingRemovals.clear();
 pendingRemovals.set(id,(pendingRemovals.get(id)||0)+quantity);undoUntil=Date.now()+6500;
 notify(pendingRemovals.size>1?"Подаръците са премахнати.":"Подаръкът е премахнат.","info",{label:"Възстанови",run:restoreRemovals});
}
function changeQty(id, change) {
  const item = data.cart.find((entry) => entry.id === id);
  const product = productById(id);
  if (checkoutBusy || data.catalogState!=="ready" || !item || !product) return;
  const oldQty=item.qty;
  item.qty = Math.min(product.stock_quantity, Math.max(0, item.qty + change));
  if(item.qty===0)animateCartRemoval(id);
  data.cart = data.cart.filter((entry) => entry.qty > 0);
  save(CART_KEY, data.cart);
  updateCounters();
  renderCart();
  if(item.qty>0&&item.qty!==oldQty)shopMotion(cartRow(id)?.querySelector(".cart-quantity"),[{transform:"scale(1)"},{transform:"scale(1.13)"},{transform:"scale(1)"}],200);
  else if(item.qty===0)removalFeedback(id,oldQty);
}
function removeFromCart(id) {
  const removed=data.cart.find(entry=>entry.id===id);
  if(checkoutBusy || !removed)return;
  animateCartRemoval(id);
  data.cart = data.cart.filter((entry) => entry.id !== id);
  save(CART_KEY, data.cart);
  updateCounters();
  renderCart();
  removalFeedback(id,removed.qty);
}
function toggleFavorite(id) {
  if (!productById(id)) return;
  if (data.favorites.has(id)) data.favorites.delete(id);
  else data.favorites.add(id);
  save(FAVORITES_KEY, [...data.favorites]);
  updateCounters();
  if(data.filter==="favorites"&&catalogPage)renderCatalog();
  else {updateProductFavorites();if($("#product-grid"))catalogMarkup.set($("#product-grid"),catalogProducts().map(productCard).join(""));}
  if(data.favorites.has(id)){
    for(const btn of $$("[data-favorite]")){
      if(btn.dataset.favorite===id&&btn.classList.contains("is-liked")){
        shopMotion(btn.querySelector("svg")||btn,[{transform:"scale(1)"},{transform:"scale(1.18)"},{transform:"scale(1)"}],240);
      }
    }
  }
}
function updateProductFavorites(){
 for(const button of $$("[data-favorite]")){
  const liked=data.favorites.has(button.dataset.favorite);
  button.classList.toggle("is-liked",liked);
  button.setAttribute("aria-pressed",String(liked));
  if(button.classList.contains("detail-favorite"))button.textContent=liked?"♥ В любими":"♡ Добави в любими";
  else button.setAttribute("aria-label",liked?"Премахни от любими":"Добави в любими");
 }
}
function searchWords(value){
 return String(value||"").normalize("NFKC").toLocaleLowerCase("bg-BG").match(/[\p{L}\p{N}]+/gu)||[];
}
function latinWord(word){
 const letters={а:"a",б:"b",в:"v",г:"g",д:"d",е:"e",ж:"zh",з:"z",и:"i",й:"y",к:"k",л:"l",м:"m",н:"n",о:"o",п:"p",р:"r",с:"s",т:"t",у:"u",ф:"f",х:"h",ц:"ts",ч:"ch",ш:"sh",щ:"sht",ъ:"a",ь:"y",ю:"yu",я:"ya"};
 return [...word].map(c=>letters[c]||c).join("");
}
function oneEdit(a,b){
 if(a===b)return true;if(Math.abs(a.length-b.length)>1)return false;
 let i=0,j=0,edits=0;
 while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;continue}if(++edits>1)return false;
 if(a.length===b.length){if(a[i]===b[j+1]&&a[i+1]===b[j]&&a.slice(i+2)===b.slice(j+2))return true;i++;j++}else if(a.length>b.length)i++;else j++;
 }
 return edits+(a.length-i)+(b.length-j)<=1;
}
const searchCache=new WeakMap();
function searchMatches(item,query,nameOnly=false){
 let indexed=searchCache.get(item);
 if(!indexed){const names=searchWords(item.name);const contents=String(item.contents||"").replace(/(?:×|x)\s*\d+(?:[.,]\d+)?\b/giu,"");const all=searchWords([item.name,item.description,contents,item.category?.name].join(" "));indexed={names,all};searchCache.set(item,indexed)}
 const words=nameOnly?indexed.names:indexed.all;
 return searchWords(query).slice(0,12).every(term=>words.some(word=>{
  if(word.includes(term))return true;
  const a=latinWord(term),b=latinWord(word);
  return b.includes(a)||(a.length>=5&&oneEdit(a,b));
 }));
}
function catalogProducts(filter=data.filter) {
  let items = [...data.products];
  if (page === "collection" && filter!=="all") items = items.filter((item) => item.group === filter || item.extraGroups?.includes(filter));
  else if (page !== "home" && filter !== "all") {
    items = items.filter((item) => filter === "favorites" ? data.favorites.has(item.id) : item.group === filter || item.extraGroups?.includes(filter));
  }
  if (data.search.trim()) {
    items=items.filter(item=>searchMatches(item,data.search)).sort((a,b)=>Number(searchMatches(b,data.search,true))-Number(searchMatches(a,data.search,true)));
  }
  if (page==="home") return items.filter(p=>p.featured_slot && p.stock_quantity>0).sort((a,b)=>a.featured_slot-b.featured_slot).slice(0,4);
  if (data.budget) {
    const [low,high]=data.budget.split("|").map(Number);
    items=items.filter(p=>p.price_eur>=low && p.price_eur<=high);
  }
  return sortPrice(items,data.sort);
}
let publishedProducts=new Set();
const productLink=id=>publishedProducts.has(id) ? "./p/"+encodeURIComponent(id)+"/" : "./product/?id="+encodeURIComponent(id);
function setupShare(wrapper,item) {
  const button=document.createElement("button");
  button.className="text-link";button.type="button";button.textContent="Сподели комплекта";
  const url=new URL(productLink(item.id),document.baseURI).href;
  button.onclick=async()=>{
    try{
      if(navigator.share) await navigator.share({title:item.name,url});
      else {await navigator.clipboard.writeText(url);notify("Линкът е копиран.","success")}
    }catch(error){if(error.name!=="AbortError")window.prompt("Линк към комплекта",url)}
  };
  wrapper.querySelector(".product-page-buttons").append(button);
}
function displayPrice(item) {
  const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Sofia"}).format(new Date());
  const previous=Number(item.compare_at_price_eur);
  return (previous>item.price_eur && item.promo_until>=today ? '<del class="previous-price">'+escapeHTML(price(previous))+'</del> ' : '')+escapeHTML(price(item.price_eur));
}
function productCard(item) {
  const liked = data.favorites.has(item.id);
  const images=[...new Set(item.images.map(im=>imageURL(im.image_url)).filter(Boolean))];
  const alternate=images[1]||"";
  return '<article class="product-card">' +
    '<a href="' + productLink(item.id) + '" class="product-image-link" aria-label="Виж ' + escapeHTML(item.name) + '">' +
      '<div class="product-image-wrap">' + photo(productPhoto(item), item.name) +
        (alternate?'<img class="product-hover-photo" data-shop-photo data-hover-src="'+escapeHTML(alternate)+'" alt="" aria-hidden="true" decoding="async" hidden />':'')+
        '<span class="product-tag">' + escapeHTML(groupInfo(item.group).label) + '</span></div></a>' +
      '<button class="favorite-button' + (liked ? ' is-liked' : '') + '" type="button" data-favorite="' + escapeHTML(item.id) + '" aria-pressed="' + liked + '" aria-label="' + (liked ? "Премахни от любими" : "Добави в любими") + '">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 8.5c0 4.4-8.5 10.2-8.5 10.2S3.5 12.9 3.5 8.5a4.5 4.5 0 0 1 8.5-2 4.5 4.5 0 0 1 8.5 2Z"/></svg></button>' +
    '<div class="product-info">' +
      '<h3 class="product-title"><a href="' + productLink(item.id) + '">' + escapeHTML(item.name) + '</a></h3>' +
      (item.contents ? '<p class="gift-summary">'+escapeHTML(item.contents.split(/\n+/).join(" · "))+'</p>' : '') +
      '<div class="product-row"><strong class="price">' + displayPrice(item) + '</strong>' +
      '<button class="product-cta" type="button" data-add="' + escapeHTML(item.id) + '"' + (item.stock_quantity > 0 ? "" : " disabled") + '>' +
        (item.stock_quantity > 0 ? "Добави +": "Изчерпан") + '</button></div></div></article>';
}
function clearFilters(key="all"){
 if(key==="category"||key==="all")data.filter="all";
 if(key==="search"||key==="all"){data.search="";if($("#catalog-search"))$("#catalog-search").value="";}
 if(key==="budget"||key==="all"){data.budget="";if($("#budget-filter"))$("#budget-filter").value="";}
 renderCatalog();renderSuggestions(false);filterMotion();
}
function filterControls(){
 if(page!=="products"&&page!=="collection")return;
 for(const btn of $$(".catalog-filters [data-filter]")){
  if(!btn.dataset.label)btn.dataset.label=btn.textContent.trim();
  if(btn.dataset.filter==="all")btn.dataset.label="Всички";
  else if(data.categories.some(c=>c.slug===btn.dataset.filter))btn.dataset.label=data.categories.find(c=>c.slug===btn.dataset.filter).name;
  btn.textContent=btn.dataset.label+(data.catalogState==="ready"?" ("+catalogProducts(btn.dataset.filter).length+")":"");
  btn.setAttribute("aria-pressed",String(btn.dataset.filter===data.filter));
 }
 let box=$("#active-filters");
 if(!box){box=document.createElement("div");box.id="active-filters";box.className="active-filters";$("#product-grid").before(box);}
 const entries=[];
 if(page==="products"&&data.filter!=="all")entries.push(["category",data.filter==="favorites"?"Любими":groupInfo(data.filter).label]);
 if(data.search.trim())entries.push(["search","Търсене: "+data.search.trim()]);
 if(data.budget){const [lo,hi]=data.budget.split("|").map(Number);entries.push(["budget",lo===hi?price(lo):price(lo)+" – "+price(hi)]);}
 box.hidden=!entries.length;box.innerHTML=entries.map(([key,label])=>'<button type="button" class="filter-chip" data-clear-filter="'+key+'" aria-label="Премахни '+escapeHTML(label)+'">'+escapeHTML(label)+' <span aria-hidden="true">×</span></button>').join("")+(entries.length>1?'<button type="button" class="text-link" data-clear-filter="all">Изчисти всички</button>':"");
}
let suggestionIndex=-1;
function renderSuggestions(show=true){
 const input=$("#catalog-search"),list=$("#search-suggestions");if(!input||!list)return;
 const clear=$("#catalog-search-clear");if(clear)clear.hidden=!input.value;
 const q=input.value.trim().toLocaleLowerCase("bg-BG");
 const matches=show&&q.length>=2&&data.catalogState==="ready"?catalogProducts().slice(0,6):[];
 list.hidden=!matches.length;input.setAttribute("aria-expanded",String(!!matches.length));input.removeAttribute("aria-activedescendant");suggestionIndex=-1;
 list.innerHTML=matches.map((p,i)=>'<li role="option" id="search-option-'+i+'" aria-selected="false"><a href="'+productLink(p.id)+'"><span>'+escapeHTML(p.name)+'</span><strong>'+escapeHTML(price(p.price_eur))+'</strong></a></li>').join("");
}
function wireSearch(input){
 const clear=document.createElement("button");clear.id="catalog-search-clear";clear.type="button";clear.className="search-clear";clear.textContent="×";clear.setAttribute("aria-label","Изчисти търсенето");clear.hidden=!input.value;
 input.after(clear);
 clear.addEventListener("click",()=>{clearFilters("search");input.focus();});
 const list=document.createElement("ul");list.id="search-suggestions";list.className="search-suggestions";list.hidden=true;list.setAttribute("role","listbox");input.closest(".catalog-search").append(list);
 input.setAttribute("role","combobox");input.setAttribute("aria-autocomplete","list");input.setAttribute("aria-controls",list.id);input.setAttribute("aria-expanded","false");
 input.addEventListener("focus",()=>renderSuggestions());
 input.addEventListener("keydown",event=>{
  if(event.key==="Escape"){renderSuggestions(false);return}
  const rows=[...list.children];if(list.hidden||!rows.length)return;
  if(event.key==="ArrowDown"||event.key==="ArrowUp"){event.preventDefault();suggestionIndex=suggestionIndex<0?(event.key==="ArrowDown"?0:rows.length-1):(suggestionIndex+(event.key==="ArrowDown"?1:-1)+rows.length)%rows.length;rows.forEach((r,i)=>r.setAttribute("aria-selected",String(i===suggestionIndex)));input.setAttribute("aria-activedescendant",rows[suggestionIndex].id);}
  else if(event.key==="Enter"&&suggestionIndex>=0){event.preventDefault();rows[suggestionIndex].querySelector("a").click();}
 });
 document.addEventListener("click",event=>{if(!input.closest(".catalog-search").contains(event.target))renderSuggestions(false);});
 input.addEventListener("blur",()=>setTimeout(()=>{if(!input.closest(".catalog-search").contains(document.activeElement))renderSuggestions(false)},120));
}
const catalogMarkup=new WeakMap();
function updateCatalogMarkup(grid,markup){
 if(catalogMarkup.get(grid)===markup && grid.childNodes.length)return;
 const hadCards=!!grid.querySelector(".product-card");
 grid.innerHTML=markup;
 catalogMarkup.set(grid,markup);
 if(hadCards&&grid.querySelector(".product-card"))shopMotion(grid,[{opacity:.9},{opacity:1}],160);
}
function renderCatalog() {
  const grid = $("#product-grid");
  if (!grid) return;
  rememberCatalog();
  const items = data.catalogState==="error"?[]:catalogProducts();
  filterControls();
  grid.setAttribute("aria-busy",String(data.catalogState==="loading"));
  if(data.catalogState==="loading"){if(page==="home"){const section=$(".home-products-section");if(section)section.hidden=false;}if(!grid.querySelector(".shop-skeleton"))updateCatalogMarkup(grid,skeleton());return;}
  $$("[data-filter]").forEach((btn) => btn.classList.toggle("is-active", btn.dataset.filter === data.filter));
  const counter = $("#catalog-count");
  if (counter) counter.textContent = page === "home" ? "" : items.length + (items.length === 1 ? " подарък" : " подаръка");
  if (page === "home") {
    const section = $(".home-products-section");
    if (section) section.hidden = items.length === 0;
    if (!items.length&&data.catalogState==="ready"){if(grid.childNodes.length)grid.replaceChildren();catalogMarkup.delete(grid);return;}
    if(section&&data.catalogState==="error")section.hidden=false;
  }
  if (!items.length) {
    let title="Тук скоро ще откриеш подаръци.",action='<a class="text-link" href="./collections/">Виж колекциите</a>';
    if(data.catalogState==="loading"){title="Зареждаме подаръците…";action=""}
    else if(data.catalogState==="error"){title="Подаръците не се заредиха.";action='<button class="text-link" data-retry>Опитай отново</button>'}
    else if(data.search.trim() || data.budget){title="Няма резултати";action='<button class="text-link" data-clear>Изчисти търсенето и бюджета</button>'}
    else if(data.filter==="favorites"){title="Още нямаш любими подаръци.";action='<a class="text-link" href="./products/">Разгледай подаръците</a>'}
    const help=data.catalogState==="error"?"Провери връзката си и опитай отново.":data.search.trim()||data.budget?"Промени търсенето или премахни някой от филтрите.":data.filter==="favorites"?"Запази подаръците, които харесваш, с иконката сърце.":"Разгледай останалите ни колекции.";
    updateCatalogMarkup(grid,'<div class="catalog-empty"><span class="catalog-empty-mark" aria-hidden="true">'+(data.filter==="favorites"?"♡":"◇")+'</span><h3>'+title+'</h3><p>'+help+'</p>'+action+'</div>');
    return;
  }
  updateCatalogMarkup(grid,items.map(productCard).join(""));
  $$("[data-filter]").forEach((btn) => btn.classList.toggle("is-active", btn.dataset.filter === data.filter));
}
function configureMerchandising() {
  const story=$("#packed-story");
  if(story){
    const packed=[...data.products].sort((a,b)=>(a.featured_slot||5)-(b.featured_slot||5)).find(p=>imageURL(p.packed_photo) && p.images.some(im=>im.image_url===p.packed_photo));
    story.hidden=!packed;
    if(packed){story.querySelector("img").src=packed.packed_photo;story.querySelector("a").href=productLink(packed.id)}
  }
  const select=$("#budget-filter");
  if(!select)return;
  const prices=[...new Set(data.products.map(p=>p.price_eur))].sort((a,b)=>a-b);
  const count=Math.min(3,prices.length);
  const options=[];
  for(let i=0;i<count;i++){
    const low=prices[Math.floor(i*prices.length/count)],high=prices[Math.floor((i+1)*prices.length/count)-1];
    options.push('<option value="'+low+'|'+high+'">'+(low===high?price(low):price(low)+' – '+price(high))+'</option>');
  }
  select.innerHTML='<option value="">Всички цени</option>'+options.join("");
  select.value=data.budget;if(select.value!==data.budget)data.budget="";
  select.parentElement.hidden=count<2;
  select.onchange=()=>{data.budget=select.value;renderCatalog();renderSuggestions(document.activeElement===$("#catalog-search"));filterMotion()};
}
function renderCustomCategories() {
  const campaign = CAMPAIGNS[document.documentElement.dataset.campaign];
  const featuredSlug = campaign && campaign.slug !== "povodi" ? campaign.slug : "";
  const filters = $(".catalog-filters");
  if (filters) {
    // Keep every catalog category visible, including holidays without products.
    // The holiday only changes which category is promoted next to "Всички".
    const buttons = new Map(Array.from(filters.querySelectorAll("button[data-filter]"))
      .map(button => [button.dataset.filter, button]));
    const allButton = buttons.get("all");
    const slugs = [...new Set([
      ...data.categories.map(category => category.slug),
      ...Array.from(buttons.keys()).filter(slug => slug !== "all")
    ])].filter(slug => slug !== "all");
    const sorted = featuredSlug && slugs.includes(featuredSlug)
      ? [featuredSlug, ...slugs.filter(slug => slug !== featuredSlug)]
      : slugs;
    const ordered = [];
    if (allButton) ordered.push(allButton);
    for (const slug of sorted) {
      let button = buttons.get(slug);
      if (!button) {
        button = document.createElement("button");
        button.className = "filter-button dynamic-filter";
        button.type = "button";
        button.dataset.filter = slug;
      }
      const category = data.categories.find(item => item.slug === slug);
      if (category) button.textContent = category.name;
      button.classList.toggle("is-featured", slug === featuredSlug);
      button.classList.toggle("is-active", slug === data.filter);
      ordered.push(button);
    }
    filters.replaceChildren(...ordered);
  }
  if (page === "collections") {
    const grid = $(".collections-grid");
    if (!grid) return;
    grid.querySelectorAll(".collection-card-custom").forEach(node => node.remove());
    // The large tile is reserved for the current holiday; show the other
    // holidays as separate permanent cards, even while their catalogs are empty.
    const staticSlugs = new Set(["bebe", "deca", "povodi"]);
    const holidayCampaigns = Object.values(CAMPAIGNS).filter(item => item.slug !== "povodi");
    const anchor = grid.querySelector(".collection-card:not(.collection-card-large)");
    const everydayCard = grid.querySelector('.collection-card[href*="category=povodi"]:not(.collection-card-large)');
    if (everydayCard) everydayCard.hidden = campaign?.slug === "povodi";
    for (const category of data.categories) {
      if (category.slug === featuredSlug || staticSlugs.has(category.slug)) continue;
      const season = holidayCampaigns.find(item => item.slug === category.slug);
      const link = document.createElement("a");
      link.href = "./collection/?category=" + encodeURIComponent(category.slug);
      link.className = "collection-card collection-card-custom";
      const image = document.createElement("img");
      image.src = season?.image || "./assets/images/occasions.webp";
      image.alt = "Подаръци за " + category.name;
      image.loading = "lazy";
      const shade = document.createElement("span");
      shade.className = "collection-shade";
      const label = document.createElement("span");
      label.className = "collection-number";
      label.textContent = season ? "празнична колекция" : "колекция";
      const title = document.createElement("span");
      title.className = "collection-title";
      title.textContent = category.name;
      link.append(image, shade, label, title);
      grid.insertBefore(link, anchor);
    }
  }
}
function renderCollectionHeading() {
  if (page !== "collection") return;
  const headingCategory=validFilter(params.get("category") || "all");
  const group = groups[headingCategory] || (data.categories.some((item) => item.slug === headingCategory) ? groupInfo(headingCategory) : null);
  const title = $("#collection-title"), description = $("#collection-description"), eyebrow = $("#collection-overline");
  if (!group) {
    if (title) title.textContent = "Всички подаръци";
    if (description) description.textContent = "Открий нашите колекции.";
    return;
  }
  if (title) title.innerHTML = group.title;
  if (description) description.textContent = group.subtitle;
  if (eyebrow) eyebrow.textContent = group.label;
  document.title = group.label + " | За усмивка.";
}
function renderBreadcrumb(item){
 const old=$(".breadcrumb-link"),existing=$(".product-breadcrumb");
 if(!old&&!existing)return;
 const nav=document.createElement("nav");nav.className="product-breadcrumb";nav.setAttribute("aria-label","Навигационна пътека");
 const links=[["Начало","./"],["Подаръци","./products/"],[groupInfo(item.group).label,"./collection/?category="+encodeURIComponent(item.group)]];
 for(const [label,href] of links){const link=document.createElement("a");link.textContent=label;link.href=href;nav.append(link);const sep=document.createElement("span");sep.textContent="/";sep.setAttribute("aria-hidden","true");nav.append(sep)}
 const last=document.createElement("span");last.textContent=item.name;last.setAttribute("aria-current","page");nav.append(last);(existing||old).replaceWith(nav);
}
function renderProduct() {
  if (page !== "product") return;
  const wrapper = $("#product-page-content");
  if (!wrapper) return;
  const previousTrack=wrapper.querySelector(".gift-slides");
  const previousIndex=previousTrack?Math.round(previousTrack.scrollLeft/Math.max(1,previousTrack.clientWidth)):0;
  const previousDialog=wrapper.querySelector(".gift-lightbox[open]");
  if(previousDialog&&data.catalogState==="ready"){if(!previousDialog.dataset.refreshPending){previousDialog.dataset.refreshPending="1";previousDialog.addEventListener("close",()=>renderProduct(),{once:true});}return;}
  stickyPurchase(null);
  const item = productById(document.body.dataset.productId || params.get("id"));
  if (data.catalogState!=="ready") {
    wrapper.innerHTML=data.catalogState==="error"?'<div class="catalog-empty"><h2>Комплектът не се зареди.</h2><p>Провери връзката си.</p><button class="button button-dark" data-retry>Опитай отново</button></div>':'<div class="shop-skeleton"><div class="skeleton-photo"></div></div><div class="shop-skeleton" role="status">Зареждаме комплекта…<div class="skeleton-line"></div><div class="skeleton-line short"></div><div class="skeleton-line"></div></div>';
    return;
  }
  if (!item) {
    wrapper.innerHTML = '<div class="catalog-empty"><h2>Не открихме този подарък.</h2><p>Разгледай останалите предложения.</p><a class="button button-dark" href="./products/">Всички подаръци <span aria-hidden="true"></span></a></div>';
    return;
  }
  document.title = item.name + " | За усмивка.";
  renderBreadcrumb(item);
  const liked = data.favorites.has(item.id);
  wrapper.innerHTML = gallery(item.images.filter(im=>imageURL(im.image_url)),item.name,escapeHTML,photo) +
    '<div class="product-page-details"><span class="eyebrow">' + escapeHTML(groupInfo(item.group).label) + '</span>' +
      '<h1>' + escapeHTML(item.name) + '</h1><p class="product-page-description">' + escapeHTML(item.description || "Подаръчен комплект за специален повод.") + '</p>' +
      '<div class="product-page-price">' + displayPrice(item) + '</div>' +
      '<p class="product-availability' + (item.stock_quantity > 0 ? ' is-available' : ' is-unavailable') + '"><span aria-hidden="true"></span>' + (item.stock_quantity > 0 ? 'Наличен' : 'Временно изчерпан') + '</p>' + (item.sku ? '<p class="product-sku">Артикул: '+escapeHTML(item.sku)+'</p>':'') + (Number(item.compare_at_price_eur)>item.price_eur && item.promo_until>=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Sofia"}).format(new Date()) ? '<p class="product-sku">Намаление до '+escapeHTML(item.promo_until.split("-").reverse().join("."))+'</p>':'') +
      '<div class="product-page-buttons"><button type="button" class="button button-dark" data-add="' + escapeHTML(item.id) + '"' + (item.stock_quantity > 0 ? "" : " disabled") + '>' +
        (item.stock_quantity > 0 ? "Добави в количката" : "Временно изчерпан") + ' <span aria-hidden="true"></span></button>' +
        '<button type="button" class="detail-favorite' + (liked ? " is-liked" : "") + '" data-favorite="' + escapeHTML(item.id) + '" aria-pressed="' + liked + '">' +
        (liked ? "♥ В любими" : "♡ Добави в любими") + '</button></div>' +
      '<div class="product-page-footnote purchase-details"><p>Плащане при получаване. Доставката се уточнява отделно.</p><a href="./delivery/">Доставка и връщане</a></div>' +
      (item.contents ? '<h2 class="gift-contents-title">Какво има в кутията</h2><ul>'+item.contents.split(/\n+/).filter(Boolean).map(line=>'<li>'+escapeHTML(line)+'</li>').join("")+'</ul>':'')+
    '</div>';
  wireGallery(wrapper,previousIndex);
  setupShare(wrapper,item);
  stickyPurchase(wrapper.querySelector(".product-page-buttons [data-add]"),price(item.price_eur),item.id);
  if(allowsStorage("functional")){
    const previous=loadSaved(RECENT_KEY).filter(id=>id!==item.id).slice(0,8);
    save(RECENT_KEY,[item.id,...previous].slice(0,9));
    const recent=previous.map(productById).filter(Boolean).slice(0,4);
    if(recent.length)wrapper.insertAdjacentHTML("beforeend",'<section class="related-gifts"><h2>Последно разглеждани подаръци</h2><div class="related-grid">'+recent.map(productCard).join("")+'</div></section>');
  }
  const related=data.products.filter(p=>p.id!==item.id&&p.stock_quantity>0).sort((a,b)=>Number(b.group===item.group)-Number(a.group===item.group)||Number(Boolean(b.featured_slot))-Number(Boolean(a.featured_slot))).slice(0,4);
  if(related.length)wrapper.insertAdjacentHTML("beforeend",'<section class="related-gifts"><h2>Още подаръци за теб</h2><div class="related-grid">'+related.map(productCard).join("")+'</div></section>');
}
function updateAmount(el,value){
 if(el.textContent===value)return;const previous=el.textContent;el.textContent=value;
 if(previous&&previous!=="—")shopMotion(el,[{opacity:.65,transform:"translateY(2px)"},{opacity:1,transform:"translateY(0)"}],160);
}
function renderCart() {
  if (page !== "cart") return;
  const grid = $("#cart-page-items"), totalField = $("#cart-page-total");
  if (!grid || !totalField) return;
  if(data.catalogState==="ready"&&appliedPromo&&setPromo&&!validOffer()){setPromo(null,"Количката вече не отговаря на условията на промокода.");return;}
  updateAmount(totalField,data.catalogState==="ready"||!data.cart.length?price(cartSubtotal()):"—");
  checkoutReview();
  checkoutAction();
  if(data.cart.length && data.catalogState!=="ready"){
    if(data.catalogState==="loading"){grid.innerHTML=skeleton(2);return;}
    grid.innerHTML = '<div class="catalog-empty"><h2>'+(data.catalogState==="error"?"Количката временно не може да се зареди.":"Зареждаме количката…")+'</h2><p>Запазихме избраните подаръци.</p>'+(data.catalogState==="error"?'<button class="button button-dark" data-retry>Опитай отново</button>':"")+'</div>';return;
  }
  if (!data.cart.length) {
    grid.innerHTML = '<div class="catalog-empty"><span class="catalog-empty-mark" aria-hidden="true">♡</span><h2>Количката е празна.</h2><p>Избери подарък от колекциите.</p><a class="button button-dark" href="./products/">Виж подаръците <span aria-hidden="true"></span></a></div>';
    return;
  }
  const rows=[...grid.querySelectorAll(".cart-page-line")];
  if(rows.length===data.cart.length&&data.cart.every((entry,i)=>rows[i]?.querySelector("[data-remove]")?.dataset.remove===entry.id&&productById(entry.id))){
    data.cart.forEach((entry,i)=>{const row=rows[i],item=productById(entry.id);row.querySelector(".cart-quantity").textContent=entry.qty;row.querySelector(".cart-unit-price").textContent=price(item.price_eur)+" / бр.";updateAmount(row.querySelector(".cart-line-price"),price(item.price_eur*entry.qty));row.querySelector("[data-qty='1']").disabled=entry.qty>=item.stock_quantity;});return;
  }
  grid.innerHTML = data.cart.map((entry) => {
    const item = productById(entry.id);
    if (!item) return "";
    return '<article class="cart-page-line"><a href="' + productLink(item.id) + '" class="cart-line-image">' + photo(productPhoto(item), item.name) + '</a>' +
      '<div><div class="cart-line-heading"><a class="cart-line-name" href="' + productLink(item.id) + '">' + escapeHTML(item.name) + '</a>' +
        '<span class="cart-line-price">' + escapeHTML(price(item.price_eur * entry.qty)) + '</span></div>' +
        '<p class="cart-unit-price">' + escapeHTML(price(item.price_eur)) + ' / бр.</p>' +
        '<div class="cart-line-controls"><button class="qty-button" type="button" data-qty="-1" data-id="' + escapeHTML(item.id) + '" aria-label="Намали">−</button>' +
        '<span class="cart-quantity">' + entry.qty + '</span><button class="qty-button" type="button" data-qty="1" data-id="' + escapeHTML(item.id) + '" aria-label="Увеличи"' + (entry.qty >= item.stock_quantity ? ' disabled' : '') + '>+</button>' +
        '<button class="cart-remove" type="button" data-remove="' + escapeHTML(item.id) + '">Премахни</button></div></div></article>';
  }).join("");
}
// Guest checkout is a secure server-side order request, not a client-side write
// to gift_orders. Prices, stock and order numbers are assigned by Supabase.
let checkoutEnabled = false;
let checkoutState = "loading";
let checkoutBusy = false;
let checkoutRequestKey = null;
function cartSubtotal() {
  return Math.round(data.cart.reduce((sum,entry)=>{
    const item=productById(entry.id);
    return sum+(item ? item.price_eur*entry.qty : 0);
  },0)*100)/100;
}
const PROMO_KEY = "zausmivka_cart_promo_v1";
let appliedPromo = null;
let checkingPromo = false;

function promoEligible(offer){return !offer?.category_id||(data.cart.length>0&&data.cart.every(entry=>{const p=productById(entry.id);return p&&(p.category_id===offer.category_id||(p.extra_category_ids||[]).includes(offer.category_id))}));}
function validOffer(){return cartSubtotal()>=Number(appliedPromo?.min_subtotal_eur||0)&&promoEligible(appliedPromo)?appliedPromo:null;}
function cartPayable() {return promoPayable(cartSubtotal(),validOffer());}
let setPromo;
function checkoutAction() {
  if (page !== "cart") return;
  const button = $("#checkout-button"), status = $("#checkout-status");
  if (!button || !status) return;
  const validCart = data.catalogState==="ready" && data.cart.length>0 && data.cart.every((entry)=>
    productById(entry.id)?.stock_quantity >= entry.qty && entry.qty>0);
  button.disabled = checkoutState==="loading" || checkingPromo || checkoutBusy || (checkoutEnabled && !validCart);
  button.textContent = checkoutState==="loading" ? "Проверка…" : checkoutEnabled ? "Продължи към поръчка" : "Преглед на формата";
  const submit=$("#checkout-submit");
  if (submit) {
    submit.disabled = checkingPromo || !checkoutEnabled || !validCart || checkoutBusy;
    submit.setAttribute("aria-busy",String(checkoutBusy));
    if (!checkoutBusy) submit.textContent = checkoutEnabled ? "Изпрати заявката" : "Приемането на заявки не е активно";
  }
  if (checkoutState==="loading") status.textContent="Проверяваме възможността за поръчка.";
  else if (checkoutState==="unavailable") status.textContent="Не успяхме да проверим приемането на поръчки. Обнови страницата, за да опиташ отново.";
  else if (!checkoutEnabled) status.textContent="Можеш да разгледаш формата. Реални заявки ще се приемат след финализиране на данните за търговеца и доставките.";
  else if (!validCart) status.textContent="Избери наличен продукт, за да продължиш.";
  else status.textContent="Доставката се уточнява преди изпращане.";
}
function checkoutError(message) {
  const element = $("#checkout-error");
  if (!element) return;
  element.textContent = message || "";
  element.hidden = !message;
}
function checkoutReview() {
  const target=$("#checkout-review-lines");
  if (!target) return;
  target.innerHTML=data.cart.map((entry)=>{
    const product=productById(entry.id);
    if (!product) return "";
    return '<div class="checkout-review-line"><span>'+escapeHTML(entry.qty===1 ? product.name : product.name+" × "+entry.qty)+'</span><strong>'+
      escapeHTML(price(product.price_eur*entry.qty))+'</strong></div>';
  }).join("");
  renderPromoDiscount(cartSubtotal(), validOffer(), price);
  const total=$("#checkout-review-total");
  if (total) updateAmount(total,price(cartPayable()));
}
let checkoutStatusPending=null;
function checkoutStatus(){
 if(page!=="cart")return Promise.resolve();
 if(!checkoutStatusPending)checkoutStatusPending=checkoutStatusOnce().finally(()=>{checkoutStatusPending=null});
 return checkoutStatusPending;
}
async function checkoutStatusOnce() {
  checkoutState="loading";checkoutAction();
  try {
    const rows=await publicTable("gift_shop_settings?select=checkout_enabled&id=eq.main&limit=1");
    checkoutEnabled=rows[0]?.checkout_enabled===true;
    checkoutState=typeof rows[0]?.checkout_enabled==="boolean"?"ready":"unavailable";
  } catch(error) {
    console.warn("Checkout setting unavailable:",error);
    checkoutEnabled=false; // fail closed; never accept orders with unknown status
    checkoutState="unavailable";
  }
  checkoutAction();
}
function wireCheckoutValidation(form){
 const fields=[...form.elements].filter(el=>el.matches("input,select,textarea")&&el.name&&el.name!=="company_website");
 const touched=new Set();
 const update=el=>{
   const wrapper=el.closest(".checkout-field,.checkout-check");
   if(!wrapper)return;
   if(el.name==="customer_phone")el.setCustomValidity(!el.value.trim()||/^\+?[0-9]{8,15}$/.test(normalizePhone(el.value))?"":"Въведи валиден телефонен номер.");
   let hint=wrapper.querySelector(".field-error");
   const invalid=el.willValidate&&el.getClientRects().length&&!el.validity.valid;
   if(!hint&&invalid){hint=document.createElement("small");hint.className="field-error";hint.id="field-error-"+el.name;wrapper.append(hint)}
   if(hint){hint.hidden=!invalid;hint.textContent=invalid?(el.validity.valueMissing?(el.type==="checkbox"?"Потвърди това условие.":"Попълни задължителното поле."):el.validity.typeMismatch?"Въведи валиден имейл.":el.validity.tooShort?"Въведи поне "+el.minLength+" символа.":el.validity.tooLong?"Въведи до "+el.maxLength+" символа.":el.validationMessage):"";}
   if(invalid){el.setAttribute("aria-invalid","true");const ids=new Set((el.getAttribute("aria-describedby")||"").split(/\s+/).filter(Boolean));if(hint)ids.add(hint.id);el.setAttribute("aria-describedby",[...ids].join(" "));}
   else el.removeAttribute("aria-invalid");
 };
 fields.forEach(el=>{el.addEventListener("blur",()=>{touched.add(el);update(el)});el.addEventListener("input",()=>{if(touched.has(el))update(el)});el.addEventListener("change",()=>{if(touched.has(el))update(el)})});
 return ()=>{fields.forEach(el=>{touched.add(el);update(el)})};
}
function wireOrderCopy(){
 const code=$("#checkout-order-code");if(!code)return;
 const button=document.createElement("button");button.className="order-copy";button.type="button";button.setAttribute("aria-label","Копирай номера на поръчката");button.textContent="⧉";
 button.addEventListener("click",async()=>{try{await navigator.clipboard.writeText(code.textContent);button.textContent="✓";notify("Номерът е копиран.","success");setTimeout(()=>button.textContent="⧉",1200)}catch{notify("Копирай номера от текста на потвърждението.","warning")}});code.after(button);
}
function setupCheckout() {
  if (page!=="cart") return;
  const start=$("#checkout-button"), form=$("#checkout-form"), panel=$("#checkout-panel");
  if (!start||!form||!panel) return;
  const intro = $("#cart-intro") || $(".compact-intro");
  const phone=form.elements.customer_phone;phone?.addEventListener("blur",()=>{phone.value=phoneFormat(phone.value)});
  function checkoutSteps(index){for(const holder of $$("[data-checkout-steps]"))holder.innerHTML=stepsMarkup(["Количка","Данни и доставка","Потвърждение"].map((label,i)=>({label,state:i<index?"done":i===index?"current":"next"})));}
  checkoutSteps(0);
  start.addEventListener("click",()=>{
    if (checkoutState==="loading" || checkoutBusy || (checkoutEnabled && !data.cart.length)) return;
    checkoutReview(); checkoutError("");
    $(".cart-page").hidden=true;
    if (intro) intro.hidden=true;
    panel.hidden=false;checkoutSteps(1);
    $("#checkout-title").focus({preventScroll:true});
    panel.scrollIntoView({block:"start",behavior:"smooth"});
  });
  $("#checkout-back")?.addEventListener("click",()=>{
    if (checkoutBusy) return;
    panel.hidden=true;checkoutSteps(0);
    $(".cart-page").hidden=false;
    if (intro) intro.hidden=false;
    start.focus({preventScroll:true});
    $(".cart-page")?.scrollIntoView({block:"start",behavior:"smooth"});
  });
  if ($("#promo-form")) setPromo = setupPromo({
    getGross:()=>data.catalogState==="ready"?cartSubtotal():null,isEligible:offer=>data.catalogState!=="ready"||promoEligible(offer),
    savedCode: allowsStorage("necessary") && data.cart.length ? loadSaved(PROMO_KEY)[0] : null,
    isBusy: () => checkoutBusy,
    onChecking(value) { checkingPromo=value; checkoutAction(); },
    onChange(offer) {
      appliedPromo = offer;
      save(PROMO_KEY, offer ? [offer.code] : []);
      renderCart();
    }
  });
  initOfficePicker(form);
  const picker=$("#checkout-office-picker"),officeError=document.createElement("small");
  officeError.className="field-error";officeError.id="checkout-office-error";officeError.hidden=true;officeError.setAttribute("role","status");picker?.after(officeError);
  const clearOfficeError=()=>{officeError.hidden=true;officeError.textContent="";picker?.removeAttribute("aria-invalid");picker?.removeAttribute("aria-describedby")};
  for(const field of [form.elements.delivery_location,form.elements.delivery_city,form.elements.courier,form.elements.delivery_type]){
   field?.addEventListener("input",clearOfficeError);field?.addEventListener("change",clearOfficeError);
  }
  const validateFields=wireCheckoutValidation(form);
  form.addEventListener("invalid",validateFields,true);
  wireOrderCopy();
  form.addEventListener("submit",async(event)=>{
    event.preventDefault();
    if (checkingPromo || checkoutBusy || !checkoutEnabled) return;
    checkoutError("");
    // A hidden field catches basic form-filling bots without affecting normal users.
    if (String(form.elements.company_website?.value || "").trim()) {
      checkoutError("Заявката не може да бъде изпратена.");
      return;
    }
    clearOfficeError();validateFields();
    if (!form.checkValidity()) {
      const invalid=[...form.elements].find(el=>el.willValidate&&!el.validity.valid&&el.getClientRects().length);
      if(invalid){invalid.scrollIntoView({block:"center",behavior:"instant"});invalid.focus({preventScroll:true});}
      form.reportValidity();return;
    }
    if (form.elements.delivery_type.value==="office" &&
        !String(form.elements.delivery_location.value||"").trim()) {
      officeError.textContent="Избери офис на куриера от списъка.";officeError.hidden=false;picker?.setAttribute("aria-invalid","true");picker?.setAttribute("aria-describedby",officeError.id);
      picker?.scrollIntoView({block:"center",behavior:"instant"});picker?.focus({preventScroll:true});
      return;
    }
    if (data.catalogState!=="ready" || !data.cart.length || !data.cart.every(entry=>productById(entry.id)?.stock_quantity>=entry.qty)){
      checkoutError("Количката се промени. Провери продуктите преди изпращане.");return;
    }
    if(appliedPromo&&!validOffer()){setPromo(null,"Количката вече не отговаря на условията на промокода.");checkoutError("Провери новата сума и потвърди отново.");return;}
    checkoutBusy=true;
    const button=$("#checkout-submit");
    if (button) {button.disabled=true;button.textContent="Изпращане…";}
    checkoutAction();
    if (!checkoutRequestKey) checkoutRequestKey=crypto.randomUUID();
    const formData=new FormData(form);
    const payload={
      p_request_key:checkoutRequestKey,
      p_customer_name:String(formData.get("customer_name")||"").trim(),
      p_customer_phone:normalizePhone(formData.get("customer_phone")),
      p_customer_email:String(formData.get("customer_email")||"").trim(),
      p_courier:String(formData.get("courier")||""),
      p_delivery_type:String(formData.get("delivery_type")||""),
      p_delivery_city:String(formData.get("delivery_city")||"").trim(),
      p_delivery_location:String(formData.get("delivery_location")||"").trim(),
      p_customer_note:String(formData.get("customer_note")||"").trim(),
      p_items:data.cart.map(entry=>({id:entry.id,qty:entry.qty})),
      p_shipping_ack:formData.get("shipping_ack")==="on",
      p_expected_subtotal:cartSubtotal()
    };
    if (appliedPromo) {
      payload.p_promo_code = appliedPromo.code;
      payload.p_expected_percent = appliedPromo.percent_off;
      if(appliedPromo.amount_off_eur!=null||appliedPromo.category_id){payload.p_expected_amount=appliedPromo.amount_off_eur??null;payload.p_expected_category=appliedPromo.category_id??null;}
    }
    try {
      const endpoint = appliedPromo ? (Object.hasOwn(payload,"p_expected_amount")?"/rest/v1/rpc/gift_submit_promo_order_v2":"/rest/v1/rpc/gift_submit_promo_order") : "/rest/v1/rpc/gift_submit_order";
      const response=await boundedFetch(config.supabaseUrl.replace(/\/+$/,"")+endpoint,{
        method:"POST",
        headers:{apikey:config.supabasePublishableKey,"Content-Type":"application/json",Accept:"application/json"},
        body:JSON.stringify(payload),
        cache:"no-store"
      });
      const value=await response.json();
      if (!response.ok || !value?.order_code) {
        if (value?.code === "P1001") {
          setPromo(null, "Невалиден или изтекъл промокод.");
          throw Error("Промокодът вече не е валиден. Провери новата сума и потвърди отново.");
        }
        const message=String(value?.message||"Поръчката не беше записана. Опитай отново.");
        throw Error(message.slice(0,220));
      }
      $("#checkout-order-code").textContent=value.order_code;
      const summary=$("#checkout-success-summary");if(summary){summary.replaceChildren();if(value.already_submitted){const notice=document.createElement("p");notice.textContent="Заявката вече е записана. Точните артикули са в личния линк за поръчката.";summary.append(notice);}for(const entry of (value.already_submitted?[]:data.cart)){const p=productById(entry.id);if(!p)continue;const line=document.createElement("div");line.className="checkout-review-line";const name=document.createElement("span");name.textContent=entry.qty+" × "+p.name;const total=document.createElement("strong");total.textContent=price(entry.qty*p.price_eur);line.append(name,total);summary.append(line);}if(!value.already_submitted&&appliedPromo&&cartSubtotal()>Number(value.subtotal_eur)){const discount=document.createElement("div");discount.className="checkout-review-line";const name=document.createElement("span");name.textContent="Промокод "+appliedPromo.code;const sum=document.createElement("strong");sum.textContent="−"+price(cartSubtotal()-Number(value.subtotal_eur));discount.append(name,sum);summary.append(discount);}const total=document.createElement("p");total.textContent="Стойност на продуктите: "+price(value.subtotal_eur??cartPayable());summary.append(total);}
      checkoutSteps(2);
      const managementToken=checkoutRequestKey;
      const managementLink=new URL("./order/#token="+encodeURIComponent(managementToken),document.baseURI).href;
      const manage=$("#checkout-manage");
      const manageAnchor=$("#checkout-manage-link");
      if(manageAnchor)manageAnchor.href=managementLink;
      if(manage)manage.hidden=false;
      const emailResult=$("#checkout-email-result");
      if(emailResult)emailResult.textContent="Проверяваме изпращането на имейла…";
      appliedPromo=null;
      save(PROMO_KEY,[]);
      data.cart=[];pendingRemovals.clear();undoUntil=0;
      save(CART_KEY,[]);
      checkoutRequestKey=null;
      panel.hidden=true;
      $(".cart-page").hidden=true;
      $("#checkout-success").hidden=false;
      shopMotion($(".checkout-success-mark"),[{transform:"scale(.75)",opacity:.4},{transform:"scale(1.08)",opacity:1},{transform:"scale(1)",opacity:1}],240);
      $("#checkout-success").querySelector("h2")?.setAttribute("tabindex","-1");$("#checkout-success").querySelector("h2")?.focus({preventScroll:true});
      updateCounters();
      $("#checkout-success").scrollIntoView({block:"start",behavior:"smooth"});
      // The customer can always use the personal link even when mail is not configured.
      // Never claim an email was delivered before the server confirms success.
      boundedFetch(config.supabaseUrl.replace(/\/+$/,"")+"/functions/v1/order-management",{
        method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action:"receipt",token:managementToken}),cache:"no-store"
      }).then(response=>response.json()).then(result=>{
        if(emailResult)emailResult.textContent=result.email_sent
          ?"Изпратихме потвърждение с личния линк на имейла ти."
          :"Автоматичните имейли още не са активни. Запази линка по-горе.";
      }).catch(()=>{
        if(emailResult)emailResult.textContent="Не успяхме да потвърдим изпращането на имейла. Запази личния линк.";
      });
    } catch(error) {
      checkoutError(navigator.onLine===false?"Няма интернет връзка. Данните са запазени в тази страница. Възстанови връзката и опитай отново.":String(error?.message||"Възникна проблем. Опитай отново.").slice(0,220));
      // Keep the same request key for safe network retries / idempotency.
      if (/Цената|Наличност|продукти/i.test(String(error?.message))) loadCatalog().catch(()=>{});
    } finally {
      checkoutBusy=false;
      if(selectionRefreshPending){if($("#checkout-success")?.hidden)refreshBrowserSelection();else selectionRefreshPending=false;}
      if (button) {button.disabled=false;button.textContent="Изпрати заявката";}
      checkoutAction();
    }
  });
}

function configureContact(value=config.contactEmail) {
  const email = String(value || "").trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
  const block=$("[data-contact-address]");
  if(block){block.hidden=false;const pending=$("[data-contact-pending]");if(pending)pending.hidden=true;block.innerHTML='<a href="mailto:'+escapeHTML(email)+'">'+escapeHTML(email)+'</a>'}
  const link = $("#public-email");
  if (!link) return;
  link.href = "mailto:" + email;
  link.textContent = email;
  link.hidden = false;
  const hint = $("#contact-coming");
  if (hint) hint.hidden = true;
}
function markActiveNavigation(){
 const category=page==="collection"?validFilter(params.get("category")||"all"):null;
 const links=$$(".desktop-nav a,.mobile-nav a");
 const routeOf=link=>new URL(link.href,document.baseURI).pathname.split("/").filter(Boolean).at(-1)?.replace(/\.html$/,"");
 const exact=link=>category&&routeOf(link)==="collection"&&new URL(link.href,document.baseURI).searchParams.get("category")===category;
 const hasCategory=links.some(exact);
 for(const link of links){
  const route=routeOf(link);
  const active=page==="collection"?(hasCategory?exact(link):route==="collections"):route===(page==="product"?"products":page)||(page==="home"&&route==="index");
  if(active)link.setAttribute("aria-current",page==="product"?"location":"page");else link.removeAttribute("aria-current");
 }
}
function initNavigationPolish(){
 markActiveNavigation();
 document.addEventListener("click",carrySelectionOnClick,true);
 const seen=new Set();let timer;
 document.addEventListener("pointerover",event=>{
  if(event.pointerType==="touch")return;
  const card=event.target.closest(".product-card");const image=card?.querySelector("[data-hover-src]");
  if(image&&image.hidden&&!image.dataset.hoverRequested&&matchMedia("(hover:hover) and (pointer:fine)").matches){
   image.dataset.hoverRequested="true";image.addEventListener("load",()=>{image.hidden=false},{once:true});image.src=image.dataset.hoverSrc;
  }
  clearTimeout(timer);
  const link=event.target.closest(".product-image-link,.product-title a,.desktop-nav a");
  if(!link||!matchMedia("(hover:hover) and (pointer:fine)").matches||navigator.connection?.saveData||/2g|3g/.test(navigator.connection?.effectiveType||"")||navigator.onLine===false)return;
  const url=new URL(link.href);if(url.origin!==location.origin||url.hash||seen.has(url.href)||seen.size>=4)return;
  timer=setTimeout(()=>{if(!link.matches(":hover"))return;seen.add(url.href);const hint=document.createElement("link");hint.rel="prefetch";hint.href=url.href;hint.as="document";document.head.append(hint)},180);
 },{passive:true});
 document.addEventListener("pointerout",()=>clearTimeout(timer),{passive:true});
}
let settingsPending=null,settingsLoaded=false,settingsRetry=false;
function refreshPublicSettings(){
 if(settingsLoaded||settingsPending)return settingsPending;
 settingsPending=publicTable("gift_shop_settings?select=contact_email,facebook_url,instagram_url,tiktok_url&id=eq.main").then(rows=>{
  const settings=rows[0]||{};configureContact(settings.contact_email);
  for(const host of $$("[data-social-links]")){host.replaceChildren();for(const [key,label] of Object.entries(SOCIALS)){const url=socialUrl(key,settings[key]);if(!url)continue;const link=document.createElement("a");link.href=url;link.target="_blank";link.rel="noopener noreferrer";link.textContent=label;host.append(link);}host.hidden=!host.children.length;}
  settingsLoaded=true;
 }).catch(()=>{if(!settingsRetry){settingsRetry=true;setTimeout(refreshPublicSettings,2500)}}).finally(()=>{settingsPending=null});
 return settingsPending;
}
function initUI() {
  initOverlayScroll();
  monitorErrors("store");
  initNavigationPolish();
  if(catalogPage){
   window.addEventListener("pagehide",rememberCatalog);
   document.addEventListener("click",event=>{if(event.target.closest("a"))rememberCatalog();},true);
   for(const name of ["wheel","touchstart","keydown"])window.addEventListener(name,()=>{if(restorePosition!==null){restorePosition=null;if("scrollRestoration" in history)history.scrollRestoration="auto";}},{passive:true});
  }
  document.addEventListener("load",event=>{
   const img=event.target;
   if(img instanceof HTMLImageElement&&img.hasAttribute("data-shop-photo")&&img.loading==="lazy"&&!img.dataset.shopLoaded){img.dataset.shopLoaded="true";shopMotion(img,[{opacity:.9},{opacity:1}],180);}
  },true);
  document.addEventListener("error",event=>{
   const img=event.target;
   if(!(img instanceof HTMLImageElement)||!img.hasAttribute("data-shop-photo"))return;
   if(img.classList.contains("product-hover-photo")){img.remove();return;}
   const fallback=document.createElement("div");fallback.className="photo-unavailable";fallback.setAttribute("role","img");fallback.setAttribute("aria-label","Снимката временно не се зарежда");
   const mark=document.createElement("span");mark.textContent="♡";fallback.append(mark);img.replaceWith(fallback);
  },true);
  const toolbar=$(".catalog-toolbar");if(toolbar&&(page==="products"||page==="collection")){const label=document.createElement("label");label.className="budget-control sort-control";label.innerHTML='Подреди <select aria-label="Подреди по цена"><option value="">По подразбиране</option><option value="asc">Цена: ниска към висока</option><option value="desc">Цена: висока към ниска</option></select>';toolbar.prepend(label);label.querySelector("select").value=data.sort;label.querySelector("select").onchange=e=>{data.sort=e.target.value;renderCatalog()};}
  // The <base> element on clean directory URLs changes fragment resolution.
  // Keep the accessible skip link on the current page, including its query.
  const skip = $(".skip-link");
  if (skip) {
    skip.addEventListener("click", (event) => {
      const destination = $("#content");
      if (!destination) return;
      event.preventDefault();
      destination.setAttribute("tabindex", "-1");
      destination.focus({ preventScroll: true });
      destination.scrollIntoView({ block: "start", behavior: "auto" });
    });
  }
  $("#current-year").textContent = String(new Date().getFullYear());
  configureContact();
  refreshPublicSettings();
  window.addEventListener("online",refreshPublicSettings);
  initOffer(config);
  const menuButton = $(".menu-trigger"), mobileMenu = $("#mobile-nav");
  if (menuButton && mobileMenu) {
    const desktop=window.matchMedia("(min-width:1131px)");
    const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
    let closeTimer;
    const shade=document.createElement("div");shade.className="mobile-menu-shade";shade.hidden=true;shade.setAttribute("aria-hidden","true");mobileMenu.before(shade);
    const sizeShade=()=>{if(!shade.hidden)shade.style.top=Math.max(0,mobileMenu.getBoundingClientRect().top)+"px"};
    const icon=menuButton.querySelector("svg");
    if(icon)icon.innerHTML='<path class="menu-line-top" d="M3 6h18"/><path class="menu-line-mid" d="M3 12h18"/><path class="menu-line-bottom" d="M3 18h18"/>';
    const setExpanded=open=>{
      menuButton.setAttribute("aria-expanded",String(open));
      menuButton.setAttribute("aria-label",open?"Затвори менюто":"Отвори менюто");
    };
    const finishClose=()=>{
      clearTimeout(closeTimer);
      mobileMenu.hidden=true;
      shade.hidden=true;shade.classList.remove("is-visible");
      mobileMenu.inert=false;
      mobileMenu.classList.remove("menu-collapsed");
      syncOverlayScroll();
    };
    const closeMobileMenu=(immediate=false)=>{
      clearTimeout(closeTimer);
      setExpanded(false);
      if(mobileMenu.contains(document.activeElement))menuButton.focus({preventScroll:true});
      if(immediate||reduced.matches||desktop.matches||mobileMenu.hidden){finishClose();return;}
      mobileMenu.inert=true;
      shade.classList.remove("is-visible");
      mobileMenu.classList.add("menu-collapsed");
      // Keep the existing background lock until the closing transition finishes.
      closeTimer=setTimeout(finishClose,210);
    };
    const openMobileMenu=()=>{
      clearTimeout(closeTimer);
      if(desktop.matches)return;
      if(mobileMenu.hidden){
        mobileMenu.classList.add("menu-collapsed");
        mobileMenu.hidden=false;
        syncOverlayScroll();
        // Establish the fully clipped start state before expanding the overlay.
        void getComputedStyle(mobileMenu).clipPath;
      }
      shade.hidden=false;sizeShade();void shade.offsetWidth;shade.classList.add("is-visible");
      mobileMenu.inert=false;
      setExpanded(true);
      mobileMenu.classList.remove("menu-collapsed");
      syncOverlayScroll();
    };
    menuButton.addEventListener("click",()=>{
      if(menuButton.getAttribute("aria-expanded")==="true")closeMobileMenu();
      else openMobileMenu();
    });
    shade.addEventListener("click",()=>closeMobileMenu());
    window.addEventListener("resize",sizeShade);window.visualViewport?.addEventListener("resize",sizeShade);
    mobileMenu.addEventListener("click",event=>{
      if(event.target.closest("a"))closeMobileMenu(true);
    });
    document.addEventListener("keydown",event=>{
      if(event.key==="Escape"&&!mobileMenu.hidden&&!document.querySelector("dialog[open]")){
        closeMobileMenu();menuButton.focus({preventScroll:true});
      }
    });
    const closeOnDesktop=()=>{if(desktop.matches)closeMobileMenu(true)};
    if(desktop.addEventListener)desktop.addEventListener("change",closeOnDesktop);
    else desktop.addListener(closeOnDesktop);
  }
  if (page === "collection") renderCollectionHeading();
  if (page === "products") {
    const search = $("#catalog-search");
    if (search) {
      search.value = data.search;
      search.addEventListener("input", () => {
        data.search = search.value;
        renderCatalog();renderSuggestions();
      });
      wireSearch(search);
      if (params.get("search") === "1") search.focus();
    }
  }
  document.addEventListener("click", (event) => {
    if(event.target.closest("[data-retry]")){loadCatalog();if(page==="cart"&&checkoutState==="unavailable")checkoutStatus();return}
    const clear=event.target.closest("[data-clear-filter]");if(clear){clearFilters(clear.dataset.clearFilter);return;}
    if(event.target.closest("[data-clear]")){clearFilters("search");clearFilters("budget");return;}
    const add = event.target.closest("[data-add]");
    if (add && !add.disabled) return addToCart(add.dataset.add);
    const favorite = event.target.closest("[data-favorite]");
    if (favorite) return toggleFavorite(favorite.dataset.favorite);
    const filter = event.target.closest("[data-filter]");
    if (filter) {
      data.filter = validFilter(filter.dataset.filter);
      renderCatalog();renderSuggestions(document.activeElement===$("#catalog-search"));
      filterMotion();
      return;
    }
    const qty = event.target.closest("[data-qty]");
    if (qty && !qty.disabled) return changeQty(qty.dataset.id, Number(qty.dataset.qty));
    const remove = event.target.closest("[data-remove]");
    if (remove) return removeFromCart(remove.dataset.remove);
  });
  renderCollectionHeading();
  updateCounters();
  setupCheckout();
}

async function publicTable(query) {
  const url = config.supabaseUrl.replace(/\/+$/, "") + "/rest/v1/" + query;
  const response = await boundedFetch(url, {
    headers: { apikey: config.supabasePublishableKey, Accept: "application/json" },
    cache: "no-store"
  });
  if (!response.ok) throw new Error("Catalog unavailable: " + response.status);
  const rows = await response.json();
  if (!Array.isArray(rows)) throw new Error("Catalog response invalid");
  return rows;
}
async function catalogRows(query,limit) {
  const separator=query.includes("?")?"&":"?";
  const rows=[];
  for(let offset=0;;offset+=limit){
    const batch=await publicTable(query+separator+"limit="+limit+"&offset="+offset);
    rows.push(...batch);
    if(batch.length<limit)return rows;
  }
}
let catalogLoading=null;
function loadCatalog(){
  if(catalogLoading)return catalogLoading;
  catalogLoading=loadCatalogOnce().finally(()=>{catalogLoading=null});return catalogLoading;
}
async function loadCatalogOnce() {
  const hadCatalog=data.catalogState==="ready";
  data.catalogState="loading";
  if(!hadCatalog){renderCatalog();renderCart();renderProduct();}checkoutAction();
  if (!config.supabaseUrl || !config.supabasePublishableKey){data.catalogState="error";renderCatalog();renderCart();renderProduct();return;}
  try {
    const [categories, products, images, capacities, publication] = await Promise.all([
      catalogRows("gift_categories?select=id,name,slug,description&is_active=eq.true&order=sort_order.asc,id.asc",250),
      catalogRows("gift_products?select=id,name,slug,description,price_eur,stock_quantity,category_id,is_published,contents,featured_slot,packed_photo,sku,compare_at_price_eur,promo_until,extra_category_ids&is_published=eq.true&order=created_at.desc,id.asc",100),
      catalogRows("gift_product_images?select=id,product_id,image_url,alt_text,sort_order&order=sort_order.asc,id.asc",500),
      catalogRows("rpc/gift_store_capacity?order=product_id.asc",500),
      boundedFetch(new URL("./store-publication.json",document.baseURI),{cache:"no-cache"}).then(r=>r.json()).catch(()=>({}))
    ]);
    publishedProducts=new Set(publication.ids||[]);
    const available=new Map(capacities.map(row=>[row.product_id,row.available]));
    data.catalogState="ready";
    const catById = new Map(categories.map((item) => [item.id, item]));
    const imagesById = new Map();
    for (const image of images) {
      if (!imagesById.has(image.product_id)) imagesById.set(image.product_id, []);
      imagesById.get(image.product_id).push(image);
    }
    data.categories = categories;
    data.products = products.filter((item) => item && typeof item.id === "string" && typeof item.name === "string" &&
      Number.isFinite(Number(item.price_eur)) && Number(item.price_eur) >= 0).map((item) => {
      const product = {
        ...item,
        price_eur: Number(item.price_eur),
        stock_quantity: Math.max(0, Number(available.get(item.id) ?? item.stock_quantity) || 0),
        images: imagesById.get(item.id) || [],
        category: catById.get(item.category_id) || null
      };
      product.group = productGroup(product);
      product.extraGroups=(item.extra_category_ids||[]).map(id=>catById.get(id)?.slug).filter(Boolean);
      return product;
    });
    configureMerchandising();
    syncCart();
    renderCustomCategories();
    renderCollectionHeading();
  } catch (error) {
    data.catalogState="error";
    console.error("Store catalog:", error);
    // Do not erase saved cart entries when the catalog is temporarily offline.
    updateCounters();
  }
  renderCatalog();
  if(document.activeElement===$("#catalog-search"))renderSuggestions();
  renderCart();
  checkoutReview();
  checkoutAction();
  renderProduct();
  restoreCatalogPosition();
}
let selectionRefreshPending=false;
function refreshBrowserSelection(){
 if(checkoutBusy){selectionRefreshPending=true;return;}
 selectionRefreshPending=false;
 if(allowsStorage("necessary")){
  try{const raw=localStorage.getItem(CART_KEY);if(raw!==null){const value=JSON.parse(raw);if(Array.isArray(value))data.cart=value.filter(e=>e&&typeof e.id==="string"&&Number.isInteger(e.qty)&&e.qty>0).slice(0,100);}}catch{}
 }
 if(allowsStorage("functional")){
  try{const raw=localStorage.getItem(FAVORITES_KEY);if(raw!==null){const value=JSON.parse(raw);if(Array.isArray(value))data.favorites=new Set(value.filter(id=>typeof id==="string"));}}catch{}
 }
 // Revalidate against fresh server stock before trimming the newly read cart.
 updateCounters();updateProductFavorites();
 loadCatalog();if(page==="cart")checkoutStatus();
}
window.addEventListener("storage",event=>{if(event.key===CART_KEY||event.key===FAVORITES_KEY||event.key===null)refreshBrowserSelection()});
window.addEventListener("pageshow",event=>{if(event.persisted)refreshBrowserSelection()});
window.addEventListener("online",()=>{
 if(data.catalogState==="error")loadCatalog();
 if(page==="cart"&&checkoutState==="unavailable"&&!checkoutBusy)checkoutStatus();
});
window.addEventListener("zausmivka:consentchange", (event) => {
  if (event.detail.necessary) {
    // The cart is functional in memory before a decision and persists only afterwards.
    const stored = loadSaved(CART_KEY).filter((item) =>
      item && typeof item.id === "string" && Number.isInteger(item.qty) && item.qty > 0);
    if (!data.cart.length && stored.length) data.cart = stored.slice(0, 100);
    save(CART_KEY, data.cart);
  }
  if (event.detail.functional) {
    const stored = loadSaved(FAVORITES_KEY).filter((id) => typeof id === "string");
    for (const id of stored) data.favorites.add(id);
    save(FAVORITES_KEY, [...data.favorites]);
  }
  if(page==="product"){
   if(Boolean(event.detail.previous?.functional)!==Boolean(event.detail.functional))renderProduct();
   else updateProductFavorites();
  }
  updateCounters();
  renderCart();
  renderCatalog();
});
initUI();
initSectionMotion();
initSiteFeatures({
  onCampaign(campaign) {
    // Everyday mode keeps the default "За поводи" product labels.
    if (campaign.slug !== "povodi") {
      groups[campaign.slug] = {
        label: campaign.label,
        title: campaign.collectionTitle,
        subtitle: campaign.collectionSubtitle
      };
    }
    renderCustomCategories();
    renderCollectionHeading();markActiveNavigation();
    renderCatalog();
    renderProduct();
  }
});
Promise.all([loadCatalog(), checkoutStatus()]).then(() => {
  if (page === "cart" && params.get("step") === "checkout") {
    $("#checkout-button")?.click();
  }
});
