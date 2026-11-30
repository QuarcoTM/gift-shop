export const assemblyEligible=o=>["confirmed","preparing"].includes(o.status)&&!o.withdrawal_requested_at;
export function buildAssemblyBatch(orders,items,selected){
 const eligible=orders.filter(o=>selected.has(o.id)&&assemblyEligible(o)),parts=new Map(),products=new Map(),missing=[],byOrder=new Map();
 for(const i of items){const list=byOrder.get(i.order_id)||[];list.push(i);byOrder.set(i.order_id,list);}
 for(const o of eligible){const lines=byOrder.get(o.id)||[];if(!lines.length)missing.push(String(o.order_number||o.id));for(const i of lines){
 const key=i.product_id||i.sku_snapshot||i.product_name,product=products.get(key)||{name:i.product_name,units:0};product.units+=Number(i.quantity);products.set(key,product);
 if(!Array.isArray(i.assembly_snapshot)||!i.assembly_snapshot.length){missing.push(i.product_name);continue;}
 for(const p of i.assembly_snapshot){const value=parts.get(p.id)||{name:p.name,units:0};value.units+=Number(p.units);parts.set(p.id,value);}
 }}
 const sorted=m=>[...m.values()].sort((a,b)=>a.name.localeCompare(b.name,"bg"));
 return {orders:eligible,products:sorted(products),parts:sorted(parts),missing:[...new Set(missing)]};
}
