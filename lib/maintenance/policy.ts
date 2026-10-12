// Conservative working-data window leaves room for provider backup history.
export const ACTIVE_ORDER_DAYS=59;
export const EVENT_DAYS=59;
export const POLICY_VERSION='working-data-59d-v1';
export function retentionCutoffs(now=Date.now()){
 if(!Number.isSafeInteger(now)||now<0)throw Error('invalid_clock');
 return {orderSeconds:Math.floor(now/1000)-ACTIVE_ORDER_DAYS*86400,eventSeconds:Math.floor(now/1000)-EVENT_DAYS*86400,oauthMilliseconds:now,reportIso:new Date(now-90*86400000).toISOString()};
}
