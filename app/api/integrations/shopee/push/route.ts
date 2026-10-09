import {env} from 'cloudflare:workers';
import {getDb} from '@/db';
import {shopeeConnections,shopeeCredentials,shopeePushEvents,shopeeOrders,shopeeNotifications} from '@/db/schema';
import {and,eq,lte,desc,lt,sql} from 'drizzle-orm';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {companyScope,primaryCompanyId} from '@/lib/companies/server';
import {runtimeConfig,credentialContext,json} from '@/lib/shopee/server';
import {digest,decryptSecret} from '@/lib/shopee/crypto';
import {pushBody,selectedPush,verifyPush} from '@/lib/shopee/push';
export async function GET(){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);
 const db=getDb(),events=await db.select({id:shopeePushEvents.id,shopId:shopeeConnections.shopId,orderSn:shopeePushEvents.orderSn,status:shopeePushEvents.status,eventTime:shopeePushEvents.eventTime,receivedAt:shopeePushEvents.receivedAt,result:shopeePushEvents.result}).from(shopeePushEvents).innerJoin(shopeeConnections,eq(shopeeConnections.id,shopeePushEvents.connectionId)).where(and(await companyScope(user.userId),eq(shopeeConnections.environment,'sandbox'))).orderBy(desc(shopeePushEvents.receivedAt)).limit(25);
 const notifications=await db.select({id:shopeeNotifications.id,shopId:shopeeConnections.shopId,code:shopeeNotifications.code,entityType:shopeeNotifications.entityType,reference:shopeeNotifications.reference,packageNumber:shopeeNotifications.packageNumber,status:shopeeNotifications.status,eventTime:shopeeNotifications.eventTime,receivedAt:shopeeNotifications.receivedAt,reviewedAt:shopeeNotifications.reviewedAt}).from(shopeeNotifications).innerJoin(shopeeConnections,eq(shopeeConnections.id,shopeeNotifications.connectionId)).where(and(await companyScope(user.userId),eq(shopeeConnections.environment,'sandbox'),lte(shopeeNotifications.eventTime,Math.floor(Date.now()/1000)),sql`${shopeeNotifications.eventTime} >= ${Math.floor(Date.now()/1000)-90*86400}`)).orderBy(desc(shopeeNotifications.eventTime)).limit(50);
 const v=env as unknown as Record<string,string|undefined>;
 return json({events,notifications,callbackUrl:v.SHOPEE_PUSH_URL||null,activation:v.SHOPEE_PUSH_ENABLED==='true'?'configured':'receiver_access_pending',scope:'imported_order_status'});
}
export async function POST(request:Request){
 const v=env as unknown as Record<string,string|undefined>,bridge=request.headers.get('x-jolean-webhook-bridge')||'',expected=v.SHOPEE_WEBHOOK_BRIDGE_KEY;
 if(!expected||!bridge||await digest(bridge)!==await digest(expected))return json({error:'unauthorized'},401);
 const c=runtimeConfig();if(!c.masterReady||!c.partnerReady||!v.SHOPEE_PUSH_URL)return json({error:'receiver_not_configured'},503);
 let raw:Uint8Array,event:ReturnType<typeof selectedPush>;try{raw=await pushBody(request);event=selectedPush(raw)}catch{return json({error:'invalid_push'},400)}
 const db=getDb(),connections=await db.select().from(shopeeConnections).where(and(eq(shopeeConnections.shopId,event.shopId),eq(shopeeConnections.partnerId,c.partnerId),eq(shopeeConnections.environment,'sandbox'))).limit(2);
 if(connections.length!==1)return json({error:'invalid_push'},401);const connection=connections[0];
 if(connection.companyId!==primaryCompanyId(connection.actorId))return json({error:'invalid_push'},401);
 let secret=v.SHOPEE_PARTNER_KEY;
 try{const [saved]=await db.select().from(shopeeCredentials).where(and(eq(shopeeCredentials.actorId,connection.actorId),eq(shopeeCredentials.environment,'sandbox'),eq(shopeeCredentials.partnerId,c.partnerId))).limit(1);if(saved){const decoded=await decryptSecret(c.master!,saved.keyCiphertext,credentialContext(connection.actorId,c.partnerId));if(typeof decoded!=='string')throw Error();secret=decoded}}catch{return json({error:'receiver_not_configured'},503)}
 if(!secret||!await verifyPush(secret,v.SHOPEE_PUSH_URL,raw,request.headers.get('x-shopee-authorization')||''))return json({error:'invalid_signature'},401);
 if(!event.order)return new Response(null,{status:204});
 const order=event.order,id=await digest(`${connection.id}:3:${order.orderSn}:${order.status}:${order.eventTime}`),receivedAt=new Date().toISOString(),orderKey=and(eq(shopeeOrders.connectionId,connection.id),eq(shopeeOrders.orderSn,order.orderSn));
 try{
  // Store the dedup record, conditionally apply the status, and label the result in one transaction.
  await db.batch([
   db.delete(shopeePushEvents).where(lt(shopeePushEvents.eventTime,Math.floor(Date.now()/1000)-90*86400)),
   db.insert(shopeePushEvents).values({id,connectionId:connection.id,...order,receivedAt}).onConflictDoNothing(),
   db.update(shopeeOrders).set({status:order.status,updateTime:order.eventTime}).where(and(orderKey,lt(shopeeOrders.updateTime,order.eventTime),sql`exists (select 1 from shopee_push_events where id=${id} and result='received')`)),
   db.update(shopeePushEvents).set({result:sql`case when not exists (select 1 from shopee_orders where connection_id=${connection.id} and order_sn=${order.orderSn}) then 'awaiting_import' when exists (select 1 from shopee_orders where connection_id=${connection.id} and order_sn=${order.orderSn} and update_time>${order.eventTime}) then 'older_event' when exists (select 1 from shopee_orders where connection_id=${connection.id} and order_sn=${order.orderSn} and status=${order.status}) then 'applied' else 'timestamp_conflict' end`}).where(and(eq(shopeePushEvents.id,id),eq(shopeePushEvents.result,'received')))
  ]);
  return new Response(null,{status:204});
 }catch{return json({error:'push_storage_failed'},503)}
}
