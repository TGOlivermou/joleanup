// Use only for read operations, even when the upstream API uses POST.
export async function retryRead<T>(operation:()=>Promise<T>,retryable:(error:unknown)=>boolean):Promise<T>{
 for(let attempt=1;attempt<=2;attempt++){
  try{return await operation()}catch(error){if(attempt===2||!retryable(error))throw error}
 }
 throw Error('unreachable');
}
