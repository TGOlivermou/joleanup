import {companyScope} from '@/lib/companies/server';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {getDb} from '@/db';
import {shopeeConnections} from '@/db/schema';
import {and,eq} from 'drizzle-orm';
import {config,json,sameOrigin} from '@/lib/shopee/server';
import {readCredentialBody} from '@/lib/shopee/credential-input';
import {ensureAccessToken,TokenRefreshError} from '@/lib/shopee/refresh';
export async function POST(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);
 if(!sameOrigin(request))return json({error:'invalid_origin'},403);
 let shopId:number;
 try{const b=await readCredentialBody(request) as {shopId?:unknown};if(typeof b?.shopId!=='number'||!Number.isSafeInteger(b.shopId)||b.shopId<=0)throw Error();shopId=b.shopId}catch{return json({error:'invalid_shop_id'},400)}
 const [connection]=await getDb().select().from(shopeeConnections).where(and(await companyScope(user.userId),eq(shopeeConnections.environment,'sandbox'),eq(shopeeConnections.shopId,shopId))).limit(1);
 if(!connection)return json({error:'shop_not_connected'},404);
 const c=await config(user.userId);if(!c.ready||c.partnerId!==connection.partnerId)return json({error:'server_configuration_pending'},503);
 try{const result=await ensureAccessToken(user.userId,connection.id,c,true);return json({shopId,renewed:result.renewed,accessExpiresAt:result.accessExpiresAt})}catch(error){return error instanceof TokenRefreshError?json({error:error.code,diagnostic:error.diagnostic},error.status):json({error:'token_refresh_failed'},502)}
}
