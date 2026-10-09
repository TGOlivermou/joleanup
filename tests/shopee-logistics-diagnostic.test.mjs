import {test} from 'node:test';import assert from 'node:assert/strict';import {logisticsDiagnostic} from '../lib/shopee/logistics-diagnostic.ts';
test('classifies common logistics rejections without disclosing the upstream message',()=>{
 for(const [message,reason] of [['The package can not print now.','package_not_printable'],['tracking number is required','tracking_not_ready'],['Permission denied','logistics_permission'],['Invalid parameter','logistics_parameters'],['Sandbox not supported','sandbox_not_supported']]){
  const selected=logisticsDiagnostic({error:'private-token',message:message+' private buyer data',request_id:'a'.repeat(32)});assert.equal(selected.reason,reason);assert.ok(!JSON.stringify(selected).includes('private'));assert.equal(selected.requestId,'a'.repeat(32));
 }
 assert.deepEqual(logisticsDiagnostic({error:'private-code',message:'private-message',request_id:'private-id'}),{reason:null,requestId:null});
});

test('retains technical logistics identifiers but rejects opaque strings and free text',()=>{
 for(const error of ['logistics.error','error.order_not_found','error_invalid_order_status','common.error'])assert.equal(logisticsDiagnostic({error}).upstreamCode,error);
 assert.equal(logisticsDiagnostic({error:10001}).upstreamCode,'shopee_error_10001');
 for(const error of ['access_token','error.'+'a'.repeat(50),'error.secret12345678','buyer@example.test','private-code',{code:'private'}])assert.equal(logisticsDiagnostic({error}).upstreamCode,undefined);
});

test('batch rejection selects the sole package cause without exposing buyer data',()=>{
 const selected=logisticsDiagnostic({error:'common.batch_api_all_failed',response:{result_list:[{order_sn:'PRIVATE-ORDER',fail_error:'logistics.error',fail_message:'The package can not print now. PRIVATE BUYER'}]}});
 assert.equal(selected.reason,'package_not_printable');assert.equal(selected.upstreamCode,'logistics.error');assert.equal(selected.failureScope,'package');assert.ok(!JSON.stringify(selected).includes('PRIVATE'));
 const multiple=logisticsDiagnostic({error:'common.batch_api_all_failed',response:{result_list:[{fail_error:'error_tracking_empty'},{fail_error:'error_permission'}]}});assert.equal(multiple.reason,null);assert.equal(multiple.upstreamCode,'common.batch_api_all_failed');
});
