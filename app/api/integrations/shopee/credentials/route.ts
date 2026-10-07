import {activeCompany,primaryCompanyId} from '@/lib/companies/server';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {getDb} from '@/db';
import {shopeeCredentials,shopeeOAuthAttempts} from '@/db/schema';
import {and,eq} from 'drizzle-orm';
import {runtimeConfig,credentialContext,json,sameOrigin} from '@/lib/shopee/server';
import {encryptTokens} from '@/lib/shopee/crypto';
import {validPartnerKey,readCredentialBody} from '@/lib/shopee/credential-input';
export async function POST(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);
 if(!sameOrigin(request))return json({error:'invalid_origin'},403);
 const company=await activeCompany(user.userId);if(company.id!==primaryCompanyId(user.userId))return json({error:'secondary_company_integration_pending'},409);
 const c=runtimeConfig();if(!c.masterReady||!c.partnerReady)return json({error:'encryption_configuration_pending'},503);
 let partnerKey:unknown;
 try{const body=await readCredentialBody(request) as {partnerKey?:unknown};partnerKey=body?.partnerKey}catch{return json({error:'invalid_body'},400)}
 if(!validPartnerKey(partnerKey))return json({error:'invalid_partner_key'},400);
 try{
 const db=getDb(),keyCiphertext=await encryptTokens(c.master!,partnerKey,credentialContext(user.userId,c.partnerId));
 await db.batch([
  db.insert(shopeeCredentials).values({actorId:user.userId,environment:'sandbox',partnerId:c.partnerId,keyCiphertext,updatedAt:new Date().toISOString()}).onConflictDoUpdate({target:[shopeeCredentials.actorId,shopeeCredentials.environment],set:{keyCiphertext,partnerId:c.partnerId,updatedAt:new Date().toISOString()}}),
  db.delete(shopeeOAuthAttempts).where(eq(shopeeOAuthAttempts.actorId,user.userId))
 ]);
 return json({ok:true,keySaved:true,environment:'sandbox'});
 }catch{return json({error:'credential_save_failed'},500)}
}
