import {sign} from './crypto';
import {SANDBOX_API} from './shop';
import {fetchShopInfo,requestFailureReason} from './transport';
import {logisticsDiagnostic} from './logistics-diagnostic';
import {tokenDiagnostic} from './diagnostic';
import {retryRead} from './read-retry';
export class ShopeeQueryError extends Error{
 constructor(public diagnostic:{stage:string;reason?:string;httpStatus?:number;upstreamError?:string|null;requestId?:string|null;attempts?:number}){super('shopee_query_failed')}
}
export async function queryShop(path:string,params:Record<string,string>,credentials:{partnerId:number;secret:string;shopId:number;accessToken:string}){
 const {partnerId,secret,shopId,accessToken}=credentials,timestamp=Math.floor(Date.now()/1000),url=new URL(SANDBOX_API+path);
 const signature=await sign(secret,`${partnerId}${path}${timestamp}${accessToken}${shopId}`);
 url.search=new URLSearchParams({...params,partner_id:String(partnerId),timestamp:String(timestamp),access_token:accessToken,shop_id:String(shopId),sign:signature}).toString();
 let result:Response;try{result=await fetchShopInfo(url)}catch(error){throw new ShopeeQueryError({stage:'api_request',reason:requestFailureReason(error)})}
 let body:unknown;try{body=await result.json()}catch{throw new ShopeeQueryError({stage:'api_response',reason:'non_json',httpStatus:result.status})}
 const safe=tokenDiagnostic(result.status,body);
 if(!result.ok||safe.upstreamError)throw new ShopeeQueryError({stage:'api_response',httpStatus:result.status,upstreamError:safe.upstreamError});
 return body;
}
export async function postShopResponse(path:string,payload:unknown,credentials:{partnerId:number;secret:string;shopId:number;accessToken:string},timeoutMs=15000){
 const {partnerId,secret,shopId,accessToken}=credentials,timestamp=Math.floor(Date.now()/1000),url=new URL(SANDBOX_API+path);
 url.search=new URLSearchParams({partner_id:String(partnerId),timestamp:String(timestamp),access_token:accessToken,shop_id:String(shopId),sign:await sign(secret,`${partnerId}${path}${timestamp}${accessToken}${shopId}`)}).toString();
 try{return await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),redirect:'manual',signal:AbortSignal.timeout(timeoutMs)})}catch(error){throw new ShopeeQueryError({stage:'api_request',reason:requestFailureReason(error)})}
}
export async function postShop(path:string,payload:unknown,credentials:Parameters<typeof postShopResponse>[2],timeoutMs=15000){
 const response=await postShopResponse(path,payload,credentials,timeoutMs);
 const {boundedBytes}=await import('./logistics');let body:unknown;
 try{body=JSON.parse(new TextDecoder().decode(await boundedBytes(response,65536)))}catch(error){throw new ShopeeQueryError({stage:'api_response',reason:requestFailureReason(error)==='request_timeout'?'request_timeout':'non_json',httpStatus:response.status})}
 const safe=tokenDiagnostic(response.status,body);if(!response.ok||safe.upstreamError){const detail=logisticsDiagnostic(body);const diagnostic={stage:'api_response',httpStatus:response.status,upstreamError:detail.upstreamCode??safe.upstreamError,...(detail.reason?{reason:detail.reason}:{}),...(detail.requestId?{requestId:detail.requestId}:{})};console.info('shopee_logistics_rejected',diagnostic);throw new ShopeeQueryError(diagnostic)}return body;
}
// This endpoint reads format options; creating shipping documents is never retried here.
export async function readDocumentParameters(payload:unknown,credentials:Parameters<typeof postShopResponse>[2]){
 let attempts=0;
 try{return await retryRead(()=>{attempts++;return postShop('/api/v2/logistics/get_shipping_document_parameter',payload,credentials,25000)},error=>error instanceof ShopeeQueryError&&(['request_timeout','network_failed'].includes(error.diagnostic.reason||'')||[502,503,504].includes(error.diagnostic.httpStatus||0)))}catch(error){
  if(error instanceof ShopeeQueryError)error.diagnostic.attempts=attempts;
  throw error;
 }
}
