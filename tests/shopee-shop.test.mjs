import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {sign} from '../lib/shopee/crypto.ts';
import {basicShopInfo,shopInfoSigningBase,shopInfoUrl} from '../lib/shopee/shop.ts';
test('shop request signature includes access token and shop ID in the required order',async()=>{
 const base=shopInfoSigningBase(1246904,227959388,'dummy-token',1700000000);
 assert.equal(base,'1246904/api/v2/shop/get_shop_info1700000000dummy-token227959388');
 const signature=await sign('dummy-partner-key',base);
 assert.equal(signature,createHmac('sha256','dummy-partner-key').update(base).digest('hex'));
 const url=shopInfoUrl(1246904,227959388,'dummy-token',1700000000,signature);
 assert.equal(url.origin,'https://openplatform.sandbox.test-stable.shopee.sg');
 assert.equal(url.pathname,'/api/v2/shop/get_shop_info');
 assert.equal(url.searchParams.get('sign'),signature);
 assert.equal(url.searchParams.get('shop_id'),'227959388');
 assert.equal(url.searchParams.get('access_token'),'dummy-token');
 assert.notEqual(await sign('dummy-partner-key',shopInfoSigningBase(1246904,999,'dummy-token',1700000000)),signature);
});
test('shop response keeps only the selected basic fields and accepts both response formats',()=>{
 const upstream={shop_name:' Sandbox Shop ',region:'BR',status:'NORMAL',access_token:'secret',email:'private',phone:'private',buyer_data:{name:'private'}};
 const expected={shopName:'Sandbox Shop',region:'BR',shopStatus:'NORMAL'};
 assert.deepEqual(basicShopInfo(upstream),expected);
 assert.deepEqual(basicShopInfo({error:'',response:upstream}),expected);
 assert.deepEqual(basicShopInfo({shop_name:'Shop'}),{shopName:'Shop',region:null,shopStatus:null});
});
test('upstream errors and malformed shop responses cannot become a successful profile',()=>{
 for(const value of [null,[],{}, {shop_name:123}, {shop_name:' '}, {shop_name:'x'.repeat(257)}, {error:'error_auth',shop_name:'Shop'}])assert.throws(()=>basicShopInfo(value));
});
