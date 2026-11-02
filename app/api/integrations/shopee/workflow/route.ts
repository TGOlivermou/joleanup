import {getChatGPTUser} from '@/app/chatgpt-auth';
import {getDb} from '@/db';
import {shopeeConnections,shopeeOrders,shopeeOrderWorkflows as workflows} from '@/db/schema';
import {and,eq,inArray} from 'drizzle-orm';
import {companyScope} from '@/lib/companies/server';
import {json,sameOrigin} from '@/lib/shopee/server';
import {readCredentialBody} from '@/lib/shopee/credential-input';

const orderId=(value:unknown):value is string=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,64}$/.test(value);
export async function POST(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);if(!sameOrigin(request))return json({error:'invalid_origin'},403);
 let shopId:number,orderSns:string[],action:string;
 try{const body=await readCredentialBody(request) as Record<string,unknown>;shopId=Number(body.shopId);orderSns=body.orderSns as string[];action=String(body.action);if(!Number.isSafeInteger(shopId)||shopId<=0||!Array.isArray(orderSns)||!orderSns.length||orderSns.length>20||orderSns.some(v=>!orderId(v))||new Set(orderSns).size!==orderSns.length||!['organize','skip_fiscal_sandbox','program','reset'].includes(action))throw Error()}catch{return json({error:'invalid_request'},400)}
 const db=getDb(),[connection]=await db.select().from(shopeeConnections).where(and(await companyScope(user.userId),eq(shopeeConnections.environment,'sandbox'),eq(shopeeConnections.shopId,shopId))).limit(1);if(!connection)return json({error:'shop_not_connected'},404);
 const owned=await db.select({orderSn:shopeeOrders.orderSn,status:shopeeOrders.status}).from(shopeeOrders).where(and(eq(shopeeOrders.connectionId,connection.id),inArray(shopeeOrders.orderSn,orderSns)));if(owned.length!==orderSns.length)return json({error:'order_not_found'},404);
 if(action==='program'&&owned.some(o=>!['READY_TO_SHIP','PROCESSED'].includes(o.status)))return json({error:'order_not_ready'},409);
 const now=new Date().toISOString(),values=action==='organize'?{stage:'emit',fiscalStatus:'pending',shippingStatus:'pending',updatedAt:now}:action==='skip_fiscal_sandbox'?{stage:'send',fiscalStatus:'skipped_sandbox',shippingStatus:'pending',updatedAt:now}:action==='program'?{stage:'print',shippingStatus:'ready_for_document',updatedAt:now}:{stage:'received',fiscalStatus:'pending',shippingStatus:'pending',updatedAt:now};
 await db.batch(orderSns.map(orderSn=>db.insert(workflows).values({connectionId:connection.id,orderSn,...values}).onConflictDoUpdate({target:[workflows.connectionId,workflows.orderSn],set:values})));
 return json({ok:true,stage:values.stage,updated:orderSns.length});
}
