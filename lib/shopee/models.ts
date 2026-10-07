export class ModelResponseError extends Error{reason:string;constructor(reason:string){super('invalid_model_response');this.reason=reason}}
function object(value:unknown):Record<string,unknown>{if(!value||typeof value!=='object'||Array.isArray(value))throw new ModelResponseError('unexpected_response');return value as Record<string,unknown>}
const text=(value:unknown,max:number)=>typeof value==='string'&&value.length<=max?value:null;
const nonnegative=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)&&value>=0?value:null;
export function modelDetails(value:unknown){
 const root=object(value);if(root.error)throw new ModelResponseError('upstream_error');
 const data=root.response===undefined?root:object(root.response);
 if(!Array.isArray(data.tier_variation)||data.tier_variation.length<1||data.tier_variation.length>3)throw new ModelResponseError('missing_or_invalid_tiers');
 const tiers=data.tier_variation.map(value=>{
  const tier=object(value),name=text(tier.name,128);
  if(!name?.trim()||!Array.isArray(tier.option_list)||!tier.option_list.length||tier.option_list.length>500)throw new ModelResponseError('invalid_tier_options');
  const options=tier.option_list.map(value=>{const option=text(object(value).option,256);if(!option?.trim())throw new ModelResponseError('invalid_tier_options');return option.trim()});
  return {name:name.trim(),options};
 });
 if(!Array.isArray(data.model)||!data.model.length||data.model.length>500)throw new ModelResponseError('missing_or_invalid_models');
 const seen=new Set<number>(),combinations=new Set<string>();
 return data.model.map(value=>{
  const model=object(value),id=model.model_id;
  if(typeof id!=='number'||!Number.isSafeInteger(id)||id<=0||seen.has(id))throw new ModelResponseError('invalid_or_duplicate_model_id');seen.add(id);
  if(!Array.isArray(model.tier_index)||model.tier_index.length!==tiers.length)throw new ModelResponseError('invalid_tier_index');
  const label=model.tier_index.map((index,dimension)=>{if(typeof index!=='number'||!Number.isSafeInteger(index)||index<0||index>=tiers[dimension].options.length)throw new ModelResponseError('invalid_tier_index');return `${tiers[dimension].name}: ${tiers[dimension].options[index]}`}).join(' · ');
  const combination=model.tier_index.join(',');if(combinations.has(combination))throw new ModelResponseError('duplicate_tier_combination');combinations.add(combination);
  const prices=Array.isArray(model.price_info)?model.price_info.map(object):[];
  const amounts=prices.map(p=>nonnegative(p.current_price)).filter((v):v is number=>v!==null);
  const currencies=prices.map(p=>text(p.currency,8)).filter((v):v is string=>!!v);
  const currency=currencies.length&&new Set(currencies).size===1?currencies[0]:null;
  const stockInfo=model.stock_info_v2&&typeof model.stock_info_v2==='object'?object(model.stock_info_v2):null;
  const summary=stockInfo?.summary_info&&typeof stockInfo.summary_info==='object'?object(stockInfo.summary_info):null;
  const stock=nonnegative(summary?.total_available_stock);
  return {modelId:id,label,sku:text(model.model_sku,256),status:text(model.model_status,64),currency,priceMin:currency&&amounts.length?Math.min(...amounts):null,priceMax:currency&&amounts.length?Math.max(...amounts):null,availableStock:stock!==null&&Number.isSafeInteger(stock)?stock:null};
 });
}
