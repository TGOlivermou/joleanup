import {test} from 'node:test';import assert from 'node:assert/strict';import {logisticsDiagnostic} from '../lib/shopee/logistics-diagnostic.ts';
test('classifies common logistics rejections without disclosing the upstream message',()=>{
 for(const [message,reason] of [['The package can not print now.','package_not_printable'],['tracking number is required','tracking_not_ready'],['Permission denied','logistics_permission'],['Invalid parameter','logistics_parameters'],['Sandbox not supported','sandbox_not_supported']]){
  const selected=logisticsDiagnostic({error:'private-token',message:message+' private buyer data',request_id:'a'.repeat(32)});assert.equal(selected.reason,reason);assert.ok(!JSON.stringify(selected).includes('private'));assert.equal(selected.requestId,'a'.repeat(32));
 }
 assert.deepEqual(logisticsDiagnostic({error:'private-code',message:'private-message',request_id:'private-id'}),{reason:null,requestId:null});
});
