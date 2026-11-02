import {activeCompany} from '@/lib/companies/server';
import {limitOperation} from '@/lib/security/server';
import {companyScope} from '@/lib/companies/server';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {getDb} from '@/db';
import {shopeeConnections,shopeeOrders,shopeeOrderItems,shopeeOrderImports,shopeeShippingDocuments as documents,shopeeOrderWorkflows as workflows} from '@/db/schema';
import {and,eq,lte,desc,inArray,count,sql,lte as lessOrEqual} from 'drizzle-orm';
import {config,json,sameOrigin} from '@/lib/shopee/server';
import {ensureAccessToken,TokenRefreshError} from '@/lib/shopee/refresh';
import {readCredentialBody} from '@/lib/shopee/credential-input';
import {queryShop,ShopeeQueryError} from '@/lib/shopee/client';
import {orderPage,orderDetails,OrderResponseError} from '@/lib/shopee/orders';
const validId=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0;
async function owned(actorId:string,shopId:number){return (await getDb().select().from(shopeeConnections).where(and(await companyScope(actorId),eq(shopeeConnections.environment,'sandbox'),eq(shopeeConnections.shopId,shopId))).limit(1))[0]}
export async function GET(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);
 const u=new URL(request.url),shopId=Number(u.searchParams.get('shopId')),offset=Number(u.searchParams.get('offset')||0);if(!validId(shopId)||!Number.isSafeInteger(offset)||offset<0)return json({error:'invalid_request'},400);
 const c=await owned(user.userId,shopId);if(!c)return json({error:'shop_not_connected'},404);
 const stage=u.searchParams.get('stage')||'';
 const stageStatuses:Record<string,string[]>={sent:['SHIPPED','TO_CONFIRM_RECEIVE'],delivered:['COMPLETED'],cancelled:['CANCELLED','IN_CANCEL']};
 if(stage&&!['emit','send','print','printed',...Object.keys(stageStatuses)].includes(stage))return json({error:'invalid_request'},400);
 const printed=sql`exists (select 1 from ${documents} where ${documents.connectionId} = ${shopeeOrders.connectionId} and ${documents.orderSn} = ${shopeeOrders.orderSn}) and not exists (select 1 from ${documents} where ${documents.connectionId} = ${shopeeOrders.connectionId} and ${documents.orderSn} = ${shopeeOrders.orderSn} and ${documents.printedAt} is null)`;
 const atWorkflow=(name:string)=>sql`exists (select 1 from ${workflows} where ${workflows.connectionId} = ${shopeeOrders.connectionId} and ${workflows.orderSn} = ${shopeeOrders.orderSn} and ${workflows.stage} = ${name})`;
 const printing=sql`not (${printed}) and (${atWorkflow('print')} or exists (select 1 from ${documents} where ${documents.connectionId} = ${shopeeOrders.connectionId} and ${documents.orderSn} = ${shopeeOrders.orderSn} and ${documents.status} in ('PROCESSING','READY','FAILED') and ${documents.printedAt} is null))`;
 const db=getDb(),status=(u.searchParams.get('status')||'').slice(0,64),filter=and(eq(shopeeOrders.connectionId,c.id),...(status?[eq(shopeeOrders.status,status)]:[]),...(stageStatuses[stage]?[inArray(shopeeOrders.status,stageStatuses[stage])]:[]),...(stage==='emit'||stage==='send'?[atWorkflow(stage)]:stage==='print'?[printing]:stage==='printed'?[printed]:[]));
 const orders=await db.select().from(shopeeOrders).where(filter).orderBy(desc(shopeeOrders.createTime),desc(shopeeOrders.orderSn)).limit(20).offset(offset);
 const ids=orders.map(o=>o.orderSn),pageIds=ids.length?inArray(shopeeOrderItems.orderSn,ids):sql`0 = 1`,labelIds=ids.length?inArray(documents.orderSn,ids):sql`0 = 1`;
 const [items,labelRows,workflowRows,counts,workflowCounts,runs]=await db.batch([
  db.select().from(shopeeOrderItems).where(and(eq(shopeeOrderItems.connectionId,c.id),pageIds)),
  db.select().from(documents).where(and(eq(documents.connectionId,c.id),labelIds)),
  db.select().from(workflows).where(and(eq(workflows.connectionId,c.id),ids.length?inArray(workflows.orderSn,ids):sql`0 = 1`)),
  db.select({status:shopeeOrders.status,total:count(),print:sql<number>`sum(case when ${printing} then 1 else 0 end)`.mapWith(Number),printed:sql<number>`sum(case when ${printed} then 1 else 0 end)`.mapWith(Number)}).from(shopeeOrders).where(eq(shopeeOrders.connectionId,c.id)).groupBy(shopeeOrders.status),
  db.select({stage:workflows.stage,total:count()}).from(workflows).where(eq(workflows.connectionId,c.id)).groupBy(workflows.stage),
  db.select({hasNext:shopeeOrderImports.hasNext,importedInRun:shopeeOrderImports.importedInRun,syncedAt:shopeeOrderImports.syncedAt,timeFrom:shopeeOrderImports.timeFrom,timeTo:shopeeOrderImports.timeTo}).from(shopeeOrderImports).where(eq(shopeeOrderImports.connectionId,c.id))
 ]);
 const stageCounts=Object.fromEntries(Object.entries(stageStatuses).map(([key,statuses])=>[key,counts.filter(v=>statuses.includes(v.status)).reduce((sum,v)=>sum+v.total,0)]));
 stageCounts.emit=workflowCounts.find(v=>v.stage==='emit')?.total||0;stageCounts.send=workflowCounts.find(v=>v.stage==='send')?.total||0;stageCounts.print=counts.reduce((sum,v)=>sum+v.print,0);stageCounts.printed=counts.reduce((sum,v)=>sum+v.printed,0);
 const matching=counts.filter(v=>(!status||v.status===status)&&(!stageStatuses[stage]||stageStatuses[stage].includes(v.status))),total={value:stage==='emit'||stage==='send'?stageCounts[stage]:matching.reduce((sum,v)=>sum+(stage==='print'?v.print:stage==='printed'?v.printed:v.total),0)},run=runs[0];
 return json({orders:orders.map(({connectionId,...o})=>({...o,workflow:workflowRows.find(w=>w.orderSn===o.orderSn)||null,documents:labelRows.filter(d=>d.orderSn===o.orderSn).map(({connectionId,orderSn,errorCode,...d})=>d),items:items.filter(i=>i.orderSn===o.orderSn).sort((a,b)=>a.line-b.line).map(({connectionId,orderSn,...i})=>i)})),stageCounts,allTotal:counts.reduce((sum,v)=>sum+v.total,0),total:total.value,hasMore:offset+orders.length<total.value,run:run||null});
}
export async function POST(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);if(!sameOrigin(request))return json({error:'invalid_origin'},403);
 const rateCompany=await activeCompany(user.userId),limited=await limitOperation(user.userId,rateCompany.id,'order_import');if(limited)return limited;
 let shopId:number,restart:boolean;try{const b=await readCredentialBody(request) as {shopId?:unknown;restart?:unknown};if(!validId(b?.shopId)||typeof b.restart!=='boolean')throw Error();shopId=b.shopId;restart=b.restart}catch{return json({error:'invalid_request'},400)}
 const connection=await owned(user.userId,shopId);if(!connection)return json({error:'shop_not_connected'},404);
 const c=await config(user.userId);if(!c.ready||c.partnerId!==connection.partnerId)return json({error:'server_configuration_pending'},503);
 let tokens:Awaited<ReturnType<typeof ensureAccessToken>>;try{tokens=await ensureAccessToken(user.userId,connection.id,c)}catch(error){return error instanceof TokenRefreshError?json({error:error.code,diagnostic:error.diagnostic},error.status):json({error:'token_refresh_failed'},502)}
 const db=getDb(),key=eq(shopeeOrderImports.connectionId,connection.id),now=Date.now(),leaseId=crypto.randomUUID();
 await db.insert(shopeeOrderImports).values({connectionId:connection.id}).onConflictDoNothing();
 const [run]=await db.update(shopeeOrderImports).set({leaseId,lockUntil:now+60000}).where(and(key,lte(shopeeOrderImports.lockUntil,now))).returning();if(!run)return json({error:'import_busy'},409);
 const leaseKey=and(key,eq(shopeeOrderImports.leaseId,leaseId));let stage='order_list';
 try{
  if(!restart&&!run.hasNext)return json({error:'import_complete'},409);
  const timeTo=restart?Math.floor(now/1000):run.timeTo,timeFrom=restart?timeTo-7*86400:run.timeFrom,cursor=restart?'':run.cursor;
  const credentials={partnerId:c.partnerId,secret:c.secret!,shopId,accessToken:tokens.access_token};
  const page=orderPage(await queryShop('/api/v2/order/get_order_list',{time_range_field:'create_time',time_from:String(timeFrom),time_to:String(timeTo),page_size:'20',...(cursor?{cursor}:{})},credentials),cursor);
  stage='order_details';const orders=page.ids.length?orderDetails(await queryShop('/api/v2/order/get_order_detail',{order_sn_list:page.ids.join(','),response_optional_fields:'item_list,total_amount'},credentials),page.ids):[];
  stage='order_storage';const syncedAt=new Date().toISOString(),importedInRun=(restart?0:run.importedInRun)+orders.length;
  const mutations=orders.flatMap(({items,...o})=>[db.insert(shopeeOrders).values({connectionId:connection.id,...o,syncedAt}).onConflictDoUpdate({target:[shopeeOrders.connectionId,shopeeOrders.orderSn],set:{...o,syncedAt},setWhere:lessOrEqual(shopeeOrders.updateTime,o.updateTime)}),db.delete(shopeeOrderItems).where(and(eq(shopeeOrderItems.connectionId,connection.id),eq(shopeeOrderItems.orderSn,o.orderSn))),...items.map(i=>db.insert(shopeeOrderItems).values({connectionId:connection.id,orderSn:o.orderSn,...i}))]);
  await db.batch([db.update(shopeeOrderImports).set({timeFrom,timeTo,cursor:page.nextCursor,hasNext:page.hasNext,importedInRun,syncedAt}).where(leaseKey),...mutations]);
  return json({received:orders.length,hasNext:page.hasNext,importedInRun});
 }catch(error){const diagnostic={stage,...(error instanceof ShopeeQueryError?{api:error.diagnostic}:{reason:error instanceof OrderResponseError?error.reason:stage==='order_storage'?'storage_failed':'processing_failed'})};return json({error:'order_import_failed',diagnostic},502)}
 finally{await db.update(shopeeOrderImports).set({lockUntil:Date.now()+1500,leaseId:null}).where(leaseKey)}
}
