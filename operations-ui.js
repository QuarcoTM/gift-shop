export function stockValue(components){return Math.round(components.reduce((sum,c)=>sum+Number(c.unit_cost)*Number(c.units),0)*100)/100}
export function purchaseCost(units,amount,mode="unit"){
 if(!Number.isSafeInteger(units)||units<0||!Number.isFinite(amount)||amount<0||!["unit","total"].includes(mode)||mode==="total"&&(units===0||Math.abs(amount*100-Math.round(amount*100))>1e-5))return null;
 const unit=mode==="total"?Number((amount/units).toFixed(8)):Number(amount.toFixed(8));
 const total=mode==="total"?amount:Math.round((unit*units+Number.EPSILON)*100)/100;
 return {unit,total};
}
export function unitPrice(value){return new Intl.NumberFormat("bg-BG",{style:"currency",currency:"EUR",minimumFractionDigits:2,maximumFractionDigits:8}).format(Number(value)||0)}
export function assemblyParts(items){
 const parts=new Map();
 for(const item of items)for(const p of item.assembly_snapshot||[]){const existing=parts.get(p.id)||{name:p.name,units:0};existing.units+=Number(p.units);parts.set(p.id,existing);}
 return [...parts.values()].sort((a,b)=>a.name.localeCompare(b.name,"bg"));
}
export function sortPrice(items,mode){
 return mode==="asc"||mode==="desc"?[...items].sort((a,b)=>(mode==="asc"?1:-1)*(a.price_eur-b.price_eur)):items;
}
export async function compressPhoto(file){
 const url=URL.createObjectURL(file);
 try{
  const image=new Image();image.src=url;await image.decode();
  if(!image.naturalWidth||!image.naturalHeight)throw Error("Невалидно изображение.");
  const scale=Math.min(1,1800/Math.max(image.naturalWidth,image.naturalHeight));
  const canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const ctx=canvas.getContext("2d");if(!ctx)throw Error("Обработката на снимката не е достъпна.");
  ctx.drawImage(image,0,0,canvas.width,canvas.height);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,"image/webp",0.86));
  if(!blob||blob.type!=="image/webp")return file;
  return scale===1&&blob.size>=file.size?file:new File([blob],"product.webp",{type:"image/webp"});
 }finally{URL.revokeObjectURL(url)}
}
export function createOperations({state,esc,money,heading,metric,formInput,dialog,dialogActions,localDay}){
 const row=(title,body,action="")=>'<div class="ops-row"><div><strong>'+esc(title)+'</strong><p>'+esc(body)+'</p></div>'+action+'</div>';
 function notices(){
  const orders=state.orders.filter(o=>o.status==="pending"),returns=state.orders.filter(o=>o.withdrawal_requested_at&&!o.return_refunded_at);
  const low=state.components.filter(c=>Number(c.units)<=Number(c.min_units||0));
  const mail=(state.mailStatus||[]).reduce((n,r)=>n+Number(r.failed||0),0);
  const pending=(state.inquiries||[]).filter(q=>!q.handled).length;
  const checks=state.healthChecks||[], latest=["store","admin"].map(t=>checks.find(c=>c.target===t&&c.completed_at));
  const errors=(state.clientErrors||[]).filter(r=>r.day===localDay());
  return heading("УПРАВЛЕНИЕ","Известия","Актуални задачи и технически състояния.",'<button class="secondary-button" data-action="refresh-orders">Обнови</button>')+
   '<section class="panel ops-panel">'+row("Нови поръчки",orders.length+" за обработка",'<button class="table-action" data-view="orders">Отвори</button>')+
   row("Връщания",returns.length+" за обработка",'<button class="table-action" data-view="orders">Отвори</button>')+
   row("Запитвания",pending+" необработени",'<button class="table-action" data-view="inquiries">Отвори</button>')+
   row("Ниски наличности",low.length?low.map(c=>c.name+" ("+c.units+"/"+(c.min_units||0)+")").join(", "):"Няма",'<button class="table-action" data-view="stock">Склад</button>')+
   row("Неуспешни имейли",String(mail),'<button class="table-action" data-view="settings">Настройки</button>')+'</section>'+
   '<section class="panel ops-panel"><h2>Технически мониторинг</h2><p>HTTP проверки на всеки 5 минути. Данните се пазят 30 дни.</p><p><a href="https://github.com/QuarcoTM/gift-shop/actions/workflows/link-check.yml" target="_blank" rel="noopener noreferrer">Проверки на линковете · дневен отчет</a></p>'+
   latest.map((c,i)=>row(i?"Админ панел":"Магазин",c?(c.ok?"Достъпен":"Проблем")+" · "+(c.status_code||"без HTTP отговор")+" · "+new Date(c.checked_at).toLocaleString("bg-BG"):"Все още няма завършена проверка")).join("")+
   '<h3>Грешки в интерфейса днес</h3>'+(errors.length?errors.map(e=>row(e.area+" · "+e.kind,String(e.occurrences))).join(""):"<p>Няма регистрирани събития.</p>")+'<p>Отчитат се само категории на грешки, без лични данни. HTTP достъпността не доказва, че всички операции работят.</p></section>';
 }
 function expenses(){
  const month=localDay().slice(0,7),rows=(state.expenses||[]).filter(x=>x.spent_on.startsWith(month)),sales=(state.salesDaily||[]).filter(x=>x.day.startsWith(month));
  const total=rows.reduce((n,x)=>n+Number(x.amount_eur),0),margin=sales.reduce((n,x)=>n+Number(x.known_margin||0),0),unknown=sales.some(x=>Number(x.unknown_cost_orders)>0);
  return '<section class="panel ops-panel"><div class="panel-header"><div><h2>Допълнителни разходи · '+esc(month)+'</h2><p>Не включвай повторно покупната стойност на вложените компоненти.</p></div><button class="primary-button" data-action="new-expense">Нов разход</button></div><div class="metric-grid">'+metric("Разходи",money(total),"Въведени разходи","−")+metric("Финансов резултат",unknown?"Непълни данни":money(margin-total),"Брутна разлика минус разходи; преди данъци","€")+'</div><div class="table-scroll"><table class="data-table"><thead><tr><th>Дата</th><th>Категория</th><th>Описание</th><th>Сума</th><th></th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+esc(r.spent_on)+'</td><td>'+esc(r.category)+'</td><td>'+esc(r.description)+'</td><td>'+esc(money(r.amount_eur))+'</td><td><button class="table-action" data-delete-expense="'+esc(r.id)+'">Изтрий</button></td></tr>').join("")+'</tbody></table></div></section>';
 }
 function expenseForm(){dialog("Нов разход","ФИНАНСИ",'<form data-kind="expense">'+formInput("Дата","spent_on",localDay(),"date",true)+formInput("Категория","category","","text",true,"Реклама, хостинг...")+formInput("Описание","description","","text",true)+formInput("Сума (€)","amount_eur","","number",true)+dialogActions()+'</form>')}
 return {notices,expenses,expenseForm};
}
