import {runRetention,retentionPreview} from '@/lib/maintenance/run';
import {json,sameOrigin} from '@/lib/shopee/server';
// Owner-private Site only. Service calls require native dispatch service access.
// Fixed housekeeping policy; accepts no actor, company, table or arbitrary SQL.
export async function POST(request:Request){
 if(request.headers.has('origin')&&!sameOrigin(request))return json({error:'invalid_origin'},403);
 if(request.headers.get('x-jolean-maintenance')!=='retention-v1')return json({error:'invalid_maintenance_request'},400);
 if(request.body)return json({error:'body_not_allowed'},400);
 if(request.headers.get('content-length')&&request.headers.get('content-length')!=='0')return json({error:'body_not_allowed'},400);
 try{return json(await runRetention())}catch{return json({error:'maintenance_failed'},503)}
}

export async function GET(request:Request){
 if(request.headers.get('x-jolean-maintenance')!=='retention-v1')return json({error:'invalid_maintenance_request'},400);
 try{return json(await retentionPreview())}catch{return json({error:'maintenance_preview_failed'},503)}
}
