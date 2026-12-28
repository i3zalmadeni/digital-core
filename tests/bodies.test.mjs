// اختبار هجرة اللجان والفرق على PGlite ببدائل لجداول النواة.
// التشغيل: npm i @electric-sql/pglite في مجلد ما ثم PGLITE=<مساره>/node_modules/@electric-sql/pglite/dist/index.js node --test tests/bodies.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const { PGlite } = await import(process.env.PGLITE || '@electric-sql/pglite');

const U = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
const STUBS = `
create role anon; create role authenticated;
create schema auth; create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('app.uid', true),'')::uuid $$;
create table staff_members (id uuid primary key, user_id uuid, full_name text, job_title text, is_active boolean default true);
create table academic_years (id uuid primary key, name text, status text);
create table guide_assignments (id uuid primary key, kind text, title text, formation_rules text[], meeting_rules text[], sort_order int default 0);
create table audit_logs (actor_id uuid, action text, table_name text, record_id uuid);
create function current_staff_id() returns uuid language sql as $$ select id from public.staff_members where user_id = auth.uid() $$;
create function is_core_admin() returns boolean language sql as $$ select coalesce((select job_title='principal' from public.staff_members where user_id = auth.uid()), false) $$;
create function core_can(p text) returns boolean language sql as $$ select public.is_core_admin() $$;
insert into academic_years values ('${U(900)}','1448','current');
insert into guide_assignments values ('${U(800)}','committee','لجنة التميز','{قرار}','{شهريا}',1);
insert into staff_members values ('${U(1)}','${U(101)}','المدير','principal',true),('${U(2)}','${U(102)}','معلم أ','teacher',true),('${U(3)}','${U(103)}','معلم ب','teacher',true),('${U(4)}','${U(104)}','معلم ج','teacher',true);
`;

async function setup() {
  const db = new PGlite();
  await db.exec(STUBS);
  await db.exec(readFileSync(new URL('../supabase/migrations/0046_bodies.sql', import.meta.url), 'utf8'));
  return db;
}
const as = (db, n) => db.exec(`select set_config('app.uid','${n ? U(100 + n) : ''}',false)`);
const members = (l) => JSON.stringify(l.map(([n, role]) => ({ staff_id: U(n), role })));
const save = (db, list, id = null, name = 'لجنة التميز') =>
  db.query('select core_body_save($1,$2,$3,$4,$5,$6::jsonb) id', [id, U(800), name, 'committee', '2026-09-10', members(list)]).then((r) => r.rows[0].id);

test('المدير يشكّل لجنة ثم تظهر بأعضائها', async () => {
  const db = await setup(); await as(db, 1);
  const id = await save(db, [[2, 'chair'], [3, 'rapporteur'], [4, 'member']]);
  const l = (await db.query('select core_bodies_list() j')).rows[0].j;
  assert.equal(l.bodies.length, 1);
  assert.equal(l.bodies[0].id, id);
  assert.deepEqual(l.bodies[0].members.map((m) => m.role), ['chair', 'rapporteur', 'member']);
  assert.equal(l.guide[0].title, 'لجنة التميز');
});

test('رئيسان أو مقرران مرفوضان', async () => {
  const db = await setup(); await as(db, 1);
  await assert.rejects(save(db, [[2, 'chair'], [3, 'chair']]), /رئيس واحد/);
  await assert.rejects(save(db, [[2, 'rapporteur'], [3, 'rapporteur']]), /مقرر واحد/);
});

test('غير المخوّل لا يشكّل', async () => {
  const db = await setup(); await as(db, 2);
  await assert.rejects(save(db, [[2, 'chair']]), /غير مصرّح/);
});

test('التعديل يغلق المحذوف بتاريخ ولا يحذفه', async () => {
  const db = await setup(); await as(db, 1);
  const id = await save(db, [[2, 'chair'], [3, 'member']]);
  await save(db, [[2, 'member'], [4, 'chair']], id);
  const r = (await db.query('select staff_id, role, ended_on from core_body_members order by staff_id, ended_on nulls last')).rows;
  assert.equal(r.filter((x) => x.ended_on === null).length, 2);
  assert.equal(r.filter((x) => x.ended_on !== null).length, 2); // الرئيس السابق بدوره القديم، والعضو المحذوف
});

test('اسم مكرر في العام نفسه برسالة واضحة، وإنهاء التشكيل', async () => {
  const db = await setup(); await as(db, 1);
  const id = await save(db, [[2, 'chair']]);
  await assert.rejects(save(db, [[3, 'chair']]), /مشكّلة لهذا العام/);
  await db.query('select core_body_end($1)', [id]);
  assert.equal((await db.query('select status from core_bodies')).rows[0].status, 'ended');
});

test('بعد إنهاء التشكيل تُشكَّل اللجنة من جديد بالاسم نفسه', async () => {
  const db = await setup(); await as(db, 1);
  const id = await save(db, [[2, 'chair']]); await db.query('select core_body_end($1)', [id]);
  assert.ok(await save(db, [[3, 'chair']]));
});

test('عام جديد بلجان جديدة، والسابقة محفوظة للاطلاع ولا تُعدَّل', async () => {
  const db = await setup(); await as(db, 1);
  const old = await save(db, [[2, 'chair']]);
  await db.exec(`update academic_years set status='closed'; insert into academic_years values ('${U(901)}','1449','current')`);
  const now = await save(db, [[3, 'chair']]);
  const l = (await db.query('select core_bodies_list() j')).rows[0].j;
  assert.equal(l.year, '1449'); assert.deepEqual(l.bodies.map((b) => b.id), [now]);
  assert.equal(l.previous[0].year, '1448'); assert.equal(l.previous[0].members[0].name, 'معلم أ');
  await assert.rejects(save(db, [[4, 'chair']], old), /عام سابق/);
  await assert.rejects(db.query('select core_body_end($1)', [old]), /عام سابق/);
});
