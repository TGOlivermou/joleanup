import {test} from 'node:test';import assert from 'node:assert/strict';
import {belongsToQueue} from '../lib/shopee/order-queues.ts';
test('cached queues preserve partial package confirmation and real Shopee stages',()=>{
 const partial={status:'PROCESSED',documents:[{status:'READY',printedAt:'now'},{status:'NEW',printedAt:null}]};
 assert.equal(belongsToQueue(partial,'printed'),false);assert.equal(belongsToQueue(partial,'print'),true);
 const printed={...partial,documents:partial.documents.map(d=>({...d,printedAt:'now'}))};
 assert.equal(belongsToQueue(printed,'printed'),true);assert.equal(belongsToQueue(printed,'print'),false);assert.equal(belongsToQueue(printed,'send'),true);
 assert.equal(belongsToQueue({status:'SHIPPED'},'sent'),true);assert.equal(belongsToQueue({status:'COMPLETED'},'delivered'),true);
 assert.equal(belongsToQueue({status:'UNPAID'},'print'),false);assert.equal(belongsToQueue({status:'CANCELLED'},'cancelled'),true);assert.equal(belongsToQueue(printed,'emit'),false);
});
