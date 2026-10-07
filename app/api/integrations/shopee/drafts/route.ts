import {companyScope} from '@/lib/companies/server';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {getDb} from '@/db';
import {shopeeConnections,shopeeProducts,shopeeModels,shopeeProductDrafts} from '@/db/schema';
import {and,eq} from 'drizzle-orm';
import {json,sameOrigin} from '@/lib/shopee/server';
import {readCredentialBody} from '@/lib/shopee/credential-input';
import {validateDraft} from '@/lib/shopee/catalog-edit';
export async function POST(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);
 if(!sameOrigin(request))return json({error:'invalid_origin'},403);
 let body:{shopId:number;itemId:number;modelId:number;sourceSyncedAt:string;draftUpdatedAt:string|null;discard:boolean;values:unknown};
 try{body=await readCredentialBody(request) as typeof body;if(!body||![body.shopId,body.itemId].every(n=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0)||typeof body.modelId!=='number'||!Number.isSafeInteger(body.modelId)||body.modelId<0||typeof body.sourceSyncedAt!=='string'||body.sourceSyncedAt.length>64||!(body.draftUpdatedAt===null||typeof body.draftUpdatedAt==='string'&&body.draftUpdatedAt.length<=64)||typeof body.discard!=='boolean')throw Error()}catch{return json({error:'invalid_request'},400)}
 const db=getDb();const [connection]=await db.select({id:shopeeConnections.id}).from(shopeeConnections).where(and(await companyScope(user.userId),eq(shopeeConnections.environment,'sandbox'),eq(shopeeConnections.shopId,body.shopId))).limit(1);
 if(!connection)return json({error:'not_found'},404);
 const productKey=and(eq(shopeeProducts.connectionId,connection.id),eq(shopeeProducts.itemId,body.itemId));
 const [product]=await db.select().from(shopeeProducts).where(productKey).limit(1);if(!product)return json({error:'not_found'},404);
 let sourceTime=product.syncedAt;
 if(body.modelId){const [model]=await db.select({syncedAt:shopeeModels.syncedAt}).from(shopeeModels).where(and(eq(shopeeModels.connectionId,connection.id),eq(shopeeModels.itemId,body.itemId),eq(shopeeModels.modelId,body.modelId))).limit(1);if(!model)return json({error:'not_found'},404);sourceTime=model.syncedAt}
 if(sourceTime!==body.sourceSyncedAt)return json({error:'source_changed'},409);
 const key=and(eq(shopeeProductDrafts.connectionId,connection.id),eq(shopeeProductDrafts.itemId,body.itemId),eq(shopeeProductDrafts.modelId,body.modelId));
 const [current]=await db.select({updatedAt:shopeeProductDrafts.updatedAt}).from(shopeeProductDrafts).where(key).limit(1);
 if((current?.updatedAt||null)!==body.draftUpdatedAt)return json({error:'draft_changed'},409);
 if(body.discard){if(current){const deleted=await db.delete(shopeeProductDrafts).where(and(key,eq(shopeeProductDrafts.updatedAt,current.updatedAt))).returning({itemId:shopeeProductDrafts.itemId});if(!deleted.length)return json({error:'draft_changed'},409)}return json({saved:true,discarded:true,published:false})}
 let values:ReturnType<typeof validateDraft>;try{values=validateDraft(body.values,body.modelId>0,product.hasModels)}catch{return json({error:'invalid_draft'},400)}
 const updatedAt=crypto.randomUUID(),draft={...values,sourceSyncedAt:sourceTime,updatedAt};
 const saved=current?await db.update(shopeeProductDrafts).set(draft).where(and(key,eq(shopeeProductDrafts.updatedAt,current.updatedAt))).returning({itemId:shopeeProductDrafts.itemId}):await db.insert(shopeeProductDrafts).values({connectionId:connection.id,itemId:body.itemId,modelId:body.modelId,...draft}).onConflictDoNothing().returning({itemId:shopeeProductDrafts.itemId});
 if(!saved.length)return json({error:'draft_changed'},409);
 return json({saved:true,published:false,updatedAt});
}
