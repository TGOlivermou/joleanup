import {test} from 'node:test';
import assert from 'node:assert/strict';
import {packageList,chooseDocument,documentResult,taskStatus,trackingNumber,boundedBytes,isPdf,safeLogisticsCode} from '../lib/shopee/logistics.ts';
const wrap=(row)=>({response:{result_list:[{order_sn:'ORDER1',package_number:'PKG1',...row}]}});
test('package discovery isolates requested order and validates split packages',()=>{
 const wrapOrder=o=>({response:{order_list:[{order_sn:'ORDER1',order_status:'PROCESSED',...o}]}});
 assert.deepEqual(packageList(wrapOrder({package_list:[{package_number:'PKG1'},{package_number:'PKG2'}]}),'ORDER1'),['PKG1','PKG2']);
 assert.deepEqual(packageList(wrapOrder({}),'ORDER1'),['']);
 for(const override of [{order_sn:'OTHER'},{order_status:'UNPAID'},{order_status:'CANCELLED'},{package_list:[{package_number:'PKG1'},{package_number:'PKG1'}]},{package_list:[{package_number:'unsafe&query'}]}])assert.throws(()=>packageList(wrapOrder(override),'ORDER1'));
});
test('formats come only from supported selectable types for the exact package',()=>{
 assert.equal(chooseDocument(wrap({suggest_shipping_document_type:'NORMAL_AIR_WAYBILL',selectable_shipping_document_type:['NORMAL_AIR_WAYBILL','THERMAL_AIR_WAYBILL']}),'ORDER1','PKG1'),'NORMAL_AIR_WAYBILL');
 assert.equal(chooseDocument(wrap({suggest_shipping_document_type:'UNKNOWN',selectable_shipping_document_type:['UNKNOWN','THERMAL_AIR_WAYBILL']}),'ORDER1','PKG1'),'THERMAL_AIR_WAYBILL');
 assert.throws(()=>chooseDocument(wrap({selectable_shipping_document_type:['THERMAL_UNPACKAGED_LABEL']}),'ORDER1','PKG1'));
 assert.throws(()=>chooseDocument(wrap({selectable_shipping_document_type:['NORMAL_AIR_WAYBILL']}),'OTHER','PKG1'));
 assert.throws(()=>documentResult(wrap({}),'ORDER1','OTHER'));
});
test('a top-level successful response cannot hide a per-package failure',()=>{
 assert.throws(()=>documentResult(wrap({fail_error:'error_permission',fail_message:'private buyer name'}),'ORDER1','PKG1'),/error_permission/);
 assert.throws(()=>documentResult(wrap({fail_error:'private-token',fail_message:'private-address'}),'ORDER1','PKG1'),/upstream_rejected/);
 assert.equal(safeLogisticsCode('private-token'),'upstream_rejected');
 assert.throws(()=>documentResult({response:{result_list:[]}},'ORDER1','PKG1'));
});
test('only explicit ready, processing or failed task responses are accepted',()=>{
 for(const state of ['READY','PROCESSING','FAILED'])assert.equal(taskStatus(wrap({status:state}),'ORDER1','PKG1'),state);
 assert.throws(()=>taskStatus(wrap({status:'SUCCESS'}),'ORDER1','PKG1'));
});
test('tracking is required before creating a document and cannot inject query data',()=>{
 assert.equal(trackingNumber({response:{tracking_number:'BR123'}}),'BR123');
 for(const tracking_number of ['',null,'x&access_token=private'])assert.throws(()=>trackingNumber({response:{tracking_number}}));
});
test('PDF downloads require binary PDF content and enforce a byte ceiling',async()=>{
 const bytes=await boundedBytes(new Response('%PDF-1.7\ncontents'),1024);assert.equal(isPdf(bytes),true);
 assert.equal(isPdf(new TextEncoder().encode('{"error":"error_auth"}')),false);
 await assert.rejects(()=>boundedBytes(new Response('too large',{headers:{'content-length':'5000'}}),8),/document_too_large/);
 await assert.rejects(()=>boundedBytes(new Response(new ReadableStream({start(c){c.enqueue(new Uint8Array(9));c.close()}})),8),/document_too_large/);
});
test('channels with early label support may be queried without an invented tracking number',async()=>{
 const {optionalTrackingNumber}=await import('../lib/shopee/logistics.ts');
 for(const tracking_number of ['',undefined,null])assert.equal(optionalTrackingNumber({response:{tracking_number}}),null);
 assert.equal(optionalTrackingNumber({response:{tracking_number:'BR123'}}),'BR123');
 assert.throws(()=>optionalTrackingNumber({response:{tracking_number:'unsafe&token=secret'}}));
});
