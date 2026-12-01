export type DocumentType='NORMAL_AIR_WAYBILL'|'THERMAL_AIR_WAYBILL';
export class LogisticsResponseError extends Error{reason:string;constructor(reason:string){super(reason);this.reason=reason}}
const obj=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=='object'||Array.isArray(v))throw new LogisticsResponseError('unexpected_response');return v as Record<string,unknown>};
export const documentType=(v:unknown):v is DocumentType=>v==='NORMAL_AIR_WAYBILL'||v==='THERMAL_AIR_WAYBILL';
export const validPackage=(v:unknown):v is string=>typeof v==='string'&&/^[A-Za-z0-9_-]{0,128}$/.test(v);
const safeCodes=new Set(['error_param','error_permission','error_auth','error_not_found','error_shop_id','invalid_order_status','tracking_not_ready','document_not_ready','document_failed']);
export const safeLogisticsCode=(v:unknown)=>typeof v==='string'&&safeCodes.has(v)?v:'upstream_rejected';
export function packageList(value:unknown,orderSn:string){
 const r=obj(obj(value).response);if(!Array.isArray(r.order_list)||r.order_list.length!==1)throw new LogisticsResponseError('unexpected_response');
 const o=obj(r.order_list[0]);if(o.order_sn!==orderSn||typeof o.order_status!=='string')throw new LogisticsResponseError('unexpected_response');
 if(!['READY_TO_SHIP','PROCESSED','SHIPPED','TO_CONFIRM_RECEIVE','COMPLETED'].includes(o.order_status))throw new LogisticsResponseError('order_not_ready');
 if(o.package_list===undefined||o.package_list===null)return [''];
 if(!Array.isArray(o.package_list)||o.package_list.length>20)throw new LogisticsResponseError('unexpected_response');
 if(!o.package_list.length)return [''];
 const packages=o.package_list.map(v=>{const n=obj(v).package_number;if(!validPackage(n)||!n)throw new LogisticsResponseError('unexpected_response');return n});
 if(new Set(packages).size!==packages.length)throw new LogisticsResponseError('unexpected_response');return packages;
}
export function documentResult(value:unknown,orderSn:string,packageNumber:string){
 const r=obj(obj(value).response);if(!Array.isArray(r.result_list)||r.result_list.length!==1)throw new LogisticsResponseError('unexpected_response');
 const result=obj(r.result_list[0]);if(result.order_sn!==orderSn||(result.package_number??'')!==packageNumber)throw new LogisticsResponseError('unexpected_response');
 if(result.fail_error)throw new LogisticsResponseError(safeLogisticsCode(result.fail_error));return result;
}
export function chooseDocument(value:unknown,orderSn:string,packageNumber:string){
 const r=documentResult(value,orderSn,packageNumber);
 if(!Array.isArray(r.selectable_shipping_document_type))throw new LogisticsResponseError('unexpected_response');
 const available=r.selectable_shipping_document_type.filter(documentType);
 if(documentType(r.suggest_shipping_document_type)&&available.includes(r.suggest_shipping_document_type))return r.suggest_shipping_document_type;
 const selected=available.find(v=>v==='THERMAL_AIR_WAYBILL')||available[0];if(!selected)throw new LogisticsResponseError('document_type_not_supported');return selected;
}
export function taskStatus(value:unknown,orderSn:string,packageNumber:string){
 const r=documentResult(value,orderSn,packageNumber);if(!['READY','PROCESSING','FAILED'].includes(String(r.status)))throw new LogisticsResponseError('unexpected_response');return r.status as 'READY'|'PROCESSING'|'FAILED';
}
export function optionalTrackingNumber(value:unknown){
 const n=obj(obj(value).response).tracking_number;if(n===undefined||n===null||n==='')return null;if(typeof n!=='string'||!n.trim())throw new LogisticsResponseError('unexpected_response');
 if(n.length>128||!/^[A-Za-z0-9 _-]+$/.test(n))throw new LogisticsResponseError('unexpected_response');return n;
}
export function trackingNumber(value:unknown){const n=optionalTrackingNumber(value);if(!n)throw new LogisticsResponseError('tracking_not_ready');return n}
type ShippingReference={order_sn:string;package_number?:string};
function requiredFields(value:unknown,key:string){const info=obj(obj(obj(value).response).info_needed),fields=info[key];if(fields===undefined)return null;if(!Array.isArray(fields)||fields.some(v=>typeof v!=='string'))throw new LogisticsResponseError('unexpected_response');return fields as string[]}
function preferred<T extends Record<string,unknown>>(items:T[],flag:string){return items.find(item=>Array.isArray(item.flags)&&item.flags.includes(flag))||items[0]}
// Arrange only when every required value can be selected from Shopee's response.
// Free-form sender or carrier data is never guessed.
export function automaticShippingPayload(value:unknown,reference:ShippingReference){
 const response=obj(obj(value).response),dropoff=requiredFields(value,'dropoff');
 if(dropoff){
  if(dropoff.some(field=>field!=='branch_id'))throw new LogisticsResponseError('shipment_choice_required');
  const payload:Record<string,unknown>={};
  if(dropoff.includes('branch_id')){const data=obj(response.dropoff),list=data.branch_list;if(!Array.isArray(list)||!list.length)throw new LogisticsResponseError('shipment_choice_required');const branch=preferred(list.map(obj),'recommended'),id=branch.branch_id;if(!Number.isSafeInteger(id)||Number(id)<=0)throw new LogisticsResponseError('unexpected_response');payload.branch_id=id}
  return {...reference,dropoff:payload};
 }
 const pickup=requiredFields(value,'pickup');
 if(pickup){
  if(pickup.some(field=>!['address_id','pickup_time_id'].includes(field)))throw new LogisticsResponseError('shipment_choice_required');
  const data=obj(response.pickup),addresses=data.address_list;if(!Array.isArray(addresses)||!addresses.length)throw new LogisticsResponseError('shipment_choice_required');
  const candidates=addresses.map(obj),address=candidates.find(a=>Array.isArray(a.address_flag)&&a.address_flag.includes('pickup_address'))||candidates.find(a=>Array.isArray(a.address_flag)&&a.address_flag.includes('current_address'))||candidates[0];
  const id=address.address_id;if(!Number.isSafeInteger(id)||Number(id)<=0)throw new LogisticsResponseError('unexpected_response');const payload:Record<string,unknown>={address_id:id};
  if(pickup.includes('pickup_time_id')){const slots=address.time_slot_list;if(!Array.isArray(slots)||!slots.length)throw new LogisticsResponseError('shipment_choice_required');const slot=preferred(slots.map(obj),'recommended'),time=slot.pickup_time_id;if(typeof time!=='string'||!time||time.length>128)throw new LogisticsResponseError('unexpected_response');payload.pickup_time_id=time}
  return {...reference,pickup:payload};
 }
 throw new LogisticsResponseError('shipment_choice_required');
}
// Labels can contain personal data: pass bytes to the browser without persisting the PDF.
export async function boundedBytes(response:Response,maximum:number){
 const length=response.headers.get('content-length');if(length&&Number(length)>maximum){await response.body?.cancel();throw new LogisticsResponseError('document_too_large')}
 if(!response.body)throw new LogisticsResponseError('unexpected_response');const reader=response.body.getReader(),chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>maximum)throw new LogisticsResponseError('document_too_large');chunks.push(value)}}catch(e){await reader.cancel().catch(()=>{});throw e}finally{reader.releaseLock()}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}return bytes;
}
export function isPdf(bytes:Uint8Array){return bytes.length>=8&&new TextDecoder().decode(bytes.slice(0,5))==='%PDF-'}
