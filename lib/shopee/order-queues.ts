export type QueueOrder={status:string;documents?:{status:string;printedAt:string|null}[]};
export const queueStatuses:Record<string,string[]>={send:['READY_TO_SHIP','PROCESSED'],sent:['SHIPPED','TO_CONFIRM_RECEIVE'],delivered:['COMPLETED'],cancelled:['CANCELLED','IN_CANCEL']};
export function belongsToQueue(order:QueueOrder,stage:string){
 const docs=order.documents||[],printed=docs.length>0&&docs.every(d=>!!d.printedAt);
 if(!stage)return true;if(stage==='emit')return false;if(stage==='printed')return printed;
 if(stage==='print')return !printed&&(queueStatuses.send.includes(order.status)||docs.some(d=>d.status==='READY'&&!d.printedAt));
 return queueStatuses[stage]?.includes(order.status)||false;
}
