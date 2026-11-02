import {env} from 'cloudflare:workers';
import {retentionCutoffs,POLICY_VERSION} from './policy';
export async function runRetention(){
 const now=Date.now(),cut=retentionCutoffs(now),id=crypto.randomUUID(),started=new Date(now).toISOString(),db=env.DB;if(!db)throw Error('storage_missing');
 const selected=`SELECT connection_id,order_sn FROM shopee_orders WHERE create_time < ? ORDER BY create_time LIMIT 100`;
 const old=`(connection_id,order_sn) IN (${selected})`;
 const result=await db.batch([
 db.prepare(`DELETE FROM shopee_label_operations WHERE ${old}`).bind(cut.orderSeconds),
 db.prepare(`DELETE FROM shopee_order_workflows WHERE ${old}`).bind(cut.orderSeconds),
 db.prepare(`DELETE FROM shopee_shipping_documents WHERE ${old}`).bind(cut.orderSeconds),
 db.prepare(`DELETE FROM shopee_order_items WHERE ${old}`).bind(cut.orderSeconds),
 db.prepare(`DELETE FROM shopee_orders WHERE ${old}`).bind(cut.orderSeconds),
 db.prepare('DELETE FROM shopee_push_events WHERE id IN (SELECT id FROM shopee_push_events WHERE event_time < ? LIMIT 1000)').bind(cut.eventSeconds),
 db.prepare('DELETE FROM shopee_notifications WHERE id IN (SELECT id FROM shopee_notifications WHERE event_time < ? LIMIT 1000)').bind(cut.eventSeconds),
 db.prepare('DELETE FROM shopee_oauth_attempts WHERE state_hash IN (SELECT state_hash FROM shopee_oauth_attempts WHERE expires_at < ? LIMIT 1000)').bind(cut.oauthMilliseconds),
 db.prepare('DELETE FROM operation_rate_limits WHERE id IN (SELECT id FROM operation_rate_limits WHERE expires_at < ? LIMIT 1000)').bind(now),
 db.prepare('DELETE FROM maintenance_runs WHERE completed_at < ?').bind(cut.reportIso),
 db.prepare('INSERT INTO maintenance_runs(id,started_at,completed_at,orders_deleted,events_deleted,policy_version) VALUES(?,?,?,0,0,?)').bind(id,started,new Date().toISOString(),POLICY_VERSION)
 ]);
 const ordersDeleted=result[3].meta.changes||0,eventsDeleted=(result[4].meta.changes||0)+(result[5].meta.changes||0);
 await db.prepare('UPDATE maintenance_runs SET orders_deleted=?,events_deleted=? WHERE id=?').bind(ordersDeleted,eventsDeleted,id).run();
 const pending=await db.prepare('SELECT (SELECT count(*) FROM shopee_orders WHERE create_time < ?) AS orders, (SELECT count(*) FROM shopee_push_events WHERE event_time < ?) + (SELECT count(*) FROM shopee_notifications WHERE event_time < ?) AS events').bind(cut.orderSeconds,cut.eventSeconds,cut.eventSeconds).first<{orders:number;events:number}>();
 return {ok:true,policyVersion:POLICY_VERSION,ordersDeleted,eventsDeleted,pending:pending??{orders:0,events:0},completedAt:new Date().toISOString(),backupVerified:false};
}

export async function retentionPreview(){
 const cut=retentionCutoffs(),db=env.DB;if(!db)throw Error('storage_missing');
 const pending=await db.prepare('SELECT (SELECT count(*) FROM shopee_orders WHERE create_time < ?) AS orders, (SELECT count(*) FROM shopee_push_events WHERE event_time < ?) + (SELECT count(*) FROM shopee_notifications WHERE event_time < ?) AS events').bind(cut.orderSeconds,cut.eventSeconds,cut.eventSeconds).first<{orders:number;events:number}>();
 return {dryRun:true,policyVersion:POLICY_VERSION,activeDays:59,pending:pending??{orders:0,events:0},backupVerified:false};
}
