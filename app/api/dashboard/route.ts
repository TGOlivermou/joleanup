import {getChatGPTUser} from '@/app/chatgpt-auth';
import {getDb} from '@/db';
import {shopeeConnections as c,shopeeOrders as o,shopeeProducts as p} from '@/db/schema';
import {companyScope} from '@/lib/companies/server';
import {json} from '@/lib/shopee/server';
import {and,eq,count,sql,desc,lte} from 'drizzle-orm';
export async function GET(){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);
 try{
 const db=getDb(),scope=await companyScope(user.userId);
 const connections=await db.select({shopId:c.shopId,environment:c.environment}).from(c).where(scope);
 const [statuses,revenue,stock,recent]=await db.batch([
 db.select({status:o.status,total:count()}).from(o).innerJoin(c,eq(o.connectionId,c.id)).where(scope).groupBy(o.status),
 db.select({currency:o.currency,total:sql<number>`sum(${o.totalAmount})`.mapWith(Number),missing:sql<number>`sum(case when ${o.totalAmount} is null then 1 else 0 end)`.mapWith(Number)}).from(o).innerJoin(c,eq(o.connectionId,c.id)).where(and(scope,sql`${o.status} not in ('CANCELLED','IN_CANCEL','UNPAID')`)).groupBy(o.currency),
 db.select({total:count()}).from(p).innerJoin(c,eq(p.connectionId,c.id)).where(and(scope,eq(p.status,'NORMAL'),lte(p.totalStock,5))),
 db.select({orderSn:o.orderSn,status:o.status,currency:o.currency,totalAmount:o.totalAmount,createTime:o.createTime,syncedAt:o.syncedAt,shopId:c.shopId}).from(o).innerJoin(c,eq(o.connectionId,c.id)).where(scope).orderBy(desc(o.createTime)).limit(5)
 ]);
 return json({connections,statuses,revenue,lowStock:stock[0]?.total||0,recent,generatedAt:new Date().toISOString()});
 }catch{return json({error:'dashboard_unavailable'},503)}
}
