import test from "node:test";
import assert from "node:assert/strict";
import {existsSync} from "node:fs";
import {readFile} from "node:fs/promises";
import {createServer} from "node:http";
import {resolve,extname} from "node:path";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
const run=promisify(execFile);
function mock(){
 const user={id:"test-admin",email:"test@example.invalid",factors:[]};
 const session={access_token:"test-token",refresh_token:"test-refresh",expires_in:3600,user};
 const day=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Sofia"}).format(new Date());
 const date=day+"T09:00:00Z";
 const orders=Array.from({length:501},(_,i)=>({id:"order-"+i,order_number:i+1,customer_name:"Тест Клиент "+i,customer_phone:"0888000000",customer_email:"test@example.invalid",created_at:date,updated_at:date,status:[0,500].includes(i)?"preparing":"pending",subtotal_eur:20,total_eur:20,shipping_eur:0,shipping_quote_pending:true,delivery_courier:"speedy",delivery_city:"София",delivery_address:"Тестов офис",delivery_method:"speedy_office"}));
 const rows={
 gift_admins:[{user_id:user.id,is_active:true}],
 gift_categories:[{id:"cat",name:"Тестова колекция",slug:"test",is_active:true,sort_order:1}],
 gift_products:[{id:"product",name:"Тестов подарък",slug:"test-gift",sku:"ZU-TEST",price_eur:20,stock_quantity:3,category_id:"cat",is_published:false}],
 gift_product_images:[],gift_orders:orders,gift_order_items:[{id:"item",order_id:"order-500",product_id:"product",product_name:"Тестов подарък",quantity:1,unit_price_eur:20,assembly_snapshot:[{id:"part",name:"Кутия",units:2}]},{id:"item2",order_id:"order-0",product_id:"product",product_name:"Тестов подарък",quantity:2,unit_price_eur:20,assembly_snapshot:[{id:"part",name:"Кутия",units:4}]}],
 gift_daily_analytics:[{day,pageviews:10,unique_sessions:5}],gift_page_analytics:[],gift_source_analytics:[{day,traffic_source:"facebook",unique_sessions:3,pageviews:6},{day,traffic_source:"google",unique_sessions:2,pageviews:4}],
 gift_shop_settings:[{id:"main",active_campaign:"christmas",checkout_enabled:false,contact_email:""}],
 gift_components:[{id:"part",name:"Кутия",unit_cost:3,units:10,min_units:12,supplier_name:"Тест доставчик"}],gift_recipes:[{product_id:"product",component_id:"part",units:1}],
 gift_inquiries:[{id:"q",quantity:10,budget:20,needed_on:day,contact:"Тест",occasion:"Празник",handled:false}],
 gift_promo_codes:[{id:"promo",code:"TEST10",percent_off:10,is_active:true}],
 gift_sales_daily:[{day,orders:1,units:1,revenue:20,known_cost:3,known_margin:17,unknown_cost_orders:0}],
 gift_promo_stats:[{promo_code:"TEST10",orders:1,delivered:1,revenue:20,savings:2}],gift_stock_movements:[],gift_mail_status:[],gift_expenses:[{id:"expense",spent_on:day,category:"Реклама",description:"Тестов разход",amount_eur:5}],gift_health_checks:[{target:"store",ok:true,checked_at:date,completed_at:date,status_code:200}],gift_client_errors:[],gift_supply_receipts:[]
 };
 window.failRead=false;
 window.fetch=async(url,opts={})=>{
  const u=new URL(String(url),location.href);const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json"}});
  if(u.pathname.includes("/auth/v1/token"))return reply(session);
  if(u.pathname.endsWith("/auth/v1/user"))return reply(user);
  const name=u.pathname.split("/").pop();
  if(name==="gift_orders"&&window.failRead)return reply({message:"Тестова грешка"},503);
  if(name==="gift_shop_settings"&&opts.method==="PATCH"){Object.assign(rows[name][0],JSON.parse(opts.body));return reply(rows[name]);}
  const data=rows[name]||[];const start=Number(u.searchParams.get("offset")||0),limit=Number(u.searchParams.get("limit")||1000);return reply(data.slice(start,start+limit));
 };
}
async function checks(){
 const $=s=>document.querySelector(s),sleep=(ms=40)=>new Promise(r=>setTimeout(r,ms));
 const check=(v,m)=>{if(!v)throw Error(m)};
 const view=async name=>{$("#sidebar [data-view='"+name+"']").click();await sleep();check($("#workspace-content").textContent.trim().length>20,name+" empty")};
 try{
  $("#login-email").value="test@example.invalid";$("#login-password").value="test-password";$("#login-form").requestSubmit();await sleep(250);
  check(!$("#admin-root").hidden,"workspace login");
  for(const name of ["dashboard","products","categories","orders","stock","inquiries","promos","analytics","campaigns","branding","settings","notices"]){
   await view(name);
   check(document.documentElement.scrollWidth<=window.innerWidth+1,name+" horizontal page overflow: "+document.documentElement.scrollWidth+"/"+window.innerWidth);
  }
  await view("settings");$("[data-action=edit-socials]").click();check($("form[data-kind=socials]")&&$("#field-facebook_url"),"social profile settings");$("#dialog-close").click();
  await view("notices");check($("#workspace-content").textContent.includes("Ниски наличности")&&$("#workspace-content").textContent.includes("Кутия"),"notices");
  await view("stock");check($("#workspace-content").textContent.includes("Стойност на склада")&&$("#workspace-content").textContent.includes("Тест доставчик"),"warehouse");$("[data-receive-part]").click();check($("form[data-kind=receipt]"),"receive dialog");
  function checkBulk(form){form.elements.units.value="17";form.querySelector('[name=cost_mode][value=total]').click();form.elements.purchase_amount.value="16";form.elements.purchase_amount.dispatchEvent(new Event("input",{bubbles:true}));check(form.querySelector("[data-purchase-result]").textContent.includes("0,94117647")&&form.querySelector("[data-purchase-result]").textContent.includes("16,00"),"bulk cost preview");check(form.checkValidity(),"bulk valid");}
  checkBulk($("form[data-kind=receipt]"));$("#dialog-close").click();
  $("[data-action=new-part]").click();$("form[data-kind=part]").elements.name.value="Тестов компонент";checkBulk($("form[data-kind=part]"));$("#dialog-close").click();
  check($("#sidebar [data-view=stock] .nav-icon svg")&&$("#sidebar [data-view=inquiries] .nav-icon svg"),"navigation icons");
  await view("analytics");$("[data-delete-expense]").click();check($("dialog.shop-confirm").open,"branded confirmation");$("dialog.shop-confirm .secondary-button").click();for(let attempt=0;attempt<15&&$("dialog.shop-confirm");attempt++)await sleep();check(!$("dialog.shop-confirm"),"cancel confirmation");check($("#workspace-content").textContent.includes("Източници на посещения")&&$("#workspace-content").textContent.includes("Facebook")&&$("#workspace-content").textContent.includes("60"),"traffic sources");check($("#workspace-content").textContent.includes("Финансов резултат")&&$("#workspace-content").textContent.includes("Тестов разход"),"expenses");
  await view("products");$("[data-edit-product]").click();check($("#editor-dialog").open&&$("#field-name").value==="Тестов подарък","product edit");$("#field-name").value="Несъхранено име";$("[data-action=preview-product]").click();check($(".ops-preview").open&&$(".ops-preview").textContent.includes("Несъхранено име"),"draft preview");$(".ops-preview button").click();await sleep();check($("#editor-dialog").open&&$("#field-name").value==="Несъхранено име","preview preserves form");$("#dialog-close").click();
  await view("orders");check($("[data-assembly-id=order-0]")&&!$("[data-assembly-id=order-1]"),"eligible checkboxes");$("[data-assembly-id=order-0]").click();$("#order-search").value="Тест Клиент 500";$("#order-search").dispatchEvent(new Event("input",{bubbles:true}));check($("#orders-data-panel").textContent.includes("Тест Клиент 500"),"order 501 searchable");check(document.querySelectorAll("#orders-data-panel [data-order]").length===1,"search must not match across field boundaries");$("[data-assembly-id=order-500]").click();check($("#assembly-count").textContent.includes("2"),"selection across pages");$("[data-action=assembly-open]").click();check($("#dialog-body").textContent.includes("6 × Кутия")&&$("#dialog-body").textContent.includes("3 подаръка"),"aggregate assembly");$("#dialog-close").click();$("[data-action=assembly-clear]").click();check($("[data-action=assembly-open]").disabled,"clear batch");$("[data-order=order-500]").click();check($("#editor-dialog").open&&$("#dialog-body").textContent.includes("Тестов подарък")&&$("#dialog-body").textContent.includes("2 × Кутия"),"order details and assembly");$("#dialog-close").click();
  await view("campaigns");check($("[data-campaign-key=christmas]").disabled,"active campaign initially disabled");$("[data-campaign-key=easter]").click();await sleep(100);check($("[data-campaign-key=easter]").disabled,"active campaign stays disabled after save");
  window.failRead=true;await view("orders");$("[data-action=refresh-orders]").click();await sleep(100);check($("#workspace-content").textContent.includes("Данните не се заредиха"),"visible load error");await view("categories");check($("#workspace-content").textContent.includes("Тестова колекция")&&$("#workspace-content").textContent.includes("Част от данните не се заредиха"),"unaffected categories remain usable");window.failRead=false;$("[data-action=refresh-orders]").click();await sleep(100);await view("orders");check($("#order-search"),"retry restores data");
  $("#audit-result").textContent="PASS";
 }catch(e){$("#audit-result").textContent="FAIL "+e.message;}
}
test("authenticated admin: every section, search beyond 500 orders, editing, errors and responsive layout",async()=>{
 const browser=["/usr/bin/google-chrome","/usr/bin/google-chrome-stable","/usr/bin/chromium"].find(existsSync);assert.ok(browser);
 const root=process.cwd();
 const server=createServer(async(req,res)=>{
  try{let path=decodeURIComponent(new URL(req.url,"http://localhost").pathname);if(path.endsWith("/"))path+="index.html";const file=resolve(root,"."+path);if(!file.startsWith(root+"/"))throw Error();let body=await readFile(file);
   if(path.endsWith(".html"))body=body.toString().replace("</head>","<script>("+mock.toString()+")()</script></head>").replace("</body>",'<output id="audit-result"></output><script>addEventListener("load",()=>setTimeout(()=>('+checks.toString()+')(),100))</script></body>');
   res.writeHead(200,{"Content-Type":({".html":"text/html; charset=utf-8",".js":"text/javascript",".css":"text/css",".avif":"image/avif",".webp":"image/webp"})[extname(path)]||"application/octet-stream"});res.end(body);
  }catch{res.writeHead(404);res.end()}
 });
 await new Promise((ok,fail)=>{server.once("error",fail);server.listen(0,"127.0.0.1",ok)});
 try{for(const width of [390,1366]){const {stdout}=await run(browser,["--headless","--no-sandbox","--disable-dev-shm-usage","--disable-gpu","--window-size="+width+",850","--virtual-time-budget=5000","--dump-dom","http://127.0.0.1:"+server.address().port+"/admin/"],{timeout:30000,maxBuffer:5e6});assert.equal(stdout.match(/<output id="audit-result">([^<]*)</)?.[1],"PASS",width+"px");}}
 finally{server.close()}
});
