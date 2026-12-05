// Shared scroll lock for mobile navigation and native dialogs, including iOS Safari.
let started=false, saved=null, layers=[], touch=null;
const root=()=>document.documentElement;
const mobileNav=()=>document.querySelector("#mobile-nav:not([hidden])");
function activeLayers(){
 const sidebar=document.querySelector("#admin-root:not([hidden]) #sidebar.mobile-open");
 const nav=mobileNav();
 const menus=[sidebar,nav].filter(el=>el&&getComputedStyle(el).display!=="none");
 return [...menus,...document.querySelectorAll("dialog[open]")];
}
function sizeMenu(){
 const nav=mobileNav();
 if(nav&&getComputedStyle(nav).display!=="none"){
   const viewport=window.visualViewport;
   const bottom=viewport?viewport.offsetTop+viewport.height:window.innerHeight;
   nav.style.setProperty("--mobile-menu-space",Math.max(0,Math.floor(bottom-nav.getBoundingClientRect().top))+"px");
 }
}
export function syncOverlayScroll(){
 if(!document.body)return;
 const active=activeLayers();
 layers=layers.filter(el=>active.includes(el));
 for(const el of active)if(!layers.includes(el))layers.push(el);
 if(layers.length&&!saved){
   saved={x:window.scrollX,y:window.scrollY};
   const gap=Math.max(0,window.innerWidth-root().clientWidth);
   const padding=parseFloat(getComputedStyle(document.body).paddingRight)||0;
   root().style.setProperty("--overlay-scroll-top",-saved.y+"px");
   root().style.setProperty("--overlay-scroll-padding",padding+gap+"px");
   root().classList.add("overlay-scroll-locked");
 }else if(!layers.length&&saved){
   const {x,y}=saved;saved=null;touch=null;
   root().classList.remove("overlay-scroll-locked");
   root().style.removeProperty("--overlay-scroll-top");
   root().style.removeProperty("--overlay-scroll-padding");
   // Flush the unlocked layout before restoring the original viewport.
   void document.body.offsetHeight;
   window.scrollTo({left:x,top:y,behavior:"instant"});
 }
 sizeMenu();
}
function canScroll(target,dy,dx){
 const layer=layers[layers.length-1];
 if(!layer||!(target instanceof Element)||!layer.contains(target))return false;
 const horizontal=Math.abs(dx)>Math.abs(dy);
 const delta=horizontal?dx:dy;
 if(!delta)return true;
 for(let el=target;el;el=el.parentElement){
   const style=getComputedStyle(el);
   const overflow=horizontal?style.overflowX:style.overflowY;
   if(/auto|scroll|overlay/.test(overflow)){
     const pos=horizontal?el.scrollLeft:el.scrollTop;
     const max=horizontal?el.scrollWidth-el.clientWidth:el.scrollHeight-el.clientHeight;
     if(max>1&&((delta<0&&pos>1)||(delta>0&&pos<max-1)))return true;
   }
   if(el===layer)break;
 }
 return false;
}
export function initOverlayScroll(){
 if(started)return;started=true;
 const relevant="dialog,#sidebar,#admin-root,#mobile-nav";
 const relevantNode=node=>node.nodeType===1&&(node.matches(relevant)||node.querySelector(relevant));
 const observer=new MutationObserver(records=>{
  if(records.some(r=>r.type==="attributes"?r.target.matches(relevant):[...r.addedNodes,...r.removedNodes].some(relevantNode)))syncOverlayScroll();
 });
 observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["open","hidden","class"]});
 document.addEventListener("close",syncOverlayScroll,true);
 document.addEventListener("cancel",()=>queueMicrotask(syncOverlayScroll),true);
 window.addEventListener("resize",syncOverlayScroll);
 window.visualViewport?.addEventListener("resize",sizeMenu);
 document.addEventListener("wheel",e=>{
   if(saved&&!e.ctrlKey&&!canScroll(e.target,e.deltaY,e.deltaX)&&e.cancelable)e.preventDefault();
 },{capture:true,passive:false});
 document.addEventListener("touchstart",e=>{
   touch=e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY}:null;
 },{capture:true,passive:true});
 document.addEventListener("touchmove",e=>{
   if(!saved||!touch||e.touches.length!==1)return;
   const p=e.touches[0],dx=touch.x-p.clientX,dy=touch.y-p.clientY;
   touch={x:p.clientX,y:p.clientY};
   if(!canScroll(e.target,dy,dx)&&e.cancelable)e.preventDefault();
 },{capture:true,passive:false});
 document.addEventListener("touchend",()=>{touch=null},{passive:true});
 document.addEventListener("touchcancel",()=>{touch=null},{passive:true});
 syncOverlayScroll();
}
