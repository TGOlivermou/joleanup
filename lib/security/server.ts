import {getDb} from '@/db';
import {operationRateLimits as counters} from '@/db/schema';
import {lt,sql} from 'drizzle-orm';
import {digest} from '@/lib/shopee/crypto';
import {OPERATION_LIMITS,rateWindow,type Operation} from './policy';
export async function limitOperation(actorId:string,companyId:string,operation:Operation){
 const limit=OPERATION_LIMITS[operation];if(!limit)throw Error('invalid_operation');const now=Date.now(),window=rateWindow(now),id=await digest(`${actorId}|${companyId}|${operation}`),db=getDb();
 const [,rows]=await db.batch([
  db.delete(counters).where(lt(counters.expiresAt,now)),
  db.insert(counters).values({id,windowStart:window.windowStart,count:1,expiresAt:window.expiresAt}).onConflictDoUpdate({target:counters.id,set:{windowStart:window.windowStart,expiresAt:window.expiresAt,count:sql`case when ${counters.windowStart} = ${window.windowStart} then ${counters.count} + 1 else 1 end`}}).returning({count:counters.count})
 ]);
 if(rows[0].count<=limit)return null;
 return Response.json({error:'operation_rate_limited',retryAfter:window.retryAfter},{status:429,headers:{'Retry-After':String(window.retryAfter),'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
