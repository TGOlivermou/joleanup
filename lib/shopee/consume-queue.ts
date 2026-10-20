import {env} from 'cloudflare:workers';
import {getDb} from '@/db';
import {shopeeConnections,shopeePushEvents,shopeeOrders,shopeeNotifications} from '@/db/schema';
import {and,eq,lt,sql} from 'drizzle-orm';
import {primaryCompanyId} from '@/lib/companies/server';
import {json} from '@/lib/shopee/server';
import {digest} from '@/lib/shopee/crypto';
import {selectNotification,notificationIdentity} from '@/lib/shopee/event-selection.js';
import {EVENT_DAYS} from '@/lib/maintenance/policy';
import {PUSH_STATUSES} from '@/lib/shopee/push';
const RECEIVER='https://joleanup-shopee-events.tgolivermou.chatgpt.site/internal/events';
type Event={fingerprint?:string;code?:number;entityType?:string;reference?:string|null;packageNumber?:string|null;itemId?:number|null;modelId?:number|null;id:string;shopId:number;orderSn:string;status:string;eventTime:number;receivedAt:string};
async function parseEvents(response:Response){
 const length=response.headers.get('content-length');if(length&&Number(length)>32768)throw Error();
 const reader=response.body?.getReader();if(!reader)throw Error();const chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.length;if(size>32768)throw Error();chunks.push(value)}const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)) as {events:Event[];keyConfigured:boolean;hasMore:boolean;lastTestPushAt?:string|null;lastVerifiedPush?:{code:number|null;receivedAt:string}|null}}finally{void reader.cancel().catch(()=>{})}
}
export async function consumeQueuedEvents(connections:{id:string;actorId:string;companyId:string|null;shopId:number}[]){
 const v=env as unknown as Record<string,string|undefined>,bridge=v.SHOPEE_WEBHOOK_BRIDGE_KEY;if(!bridge)return json({error:'receiver_not_configured'},503);
 const db=getDb();if(!connections.length)return json({processed:0,keyConfigured:true,hasMore:false,ackPending:false});
 if(connections.some(c=>c.companyId!==primaryCompanyId(c.actorId))||new Set(connections.map(c=>c.shopId)).size!==connections.length)return json({error:'ambiguous_shop_context'},409);
 let data:Awaited<ReturnType<typeof parseEvents>>;
 try{const response=await fetch(RECEIVER,{headers:{'X-Jolean-Webhook-Bridge':bridge},redirect:'manual',signal:AbortSignal.timeout(20000)});if(!response.ok)return json({error:'receiver_unavailable',diagnostic:{stage:'queue_read',httpStatus:response.status}},502);data=await parseEvents(response);if(!Array.isArray(data.events)||data.events.length>20||typeof data.keyConfigured!=='boolean')throw Error()}catch{return json({error:'receiver_unavailable',diagnostic:{stage:'queue_read'}},502)}
 const acknowledged:string[]=[];let processed=0;
 try{
  for(const event of data.events){
   const now=Math.floor(Date.now()/1000);
   if(event.code&&event.code!==3){
    const normalized=selectNotification({code:event.code,shop_id:event.shopId,timestamp:event.eventTime,data:{item_id:event.itemId,model_id:event.modelId,booking_sn:event.reference,ordersn:event.reference,package_number:event.packageNumber,status:event.status}},now);
    if(!normalized||typeof event.fingerprint!=='string'||!/^[a-f0-9]{64}$/.test(event.fingerprint)||!/^[a-f0-9]{64}$/.test(event.id)||await digest(notificationIdentity({...normalized,fingerprint:event.fingerprint}))!==event.id||typeof event.receivedAt!=='string'||!Number.isFinite(Date.parse(event.receivedAt)))throw Error();
    const connection=connections.find(c=>c.shopId===normalized.shopId);if(!connection)continue;if(event.eventTime<now-EVENT_DAYS*86400){acknowledged.push(event.id);continue;}
    const {shopId,...fields}=normalized,id=await digest(connection.id+':'+notificationIdentity({...normalized,fingerprint:event.fingerprint}));
    await db.batch([db.delete(shopeeNotifications).where(lt(shopeeNotifications.eventTime,now-EVENT_DAYS*86400)),db.insert(shopeeNotifications).values({id,connectionId:connection.id,...fields,receivedAt:event.receivedAt}).onConflictDoNothing()]);
    acknowledged.push(event.id);processed++;continue;
   }
   if(!/^[a-f0-9]{64}$/.test(event.id)||!Number.isSafeInteger(event.shopId)||typeof event.orderSn!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(event.orderSn)||!PUSH_STATUSES.has(event.status)||!Number.isSafeInteger(event.eventTime)||event.eventTime<now-90*86400||event.eventTime>now+300||typeof event.receivedAt!=='string'||!Number.isFinite(Date.parse(event.receivedAt))||await digest(`${event.shopId}:3:${event.orderSn}:${event.status}:${event.eventTime}`)!==event.id)throw Error();
   const connection=connections.find(c=>c.shopId===event.shopId);if(!connection)continue;if(event.eventTime<now-EVENT_DAYS*86400){acknowledged.push(event.id);continue;}
   const id=await digest(`${connection.id}:3:${event.orderSn}:${event.status}:${event.eventTime}`),orderKey=and(eq(shopeeOrders.connectionId,connection.id),eq(shopeeOrders.orderSn,event.orderSn));
   await db.batch([
    db.delete(shopeePushEvents).where(lt(shopeePushEvents.eventTime,now-EVENT_DAYS*86400)),
    db.insert(shopeePushEvents).values({id,connectionId:connection.id,orderSn:event.orderSn,status:event.status,eventTime:event.eventTime,receivedAt:event.receivedAt}).onConflictDoNothing(),
    db.update(shopeeOrders).set({status:event.status,updateTime:event.eventTime}).where(and(orderKey,lt(shopeeOrders.updateTime,event.eventTime),sql`exists (select 1 from shopee_push_events where id=${id} and result='received')`)),
    db.update(shopeePushEvents).set({result:sql`case when not exists (select 1 from shopee_orders where connection_id=${connection.id} and order_sn=${event.orderSn}) then 'awaiting_import' when exists (select 1 from shopee_orders where connection_id=${connection.id} and order_sn=${event.orderSn} and update_time>${event.eventTime}) then 'older_event' when exists (select 1 from shopee_orders where connection_id=${connection.id} and order_sn=${event.orderSn} and status=${event.status}) then 'applied' else 'timestamp_conflict' end`}).where(and(eq(shopeePushEvents.id,id),eq(shopeePushEvents.result,'received')))
   ]);acknowledged.push(event.id);processed++;
  }
 }catch{return json({error:'event_processing_failed',processed},503)}
 if(acknowledged.length){try{const ack=await fetch(RECEIVER,{method:'POST',headers:{'Content-Type':'application/json','X-Jolean-Webhook-Bridge':bridge},body:JSON.stringify({ids:acknowledged}),redirect:'manual',signal:AbortSignal.timeout(20000)});if(ack.status!==204)throw Error()}catch{return json({processed,keyConfigured:data.keyConfigured,hasMore:data.hasMore,ackPending:true})}}
 const lastVerifiedPush=data.lastVerifiedPush&&Number.isFinite(Date.parse(data.lastVerifiedPush.receivedAt))&&(typeof data.lastVerifiedPush.code==='number'||data.lastVerifiedPush.code===null)?data.lastVerifiedPush:null;
 return json({processed,keyConfigured:data.keyConfigured,hasMore:data.hasMore,ackPending:false,lastTestPushAt:data.lastTestPushAt??null,lastVerifiedPush});
}
