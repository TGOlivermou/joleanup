import {activeCompany} from '@/lib/companies/server';
import {limitOperation} from '@/lib/security/server';
import {companyScope} from '@/lib/companies/server';
import {ensureAccessToken,TokenRefreshError} from '@/lib/shopee/refresh';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {getDb} from '@/db';
import {shopeeConnections,shopeeProducts,shopeeProductImports,shopeeProductDrafts} from '@/db/schema';
import {and,eq,lte,asc,desc,count,or,like,sql} from 'drizzle-orm';
import {config,json,sameOrigin} from '@/lib/shopee/server';
import {readCredentialBody} from '@/lib/shopee/credential-input';
import {PRODUCT_PAGE_SIZE,productPage,productDetails,productListShape,ProductResponseError} from '@/lib/shopee/products';
import {queryShop,ShopeeQueryError} from '@/lib/shopee/client';
async function owned(actorId:string,shopId:number){
 return (await getDb().select().from(shopeeConnections).where(and(await companyScope(actorId),eq(shopeeConnections.environment,'sandbox'),eq(shopeeConnections.shopId,shopId))).limit(1))[0];
}
export async function GET(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);
 const url=new URL(request.url),shopId=Number(url.searchParams.get('shopId')),offset=Number(url.searchParams.get('offset')||0);
 if(!Number.isSafeInteger(shopId)||shopId<=0||!Number.isSafeInteger(offset)||offset<0)return json({error:'invalid_request'},400);
 const connection=await owned(user.userId,shopId);if(!connection)return json({error:'shop_not_connected'},404);
 const db=getDb(),search=(url.searchParams.get('q')||'').trim().slice(0,100),activeOnly=url.searchParams.get('active')==='1';
 const join=and(eq(shopeeProductDrafts.connectionId,shopeeProducts.connectionId),eq(shopeeProductDrafts.itemId,shopeeProducts.itemId),eq(shopeeProductDrafts.modelId,0));
 const filter=and(eq(shopeeProducts.connectionId,connection.id),...(activeOnly?[eq(shopeeProducts.status,'NORMAL')]:[]),...(search?[or(like(shopeeProducts.name,`%${search}%`),like(shopeeProducts.sku,`%${search}%`),like(shopeeProductDrafts.name,`%${search}%`),like(shopeeProductDrafts.sku,`%${search}%`),eq(shopeeProducts.itemId,Number(search)||0))]:[]));
 const order=url.searchParams.get('sort')||'name';
 const sorting=order==='sku'?asc(sql`coalesce(${shopeeProductDrafts.sku},${shopeeProducts.sku})`):order==='recent'?desc(shopeeProducts.syncedAt):asc(sql`coalesce(${shopeeProductDrafts.name},${shopeeProducts.name}) collate nocase`);
 const [total]=await db.select({value:count()}).from(shopeeProducts).leftJoin(shopeeProductDrafts,join).where(filter);
 const products=await db.select({itemId:shopeeProducts.itemId,name:shopeeProducts.name,sku:shopeeProducts.sku,status:shopeeProducts.status,currency:shopeeProducts.currency,priceMin:shopeeProducts.priceMin,priceMax:shopeeProducts.priceMax,totalStock:shopeeProducts.totalStock,hasModels:shopeeProducts.hasModels,syncedAt:shopeeProducts.syncedAt,draftName:shopeeProductDrafts.name,draftSku:shopeeProductDrafts.sku,draftPrice:shopeeProductDrafts.price,draftStock:shopeeProductDrafts.stock,draftUpdatedAt:shopeeProductDrafts.updatedAt,draftSourceSyncedAt:shopeeProductDrafts.sourceSyncedAt}).from(shopeeProducts).leftJoin(shopeeProductDrafts,join).where(filter).orderBy(sorting,asc(shopeeProducts.itemId)).limit(20).offset(offset);
 const [run]=await db.select({nextOffset:shopeeProductImports.nextOffset,hasNext:shopeeProductImports.hasNext,totalReported:shopeeProductImports.totalReported,importedInRun:shopeeProductImports.importedInRun,syncedAt:shopeeProductImports.syncedAt}).from(shopeeProductImports).where(eq(shopeeProductImports.connectionId,connection.id));
 return json({products,total:total.value,offset,hasMore:offset+products.length<total.value,run:run||null});
}
export async function POST(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);
 if(!sameOrigin(request))return json({error:'invalid_origin'},403);
 const rateCompany=await activeCompany(user.userId),limited=await limitOperation(user.userId,rateCompany.id,'product_import');if(limited)return limited;
 let shopId:number,restart:boolean;
 try{const body=await readCredentialBody(request) as {shopId?:unknown;restart?:unknown};if(!body||typeof body.shopId!=='number'||!Number.isSafeInteger(body.shopId)||body.shopId<=0||typeof body.restart!=='boolean')throw Error();shopId=body.shopId;restart=body.restart}catch{return json({error:'invalid_request'},400)}
 const connection=await owned(user.userId,shopId);if(!connection)return json({error:'shop_not_connected'},404);
 const c=await config(user.userId);if(!c.ready||c.partnerId!==connection.partnerId)return json({error:'server_configuration_pending'},503);
 let tokens:Awaited<ReturnType<typeof ensureAccessToken>>;
 try{tokens=await ensureAccessToken(user.userId,connection.id,c)}catch(error){return error instanceof TokenRefreshError?json({error:error.code,diagnostic:error.diagnostic},error.status):json({error:'token_refresh_failed'},502)}
 const db=getDb(),key=eq(shopeeProductImports.connectionId,connection.id),now=Date.now();
 await db.insert(shopeeProductImports).values({connectionId:connection.id}).onConflictDoNothing();
 const [run]=await db.update(shopeeProductImports).set({lockUntil:now+60000}).where(and(key,lte(shopeeProductImports.lockUntil,now))).returning();
 if(!run)return json({error:'import_busy'},409);
 let stage='token_decryption';
 let listShape:ReturnType<typeof productListShape>|undefined;
 try{
  if(!restart&&!run.hasNext)return json({error:'import_complete'},409);
  const offset=restart?0:run.nextOffset;
  const credentials={partnerId:c.partnerId,secret:c.secret!,shopId,accessToken:tokens.access_token};
  stage='product_list';
  const listBody=await queryShop('/api/v2/product/get_item_list',{offset:String(offset),page_size:String(PRODUCT_PAGE_SIZE),item_status:'NORMAL'},credentials);
  listShape=productListShape(listBody);
  const page=productPage(listBody,offset);
  stage='product_details';
  const products=page.ids.length?productDetails(await queryShop('/api/v2/product/get_item_base_info',{item_id_list:page.ids.join(',')},credentials),page.ids):[];
  const syncedAt=new Date().toISOString();stage='product_storage';
  const updates=products.map(p=>db.insert(shopeeProducts).values({connectionId:connection.id,...p,syncedAt}).onConflictDoUpdate({target:[shopeeProducts.connectionId,shopeeProducts.itemId],set:{...p,syncedAt}}));
  const importedInRun=(restart?0:run.importedInRun)+products.length;
  await db.batch([db.update(shopeeProductImports).set({nextOffset:page.nextOffset,hasNext:page.hasNext,totalReported:page.totalReported,importedInRun,syncedAt}).where(key),...updates]);
  return json({received:products.length,hasNext:page.hasNext,importedInRun,totalReported:page.totalReported});
 }catch(error){
  const diagnostic={stage,...(error instanceof ShopeeQueryError?{api:error.diagnostic}:{reason:error instanceof ProductResponseError?error.reason:stage==='token_decryption'?'credential_decryption_failed':stage==='product_storage'?'storage_failed':'unexpected_response'}),...(stage==='product_list'&&listShape?{shape:listShape}:{})};
  console.error('shopee_product_import_failed',JSON.stringify(diagnostic));return json({error:'product_import_failed',diagnostic},502);
 }finally{await db.update(shopeeProductImports).set({lockUntil:Date.now()+1500}).where(key)}
}
