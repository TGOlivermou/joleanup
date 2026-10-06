// Never expose the original fetch exception: it may include a signed URL.
export function requestFailureReason(error:unknown){
 if(!(error instanceof Error))return 'request_failed';
 if(['TimeoutError','AbortError'].includes(error.name))return 'request_timeout';
 const message=error.message.toLowerCase();
 if(message==='redirect_blocked'||message==='redirect_limit')return message;
 if(/dns|resolve|name resolution/.test(message))return 'dns_failed';
 if(/tls|ssl|certificate/.test(message))return 'tls_failed';
 if(/redirect/.test(message))return 'redirect_failed';
 if(/network|connection|connect|socket/.test(message))return 'network_failed';
 return 'request_failed';
}
export async function fetchShopInfo(endpoint:URL,fetcher:typeof fetch=fetch){
 const original=new URL(endpoint),signal=AbortSignal.timeout(15000);
 let target=original;
 for(let hop=0;hop<3;hop++){
  const response=await fetcher(target,{method:'GET',signal,redirect:'manual'});
  if(![301,302,303,307,308].includes(response.status))return response;
  const location=response.headers.get('location');
  await response.body?.cancel();
  if(!location)throw Error('redirect_blocked');
  let next:URL;try{next=new URL(location,target)}catch{throw Error('redirect_blocked')}
  if(next.origin!==original.origin||next.pathname!==original.pathname||next.username||next.password)throw Error('redirect_blocked');
  // Keep the exact signed request parameters, regardless of the Location query.
  next.search=original.search;next.hash='';target=next;
 }
 throw Error('redirect_limit');
}
