export const SANDBOX_API='https://openplatform.sandbox.test-stable.shopee.sg';
export const SHOP_INFO_PATH='/api/v2/shop/get_shop_info';
export function shopInfoSigningBase(partnerId:number,shopId:number,accessToken:string,timestamp:number){return `${partnerId}${SHOP_INFO_PATH}${timestamp}${accessToken}${shopId}`}
export function shopInfoUrl(partnerId:number,shopId:number,accessToken:string,timestamp:number,signature:string){
 const url=new URL(SANDBOX_API+SHOP_INFO_PATH);
 url.search=new URLSearchParams({partner_id:String(partnerId),timestamp:String(timestamp),access_token:accessToken,shop_id:String(shopId),sign:signature}).toString();
 return url;
}
export function basicShopInfo(value:unknown){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('invalid_shop_response');
 const root=value as Record<string,unknown>;
 if(root.error)throw Error('upstream_error');
 const data=root.response&&typeof root.response==='object'?root.response as Record<string,unknown>:root;
 const clean=(v:unknown,max:number)=>typeof v==='string'&&v.trim()&&v.length<=max?v.trim():null;
 const shopName=clean(data.shop_name,256);
 if(!shopName)throw Error('invalid_shop_response');
 return {shopName,region:clean(data.region,16),shopStatus:clean(data.status,64)};
}
