// Classify upstream messages locally. Return fixed descriptions, never the message or request body.
export function logisticsDiagnostic(value:unknown,inspectBatch=true):{reason:string|null;requestId:string|null;upstreamCode?:string|null;failureScope?:'package'}{
 const body=value&&typeof value==='object'?value as Record<string,unknown>:{};
 const message=typeof body.message==='string'?body.message.slice(0,2048).toLowerCase():'';
 const raw=typeof body.error==='string'?body.error:'';
 // Technical namespaces only: never echo free text, long opaque strings or credentials.
 const upstreamCode=typeof body.error==='number'&&Number.isSafeInteger(body.error)&&body.error>0&&body.error<=999999?`shopee_error_${body.error}`:/^(error|logistics|shipping|document|order|package|tracking|invalid|system|permission|common|not)([._][a-z]{1,24}){1,6}$/.test(raw)&&raw.length<=96?raw:null;
 const source=(raw+' '+message).toLowerCase();
 const reason=raw==='logistics.shipping_document_should_print_first'?'document_task_missing':/tracking.{0,35}(empty|blank|required|not.*(exist|ready|available))/.test(source)?'tracking_not_ready':/package.{0,25}(cannot|can not|not able).{0,10}print|not.{0,12}(printable|ready to print)/.test(source)?'package_not_printable':/invalid.{0,15}order.{0,10}status/.test(source)?'order_not_ready':/permission|not authorized|access denied/.test(source)?'logistics_permission':/sandbox|test.{0,10}(not support|unsupported)/.test(source)?'sandbox_not_supported':/channel.{0,30}(not support|unsupported)/.test(source)?'channel_not_supported':/parameter|invalid param|missing param/.test(source)?'logistics_parameters':null;
 const requestId=typeof body.request_id==='string'&&/^[a-f0-9]{16,64}$/i.test(body.request_id)?body.request_id:null;
 const response=body.response&&typeof body.response==='object'?body.response as Record<string,unknown>:{};
 const results=response.result_list;
 // The ERP sends exactly one package per request. Do not mix unrelated results.
 if(inspectBatch&&Array.isArray(results)&&results.length===1&&results[0]&&typeof results[0]==='object'){
  const failed=results[0] as Record<string,unknown>;
  if(failed.fail_error){
   const selected=logisticsDiagnostic({error:failed.fail_error,message:failed.fail_message},false);
   return {reason:selected.reason??reason,requestId,...((selected.upstreamCode??upstreamCode)?{upstreamCode:selected.upstreamCode??upstreamCode}:{}),failureScope:'package' as const};
  }
 }
 return {reason,requestId,...(upstreamCode?{upstreamCode}:{})};
}
