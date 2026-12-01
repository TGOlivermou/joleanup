import {activeCompany} from '@/lib/companies/server';
import {limitOperation} from '@/lib/security/server';
import {companyScope} from '@/lib/companies/server';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {getDb} from '@/db';
import {shopeeConnections,shopeeOrders,shopeeShippingDocuments as documents,shopeeLabelOperations as operations,shopeeOrderWorkflows as workflows} from '@/db/schema';
import {and,eq,lte,isNull} from 'drizzle-orm';
import {config,json,sameOrigin} from '@/lib/shopee/server';
import {ensureAccessToken,TokenRefreshError} from '@/lib/shopee/refresh';
import {readCredentialBody} from '@/lib/shopee/credential-input';
import {queryShop,postShop,postShopResponse,readDocumentParameters,ShopeeQueryError} from '@/lib/shopee/client';
import {packageList,chooseDocument,documentResult,taskStatus,optionalTrackingNumber,automaticShippingPayload,validPackage,documentType,boundedBytes,isPdf,LogisticsResponseError} from '@/lib/shopee/logistics';
import {tokenDiagnostic} from '@/lib/shopee/diagnostic';
export async function POST(request:Request){
 const user=await getChatGPTUser();if(!user)return json({error:'unauthorized'},401);if(!sameOrigin(request))return json({error:'invalid_origin'},403);
 const rateCompany=await activeCompany(user.userId),limited=await limitOperation(user.userId,rateCompany.id,'labels');if(limited)return limited;
 let shopId:number,orderSn:string,action:string,packageNumber:string|undefined;
 try{const b=await readCredentialBody(request) as Record<string,unknown>;if(!Number.isSafeInteger(b.shopId)||Number(b.shopId)<=0||typeof b.orderSn!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(b.orderSn)||!['prepare','check','download','confirm'].includes(String(b.action))||(b.packageNumber!==undefined&&!validPackage(b.packageNumber)))throw Error();shopId=Number(b.shopId);orderSn=b.orderSn;action=String(b.action);packageNumber=b.packageNumber as string|undefined}catch{return json({error:'invalid_request'},400)}
 const db=getDb();const [connection]=await db.select().from(shopeeConnections).where(and(await companyScope(user.userId),eq(shopeeConnections.environment,'sandbox'),eq(shopeeConnections.shopId,shopId))).limit(1);if(!connection)return json({error:'shop_not_connected'},404);
 const orderKey=and(eq(shopeeOrders.connectionId,connection.id),eq(shopeeOrders.orderSn,orderSn));const [order]=await db.select().from(shopeeOrders).where(orderKey).limit(1);if(!order)return json({error:'order_not_found'},404);
 const operationKey=and(eq(operations.connectionId,connection.id),eq(operations.orderSn,orderSn));await db.insert(operations).values({connectionId:connection.id,orderSn}).onConflictDoNothing();
 const leaseId=crypto.randomUUID(),now=Date.now();const [lease]=await db.update(operations).set({lockUntil:now+120000,leaseId}).where(and(operationKey,lte(operations.lockUntil,now))).returning();if(!lease)return json({error:'label_busy'},409);
 let stage='configuration';
 try{
  if(packageNumber===undefined&&action!=='prepare')return json({error:'invalid_request'},400);
  const key=()=>and(eq(documents.connectionId,connection.id),eq(documents.orderSn,orderSn),eq(documents.packageNumber,packageNumber!));
  async function current(){return (await db.select().from(documents).where(key()).limit(1))[0]}
  if(action==='confirm'){
   const row=await current();if(!row||!row.downloadedAt||row.status!=='READY')return json({error:'download_required'},409);
   const printedAt=row.printedAt||new Date().toISOString();await db.update(documents).set({printedAt}).where(key());const packageRows=await db.select({printedAt:documents.printedAt}).from(documents).where(and(eq(documents.connectionId,connection.id),eq(documents.orderSn,orderSn)));if(packageRows.length&&packageRows.every(d=>!!d.printedAt))await db.insert(workflows).values({connectionId:connection.id,orderSn,stage:'printed',fiscalStatus:'skipped_sandbox',shippingStatus:'document_printed',updatedAt:printedAt}).onConflictDoUpdate({target:[workflows.connectionId,workflows.orderSn],set:{stage:'printed',shippingStatus:'document_printed',updatedAt:printedAt}});return json({confirmed:true,workflowStage:packageRows.length&&packageRows.every(d=>!!d.printedAt)?'printed':'print'});
  }
  const c=await config(user.userId);if(!c.ready||c.partnerId!==connection.partnerId)return json({error:'server_configuration_pending'},503);
  const tokens=await ensureAccessToken(user.userId,connection.id,c);const credentials={partnerId:c.partnerId,secret:c.secret!,shopId,accessToken:tokens.access_token};
  if(action==='prepare'){
   stage='packages';const packages=packageList(await queryShop('/api/v2/order/get_order_detail',{order_sn_list:orderSn,response_optional_fields:'package_list'},credentials),orderSn);
   if(packageNumber!==undefined&&!packages.includes(packageNumber))return json({error:'package_not_found'},404);packageNumber=packageNumber??packages[0];
   for(const n of packages)await db.insert(documents).values({connectionId:connection.id,orderSn,packageNumber:n,updatedAt:new Date().toISOString()}).onConflictDoNothing();
   const existing=await current();if(existing.status==='READY')return json({status:existing.status,packageNumber});
   const reference={order_sn:orderSn,...(packageNumber?{package_number:packageNumber}:{})};
   // A timed-out create may still have succeeded remotely. Query it before rebuilding.
   if(existing.status==='PROCESSING'&&documentType(existing.documentType)){
    stage='document_status';try{const remote=taskStatus(await postShop('/api/v2/logistics/get_shipping_document_result',{order_list:[{...reference,shipping_document_type:existing.documentType}]},credentials),orderSn,packageNumber);await db.update(documents).set({status:remote,errorCode:null,updatedAt:new Date().toISOString()}).where(key());if(remote!=='FAILED')return json({status:remote,packageNumber})}catch(error){if(!(error instanceof ShopeeQueryError&&error.diagnostic.upstreamError==='logistics.shipping_document_should_print_first'))throw error}
   }
   stage='tracking';let tracking=optionalTrackingNumber(await queryShop('/api/v2/logistics/get_tracking_number',reference,credentials));
   if(!tracking){
    stage='shipping_parameters';const shipping=await queryShop('/api/v2/logistics/get_shipping_parameter',reference,credentials);
    stage='arrange_shipment';await postShop('/api/v2/logistics/ship_order',automaticShippingPayload(shipping,reference),credentials,25000);
    for(const delay of [1000,2000,4000]){await new Promise(resolve=>setTimeout(resolve,delay));stage='tracking';tracking=optionalTrackingNumber(await queryShop('/api/v2/logistics/get_tracking_number',reference,credentials));if(tracking)break}
    if(!tracking)throw new LogisticsResponseError('tracking_not_ready');
   }
   stage='document_parameters';const type=chooseDocument(await readDocumentParameters({order_list:[reference]},credentials),orderSn,packageNumber);
   // Save before sending: a timeout can mean the remote task was created. Check it before retrying.
   await db.update(documents).set({documentType:type,status:'PROCESSING',errorCode:null,updatedAt:new Date().toISOString()}).where(key());
   stage='create_document';try{documentResult(await postShop('/api/v2/logistics/create_shipping_document',{order_list:[{...reference,tracking_number:tracking,shipping_document_type:type}]},credentials),orderSn,packageNumber)}catch(error){if(error instanceof LogisticsResponseError||(error instanceof ShopeeQueryError&&error.diagnostic.stage==='api_response'&&error.diagnostic.httpStatus!==429&&(error.diagnostic.httpStatus||500)<500))await db.update(documents).set({status:'FAILED',errorCode:error instanceof LogisticsResponseError?error.reason:error instanceof ShopeeQueryError?(error.diagnostic.reason||error.diagnostic.upstreamError||'upstream_rejected'):'upstream_rejected',updatedAt:new Date().toISOString()}).where(key());throw error}
   return json({status:'PROCESSING',packageNumber});
  }
  const row=await current();if(!row||!documentType(row.documentType))return json({error:'prepare_required'},409);
  const reference={order_sn:orderSn,...(packageNumber?{package_number:packageNumber}:{}),shipping_document_type:row.documentType};
  stage='document_status';const status=taskStatus(await postShop('/api/v2/logistics/get_shipping_document_result',{order_list:[reference]},credentials),orderSn,packageNumber!);
  await db.update(documents).set({status,errorCode:null,updatedAt:new Date().toISOString()}).where(key());
  if(action==='check')return json({status});if(status!=='READY')return json({error:status==='FAILED'?'document_failed':'document_processing',status},409);
  stage='download_document';const response=await postShopResponse('/api/v2/logistics/download_shipping_document',{shipping_document_type:row.documentType,order_list:[{order_sn:orderSn,...(packageNumber?{package_number:packageNumber}:{})}]},credentials);
  const bytes=await boundedBytes(response,10*1024*1024);
  if(!response.ok||!isPdf(bytes)){
   let upstreamError:string|null=null;if(bytes.length<=65536){try{upstreamError=tokenDiagnostic(response.status,JSON.parse(new TextDecoder().decode(bytes))).upstreamError}catch{}}
   throw new ShopeeQueryError({stage:'api_response',httpStatus:response.status,upstreamError,reason:'document_not_pdf'});
  }
  await db.update(documents).set({downloadedAt:new Date().toISOString(),updatedAt:new Date().toISOString()}).where(key());
  return new Response(bytes,{headers:{'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="shopee-${orderSn}${packageNumber?'-'+packageNumber:''}.pdf"`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
 }catch(error){
  if(stage==='document_status'&&packageNumber!==undefined&&error instanceof ShopeeQueryError&&error.diagnostic.httpStatus===200&&error.diagnostic.upstreamError==='logistics.shipping_document_should_print_first'){
   await db.update(documents).set({status:'FAILED',errorCode:'document_task_missing',updatedAt:new Date().toISOString()}).where(and(eq(documents.connectionId,connection.id),eq(documents.orderSn,orderSn),eq(documents.packageNumber,packageNumber),isNull(documents.downloadedAt),isNull(documents.printedAt)));
  }
  if(stage==='document_status'&&packageNumber!==undefined&&error instanceof LogisticsResponseError&&error.reason!=='unexpected_response'){await db.update(documents).set({status:'FAILED',errorCode:error.reason,updatedAt:new Date().toISOString()}).where(and(eq(documents.connectionId,connection.id),eq(documents.orderSn,orderSn),eq(documents.packageNumber,packageNumber)))}
  if(error instanceof TokenRefreshError)return json({error:error.code,diagnostic:error.diagnostic},error.status);
  return json({error:'label_failed',diagnostic:{stage,...(error instanceof ShopeeQueryError?{api:error.diagnostic}:{reason:error instanceof LogisticsResponseError?error.reason:'request_failed'})}},502);
 }finally{await db.update(operations).set({lockUntil:0,leaseId:null}).where(and(operationKey,eq(operations.leaseId,leaseId)))}
}
