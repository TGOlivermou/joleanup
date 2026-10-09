import {getChatGPTUser} from '@/app/chatgpt-auth';
import {getDb} from '@/db';
import {shopeeNotifications,shopeeConnections} from '@/db/schema';
import {and,eq} from 'drizzle-orm';
import {companyScope} from '@/lib/companies/server';
import {json,sameOrigin} from '@/lib/shopee/server';
import {readCredentialBody} from '@/lib/shopee/credential-input';
export async function POST(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);if(!sameOrigin(request))return json({error:'invalid_origin'},403);
 let id:string;try{const b=await readCredentialBody(request) as {id?:unknown};if(typeof b.id!=='string'||!/^[a-f0-9]{64}$/.test(b.id))throw Error();id=b.id}catch{return json({error:'invalid_request'},400)}
 const db=getDb(),[notification]=await db.select({id:shopeeNotifications.id,reviewedAt:shopeeNotifications.reviewedAt}).from(shopeeNotifications).innerJoin(shopeeConnections,eq(shopeeNotifications.connectionId,shopeeConnections.id)).where(and(eq(shopeeNotifications.id,id),await companyScope(user.userId),eq(shopeeConnections.environment,'sandbox'))).limit(1);
 if(!notification)return json({error:'notification_not_found'},404);await db.update(shopeeNotifications).set({reviewedAt:notification.reviewedAt||new Date().toISOString()}).where(eq(shopeeNotifications.id,id));return json({ok:true});
}
