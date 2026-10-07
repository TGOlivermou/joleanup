import {companyScope} from '@/lib/companies/server';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {getDb} from '@/db';
import {shopeeConnections,shopeeShopProfiles,shopeeTokenRefreshes} from '@/db/schema';
import {and,eq} from 'drizzle-orm';
import {CALLBACK,config,json} from '@/lib/shopee/server';
export async function GET(){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);
 const c=await config(user.userId);
 const connections=await getDb().select({lastRefreshedAt:shopeeTokenRefreshes.lastRefreshedAt,shopId:shopeeConnections.shopId,environment:shopeeConnections.environment,accessExpiresAt:shopeeConnections.accessExpiresAt,updatedAt:shopeeConnections.updatedAt,shopName:shopeeShopProfiles.shopName,region:shopeeShopProfiles.region,shopStatus:shopeeShopProfiles.shopStatus,syncedAt:shopeeShopProfiles.syncedAt}).from(shopeeConnections).leftJoin(shopeeShopProfiles,eq(shopeeShopProfiles.connectionId,shopeeConnections.id)).leftJoin(shopeeTokenRefreshes,eq(shopeeTokenRefreshes.connectionId,shopeeConnections.id)).where(and(await companyScope(user.userId),eq(shopeeConnections.environment,'sandbox')));
 return json({companyId:c.company?.id,companyName:c.company?.name,secondaryCompany:!c.secret&&!!c.company&& !c.company.id.startsWith('primary:'),environment:'sandbox',partnerId:c.partnerId,callback:CALLBACK,ready:c.ready,keySaved:c.keySaved,credentialError:c.credentialError,canSaveKey:c.masterReady&&c.partnerReady&&!!c.company?.id.startsWith('primary:'),missing:[...(!c.secret?['SHOPEE_PARTNER_KEY']:[]),...(!c.master?['SHOPEE_TOKEN_ENCRYPTION_KEY']:[])],connections,productionEnabled:false});
}
