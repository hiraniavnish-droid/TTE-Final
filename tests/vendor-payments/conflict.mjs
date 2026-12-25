// Run from the project root with @electric-sql/pglite available. No live data.
import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const db = new PGlite();
const lead = '00000000-0000-4000-8000-000000000001';
try {
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create function auth.jwt() returns jsonb language sql as $$
      select '{"app_user_id":"1","app_role":"admin","session_version":1}'::jsonb
    $$;
    create table users(id text, session_version int, name text, role text);
    insert into users values('1',1,'Test','admin');
    create table leads(id uuid primary key, vendors jsonb);
    insert into leads values('${lead}','[{"id":"v1","payments":[]}]');
  `);
  const migration = async name => db.exec(await readFile('supabase/migrations/' + name + '.sql', 'utf8'));
  await migration('20261202073127_finance_vendor_payments');
  await migration('20261225033517_stop_vendor_payment_conflict_retries');
  const save = async (expected, id, action = 'add', amount = 42) => {
    const { rows } = await db.query(
      "select public.crm_save_vendor_payment($1,'v1',$2::jsonb,$3,$4,$5::jsonb) as vendors",
      [lead, JSON.stringify(expected), id, action, JSON.stringify({ amount, method: 'UPI', date: '2026-12-25' })]
    );
    return rows[0].vendors[0].payments;
  };
  const first = await save([], 'one');
  await assert.rejects(save([], 'two'), { code: 'PT409' });
  await assert.rejects(save([], 'one', 'edit', 70), { code: 'PT409' });
  await assert.rejects(save([], 'one', 'delete'), { code: 'PT409' });
  const second = await save(first, 'two');
  assert.deepEqual(second.map(p => p.id), ['one', 'two']);
  const edited = await save(second, 'two', 'edit', 13);
  assert.deepEqual(edited.map(p => p.amount), [42, 13]);
  assert.deepEqual(await save(edited, 'two', 'delete'), first);
  console.log('Stale add, edit and delete stop with PT409. Fresh updates succeed without duplication.');
} finally {
  await db.close();
}
