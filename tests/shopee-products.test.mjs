import {test} from 'node:test';import assert from 'node:assert/strict';
import {productPage,productDetails,productListShape} from '../lib/shopee/products.ts';
test('explicitly empty catalogs allow omitted or null list fields without guessing other responses',()=>{
 for(const data of [{total_count:0},{total_count:0,item:null,has_next_page:false},{total_count:0,item:[],has_next_page:null}])assert.deepEqual(productPage({response:data},0),{ids:[],hasNext:false,nextOffset:0,totalReported:0});
 for(const data of [{},{has_next_page:false},{total_count:1},{total_count:0,has_next_page:true},{total_count:0,item:[{item_id:1}],has_next_page:false},{total_count:0,item:'wrong'}])assert.throws(()=>productPage({response:data},0));
 const shape=productListShape({response:{total_count:0,item:null,access_token:'secret',message:'secret'}});
 assert.equal(shape.totalZero,true);assert.equal(shape.itemKind,'null');assert.ok(!JSON.stringify(shape).includes('secret'));
});
test('product pagination supports empty shops and advancing cursors',()=>{
 assert.deepEqual(productPage({response:{item:[],has_next_page:false,total_count:0}},0),{ids:[],hasNext:false,nextOffset:0,totalReported:0});
 assert.deepEqual(productPage({response:{item:[{item_id:1},{item_id:2}],has_next_page:true,next_offset:20,total_count:22}},0),{ids:[1,2],hasNext:true,nextOffset:20,totalReported:22});
 assert.equal(productPage({response:{item:[{item_id:3}],has_next_page:true}},20).nextOffset,21);
});
test('broken pagination and duplicate IDs fail instead of silently ending an import',()=>{
 for(const value of [{item:[],has_next_page:true},{item:[{item_id:1}],has_next_page:true,next_offset:0},{item:[{item_id:1},{item_id:1}],has_next_page:false},{item:[{item_id:'1'}],has_next_page:false},{item:[]}])assert.throws(()=>productPage({response:value},0));
 assert.throws(()=>productPage({error:'error_permission'},0));
});
test('catalog normalization preserves zero values, aggregates prices, and excludes raw fields',()=>{
 const result=productDetails({response:{item_list:[{item_id:1,item_name:' Test ',item_sku:'SKU1',item_status:'NORMAL',has_model:true,price_info:[{currency:'BRL',current_price:0},{currency:'BRL',current_price:20}],stock_info_v2:{summary_info:{total_available_stock:0}},description:'unused',access_token:'secret',customer:{name:'private'}}]}},[1]);
 assert.deepEqual(result,[{itemId:1,name:'Test',sku:'SKU1',status:'NORMAL',hasModels:true,currency:'BRL',priceMin:0,priceMax:20,totalStock:0}]);
 assert.ok(!JSON.stringify(result).includes('secret'));
});
test('missing values stay unknown and incomplete or unrelated detail batches fail',()=>{
 const result=productDetails({response:{item_list:[{item_id:1,item_name:'Test'}]}},[1])[0];
 assert.equal(result.totalStock,null);assert.equal(result.priceMin,null);assert.equal(result.currency,null);
 for(const items of [[],[{item_id:2,item_name:'Other'}],[{item_id:1,item_name:''}]])assert.throws(()=>productDetails({response:{item_list:items}},[1]));
 assert.throws(()=>productDetails({response:{item_list:[{item_id:1,item_name:'Test'},{item_id:1,item_name:'Test'}]}},[1,2]));
});
