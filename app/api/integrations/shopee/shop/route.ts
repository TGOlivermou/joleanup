import {companyScope} from '@/lib/companies/server';
import {ensureAccessToken,TokenRefreshError} from '@/lib/shopee/refresh';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {getDb} from '@/db';
import {shopeeConnections,shopeeShopProfiles} from '@/db/schema';
import {and,eq} from 'drizzle-orm';
import {config,json,sameOrigin} from '@/lib/shopee/server';
import {sign} from '@/lib/shopee/crypto';
import {readCredentialBody} from '@/lib/shopee/credential-input';
import {basicShopInfo,shopInfoUrl,shopInfoSigningBase} from '@/lib/shopee/shop';
import {tokenDiagnostic} from '@/lib/shopee/diagnostic';
import {fetchShopInfo,requestFailureReason} from '@/lib/shopee/transport';
export async function POST(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);
 if(!sameOrigin(request))return json({error:'invalid_origin'},403);
 let shopId:number;
 try{const body=await readCredentialBody(request) as {shopId?:unknown};if(!body||typeof body.shopId!=='number'||!Number.isSafeInteger(body.shopId)||body.shopId<=0)throw Error();shopId=body.shopId}catch{return json({error:'invalid_shop_id'},400)}
 const db=getDb();
 const [connection]=await db.select().from(shopeeConnections).where(and(await companyScope(user.userId),eq(shopeeConnections.environment,'sandbox'),eq(shopeeConnections.shopId,shopId))).limit(1);
 if(!connection)return json({error:'shop_not_connected'},404);
 const c=await config(user.userId);if(!c.ready||c.partnerId!==connection.partnerId)return json({error:'server_configuration_pending'},503);
 let tokens:Awaited<ReturnType<typeof ensureAccessToken>>;
 try{tokens=await ensureAccessToken(user.userId,connection.id,c)}catch(error){return error instanceof TokenRefreshError?json({error:error.code,diagnostic:error.diagnostic},error.status):json({error:'token_refresh_failed'},502)}
 const [previous]=await db.select().from(shopeeShopProfiles).where(eq(shopeeShopProfiles.connectionId,connection.id)).limit(1);
 if(previous&&Date.now()-Date.parse(previous.syncedAt)<30000)return json({error:'sync_cooldown'},429);
 let stage='token_decryption';
 let httpStatus:number|undefined;
 let shape:Record<string,boolean>|undefined;
 try{
  stage='shop_signing';
  const timestamp=Math.floor(Date.now()/1000);
  const endpoint=shopInfoUrl(c.partnerId,shopId,tokens.access_token,timestamp,await sign(c.secret!,shopInfoSigningBase(c.partnerId,shopId,tokens.access_token,timestamp)));
  stage='shop_request';
  const response=await fetchShopInfo(endpoint);
  httpStatus=response.status;
  stage='shop_response';
  let body:unknown;try{body=await response.json()}catch{return json({error:'shopee_shop_query_failed',diagnostic:{stage,httpStatus:response.status,responseFormat:'non_json'}},502)}
  const safe=tokenDiagnostic(response.status,body);
  if(!response.ok||safe.upstreamError)return json({error:'shopee_shop_query_failed',diagnostic:{stage,httpStatus:response.status,upstreamError:safe.upstreamError}},502);
  stage='shop_validation';
  const root=body&&typeof body==='object'?body as Record<string,unknown>:{};
  const nested=root.response&&typeof root.response==='object'?root.response as Record<string,unknown>:{};
  shape={topName:typeof root.shop_name==='string',nestedName:typeof nested.shop_name==='string',responseObject:!!root.response&&typeof root.response==='object'};
  const profile={...basicShopInfo(body),syncedAt:new Date().toISOString()};
  stage='shop_storage';
  await db.insert(shopeeShopProfiles).values({connectionId:connection.id,...profile}).onConflictDoUpdate({target:shopeeShopProfiles.connectionId,set:profile});
  return json({shopId,...profile});
 }catch(error){
  const reason=stage==='shop_request'?requestFailureReason(error):stage==='shop_signing'?'signing_failed':stage==='token_decryption'?'credential_decryption_failed':stage==='shop_validation'?'unexpected_response':stage==='shop_storage'?'storage_failed':'processing_failed';
  const diagnostic={stage,reason,...(httpStatus!==undefined?{httpStatus}:{}),...(stage==='shop_validation'?{shape}:{})};
  console.error('shopee_shop_sync_failed',JSON.stringify(diagnostic));
  return json({error:'shop_sync_failed',diagnostic},502);
 }
}
