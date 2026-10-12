import {getDb} from '@/db';
import {backgroundTasks,shopeeConnections} from '@/db/schema';
import {and,eq,lte} from 'drizzle-orm';
import {primaryCompanyId} from '@/lib/companies/server';
import {consumeQueuedEvents} from '@/lib/shopee/consume-queue';
import {json,sameOrigin} from '@/lib/shopee/server';
// Fixed job behind owner-private Sites native service authentication.
export async function POST(request:Request){
 if(request.headers.has('origin')&&!sameOrigin(request))return json({error:'invalid_origin'},403);
 if(request.headers.get('x-jolean-maintenance')!=='events-v1')return json({error:'invalid_job_request'},400);
 const db=getDb(),id='shopee-sandbox-events',leaseId=crypto.randomUUID(),now=Date.now();await db.insert(backgroundTasks).values({id}).onConflictDoNothing();
 const [lease]=await db.update(backgroundTasks).set({leaseId,lockUntil:now+120000,lastStartedAt:new Date(now).toISOString()}).where(and(eq(backgroundTasks.id,id),lte(backgroundTasks.lockUntil,now))).returning();if(!lease)return json({error:'job_busy'},409);
 try{const all=await db.select().from(shopeeConnections).where(eq(shopeeConnections.environment,'sandbox')),connections=all.filter(c=>c.companyId===primaryCompanyId(c.actorId));const result=await consumeQueuedEvents(connections),data=await result.json() as {processed?:number;ackPending?:boolean;error?:string;hasMore?:boolean};
 await db.update(backgroundTasks).set({lastStatus:result.ok?(data.ackPending?'ack_pending':'success'):'failed',processed:data.processed??0,ackPending:!!data.ackPending,lastCompletedAt:new Date().toISOString()}).where(and(eq(backgroundTasks.id,id),eq(backgroundTasks.leaseId,leaseId)));return json({ok:result.ok,processed:data.processed??0,hasMore:!!data.hasMore,ackPending:!!data.ackPending,...(!result.ok?{error:'event_job_failed'}:{})},result.status);
 }catch{await db.update(backgroundTasks).set({lastStatus:'failed',lastCompletedAt:new Date().toISOString()}).where(and(eq(backgroundTasks.id,id),eq(backgroundTasks.leaseId,leaseId)));return json({error:'event_job_failed'},503)}finally{await db.update(backgroundTasks).set({lockUntil:Date.now()+5000,leaseId:null}).where(and(eq(backgroundTasks.id,id),eq(backgroundTasks.leaseId,leaseId)))}
}
