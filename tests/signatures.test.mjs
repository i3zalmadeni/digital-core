// تشديد صورة التوقيع واعتمادها (0047) على PGlite
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { PGlite } = await import(process.env.PGLITE || '@electric-sql/pglite');
const U = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
const OK = 'data:image/png;base64,iVBORw0KGgo=';
const BAD = 'data:image/png;base64,AAAA"><img src=x onerror=alert(1)>';
const STUBS = `
create role anon; create role authenticated;
create schema auth; create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('app.uid', true),'')::uuid $$;
create table staff_members (id uuid primary key, user_id uuid, full_name text, job_title text, is_active boolean default true, created_at timestamptz default now());
create table job_titles (code text, name_ar text);
create table staff_roles (staff_id uuid, role_code text, ended_on date);
create table audit_logs (actor_id uuid, action text, table_name text, record_id uuid);
create table pushed (staff uuid[], title text);
create function lb_push_staff(a uuid[], b text, c text, d text, e text) returns void language sql as $$ insert into public.pushed values (a, c) $$;
create function current_staff_id() returns uuid language sql as $$ select id from public.staff_members where user_id = auth.uid() $$;
create function is_core_admin() returns boolean language sql as $$ select false $$;
create table ex_attests (signature text);
insert into staff_members (id,user_id,full_name) values ('${U(1)}','${U(101)}','المدير'),('${U(2)}','${U(102)}','معلم أ');
insert into staff_roles values ('${U(1)}','principal',null);
`;
async function setup() {
  const db = new PGlite();
  await db.exec(STUBS);
  for (const f of ['0042_signatures.sql', '0047_signature_review.sql']) await db.exec(readFileSync(new URL('../supabase/migrations/' + f, import.meta.url), 'utf8'));
  return db;
}
const as = (db, n) => db.exec(`select set_config('app.uid','${U(100 + n)}',false)`);
const q = (db, sql, a) => db.query(sql, a).then((r) => r.rows[0]?.j);
const set = (db, img) => q(db, 'select core_set_my_signature($1) j', [img]);
const list = (db) => q(db, 'select core_signature_reviews() j');

test('النص المحقون بعد البداية الصحيحة مرفوض في الدالة والجدول', async () => {
  const db = await setup(); await as(db, 2);
  assert.deepEqual(await set(db, BAD), { ok: false, error: 'invalid_image' });
  assert.deepEqual(await set(db, OK), { ok: true });
  await assert.rejects(db.query('update staff_signatures set image=$1', [BAD]));
  await assert.rejects(db.query('insert into ex_attests values ($1)', [BAD]));
  await db.query('insert into ex_attests values ($1),($2),(null)', [OK, '']);
});

test('المدير يعتمد، وتغيير التوقيع يعيده للمراجعة', async () => {
  const db = await setup(); await as(db, 2); await set(db, OK);
  await as(db, 1);
  let [r] = await list(db);
  assert.equal(r.approved_at, null);
  await db.query('select core_signature_decide($1,$2,true)', [r.staff_id, r.updated_at]);
  [r] = await list(db);
  assert.ok(r.approved_at); assert.equal(r.approver, 'المدير');
  await as(db, 2); await set(db, 'data:image/png;base64,BBBB');
  await as(db, 1); assert.equal((await list(db))[0].approved_at, null);
});

test('لا يعتمد ما تغيّر بعد عرضه، والرفض يحذف ويشعر صاحبه', async () => {
  const db = await setup(); await as(db, 2); await set(db, OK);
  await as(db, 1); const [old] = await list(db);
  await as(db, 2); await set(db, 'data:image/png;base64,BBBB');
  await as(db, 1);
  await assert.rejects(db.query('select core_signature_decide($1,$2,true)', [old.staff_id, old.updated_at]), /تغيّر/);
  const [cur] = await list(db);
  await db.query('select core_signature_decide($1,$2,false)', [cur.staff_id, cur.updated_at]);
  assert.deepEqual(await list(db), []);
  assert.equal((await db.query('select count(*)::int n from pushed')).rows[0].n, 1);
});

test('غير المخوّل لا يطّلع ولا يعتمد', async () => {
  const db = await setup(); await as(db, 2); await set(db, OK);
  await assert.rejects(list(db), /غير مصرّح/);
  await assert.rejects(db.query('select core_signature_decide($1,now(),true)', [U(2)]), /غير مصرّح/);
});

test('الموجود وقت التطبيق يُعدّ معتمدًا بفحص التشغيل', async () => {
  const db = new PGlite();
  await db.exec(STUBS);
  await db.exec(readFileSync(new URL('../supabase/migrations/0042_signatures.sql', import.meta.url), 'utf8'));
  await db.query('insert into staff_signatures (staff_id,image) values ($1,$2)', [U(2), OK]);
  await db.exec(readFileSync(new URL('../supabase/migrations/0047_signature_review.sql', import.meta.url), 'utf8'));
  await as(db, 1);
  const [r] = await list(db);
  assert.ok(r.approved_at); assert.equal(r.approver, null);
});
