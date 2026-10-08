import {test} from 'node:test';import assert from 'node:assert/strict';
import {orderPage,orderDetails} from '../lib/shopee/orders.ts';
test('empty order pages and advancing cursors are handled explicitly',()=>{
 assert.deepEqual(orderPage({response:{order_list:[],more:false,next_cursor:''}},''),{ids:[],hasNext:false,nextCursor:''});
 assert.deepEqual(orderPage({response:{order_list:[{order_sn:'TEST001'}],more:true,next_cursor:'next'}},''),{ids:['TEST001'],hasNext:true,nextCursor:'next'});
});
test('incomplete, duplicate and looping pages cannot advance the checkpoint',()=>{
 for(const response of [{},{order_list:[],more:true,next_cursor:'next'},{order_list:[{order_sn:'A'},{order_sn:'A'}],more:false},{order_list:[{order_sn:'A'}],more:true,next_cursor:'same'},{order_list:[{order_sn:'bad,query'}],more:false}])assert.throws(()=>orderPage({response},'same'));
});
const order={order_sn:'TEST001',order_status:'READY_TO_SHIP',create_time:100,update_time:200,currency:'BRL',total_amount:0,item_list:[{item_id:1,model_id:2,item_name:'Regata',model_name:'P / Preto',model_sku:'REG-P',model_quantity_purchased:2,model_discounted_price:0}],buyer_username:'private-user',recipient_address:{name:'private-name',phone:'private-phone'},access_token:'private-token'};
test('selected order data preserves zero values and excludes buyer and credential fields',()=>{
 const [o]=orderDetails({response:{order_list:[order]}},['TEST001']);assert.equal(o.totalAmount,0);assert.equal(o.items[0].unitPrice,0);assert.equal(o.items[0].quantity,2);assert.equal(o.items[0].sku,'REG-P');assert.ok(!JSON.stringify(o).includes('private-'));assert.equal(o.items[0].line,0);
});
test('incomplete or unrelated order batches fail before storing any page',()=>{
 for(const list of [[],[{...order,order_sn:'OTHER'}],[{...order,item_list:null}],[{...order,item_list:[{...order.item_list[0],model_quantity_purchased:0}]}],[{...order,create_time:'100'}]])assert.throws(()=>orderDetails({response:{order_list:list}},['TEST001']));
 assert.throws(()=>orderDetails({response:{order_list:[order,order]}},['TEST001','OTHER']));
});
test('order photos accept HTTPS and degrade safely for missing or unsafe URLs',()=>{
 for(const [url,expected] of [['https://example.com/product.jpg','https://example.com/product.jpg'],['http://example.com/a',null],['javascript:alert(1)',null],['https://user:secret@example.com/a',null],[undefined,null]]){
 const withImage={...order,item_list:[{...order.item_list[0],image_info:{image_url:url}}]};
 assert.equal(orderDetails({response:{order_list:[withImage]}},['TEST001'])[0].items[0].imageUrl,expected);
 }
 assert.equal(orderDetails({response:{order_list:[order]}},['TEST001'])[0].items[0].imageUrl,null);
});
