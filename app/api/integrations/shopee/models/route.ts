import {companyScope} from '@/lib/companies/server';
import {ensureAccessToken,TokenRefreshError} from '@/lib/shopee/refresh';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {getDb} from '@/db';
import {shopeeConnections,shopeeProducts,shopeeModels,shopeeModelSyncs,shopeeProductDrafts} from '@/db/schema';
import {and,eq,lte,asc} from 'drizzle-orm';
import {config,json,sameOrigin} from '@/lib/shopee/server';
import {readCredentialBody} from '@/lib/shopee/credential-input';
import {queryShop,ShopeeQueryError} from '@/lib/shopee/client';
import {compareModelLabels} from '@/lib/shopee/catalog-edit';
import {modelDetails,ModelResponseError} from '@/lib/shopee/models';
const validId=(value:unknown):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>0;
async function owned(actorId:string,shopId:number,itemId:number){
 const db=getDb();
 const [connection]=await db.select().from(shopeeConnections).where(and(await companyScope(actorId),eq(shopeeConnections.environment,'sandbox'),eq(shopeeConnections.shopId,shopId))).limit(1);
 if(!connection)return null;
 const [product]=await db.select({hasModels:shopeeProducts.hasModels,name:shopeeProducts.name}).from(shopeeProducts).where(and(eq(shopeeProducts.connectionId,connection.id),eq(shopeeProducts.itemId,itemId))).limit(1);
 return product?{connection,product}:null;
}
export async function GET(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);
 const url=new URL(request.url),shopId=Number(url.searchParams.get('shopId')),itemId=Number(url.searchParams.get('itemId'));
 if(!validId(shopId)||!validId(itemId))return json({error:'invalid_request'},400);
 const result=await owned(user.userId,shopId,itemId);if(!result)return json({error:'product_not_imported'},404);
 const {connection,product}=result,db=getDb();
 const filter=and(eq(shopeeModels.connectionId,connection.id),eq(shopeeModels.itemId,itemId));
 const models=await db.select({modelId:shopeeModels.modelId,label:shopeeModels.label,sku:shopeeModels.sku,status:shopeeModels.status,currency:shopeeModels.currency,priceMin:shopeeModels.priceMin,priceMax:shopeeModels.priceMax,availableStock:shopeeModels.availableStock,syncedAt:shopeeModels.syncedAt,draftSku:shopeeProductDrafts.sku,draftPrice:shopeeProductDrafts.price,draftStock:shopeeProductDrafts.stock,draftUpdatedAt:shopeeProductDrafts.updatedAt,draftSourceSyncedAt:shopeeProductDrafts.sourceSyncedAt}).from(shopeeModels).leftJoin(shopeeProductDrafts,and(eq(shopeeProductDrafts.connectionId,shopeeModels.connectionId),eq(shopeeProductDrafts.itemId,shopeeModels.itemId),eq(shopeeProductDrafts.modelId,shopeeModels.modelId))).where(filter).orderBy(asc(shopeeModels.modelId));
 const [sync]=await db.select({syncedAt:shopeeModelSyncs.syncedAt}).from(shopeeModelSyncs).where(and(eq(shopeeModelSyncs.connectionId,connection.id),eq(shopeeModelSyncs.itemId,itemId))).limit(1);
 return json({hasModels:product.hasModels,models:models.sort(compareModelLabels),syncedAt:sync?.syncedAt||null});
}
export async function POST(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);
 if(!sameOrigin(request))return json({error:'invalid_origin'},403);
 let shopId:number,itemId:number;
 try{const body=await readCredentialBody(request) as {shopId?:unknown;itemId?:unknown};if(!body||!validId(body.shopId)||!validId(body.itemId))throw Error();shopId=body.shopId;itemId=body.itemId}catch{return json({error:'invalid_request'},400)}
 const result=await owned(user.userId,shopId,itemId);if(!result)return json({error:'product_not_imported'},404);
 const {connection,product}=result;if(!product.hasModels)return json({error:'product_without_variations'},409);
 const c=await config(user.userId);if(!c.ready||c.partnerId!==connection.partnerId)return json({error:'server_configuration_pending'},503);
 let tokens:Awaited<ReturnType<typeof ensureAccessToken>>;
 try{tokens=await ensureAccessToken(user.userId,connection.id,c)}catch(error){return error instanceof TokenRefreshError?json({error:error.code,diagnostic:error.diagnostic},error.status):json({error:'token_refresh_failed'},502)}
 const db=getDb(),now=Date.now(),syncKey=and(eq(shopeeModelSyncs.connectionId,connection.id),eq(shopeeModelSyncs.itemId,itemId));
 await db.insert(shopeeModelSyncs).values({connectionId:connection.id,itemId}).onConflictDoNothing();
 const [lease]=await db.update(shopeeModelSyncs).set({lockUntil:now+60000}).where(and(syncKey,lte(shopeeModelSyncs.lockUntil,now))).returning({itemId:shopeeModelSyncs.itemId});
 if(!lease)return json({error:'sync_busy'},409);
 let stage='token_decryption';
 try{
  stage='model_request';
  const body=await queryShop('/api/v2/product/get_model_list',{item_id:String(itemId)},{partnerId:c.partnerId,secret:c.secret!,shopId,accessToken:tokens.access_token});
  stage='model_validation';const models=modelDetails(body),syncedAt=new Date().toISOString();stage='model_storage';
  const insertions=models.map(model=>db.insert(shopeeModels).values({connectionId:connection.id,itemId,...model,syncedAt}));
  await db.batch([db.delete(shopeeModels).where(and(eq(shopeeModels.connectionId,connection.id),eq(shopeeModels.itemId,itemId))),...insertions,db.update(shopeeModelSyncs).set({syncedAt}).where(syncKey)]);
  return json({received:models.length,syncedAt});
 }catch(error){
  const diagnostic={stage,...(error instanceof ShopeeQueryError?{api:error.diagnostic}:{reason:error instanceof ModelResponseError?error.reason:stage==='token_decryption'?'credential_decryption_failed':stage==='model_storage'?'storage_failed':'processing_failed'})};
  console.error('shopee_model_sync_failed',JSON.stringify(diagnostic));return json({error:'model_sync_failed',diagnostic},502);
 }finally{await db.update(shopeeModelSyncs).set({lockUntil:Date.now()+1500}).where(syncKey)}
}
