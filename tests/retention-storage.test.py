import sqlite3, unittest, re
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
class RetentionTests(unittest.TestCase):
 def setUp(self):
  self.db=sqlite3.connect(':memory:',isolation_level=None);self.db.execute('PRAGMA foreign_keys=ON')
  for p in sorted((ROOT/'drizzle').glob('*.sql')):self.db.executescript(p.read_text())
  self.db.execute("INSERT INTO companies VALUES('co','actor','Loja',NULL,'ecommerce','now','now')")
  self.db.execute("INSERT INTO shopee_connections(id,company_id,actor_id,environment,partner_id,shop_id,tokens_ciphertext,access_expires_at,updated_at) VALUES('conn','co','actor','sandbox',1,1,'synthetic',999,'now')")
  for sn,time in [('old',1),('recent',9999999999)]:
   self.db.execute("INSERT INTO shopee_orders(connection_id,order_sn,status,currency,total_amount,create_time,update_time,synced_at) VALUES('conn',?,'READY_TO_SHIP','BRL',10,?,?,'now')",(sn,time,time))
   self.db.execute("INSERT INTO shopee_order_items(connection_id,order_sn,line,item_id,model_id,name,quantity) VALUES('conn',?,0,1,0,'Produto',1)",(sn,))
   self.db.execute("INSERT INTO shopee_shipping_documents(connection_id,order_sn,updated_at) VALUES('conn',?,'now')",(sn,))
   self.db.execute("INSERT INTO shopee_label_operations(connection_id,order_sn) VALUES('conn',?)",(sn,))
 def clean(self):
  source=(ROOT/'lib/maintenance/run.ts').read_text();selected=re.search(r'const selected=`([^`]+)`',source)[1];old=f'(connection_id,order_sn) IN ({selected})'
  batch=source.split('const result=await db.batch([')[1].split(']);')[0]
  queries=re.findall(r"db.prepare\((`[^`]*`|'[^']*')\)",batch);self.assertEqual(len(queries),10)
  params=[(100,)]*6+[(100,),(100,),('2000-01-01',),('run','now','now','test')]
  self.db.execute('BEGIN')
  try:
   for q,p in zip(queries,params):self.db.execute(q[1:-1].replace('${old}',old),p)
   self.db.execute('COMMIT')
  except: self.db.execute('ROLLBACK');raise
 def test_expired_orders_and_children_deleted_recent_records_preserved(self):
  self.clean();self.assertEqual(self.db.execute('SELECT order_sn FROM shopee_orders').fetchall(),[('recent',)])
  for table in ['shopee_order_items','shopee_shipping_documents','shopee_label_operations']:self.assertEqual(self.db.execute(f'SELECT order_sn FROM {table}').fetchall(),[('recent',)])
  self.assertEqual(self.db.execute('PRAGMA foreign_key_check').fetchall(),[]);self.assertEqual(self.db.execute('SELECT count(*) FROM companies').fetchone()[0],1)
 def test_synthetic_backup_restoration_followed_by_repurge(self):
  backup=sqlite3.connect(':memory:');self.db.backup(backup);self.clean();backup.backup(self.db)
  self.assertEqual(self.db.execute('SELECT count(*) FROM shopee_orders').fetchone()[0],2);self.clean();self.assertEqual(self.db.execute('SELECT order_sn FROM shopee_orders').fetchall(),[('recent',)]);backup.close()
if __name__=='__main__':unittest.main()
