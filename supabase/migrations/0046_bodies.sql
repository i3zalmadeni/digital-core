-- 0046 · تشكيل اللجان والفرق المدرسية: يُبنى على الدليل المرجعي، ويقرؤه نظام الاجتماعات الذكية. القراءة والكتابة عبر الدوال فقط.
create table public.core_bodies (
  id uuid primary key default gen_random_uuid(),
  year_id uuid not null references public.academic_years(id),
  guide_id uuid references public.guide_assignments(id),
  name text not null check (char_length(name) between 2 and 120),
  kind text not null check (kind in ('committee','team')),
  decided_on date,
  status text not null default 'active' check (status in ('active','ended')),
  created_by uuid references public.staff_members(id),
  created_at timestamptz not null default now()
);
create table public.core_body_members (
  id uuid primary key default gen_random_uuid(),
  body_id uuid not null references public.core_bodies(id) on delete cascade,
  staff_id uuid not null references public.staff_members(id),
  role text not null check (role in ('chair','rapporteur','member')),
  started_on date not null default current_date,
  ended_on date
);
create unique index core_body_name on public.core_bodies (year_id, name) where status = 'active';
create unique index core_body_one_member on public.core_body_members (body_id, staff_id) where ended_on is null;
create unique index core_body_one_lead on public.core_body_members (body_id, role) where ended_on is null and role in ('chair','rapporteur');
alter table public.core_bodies enable row level security;
alter table public.core_body_members enable row level security;
revoke all on public.core_bodies, public.core_body_members from public, anon, authenticated;

create function public.core_body_save(p_id uuid, p_guide uuid, p_name text, p_kind text, p_decided date, p_members jsonb)
returns uuid language plpgsql security definer set search_path to '' as $f$
declare v_id uuid := p_id; v_year uuid;
begin
  if not coalesce(public.core_can('assignments:manage'), false) then raise exception 'غير مصرّح بتشكيل اللجان' using errcode = '42501'; end if;
  if (select count(*) from jsonb_to_recordset(p_members) x(role text) where x.role = 'chair') > 1 then raise exception 'للجنة رئيس واحد'; end if;
  if (select count(*) from jsonb_to_recordset(p_members) x(role text) where x.role = 'rapporteur') > 1 then raise exception 'للجنة مقرر واحد'; end if;
  if (select count(*) <> count(distinct x.staff_id) from jsonb_to_recordset(p_members) x(staff_id uuid)) then raise exception 'العضو مكرر'; end if;
  select id into v_year from public.academic_years where status = 'current' limit 1;
  if v_year is null then raise exception 'لا يوجد عام دراسي حالي'; end if;
  begin
    if v_id is null then
      insert into public.core_bodies (year_id, guide_id, name, kind, decided_on, created_by)
      values (v_year, p_guide, trim(p_name), p_kind, p_decided, public.current_staff_id()) returning id into v_id;
    else
      if exists (select 1 from public.core_bodies where id = v_id and year_id <> v_year) then raise exception 'لجنة عام سابق محفوظة ولا تُعدَّل'; end if;
      update public.core_bodies set name = trim(p_name), decided_on = p_decided where id = v_id and status = 'active';
      if not found then raise exception 'اللجنة غير موجودة أو منتهية'; end if;
    end if;
  exception when unique_violation then raise exception 'هذه اللجنة مشكّلة لهذا العام من قبل';
  end;
  update public.core_body_members m set ended_on = current_date
   where m.body_id = v_id and m.ended_on is null
     and not exists (select 1 from jsonb_to_recordset(p_members) x(staff_id uuid, role text) where x.staff_id = m.staff_id and x.role = m.role);
  insert into public.core_body_members (body_id, staff_id, role)
  select v_id, x.staff_id, x.role from jsonb_to_recordset(p_members) x(staff_id uuid, role text)
   where not exists (select 1 from public.core_body_members m where m.body_id = v_id and m.staff_id = x.staff_id and m.ended_on is null);
  insert into public.audit_logs (actor_id, action, table_name, record_id) values (auth.uid(), case when p_id is null then 'INSERT' else 'UPDATE' end, 'core_bodies', v_id);
  return v_id;
end $f$;

create function public.core_body_end(p_id uuid) returns void language plpgsql security definer set search_path to '' as $f$
begin
  if not coalesce(public.core_can('assignments:manage'), false) then raise exception 'غير مصرّح بتشكيل اللجان' using errcode = '42501'; end if;
  if exists (select 1 from public.core_bodies b join public.academic_years y on y.id = b.year_id where b.id = p_id and y.status <> 'current') then raise exception 'لجنة عام سابق محفوظة ولا تُعدَّل'; end if;
  update public.core_bodies set status = 'ended' where id = p_id;
  insert into public.audit_logs (actor_id, action, table_name, record_id) values (auth.uid(), 'UPDATE', 'core_bodies', p_id);
end $f$;

-- لجان العام الحالي بأعضائها الحاليين، مع لجان وفرق الدليل، ولجان الأعوام السابقة للاطلاع. لأي منسوب مسجّل.
create function public.core_bodies_list() returns jsonb language plpgsql stable security definer set search_path to '' as $f$
begin
  if public.current_staff_id() is null then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'can_manage', coalesce(public.core_can('assignments:manage'), false),
    'guide', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'title', g.title, 'kind', g.kind, 'formation', g.formation_rules, 'meeting', g.meeting_rules) order by g.sort_order)
                       from public.guide_assignments g where g.kind in ('committee','team')), '[]'::jsonb),
    'bodies', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'guide_id', b.guide_id, 'name', b.name, 'kind', b.kind, 'decided_on', b.decided_on, 'status', b.status,
        'members', coalesce((select jsonb_agg(jsonb_build_object('staff_id', s.id, 'name', s.full_name, 'role', m.role) order by array_position(array['chair','rapporteur','member'], m.role), s.full_name)
                             from public.core_body_members m join public.staff_members s on s.id = m.staff_id where m.body_id = b.id and m.ended_on is null), '[]'::jsonb)) order by b.name)
      from public.core_bodies b join public.academic_years y on y.id = b.year_id and y.status = 'current'), '[]'::jsonb),
    'year', (select name from public.academic_years where status = 'current' limit 1),
    'previous', coalesce((select jsonb_agg(jsonb_build_object('id', b.id, 'name', b.name, 'kind', b.kind, 'year', y.name,
        'members', coalesce((select jsonb_agg(jsonb_build_object('name', s.full_name, 'role', m.role) order by array_position(array['chair','rapporteur','member'], m.role), s.full_name)
                             from public.core_body_members m join public.staff_members s on s.id = m.staff_id where m.body_id = b.id and m.ended_on is null), '[]'::jsonb)) order by y.name desc, b.name)
      from public.core_bodies b join public.academic_years y on y.id = b.year_id and y.status <> 'current'), '[]'::jsonb));
end $f$;

revoke all on function public.core_body_save(uuid, uuid, text, text, date, jsonb), public.core_body_end(uuid), public.core_bodies_list() from public, anon;
grant execute on function public.core_body_save(uuid, uuid, text, text, date, jsonb), public.core_body_end(uuid), public.core_bodies_list() to authenticated;
