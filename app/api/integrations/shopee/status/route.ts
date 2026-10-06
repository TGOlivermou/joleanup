import {getChatGPTUser} from '@/app/chatgpt-auth';
import {getDb} from '@/db';
import {shopeeConnections} from '@/db/schema';
import {eq} from 'drizzle-orm';
import {CALLBACK,config,json} from '@/lib/shopee/server';
export async function GET(){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);
 const c=await config(user.userId);
 const connections=await getDb().select({shopId:shopeeConnections.shopId,environment:shopeeConnections.environment,accessExpiresAt:shopeeConnections.accessExpiresAt,updatedAt:shopeeConnections.updatedAt}).from(shopeeConnections).where(eq(shopeeConnections.actorId,user.userId));
 return json({environment:'sandbox',partnerId:c.partnerId,callback:CALLBACK,ready:c.ready,keySaved:c.keySaved,credentialError:c.credentialError,canSaveKey:c.masterReady&&c.partnerReady,missing:[...(!c.secret?['SHOPEE_PARTNER_KEY']:[]),...(!c.master?['SHOPEE_TOKEN_ENCRYPTION_KEY']:[])],connections,productionEnabled:false});
}
