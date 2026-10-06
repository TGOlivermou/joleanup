export const PRODUCT_PAGE_SIZE=20;
export class ProductResponseError extends Error{reason:string;constructor(reason:string){super('unexpected_response');this.reason=reason}}
export function productListShape(value:unknown){
 const root=value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{};
 const data=root.response&&typeof root.response==='object'&&!Array.isArray(root.response)?root.response as Record<string,unknown>:root;
 const kind=(v:unknown)=>v===undefined?'missing':v===null?'null':Array.isArray(v)?'array':typeof v;
 return {envelopeObject:!!root.response&&typeof root.response==='object',itemKind:kind(data.item),hasNextKind:kind(data.has_next_page),totalKind:kind(data.total_count),totalZero:data.total_count===0,itemCount:Array.isArray(data.item)?data.item.length:null};
}
export function record(value:unknown):Record<string,unknown>{if(!value||typeof value!=='object'||Array.isArray(value))throw Error('unexpected_response');return value as Record<string,unknown>}
function response(value:unknown){const root=record(value);if(root.error)throw Error('upstream_error');return root.response===undefined?root:record(root.response)}
const nonnegative=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)&&value>=0?value:null;
const text=(value:unknown,max:number)=>typeof value==='string'&&value.length<=max?value:null;
export function productPage(value:unknown,offset:number){
 const data=response(value);
 if(data.total_count===0&&(data.item===undefined||data.item===null||Array.isArray(data.item)&&data.item.length===0)&&(data.has_next_page===false||data.has_next_page===undefined||data.has_next_page===null))return {ids:[],hasNext:false,nextOffset:0,totalReported:0};
 if(!Array.isArray(data.item))throw new ProductResponseError('missing_or_invalid_item_list');
 if(data.item.length>PRODUCT_PAGE_SIZE)throw new ProductResponseError('page_size_exceeded');
 if(typeof data.has_next_page!=='boolean')throw new ProductResponseError('missing_or_invalid_pagination_flag');
 if(data.total_count===0&&data.item.length)throw new ProductResponseError('inconsistent_item_count');
 const ids=data.item.map(item=>{const id=record(item).item_id;if(typeof id!=='number'||!Number.isSafeInteger(id)||id<=0)throw new ProductResponseError('invalid_item_id');return id});
 if(new Set(ids).size!==ids.length)throw Error('unexpected_response');
 const next=data.next_offset??offset+ids.length;
 if(data.has_next_page&&(!ids.length||typeof next!=='number'||!Number.isSafeInteger(next)||next<=offset))throw Error('unexpected_pagination');
 return {ids,hasNext:data.has_next_page,nextOffset:data.has_next_page?next as number:0,totalReported:typeof data.total_count==='number'&&Number.isSafeInteger(data.total_count)&&data.total_count>=0?data.total_count:null};
}
export function productDetails(value:unknown,expectedIds:number[]){
 const data=response(value);if(!Array.isArray(data.item_list)||data.item_list.length!==expectedIds.length)throw Error('incomplete_details');
 const seen=new Set<number>();
 return data.item_list.map(value=>{
  const item=record(value),id=item.item_id;
  if(typeof id!=='number'||!expectedIds.includes(id)||seen.has(id))throw Error('unexpected_product');seen.add(id);
  const name=text(item.item_name,1024);if(!name?.trim())throw Error('unexpected_response');
  const prices=Array.isArray(item.price_info)?item.price_info.map(record):[];
  const amounts=prices.map(p=>nonnegative(p.current_price)).filter((v):v is number=>v!==null);
  const currencies=prices.map(p=>text(p.currency,8)).filter((v):v is string=>!!v);
  const currency=new Set(currencies).size===1?currencies[0]:null;
  const stockV2=item.stock_info_v2&&typeof item.stock_info_v2==='object'?record(item.stock_info_v2):null;
  const summary=stockV2?.summary_info&&typeof stockV2.summary_info==='object'?record(stockV2.summary_info):null;
  const stock=nonnegative(summary?.total_available_stock);
  return {itemId:id,name:name.trim(),sku:text(item.item_sku,256),status:text(item.item_status,64),currency,priceMin:currency&&amounts.length?Math.min(...amounts):null,priceMax:currency&&amounts.length?Math.max(...amounts):null,totalStock:stock!==null&&Number.isSafeInteger(stock)?stock:null,hasModels:item.has_model===true};
 });
}
