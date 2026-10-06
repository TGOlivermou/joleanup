import {test} from 'node:test';import assert from 'node:assert/strict';
import {fetchShopInfo,requestFailureReason} from '../lib/shopee/transport.ts';
const endpoint=new URL('https://example.test/api/v2/shop/get_shop_info?access_token=dummy&sign=dummy');
test('transport returns direct API responses in manual redirect mode',async()=>{
 const response=await fetchShopInfo(endpoint,async(url,options)=>{assert.equal(String(url),String(endpoint));assert.equal(options.redirect,'manual');assert.equal(options.method,'GET');return Response.json({shop_name:'Test'})});
 assert.equal(response.status,200);
});
test('redirect cannot send credentials to a different host, protocol or path',async()=>{
 for(const location of ['https://other.test/api/v2/shop/get_shop_info','http://example.test/api/v2/shop/get_shop_info','/other','https://user:password@example.test/api/v2/shop/get_shop_info']){
  let calls=0;await assert.rejects(fetchShopInfo(endpoint,async()=>{calls++;return new Response(null,{status:302,headers:{location}})}),/redirect_blocked/);assert.equal(calls,1);
 }
});
test('same endpoint redirects preserve signed parameters and loops are bounded',async()=>{
 let calls=0;
 await fetchShopInfo(endpoint,async(url)=>{calls++;if(calls===1)return new Response(null,{status:307,headers:{location:'/api/v2/shop/get_shop_info?access_token=changed'}});assert.equal(url.search,endpoint.search);return Response.json({shop_name:'Test'})});assert.equal(calls,2);
 calls=0;await assert.rejects(fetchShopInfo(endpoint,async()=>{calls++;return new Response(null,{status:302,headers:{location:endpoint.pathname}})}),/redirect_limit/);assert.equal(calls,3);
});
test('failure classification never returns reflected URLs or secrets',()=>{
 assert.equal(requestFailureReason(new Error('DNS lookup failed https://example.test?access_token=secret')),'dns_failed');
 assert.equal(requestFailureReason(new Error('TLS certificate rejected secret')),'tls_failed');
 assert.equal(requestFailureReason(new Error('something secret')),'request_failed');
 assert.equal(requestFailureReason(new DOMException('secret','TimeoutError')),'request_timeout');
});
