export const REFRESH_PATH='/api/v2/auth/access_token/get';
export function needsRefresh(expiresAt:number,now=Date.now()){return expiresAt<=now+120000}
export function tokenPair(value:unknown){
 const b=value&&typeof value==='object'?value as Record<string,unknown>:{};
 if(typeof b.access_token!=='string'||!b.access_token||typeof b.refresh_token!=='string'||!b.refresh_token||typeof b.expire_in!=='number'||!Number.isSafeInteger(b.expire_in)||b.expire_in<=0||b.expire_in>31536000)throw Error('invalid_token_response');
 return {access_token:b.access_token,refresh_token:b.refresh_token,expire_in:b.expire_in};
}
