import {test} from 'node:test';import assert from 'node:assert/strict';
import {auditEntry,AUDIT_ACTIONS,rateWindow,OPERATION_LIMITS} from '../lib/security/policy.ts';
test('audit accepts only known actions and has no payload, credential or file fields',()=>{
 for(const action of AUDIT_ACTIONS){const entry=auditEntry('actor','company',action);assert.deepEqual(Object.keys(entry).sort(),['action','actorId','companyId','createdAt','id'].sort());assert.equal(entry.action,action)}
 assert.throws(()=>auditEntry('actor','company','raw_secret_value'),/invalid_audit_action/);
});
test('rate windows reset on the minute boundary and always return a bounded wait',()=>{
 assert.deepEqual(rateWindow(59000),{windowStart:0,expiresAt:120000,retryAfter:1});
 assert.deepEqual(rateWindow(60000),{windowStart:60000,expiresAt:180000,retryAfter:60});
 assert.equal(rateWindow(61500).retryAfter,59);
 for(const limit of Object.values(OPERATION_LIMITS))assert.ok(Number.isInteger(limit)&&limit>0&&limit<=30);
});
