import {activeCompany} from '@/lib/companies/server';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {getDb} from '@/db';import {shopeeOAuthAttempts} from '@/db/schema';
import {CALLBACK,config,json,sameOrigin} from '@/lib/shopee/server';import {digest} from '@/lib/shopee/crypto';import {lt} from 'drizzle-orm';
export async function POST(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);
 if(!sameOrigin(request))return json({error:'invalid_origin'},403);
 const company=await activeCompany(user.userId);
 const c=await config(user.userId);if(!c.ready)return json({error:'server_configuration_pending'},503);
 const state=crypto.randomUUID()+crypto.randomUUID(),db=getDb(),now=Date.now();
 await db.delete(shopeeOAuthAttempts).where(lt(shopeeOAuthAttempts.expiresAt,now));
 await db.insert(shopeeOAuthAttempts).values({companyId:company.id,stateHash:await digest(state),actorId:user.userId,expiresAt:now+600000});
 const url=new URL('https://open.sandbox.test-stable.shopee.com/auth');
 url.search=new URLSearchParams({partner_id:String(c.partnerId),auth_type:'seller',redirect_uri:CALLBACK,response_type:'code',state}).toString();
 return json({url:url.toString()});
}
