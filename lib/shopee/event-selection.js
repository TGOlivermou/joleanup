export const EVENT_TYPES={3:'order_status_push',4:'order_trackingno_push',6:'banned_item_push',8:'reserved_stock_change_push',15:'shipping_document_status_push',16:'violation_item_push',17:'shopee_auto_correct_item_push',22:'item_price_update_push',23:'booking_status_push',24:'booking_trackingno_push',25:'booking_shipping_document_status_push',27:'item_scheduled_publish_failed_push',30:'package_fulfillment_status_push',37:'courier_delivery_binding_status_push'};
const products=new Set([6,8,16,17,22,27]),bookings=new Set([23,24,25]);
const identifier=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v)?v:null;
const integer=v=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0?v:null;
/** Select identifiers only; do not keep raw payloads, tracking numbers, buyer data, prices or stock values. */
export function selectNotification(payload,now=Math.floor(Date.now()/1000)){
 if(!payload||typeof payload!=='object'||Array.isArray(payload)||!Number.isSafeInteger(payload.code))throw Error('invalid_event');
 const code=payload.code;if(!EVENT_TYPES[code]||code===3)return null;
 const d=payload.data;if(!d||typeof d!=='object'||Array.isArray(d))throw Error('invalid_event');
 const shopId=integer(payload.shop_id??d.shop_id),eventTime=payload.timestamp;
 if(!shopId||!Number.isSafeInteger(eventTime)||eventTime<=0||eventTime<now-90*86400||eventTime>now+300)throw Error('invalid_event');
 const entityType=products.has(code)?'product':bookings.has(code)?'booking':'order',packageNumber=identifier(d.package_number),itemId=products.has(code)?integer(d.item_id):null,modelId=products.has(code)?integer(d.model_id):null;
 const reference=entityType==='product'?(itemId?String(itemId):null):entityType==='booking'?identifier(d.booking_sn??d.bookingsn):identifier(d.ordersn??d.order_sn);
 const status=[15,25].includes(code)&&['READY','FAILED','PROCESSING'].includes(d.status)?d.status:null;
 return {shopId,code,entityType,reference,packageNumber,itemId,modelId,status,eventTime};
}
export const notificationIdentity=e=>`${e.shopId}:${e.code}:${e.entityType}:${e.reference||''}:${e.packageNumber||''}:${e.itemId||''}:${e.modelId||''}:${e.status||''}:${e.eventTime}${e.fingerprint?':'+e.fingerprint:''}`;
