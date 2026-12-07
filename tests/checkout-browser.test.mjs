import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,writeFileSync,unlinkSync,existsSync} from "node:fs";
import {spawn,execFileSync} from "node:child_process";

test("checkout with a sample catalog works in mobile Chromium without submitting a real order",async()=>{
  const browser=["/usr/bin/google-chrome","/usr/bin/google-chrome-stable","/usr/bin/chromium","/usr/bin/chromium-browser"].find(existsSync);
  if(!browser)throw Error("Chromium unavailable");
  const original=readFileSync("cart/index.html","utf8");
  const fakeHead='<script>'+
    'localStorage.setItem("zausmivka_cookie_preferences_v2",JSON.stringify({version:2,necessary:true,functional:false,analytics:false,marketing:false}));'+
    'localStorage.setItem("zausmivka_cart_v1",JSON.stringify([{id:"08b9dab4-b860-44ad-8ecf-57ee12002000",qty:2}]));'+
    'window.fetch=async function(url,opts){var u=String(url);var response=function(value){return{ok:true,status:200,json:async function(){return value}}};'+
    'if(u.includes("gift_shop_settings")&&u.includes("checkout_enabled"))return response([{checkout_enabled:true}]);'+
    'if(u.includes("gift_shop_settings"))return response([{active_campaign:"valentine"}]);'+
    'if(u.includes("gift_categories"))return response([{id:"11111111-1111-4111-8111-111111111111",name:"Тестови",slug:"povodi"}]);'+
    'if(u.includes("gift_products"))return response([{id:"08b9dab4-b860-44ad-8ecf-57ee12002000",category_id:"11111111-1111-4111-8111-111111111111",name:"Тестов комплект",slug:"test-set",price_eur:19.9,stock_quantity:5,is_published:true}]);'+
    'if(u.includes("gift_product_images"))return response([]);'+
    'if(u.includes("/functions/v1/econt-offices"))return response({offices:[{id:"1234",name:"София Център",city:"София",address:"София, ул. Тест 123"},{id:"9022",name:"Варна Център",city:"Варна",address:"Варна, ул. Тест 7"}]});'+
    'if(u.includes("/functions/v1/speedy-offices"))return response({offices:[{id:"23",name:"КЮСТЕНДИЛ",address:"гр. Кюстендил [2500] ул. Христо Ботев No 51"},{id:"385",name:"КЮСТЕНДИЛ - ЦЕНТЪР",address:"гр. Кюстендил [2500] ул. Цар Симеон I No 23"}]});'+
    'if(u.includes("gift_lookup_promo")){var code=JSON.parse(opts.body).p_code;return response(code==="код10"?{code:"КОД10",percent_off:10}:code==="fixed"?{code:"FIXED",percent_off:null,amount_off_eur:5,min_subtotal_eur:30,category_id:"11111111-1111-4111-8111-111111111111"}:code==="wrong"?{code:"WRONG",percent_off:10,category_id:"22222222-2222-4222-8222-222222222222"}:null);}'+
    'if(u.includes("gift_submit_promo_order")){var p=JSON.parse(opts.body);if(p.p_promo_code!=="КОД10"||p.p_expected_percent!==10||p.p_expected_subtotal!==39.8)throw Error("incorrect promo payload");return{ok:false,json:async()=>({code:"P1001",message:"expired"})}};'+
    'if(u.includes("gift_submit_order")){window.orderCalls=(window.orderCalls||0)+1;window.lastOrder=JSON.parse(opts.body);return response({order_code:"ZU-TEST-OK",subtotal_eur:39.8,shipping_pending:true});}'+
    'return response([])};'+
    '</script>';
  const testBody='<output id="checkout-test-result"></output><script>window.addEventListener("load",function(){setTimeout(async function(){try{'+
    'var button=document.getElementById("checkout-button");if(button.disabled)throw Error("disabled checkout");'+
    'var el=id=>document.getElementById(id),apply=async code=>{el("promo-input").value=code;document.querySelector(".checkout-promo button[type=submit]").click();await new Promise(r=>setTimeout(r,15))};'+
    'if(document.querySelector(".cart-page #promo-input")||!el("checkout-panel").hidden)throw Error("promo exposed in cart");'+
    'button.click();if(el("checkout-panel").hidden||!document.querySelector(".cart-page").hidden||!el("promo-input").getClientRects().length)throw Error("checkout step");'+
    'if(el("promo-input").form!==el("promo-form")||!el("checkout-form").contains(el("promo-input")))throw Error("promo form association");'+
    'await apply("invalid");if(el("promo-error").hidden)throw Error("missing error");'+
    'await apply("fixed");if(!el("promo-error").hidden||!el("checkout-review-total").textContent.includes("34,80"))throw Error("fixed discount");el("promo-remove").click();await apply("wrong");if(el("promo-error").hidden)throw Error("wrong collection accepted");el("promo-remove").click();'+
    'await apply("код10");if(!el("promo-error").hidden||document.querySelector("[data-applied-promo]").textContent!=="КОД10"||!el("checkout-review-total").textContent.includes("35,82"))throw Error("discount missing");'+
    'if(el("promo-input").closest("details")||el("promo-remove").hidden||!document.querySelector("[data-promo-saving]").textContent.includes("−3,98"))throw Error("discount line or clear control missing");'+
    'el("promo-remove").click();if(el("promo-input").value||!document.querySelector("[data-promo-discount]").hidden||!el("checkout-review-total").textContent.includes("39,80"))throw Error("promo clearing failed");'+
    'await apply("код10");'+
    'el("checkout-back").click();if(!el("checkout-panel").hidden||document.querySelector(".cart-page").hidden||!el("cart-page-total").textContent.includes("39,80"))throw Error("back to cart");button.click();'+
    'var f=document.getElementById("checkout-form");var data={customer_name:"Тест Клиент",customer_phone:"+359 888 777 666",customer_email:"test@example.invalid",courier:"econt",delivery_type:"office"};'+
    'var star=caption=>caption && getComputedStyle(caption,"::after").content.includes("*") && getComputedStyle(caption,"::after").color==="rgb(180, 35, 24)";'+
    'if(!Array.from(f.elements).filter(field=>field.required).every(field=>star(field.labels[0].querySelector(".required-caption"))))throw Error("missing required mark");'+
    'if(!star(el("checkout-office-picker-label"))||!el("checkout-office-tools").getClientRects().length)throw Error("office picker mark");'+
    'f.elements.delivery_type.value="address";f.elements.delivery_type.dispatchEvent(new Event("change",{bubbles:true}));'+
    'var addr=el("checkout-location-label");if(addr.hidden||!f.elements.delivery_location.required||!addr.textContent.includes("Точен адрес")||!star(addr.querySelector(".required-caption")))throw Error("address mark");'+
    'f.elements.customer_phone.value="123";f.elements.customer_phone.dispatchEvent(new Event("blur"));if(!f.elements.customer_phone.getAttribute("aria-invalid"))throw Error("phone validation");'+
    'for(var key in data)f.elements[key].value=data[key];f.elements.customer_phone.dispatchEvent(new Event("input"));if(f.elements.customer_phone.getAttribute("aria-invalid"))throw Error("phone correction");f.elements.courier.dispatchEvent(new Event("change",{bubbles:true}));'+
    'el("checkout-back").click();button.click();if(f.elements.customer_name.value!==data.customer_name||f.elements.customer_phone.value!==data.customer_phone)throw Error("form retained");'+
    'f.elements.delivery_city.value="София";f.elements.delivery_city.dispatchEvent(new Event("input",{bubbles:true}));'+
    'f.elements.shipping_ack.checked=true;f.elements.contact_ack.checked=true;f.requestSubmit();if(el("checkout-office-error").hidden||!el("checkout-office-picker").getAttribute("aria-invalid"))throw Error("inline missing office");'+
    'document.getElementById("checkout-office-picker").click();'+
    'var panel=document.getElementById("checkout-office-panel");if(panel.hidden)throw Error("Econt dropdown not expanded");'+
    'await new Promise(function(r){setTimeout(r,200)});'+
    'var opts=document.querySelectorAll("#checkout-office-options button");if(opts.length!==1)throw Error("Econt city filtering failed: "+opts.length);'+
    'opts[0].click();if(!f.elements.delivery_location.value.includes("Еконт офис 1234")||f.elements.delivery_city.value!=="София")throw Error("Econt office not selected");if(!el("checkout-office-error").hidden)throw Error("office error not cleared");await new Promise(function(r){setTimeout(r,240)});if(!panel.hidden)throw Error("office panel did not finish closing");'+
    'if(f.elements.delivery_location.type!=="hidden")throw Error("Econt manual field visible");'+
    'f.elements.courier.value="speedy";f.elements.courier.dispatchEvent(new Event("change",{bubbles:true}));'+
    'f.elements.delivery_city.value="Кюстендил";f.elements.delivery_city.dispatchEvent(new Event("input",{bubbles:true}));'+
    'document.getElementById("checkout-office-picker").click();'+
    'if(panel.hidden||document.getElementById("checkout-office-dialog").open)throw Error("Speedy must show dropdown, not map");'+
    'await new Promise(function(r){setTimeout(r,200)});'+
    'opts=document.querySelectorAll("#checkout-office-options button");if(opts.length!==2)throw Error("Speedy offices missing: "+opts.length);'+
    'opts[0].click();if(!f.elements.delivery_location.value.includes("Спиди офис 23"))throw Error("Speedy office not selected");'+
    'if(f.elements.delivery_city.value.toLocaleLowerCase("bg-BG")!=="кюстендил")throw Error("Speedy city not filled");'+
    'f.elements.shipping_ack.checked=true;f.elements.contact_ack.checked=true;'+
    'f.requestSubmit();await new Promise(function(r){setTimeout(r,300)});'+
    'if(!el("checkout-success").hidden||!el("checkout-error").textContent.includes("Промокодът")||!el("checkout-review-total").textContent.includes("39,80"))throw Error("expired promo should require reconfirmation");'+
    'f.requestSubmit();f.requestSubmit();await new Promise(function(r){setTimeout(r,300)});if(window.orderCalls!==1)throw Error("duplicate order request");'+
    'if(document.getElementById("checkout-order-code").textContent!=="ZU-TEST-OK"||document.getElementById("checkout-success").hidden)throw Error("no success");if(!document.querySelector(".order-copy"))throw Error("missing copy control");'+
    'if(window.lastOrder?.p_customer_phone!=="0888777666")throw Error("phone normalized");if(!el("checkout-success-summary").textContent.includes("Тестов комплект")||!el("checkout-success").querySelector(".step-current").textContent.includes("Потвърждение"))throw Error("success summary or step");'+
    'document.getElementById("checkout-test-result").textContent="CHECKOUT_SMOKE:PASS";'+
    '}catch(e){document.getElementById("checkout-test-result").textContent="CHECKOUT_SMOKE:FAIL:"+e.message}},400)});</script>';
  const temporary="cart/checkout-smoke-tmp.html";
  writeFileSync(temporary,original.replace("</head>",fakeHead+"</head>").replace("</body>",testBody+"</body>"));
  const server=spawn("python3",["-m","http.server","8766","--bind","127.0.0.1"],{stdio:"ignore"});
  try{
    await new Promise(resolve=>setTimeout(resolve,600));
    const output=execFileSync(browser,["--headless","--no-sandbox","--disable-gpu","--disable-dev-shm-usage",
      "--disable-background-networking","--window-size=390,844","--virtual-time-budget=3200",
      "--dump-dom","http://127.0.0.1:8766/cart/checkout-smoke-tmp.html"],{
        encoding:"utf8",timeout:30000,stdio:["ignore","pipe","ignore"]});
    const result=output.match(/CHECKOUT_SMOKE:(?:PASS|FAIL:[^<]*)/)?.[0]||"CHECKOUT_SMOKE:MISSING";
    console.log(result);
    assert.equal(result,"CHECKOUT_SMOKE:PASS");
  }finally{server.kill("SIGTERM");try{unlinkSync(temporary)}catch{}}
});
