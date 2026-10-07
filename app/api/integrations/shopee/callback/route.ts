import {activeCompany} from '@/lib/companies/server';
import {tokenDiagnostic} from '@/lib/shopee/diagnostic';
import {getChatGPTUser} from '@/app/chatgpt-auth';import {getDb} from '@/db';import {shopeeOAuthAttempts,shopeeConnections} from '@/db/schema';
import {and,eq,gt,isNull} from 'drizzle-orm';import {config,json,ORIGIN} from '@/lib/shopee/server';import {digest,encryptTokens,sign} from '@/lib/shopee/crypto';
export async function GET(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'authenticated_session_required'},401);
 const url=new URL(request.url),state=url.searchParams.get('state'),code=url.searchParams.get('code'),shopId=Number(url.searchParams.get('shop_id'));
 if(!state||state.length>256||!code||code.length>4096||!Number.isSafeInteger(shopId)||shopId<=0)return json({error:'invalid_callback'},400);
 const company=await activeCompany(user.userId);
 const c=await config(user.userId);if(!c.ready)return json({error:'server_configuration_pending'},503);
 const db=getDb(),now=Date.now();
 const attempts=await db.update(shopeeOAuthAttempts).set({consumedAt:now}).where(and(eq(shopeeOAuthAttempts.stateHash,await digest(state)),eq(shopeeOAuthAttempts.actorId,user.userId),eq(shopeeOAuthAttempts.companyId,company.id),gt(shopeeOAuthAttempts.expiresAt,now),isNull(shopeeOAuthAttempts.consumedAt))).returning({stateHash:shopeeOAuthAttempts.stateHash});
 if(!attempts.length)return json({error:'expired_or_used_state'},400);
 const [existing]=await db.select({companyId:shopeeConnections.companyId}).from(shopeeConnections).where(and(eq(shopeeConnections.actorId,user.userId),eq(shopeeConnections.environment,'sandbox'),eq(shopeeConnections.shopId,shopId))).limit(1);
 if(existing&&existing.companyId!==company.id)return json({error:'shop_belongs_to_another_company'},409);
 let stage='token_request';
 try{
 const path='/api/v2/auth/token/get',timestamp=Math.floor(Date.now()/1000);
 const endpoint=new URL('https://openplatform.sandbox.test-stable.shopee.sg'+path);
 endpoint.search=new URLSearchParams({partner_id:String(c.partnerId),timestamp:String(timestamp),sign:await sign(c.secret!,`${c.partnerId}${path}${timestamp}`)}).toString();
 const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({partner_id:c.partnerId,shop_id:shopId,code}),signal:AbortSignal.timeout(15000)});
 stage='token_response';
 let body:unknown;try{body=await response.json()}catch{return json({error:'shopee_token_exchange_failed',diagnostic:tokenDiagnostic(response.status,null),retry:'Inicie uma nova autorização pelo ERP.'},502)}
 if(!body||typeof body!=='object')return json({error:'shopee_token_exchange_failed',diagnostic:tokenDiagnostic(response.status,null),retry:'Inicie uma nova autorização pelo ERP.'},502);
 const data=body as {error?:string;access_token?:string;refresh_token?:string;expire_in?:number};
 if(!response.ok||data.error||!data.access_token||!data.refresh_token||!Number.isFinite(data.expire_in)||data.expire_in!<=0)return json({error:'shopee_token_exchange_failed',diagnostic:tokenDiagnostic(response.status,data),retry:'Inicie uma nova autorização pelo ERP.'},502);
 stage='token_storage';
 const tokensCiphertext=await encryptTokens(c.master!,{access_token:data.access_token,refresh_token:data.refresh_token},`${user.userId}:sandbox:${shopId}`),updatedAt=new Date().toISOString(),accessExpiresAt=now+data.expire_in!*1000;
 await db.insert(shopeeConnections).values({id:crypto.randomUUID(),companyId:company.id,actorId:user.userId,environment:'sandbox',partnerId:c.partnerId,shopId,tokensCiphertext,accessExpiresAt,updatedAt}).onConflictDoUpdate({target:[shopeeConnections.actorId,shopeeConnections.environment,shopeeConnections.shopId],set:{tokensCiphertext,accessExpiresAt,updatedAt,partnerId:c.partnerId},setWhere:eq(shopeeConnections.companyId,company.id)});
 return new Response(null,{status:303,headers:{Location:ORIGIN+'/integrations/shopee?result=connected','Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
 }catch{return json({error:'connection_failed',diagnostic:{stage},retry:'Inicie uma nova autorização pelo ERP.'},502)}
}
