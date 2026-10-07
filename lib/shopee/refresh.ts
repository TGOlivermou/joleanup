import {companyScope} from '@/lib/companies/server';
import {getDb} from '@/db';
import {shopeeConnections,shopeeTokenRefreshes} from '@/db/schema';
import {and,eq,lte} from 'drizzle-orm';
import {decryptSecret,encryptTokens,sign} from './crypto';
import {SANDBOX_API} from './shop';
import {tokenDiagnostic} from './diagnostic';
import {requestFailureReason} from './transport';
import {needsRefresh,REFRESH_PATH,tokenPair} from './refresh-policy';
export class TokenRefreshError extends Error{
 code:string;diagnostic:Record<string,unknown>;status:number;
 constructor(code:string,diagnostic:Record<string,unknown>={},status=502){super(code);this.code=code;this.diagnostic=diagnostic;this.status=status}
}
export async function ensureAccessToken(actorId:string,connectionId:string,c:{partnerId:number;master?:string;secret?:string},force=false){
 const db=getDb(),scope=and(eq(shopeeConnections.id,connectionId),await companyScope(actorId),eq(shopeeConnections.environment,'sandbox'));
 async function current(){const [row]=await db.select().from(shopeeConnections).where(scope).limit(1);if(!row||row.partnerId!==c.partnerId)throw new TokenRefreshError('shop_not_connected',{},404);return row}
 async function decode(row:typeof shopeeConnections.$inferSelect){try{const v=await decryptSecret(c.master!,row.tokensCiphertext,`${actorId}:sandbox:${row.shopId}`) as {access_token?:unknown;refresh_token?:unknown};if(typeof v?.access_token!=='string'||!v.access_token||typeof v.refresh_token!=='string'||!v.refresh_token)throw Error();return {access_token:v.access_token,refresh_token:v.refresh_token}}catch{throw new TokenRefreshError('credential_decryption_failed')}}
 let row=await current();
 if(!force&&!needsRefresh(row.accessExpiresAt))return {access_token:(await decode(row)).access_token,accessExpiresAt:row.accessExpiresAt,renewed:false};
 await db.insert(shopeeTokenRefreshes).values({connectionId}).onConflictDoNothing();
 const leaseId=crypto.randomUUID(),now=Date.now();
 const [lease]=await db.update(shopeeTokenRefreshes).set({leaseId,lockUntil:now+45000}).where(and(eq(shopeeTokenRefreshes.connectionId,connectionId),lte(shopeeTokenRefreshes.lockUntil,now))).returning();
 if(!lease)throw new TokenRefreshError('refresh_busy',{},409);
 try{
  row=await current();
  if(!force&&!needsRefresh(row.accessExpiresAt))return {access_token:(await decode(row)).access_token,accessExpiresAt:row.accessExpiresAt,renewed:false};
  const old=await decode(row),timestamp=Math.floor(Date.now()/1000),url=new URL(SANDBOX_API+REFRESH_PATH);
  url.search=new URLSearchParams({partner_id:String(c.partnerId),timestamp:String(timestamp),sign:await sign(c.secret!,`${c.partnerId}${REFRESH_PATH}${timestamp}`)}).toString();
  let response:Response;
  try{response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({partner_id:c.partnerId,shop_id:row.shopId,refresh_token:old.refresh_token}),redirect:'manual',signal:AbortSignal.timeout(15000)})}catch(error){throw new TokenRefreshError('token_refresh_failed',{stage:'refresh_request',reason:requestFailureReason(error)})}
  let body:unknown;try{body=await response.json()}catch{throw new TokenRefreshError('token_refresh_failed',{stage:'refresh_response',httpStatus:response.status,reason:'non_json'})}
  const diagnostic=tokenDiagnostic(response.status,body);
  if(!response.ok||diagnostic.upstreamError)throw new TokenRefreshError('token_refresh_failed',{stage:'refresh_response',httpStatus:response.status,upstreamError:diagnostic.upstreamError});
  let pair:ReturnType<typeof tokenPair>;try{pair=tokenPair(body)}catch{throw new TokenRefreshError('token_refresh_failed',{stage:'refresh_validation',reason:'unexpected_response'})}
  const accessExpiresAt=Date.now()+pair.expire_in*1000,updatedAt=new Date().toISOString();
  const tokensCiphertext=await encryptTokens(c.master!,{access_token:pair.access_token,refresh_token:pair.refresh_token},`${actorId}:sandbox:${row.shopId}`);
  // An OAuth callback may have replaced the connection while the API request was in flight.
  const [saved]=await db.update(shopeeConnections).set({tokensCiphertext,accessExpiresAt,updatedAt}).where(and(scope,eq(shopeeConnections.tokensCiphertext,row.tokensCiphertext))).returning({id:shopeeConnections.id});
  if(!saved){const latest=await current();if(needsRefresh(latest.accessExpiresAt))throw new TokenRefreshError('refresh_busy',{},409);return {access_token:(await decode(latest)).access_token,accessExpiresAt:latest.accessExpiresAt,renewed:false}}
  await db.update(shopeeTokenRefreshes).set({lastRefreshedAt:updatedAt}).where(and(eq(shopeeTokenRefreshes.connectionId,connectionId),eq(shopeeTokenRefreshes.leaseId,leaseId)));
  return {access_token:pair.access_token,accessExpiresAt,renewed:true};
 }finally{await db.update(shopeeTokenRefreshes).set({lockUntil:Date.now()+1500,leaseId:null}).where(and(eq(shopeeTokenRefreshes.connectionId,connectionId),eq(shopeeTokenRefreshes.leaseId,leaseId)))}
}
