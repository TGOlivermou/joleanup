import {test} from 'node:test';
import assert from 'node:assert/strict';
import {retryRead} from '../lib/shopee/read-retry.ts';
test('transient read failure recovers once without further calls',async()=>{
 let calls=0;
 const result=await retryRead(async()=>{calls++;if(calls===1)throw Error('timeout');return 'formats'},e=>e.message==='timeout');
 assert.equal(result,'formats');assert.equal(calls,2);
});
test('persistent failure stops at two attempts and preserves the last error',async()=>{
 let calls=0;const failure=Error('timeout');
 await assert.rejects(retryRead(async()=>{calls++;throw failure},()=>true),e=>e===failure);
 assert.equal(calls,2);
});
test('business rejection is not retried and a successful read runs once',async()=>{
 let calls=0;
 await assert.rejects(retryRead(async()=>{calls++;throw Error('permission')},()=>false),/permission/);assert.equal(calls,1);
 calls=0;assert.equal(await retryRead(async()=>{calls++;return 'ok'},()=>true),'ok');assert.equal(calls,1);
});
