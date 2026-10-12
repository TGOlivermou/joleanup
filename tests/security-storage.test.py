import sqlite3
import unittest
from pathlib import Path

class SecurityStorageTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:', isolation_level=None)
        self.db.execute('PRAGMA foreign_keys=ON')
        for path in sorted((Path(__file__).resolve().parents[1] / 'drizzle').glob('*.sql')):
            self.db.executescript(path.read_text())
        self.db.execute("INSERT INTO companies(id,actor_id,name,activity,created_at,updated_at) VALUES('company','actor','Loja','ecommerce','now','now')")

    def tearDown(self):
        self.db.close()

    def test_audit_failure_rolls_back_saved_profile(self):
        self.db.execute("INSERT INTO fiscal_company_profiles(company_id,legal_name,updated_at) VALUES('company','Antes','now')")
        self.db.execute('BEGIN')
        try:
            self.db.execute("UPDATE fiscal_company_profiles SET legal_name='Depois' WHERE company_id='company'")
            self.db.execute("INSERT INTO security_audit_events(id,company_id,actor_id,action,created_at) VALUES('event','missing-company','actor','fiscal_company_saved','now')")
        except sqlite3.IntegrityError:
            self.db.execute('ROLLBACK')
        else:
            self.fail('An unknown company was accepted')
        self.assertEqual(self.db.execute('SELECT legal_name FROM fiscal_company_profiles').fetchone()[0], 'Antes')
        self.assertEqual(self.db.execute('SELECT count(*) FROM security_audit_events').fetchone()[0], 0)

    def test_atomic_counter_increments_and_resets_by_window(self):
        query = '''INSERT INTO operation_rate_limits(id,window_start,count,expires_at) VALUES('scope',?,1,?)
          ON CONFLICT(id) DO UPDATE SET window_start=excluded.window_start,expires_at=excluded.expires_at,
          count=CASE WHEN operation_rate_limits.window_start=excluded.window_start THEN operation_rate_limits.count+1 ELSE 1 END
          RETURNING count'''
        for expected in range(1, 21):
            self.assertEqual(self.db.execute(query, (60000, 180000)).fetchone()[0], expected)
        self.assertEqual(self.db.execute(query, (120000, 240000)).fetchone()[0], 1)

    def test_lost_logo_lease_cannot_create_success_audit(self):
        self.db.execute("INSERT INTO company_branding(company_id,lease_id,lock_until) VALUES('company','current',120000)")
        self.db.execute('BEGIN')
        changed = self.db.execute("UPDATE company_branding SET version='new' WHERE company_id='company' AND lease_id='lost' AND lock_until>1 RETURNING company_id").fetchall()
        self.db.execute("INSERT INTO security_audit_events SELECT 'event','company','actor','company_logo_saved','now' FROM company_branding WHERE company_id='company' AND lease_id='lost' AND lock_until>1 AND version='new'")
        self.db.execute('COMMIT')
        self.assertEqual(changed, [])
        self.assertEqual(self.db.execute('SELECT count(*) FROM security_audit_events').fetchone()[0], 0)
        self.assertEqual(self.db.execute('PRAGMA foreign_key_check').fetchall(), [])

if __name__ == '__main__':
    unittest.main()
