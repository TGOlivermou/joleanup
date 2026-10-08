import {test} from 'node:test';import assert from 'node:assert/strict';import {createHmac} from 'node:crypto';
import {verifyPush,selectedPush,pushBody} from '../lib/shopee/push.ts';
const url='https://receiver.example/webhooks/shopee',key='test-partner-key',raw=new TextEncoder().encode('{ "code":3, "shop_id":123, "timestamp":1000, "data":{"ordersn":"TEST01","status":"SHIPPED"},"buyer":"discard" }');
const signature=createHmac('sha256',key).update(url+'|').update(raw).digest('hex');
test('push signature uses the exact URL and raw bytes and rejects tampering',async()=>{
 assert.equal(await verifyPush(key,url,raw,signature),true);
 assert.equal(await verifyPush(key,url+'/',raw,signature),false);
 assert.equal(await verifyPush(key,url,new TextEncoder().encode(JSON.stringify(JSON.parse(new TextDecoder().decode(raw)))),signature),false);
 for(const auth of ['',signature.slice(1),'Bearer '+signature,'f'.repeat(64)])assert.equal(await verifyPush(key,url,raw,auth),false);
 assert.equal(await verifyPush('',url,raw,signature),false);
});
test('normalized push retains no buyer or raw fields and rejects impossible timestamps',()=>{
 assert.deepEqual(selectedPush(raw,1001),{shopId:123,code:3,order:{orderSn:'TEST01',status:'SHIPPED',eventTime:1000}});
 assert.throws(()=>selectedPush(raw,100000000));
 for(const change of [{timestamp:1500},{shop_id:'123'},{data:{ordersn:'bad,query',status:'SHIPPED'}},{data:{ordersn:'TEST01',status:'FORGED'}}])assert.throws(()=>selectedPush(new TextEncoder().encode(JSON.stringify({...JSON.parse(new TextDecoder().decode(raw)),...change})),1001));
 assert.equal(selectedPush(new TextEncoder().encode('{"code":4,"shop_id":123}'),1001).order,null);
});
test('body reader preserves bytes and enforces size and media type',async()=>{
 assert.deepEqual(await pushBody(new Request(url,{method:'POST',headers:{'Content-Type':'application/json'},body:raw})),raw);
 await assert.rejects(()=>pushBody(new Request(url,{method:'POST',headers:{'Content-Type':'application/json'},body:'x'.repeat(16385)})));
 await assert.rejects(()=>pushBody(new Request(url,{method:'POST',body:raw})));
});
