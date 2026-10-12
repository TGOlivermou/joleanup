import {getChatGPTUser} from '@/app/chatgpt-auth';
import {getDb} from '@/db';
import {shopeeConnections} from '@/db/schema';
import {and,eq} from 'drizzle-orm';
import {companyScope} from '@/lib/companies/server';
import {json,sameOrigin} from '@/lib/shopee/server';
import {consumeQueuedEvents} from '@/lib/shopee/consume-queue';
export async function POST(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);if(!sameOrigin(request))return json({error:'invalid_origin'},403);
 const connections=await getDb().select().from(shopeeConnections).where(and(await companyScope(user.userId),eq(shopeeConnections.environment,'sandbox')));
 if(!connections.length)return json({error:'shop_not_connected'},404);return consumeQueuedEvents(connections);
}
