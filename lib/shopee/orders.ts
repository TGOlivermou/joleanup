export class OrderResponseError extends Error{reason='unexpected_response';constructor(){super('unexpected_response')}}
const object=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=='object'||Array.isArray(v))throw new OrderResponseError();return v as Record<string,unknown>};
const sn=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(v);
const integer=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const text=(v:unknown)=>typeof v==='string'?v.slice(0,512):null;
const amount=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
function imageUrl(value:unknown){
 if(typeof value!=='string'||value.length>2048)return null;
 try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?url.href:null}catch{return null}
}
export function orderPage(value:unknown,cursor:string){
 const r=object(object(value).response);if(!Array.isArray(r.order_list)||r.order_list.length>20||typeof r.more!=='boolean')throw new OrderResponseError();
 const ids=r.order_list.map(v=>{const o=object(v);if(!sn(o.order_sn))throw new OrderResponseError();return o.order_sn});
 if(new Set(ids).size!==ids.length)throw new OrderResponseError();
 if(r.more&&(typeof r.next_cursor!=='string'||!r.next_cursor||r.next_cursor.length>1024||r.next_cursor===cursor||!ids.length))throw new OrderResponseError();
 return {ids,hasNext:r.more,nextCursor:r.more?r.next_cursor as string:''};
}
export function orderDetails(value:unknown,expected:string[]){
 const r=object(object(value).response);if(!Array.isArray(r.order_list)||r.order_list.length!==expected.length)throw new OrderResponseError();const seen=new Set<string>();let itemCount=0;
 return r.order_list.map(v=>{
  const o=object(v);if(!sn(o.order_sn)||!expected.includes(o.order_sn)||seen.has(o.order_sn)||typeof o.order_status!=='string'||!o.order_status||!integer(o.create_time)||!integer(o.update_time)||!Array.isArray(o.item_list)||o.item_list.length>500)throw new OrderResponseError();seen.add(o.order_sn);itemCount+=o.item_list.length;if(itemCount>500)throw new OrderResponseError();
  const items=o.item_list.map((v,index)=>{const i=object(v);if(!integer(i.item_id)||i.item_id===0||!integer(i.model_quantity_purchased)||i.model_quantity_purchased===0||typeof i.item_name!=='string'||!i.item_name)throw new OrderResponseError();return {line:index,itemId:i.item_id,modelId:integer(i.model_id)?i.model_id:0,name:i.item_name.slice(0,512),sku:text(i.model_sku)||text(i.item_sku),modelName:text(i.model_name),quantity:i.model_quantity_purchased,unitPrice:amount(i.model_discounted_price)??amount(i.model_original_price),imageUrl:imageUrl(i.image_info&&typeof i.image_info==='object'?(i.image_info as Record<string,unknown>).image_url:null)}});
  return {orderSn:o.order_sn,status:o.order_status.slice(0,64),currency:text(o.currency),totalAmount:amount(o.total_amount),createTime:o.create_time,updateTime:o.update_time,items};
 });
}
