import { stockValue,purchaseCost,unitPrice } from "./operations-ui.js?v=20261130-bulk";
export function createStockPanel({state,esc,money,formInput,dialog,dialogActions,heading,rest}) {
  const recipe=p=>state.recipes.filter(line=>line.product_id===p.id);
  const part=id=>state.components.find(c=>c.id===id);
  function stock() {
    const components=state.components.map(c=>'<tr><td>'+esc(c.name)+'<small>'+esc(c.supplier_name||"Без доставчик")+(c.supplier_url&&/^https?:\/\//i.test(c.supplier_url)?' · <a href="'+esc(c.supplier_url)+'" target="_blank" rel="noopener noreferrer">Линк</a>':"")+'</small></td><td>'+c.units+(Number(c.units)<=Number(c.min_units||0)?' <strong class="ops-low">Ниска наличност</strong>':'')+'<small>Минимум '+(c.min_units||0)+'</small></td><td>'+esc(unitPrice(c.unit_cost))+'</td><td><button class="table-action" data-edit-part="'+esc(c.id)+'">Редактирай</button> <button class="table-action" data-receive-part="'+esc(c.id)+'">Доставка</button></td></tr>').join("");
    const sets=state.products.map(p=>{
      const lines=recipe(p);
      const complete=lines.length>0&&lines.every(r=>part(r.component_id));
      const capacity=lines.length?(complete?Math.min(...lines.map(r=>Math.floor(part(r.component_id).units/r.units))):0):null;
      const cost=complete?lines.reduce((n,r)=>n+part(r.component_id).unit_cost*r.units,0):null;
      return '<tr><td>'+esc(p.name)+'</td><td>'+(complete?esc(money(cost)):'—')+'</td><td>'+(complete?esc(money(p.price_eur-cost)):'—')+'</td><td>'+(capacity??'—')+'</td><td>'+Math.min(capacity??Infinity,p.stock_quantity)+'</td><td><button class="table-action" data-recipe="'+esc(p.id)+'">Състав</button></td></tr>';
    }).join("");
    return heading("СКЛАД","Компоненти и комплекти","Включи в себестойността и опаковъчните материали.",'<button class="primary-button" data-action="new-part">Нов компонент</button>')+
      '<section class="panel ops-panel"><h2>Стойност на склада: '+esc(money(stockValue(state.components)))+'</h2><p>Само наличните компоненти по покупна цена; комплектите не се броят повторно.</p></section><section class="panel"><h2>Компоненти</h2><div class="table-scroll"><table class="data-table"><thead><tr><th>Име</th><th>Бройки</th><th>Цена за брой</th><th></th></tr></thead><tbody>'+components+'</tbody></table></div></section>'+receiptsHistory()+
      '<section class="panel"><h2>Комплекти</h2><div class="table-scroll"><table class="data-table"><thead><tr><th>Комплект</th><th>Себестойност</th><th>Брутна разлика за брой</th><th>Могат да се сглобят</th><th>За продажба</th><th></th></tr></thead><tbody>'+sets+'</tbody></table></div></section>'+'<section class="panel"><h2>История на складовите движения</h2><p>Последните 200 промени. Записват се автоматично; не могат да се редактират.</p><div class="table-scroll"><table class="data-table"><thead><tr><th>Дата и час</th><th>Артикул</th><th>Преди</th><th>След</th><th>Промяна</th><th>Цена преди / след</th></tr></thead><tbody>'+(state.stockMovements||[]).map(r=>'<tr><td>'+esc(new Date(r.created_at).toLocaleString("bg-BG"))+'</td><td>'+esc(r.entity_name)+'</td><td>'+r.old_units+'</td><td>'+r.new_units+'</td><td>'+(r.delta>0?"+":"")+r.delta+'</td><td>'+esc((r.old_cost==null?"—":unitPrice(r.old_cost))+" / "+(r.new_cost==null?"—":unitPrice(r.new_cost)))+'</td></tr>').join("")+'</tbody></table></div></section>';
  }
  function costFields(value,initial="unit"){
    return '<fieldset class="purchase-cost"><legend>Покупна цена</legend><div class="purchase-modes"><label><input type="radio" name="cost_mode" value="unit" '+(initial==="unit"?"checked":"")+'> Цена за брой</label><label><input type="radio" name="cost_mode" value="total" '+(initial==="total"?"checked":"")+'> Обща цена за количеството</label></div>'+formInput("Цена за брой (€)","purchase_amount",value,"number",true).replace('step="any"','step="0.00000001"')+'<output class="purchase-result" data-purchase-result aria-live="polite"></output></fieldset>';
  }
  function calculate(form){
    const mode=form.elements.cost_mode.value,qty=Number(form.elements.units.value),raw=form.elements.purchase_amount.value;
    return raw===""||form.elements.units.value===""?null:purchaseCost(qty,Number(raw),mode);
  }
  function wireCost(){
    const form=document.querySelector("#dialog-body form[data-kind=part],#dialog-body form[data-kind=receipt]");
    if(!form)return;
    const input=form.elements.purchase_amount, caption=form.querySelector('label[for="'+input.id+'"]'), result=form.querySelector("[data-purchase-result]");
    let mode=form.elements.cost_mode.value;
    function update(){
      const next=form.elements.cost_mode.value;
      if(next!==mode){
        const previous=input.value===""?null:purchaseCost(Number(form.elements.units.value),Number(input.value),mode);
        input.value=previous?(next==="unit"?previous.unit:previous.total):"";
        mode=next;
      }
      if(caption)caption.textContent=mode==="total"?"Обща покупна цена (€)":"Цена за брой (€)";
      input.step=mode==="total"?"0.01":"0.00000001";
      const values=calculate(form);
      result.textContent=values?"Цена за брой: "+unitPrice(values.unit)+" · Общо: "+money(values.total):"Въведи количество и валидна цена.";
    }
    form.addEventListener("input",update);form.addEventListener("change",update);update();
  }
  function editPart(id) {
    const c=part(id);
    dialog(c?"Редактирай компонент":"Нов компонент","СКЛАД",'<form data-kind="part" data-id="'+esc(id||"")+'" data-original="'+esc(c?.units??"")+'">'+formInput("Име","name",c?.name,"text",true)+formInput("Налични бройки","units",c?.units??0,"number",true)+costFields(c?.unit_cost??0)+formInput("Минимална наличност","min_units",c?.min_units??0,"number",true)+formInput("Доставчик","supplier_name",c?.supplier_name||"")+formInput("Линк към доставчика","supplier_url",c?.supplier_url||"","url").replace('maxlength="180"','maxlength="1000"')+dialogActions()+'</form>');wireCost();
  }
  function receiptsHistory(){return '<section class="panel ops-panel"><h2>История на доставките</h2><p>Последните 200 доставки. Покупната цена се преизчислява среднопретеглено.</p><div class="table-scroll"><table class="data-table"><thead><tr><th>Дата</th><th>Компонент</th><th>Доставчик</th><th>Бройки</th><th>Цена за брой</th><th>Общо</th></tr></thead><tbody>'+(state.receipts||[]).map(r=>'<tr><td>'+esc(r.received_on)+'</td><td>'+esc(r.component_name)+'</td><td>'+esc(r.supplier_name)+'</td><td>'+r.units+'</td><td>'+esc(unitPrice(r.unit_cost))+'</td><td>'+esc(money(r.total_cost_eur??r.units*r.unit_cost))+'</td></tr>').join("")+'</tbody></table></div></section>'}
  function receivePart(id){const c=part(id);if(!c)return;dialog("Приеми доставка · "+c.name,"СКЛАД",'<form data-kind="receipt" data-id="'+esc(id)+'" data-request="'+crypto.randomUUID()+'">'+formInput("Доставчик","supplier",c.supplier_name||"","text",true)+formInput("Получени бройки","units","","number",true)+costFields(c.unit_cost)+formInput("Дата","day",new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Sofia"}).format(new Date()),"date",true)+formInput("Бележка","note","")+dialogActions()+'</form>');wireCost()}
  function editRecipe(id) {
    const p=state.products.find(p=>p.id===id);
    const fields=state.components.map(c=>formInput(c.name,"part_"+c.id,recipe(p).find(r=>r.component_id===c.id)?.units||0,"number")).join("");
    dialog(p.name,"СЪСТАВ",'<form data-kind="recipe" data-id="'+esc(id)+'"><p>Бройки за един комплект. Въведи 0 за неизползван компонент.</p>'+fields+dialogActions()+'</form>');
  }
  async function save(kind,form,f) {
    if(kind==="receipt"){const units=Number(f.get("units")),cost=calculate(form);if(!cost||units<=0)throw Error("Провери количеството и цената.");await rest("rpc/gift_receive_component_total","POST",{p_id:form.dataset.request,p_component:form.dataset.id,p_supplier:String(f.get("supplier")).trim(),p_units:units,p_total:cost.total,p_day:f.get("day"),p_note:f.get("note")||""});return;}
    if(kind==="part"){
      const id=form.dataset.id,cost=calculate(form);
      if(!cost)throw Error("Провери количеството и цената.");
      const values={name:f.get("name").trim(),units:Number(f.get("units")),unit_cost:cost.unit,min_units:Number(f.get("min_units")),supplier_name:String(f.get("supplier_name")||"").trim()||null,supplier_url:String(f.get("supplier_url")||"").trim()||null};
      if(!Number.isSafeInteger(values.min_units)||values.min_units<0)throw Error("Минималната наличност трябва да е цяло неотрицателно число.");
      if(!Number.isSafeInteger(values.units)||values.units<0) throw Error("Въведи цяло число за наличността.");
      const result=await rest("gift_components"+(id?"?id=eq."+id+"&units=eq."+Number(form.dataset.original):""),id?"PATCH":"POST",values);
      if(!result?.length)throw Error("Наличността се промени. Обнови склада и въведи новото количество.");
    }else{
      const parts=state.components.map(c=>({component_id:c.id,units:Number(f.get("part_"+c.id))})).filter(r=>r.units!==0);
      if(parts.some(r=>!Number.isInteger(r.units)||r.units<1)) throw Error("Въведи цели бройки.");
      await rest("rpc/gift_set_recipe","POST",{p_product:form.dataset.id,p_parts:parts});
    }
  }
  function inquiries(){
    return heading("ПРОДАЖБИ","Запитвания за оферта","Количество, бюджет и срок за всяко събитие.")+
      (state.inquiries.length?state.inquiries.map(q=>'<article class="panel"><h2>'+q.quantity+' комплекта · '+esc(money(q.budget))+' за комплект</h2><p>За '+esc(q.needed_on)+' · '+esc(q.contact)+'</p><p>'+esc(q.occasion)+'</p><button type="button" class="secondary-button" data-handle-inquiry="'+esc(q.id)+'" '+(q.handled?'disabled':'')+'>'+(q.handled?'Обработено':'Отбележи като обработено')+'</button></article>').join(""):'<p>Все още няма запитвания.</p>');
  }
  return {stock,editPart,editRecipe,receivePart,save,inquiries};
}
