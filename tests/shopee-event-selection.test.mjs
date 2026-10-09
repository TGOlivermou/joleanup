import {test} from 'node:test';import assert from 'node:assert/strict';
import {EVENT_TYPES,selectNotification,notificationIdentity} from '../lib/shopee/event-selection.js';
const now=Math.floor(Date.now()/1000);
test('all requested non-status codes select references but exclude personal data and raw financial values',()=>{
 for(const code of Object.keys(EVENT_TYPES).map(Number).filter(n=>n!==3)){
  const event=selectNotification({code,shop_id:227959388,timestamp:now,data:{ordersn:'ORDER1',booking_sn:'BOOK1',package_number:'PKG1',item_id:123,model_id:456,status:'READY',buyer_name:'private-buyer',tracking_no:'private-tracking',access_token:'private-token',price:987,stock:987}},now);
  assert.equal(event.code,code);assert.ok(!JSON.stringify(event).includes('private'));assert.ok(!JSON.stringify(event).includes('987'));
  assert.equal(notificationIdentity(event),notificationIdentity(structuredClone(event)));
 }
});
test('unknown types, malformed timestamps and unsafe references cannot enter notifications',()=>{
 assert.equal(selectNotification({code:999}),null);assert.equal(selectNotification({code:3}),null);
 assert.throws(()=>selectNotification({code:15,shop_id:1,timestamp:now+1000,data:{}}));
 assert.throws(()=>selectNotification({code:15,shop_id:1,timestamp:now-91*86400,data:{}}));
 const event=selectNotification({code:15,shop_id:1,timestamp:now,data:{ordersn:'unsafe&buyer=private',status:'private-status'}});assert.equal(event.reference,null);assert.equal(event.status,null);
});
