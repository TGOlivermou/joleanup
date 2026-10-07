import {test} from 'node:test';import assert from 'node:assert/strict';
import {needsRefresh,tokenPair,REFRESH_PATH} from '../lib/shopee/refresh-policy.ts';
test('renewal covers expiry and the two-minute margin, while valid tokens are reused',()=>{
 assert.equal(needsRefresh(220001,100000),false);assert.equal(needsRefresh(220000,100000),true);assert.equal(needsRefresh(99999,100000),true);
 assert.equal(REFRESH_PATH,'/api/v2/auth/access_token/get');
});
test('renewal validates both rotated tokens and bounds expiry before storage',()=>{
 assert.deepEqual(tokenPair({access_token:'test-access',refresh_token:'test-refresh',expire_in:14400,unused:'ignored'}),{access_token:'test-access',refresh_token:'test-refresh',expire_in:14400});
 for(const v of [null,{}, {access_token:'a',refresh_token:'',expire_in:1},{access_token:'a',refresh_token:'b',expire_in:0},{access_token:'a',refresh_token:'b',expire_in:1.5},{access_token:'a',refresh_token:'b',expire_in:Infinity},{access_token:'a',refresh_token:'b',expire_in:31536001}])assert.throws(()=>tokenPair(v));
});
